# 部署與回滾 — cv-builder（Cloudflare Pages + Worker + D1）

> 狀態：已進 repo（`docs/deploy.md`），2026-11-24 由測試上線整理、程式開發核對現況。
> **網域與 `database_id` 於上線前統一替換**：本文一律用 `cv.example.com` 當佔位；
> `wrangler.toml` 目前仍是 `cv-builder.app` 佔位帳、`routes` 還是註解狀態，等網域定案後一次改完（同一顆 commit），不要照本文順手改一半。
> 事實來源：`wrangler.toml`、`worker/index.ts`、`public/_redirects`、`public/_headers`、`README.md`、`src/lib/auth-client.ts`（全部實查，非推測）。
> 這份文件只寫「變數名稱／用途／在哪裡設」，**不含任何值**。

---

## 0. 架構與部署順序

```
瀏覽器
  ├── 靜態：Cloudflare Pages（dist/：SPA、字型、_headers、_redirects）
  └── /api/*：同網域 route → Cloudflare Worker（better-auth + D1）
                                   └── D1: cv-builder-auth（user/session/account/verification/cv_backups）
```

**同網域是預設且建議的做法**：session cookie 是 same-origin，`VITE_AUTH_URL` 不用設，CSP 的 `connect-src 'self'` 也不用改。

首次上線請照這個順序做，**先 Worker、後 Pages**：

1. 建 D1 → 取得 `database_id`
2. 改 `wrangler.toml`（變數、binding、route）
3. 設 Worker secrets
4. `wrangler deploy`（Worker）
5. **手動 `POST /api/migrate`**（沒做這步，登入會 500）
6. 驗證 Worker：health、capabilities、D1 表
7. 建 Pages 專案、接網域
8. 把 `/api/*` 指到 Worker（route 或 Custom Domain）
9. 跑部署後驗證清單（§6）
10. 做一次回滾演練（§7）

---

## 1. 前置條件

| 項目 | 需求 |
| --- | --- |
| Cloudflare 帳號 | Pages + Workers + D1 權限；網域所在的 zone 要在同一個帳號 |
| Node | 22（Pages 建置環境也要 `NODE_VERSION=22`） |
| CLI | `npx wrangler login`（或 CI 用 `CLOUDFLARE_API_TOKEN`，權限只給 Pages/Workers/D1） |
| 網域 | 尚未定案。本文用 `cv.example.com` 當佔位，**不要**把佔位直接上線 |
| 方案 | Pages 免費方案：無限靜態請求、500 builds/月、20,000 檔；Workers/D1 免費額度足夠早期 |

---

## 2. D1

```bash
npx wrangler d1 create cv-builder-auth
```

把輸出裡的 `database_id` 貼進 `wrangler.toml`。**binding 名稱必須是 `DB`**：Worker 啟動時會檢查 `env.DB`，binding 名稱不一致會直接回 500 並提示。

```toml
[[d1_databases]]
binding = "DB"
database_name = "cv-builder-auth"
database_id = "<貼上>"
```

> 本機開發可以先用 `--local` 的 D1；production 的 migration 一定要對 `--remote` 跑。

---

## 3. 變數與 secrets（只列名稱）

### 3.1 Worker secrets（`npx wrangler secret put <NAME>`，值不進 repo）

| 名稱 | 用途 | 必要性 |
| --- | --- | --- |
| `BETTER_AUTH_SECRET` | 簽 session／加密 token；換掉等於所有 session 失效 | **必要** |
| `MIGRATION_SECRET` | `POST /api/migrate` 的 `x-migration-secret` 比對值 | **必要（首次遷移）**，遷移完可輪替或移除 |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth | 選配；沒設就自動隱藏按鈕 |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | GitHub OAuth | 選配 |
| `LINKEDIN_CLIENT_ID` / `LINKEDIN_CLIENT_SECRET` | LinkedIn OAuth | 選配 |
| `RESEND_API_KEY` | 寄 magic link | 選配；沒設就只剩 OAuth |

產生 `BETTER_AUTH_SECRET` 的方式（**值不要貼進任何檔案**）：

```bash
openssl rand -base64 32
```

### 3.2 Worker 一般變數（`wrangler.toml` 的 `[vars]`，不是 secret）

| 名稱 | 用途 | 注意 |
| --- | --- | --- |
| `BETTER_AUTH_URL` | better-auth 的 base URL，也決定 cookie 是否 `secure` | 必須是**正式 https 網域**，不要留 `cv-builder.app` 佔位 |
| `APP_URL` | 前端網址（宣告在 `Cloudflare.Env`，但目前 Worker 程式沒有實際使用） | 仍設成正式 https 網址，避免以後接功能時忘記 |
| `TRUSTED_ORIGINS` | 允許的來源，逗號分隔（含 `www`） | 與 Pages 自訂網域一致 |
| `EMAIL_FROM` | magic link 寄件者 | 必須是 Resend 已驗證網域；**不能用 gmail** |

### 3.3 Pages 建置環境變數

| 名稱 | 用途 | 何時需要 |
| --- | --- | --- |
| `NODE_VERSION` | 固定 Node 22 | 一律設 |
| `VITE_AUTH_URL` | 只有「前端與 Worker 不同網域」才要 | 預設不用；用了要同步改 CSP `connect-src`、`TRUSTED_ORIGINS`、cookie |

---

## 4. 部署 Worker

```bash
npx wrangler deploy
```

- `workers_dev = true` 會給一個 `*.workers.dev` 測試網址；**它不能用來測登入**，除非把該網址加進 `TRUSTED_ORIGINS`，否則 cookie/CORS 會失敗。
- 正式站建議 `workers_dev = false`，只留自訂網域。
- 設定 `/api/*` 路由（zone 必須在 Cloudflare）：

```toml
routes = [
  { pattern = "cv.example.com/api/*", zone_name = "cv.example.com" }
]
```

> 沒有這段，`/api/*` 會落到 Pages，回傳 index.html 或 404，登入與備份全部失敗。

---

## 5. 手動遷移（漏了登入會 500）

Worker 部署完成、`MIGRATION_SECRET` 設好之後，**跑一次**：

```bash
curl -sS -X POST https://cv.example.com/api/migrate \
  -H "x-migration-secret: $MIGRATION_SECRET"
```

預期：

```json
{"message":"Migrations completed.","created":["user","session","account","verification"],"added":[]}
```

- 已跑過會回 `{"message":"No migrations needed."}`（idempotent，可以重跑）。
- `403 {"error":"Forbidden"}`：header 名稱錯、secret 沒設或值不符。
- `500`：D1 binding 不是 `DB`、`database_id` 錯、或 better-auth 設定壞掉。
- `/api/migrate` 也會建立 `cv_backups` 表。

驗證表真的存在：

```bash
npx wrangler d1 execute cv-builder-auth --remote --command \
  "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
```

預期看到 `account`、`cv_backups`、`session`、`user`、`verification`。

---

## 6. 部署 Pages

### 6.1 Git 整合（建議）

| 設定 | 值 |
| --- | --- |
| Framework preset | None（Vite 靜態） |
| Build command | `npm run build` |
| Build output directory | `dist` |
| 環境變數 | `NODE_VERSION=22`（若走同網域，不需要其他變數） |

`public/_redirects`、`public/_headers`、`public/sw.js` 會被 Vite 原樣複製到 `dist/`，不要另外在 dashboard 設 redirect 規則，以免兩套規則打架。

### 6.2 直接上傳（沒有 Git 整合時）

```bash
npm ci
npm run build
npx wrangler pages project create cv-builder --production-branch master
npx wrangler pages deploy dist --project-name cv-builder
```

### 6.3 網域

1. Pages → Custom domains → 加入正式網域與 `www`。
2. 開 Always Use HTTPS。
3. 回到 §4 把 Worker route 指到同一個網域。
4. 更新 `wrangler.toml` 的 `BETTER_AUTH_URL` / `APP_URL` / `TRUSTED_ORIGINS` / `EMAIL_FROM`，重新 `wrangler deploy`。

---

## 7. 部署後驗證清單（每項都要留輸出）

### 7.1 API 與 D1

```bash
HOST=https://cv.example.com

curl -sS $HOST/api/health
# 預期 {"ok":true,"service":"cv-builder-auth"}

curl -sS $HOST/api/auth/capabilities
# 預期 providers 三個 boolean + magicLink boolean；要和實際設定的 secret 一致

curl -sS -o /dev/null -w '%{http_code}\n' $HOST/api/auth/get-session
# 預期 200（未登入時 body 為 null）

curl -sS -o /dev/null -w '%{http_code}\n' -X POST $HOST/api/migrate
# 預期 403（沒有 x-migration-secret），證明端點有鎖
```

- [ ] `cv_backups` 表存在（§5 的 SQL）
- [ ] 登入一次（OAuth 或 magic link），`get-session` 回傳 user
- [ ] **備份上傳一次**：`/login` → 設 passphrase → 儲存 → D1 出現 1 列 `cv_backups`
- [ ] **備份下載／還原一次**：清站台資料 → 還原 → 內容與主題一致
- [ ] **刪除備份**：UI 刪除 → D1 該列消失
- [ ] **刪帳號**：UI 按 Delete account → 回 200 → `user`／`session`／`account` 該使用者資料消失，**且 `cv_backups` 該使用者 0 列**（`worker/index.ts` 的 `beforeDelete` hook 會先清備份，`1787e9e`）
      - 失敗是 fail-closed：備份刪不掉時回 500 `BACKUP_PURGE_FAILED`，帳號與備份全部保留，可重試。這條要故意製造一次（例如本機 D1 暫停寫入）確認前端有把錯誤顯示出來，不要只看成功路徑。

### 7.2 靜態站

```bash
for p in / /app /login /privacy /terms; do
  printf "%-10s %s\n" "$p" "$(curl -s -o /dev/null -w '%{http_code}' $HOST$p)"
done
# 全部 200，且 /app 直接 hard refresh 也要進得了編輯器

curl -sI $HOST/ | grep -iE 'content-security-policy|strict-transport|x-frame|referrer-policy|permissions-policy'
# CSP / HSTS / frame / referrer / permissions 五個都要在
```

- [ ] 用實際網址跑一次：`PLAYWRIGHT_BASE_URL=$HOST npx playwright test`
- [ ] Service worker 更新後沒有卡舊版（重新整理兩次、關掉再開）
- [ ] `securityheaders.com` 掃描 ≥ A
- [ ] Safari iOS / Chrome Android 實機各一次（見 QA-STATUS §7）

---

## 8. 回滾

### 8.1 Worker

```bash
npx wrangler deployments list
npx wrangler rollback <deployment-id>
```

- 回滾的是程式碼，**secrets 與 `[vars]` 不會跟著回滾**；若這次改了變數，要手動改回。
- 回滾後跑 §7.1 的 health / capabilities / get-session 三條。

### 8.2 Pages

- Dashboard → 專案 → Deployments → 上一個成功的 deployment → **Rollback**。
- 或 `npx wrangler pages deployment list --project-name cv-builder` 查 id 後在 dashboard 操作。
- 靜態回滾不影響 API；若問題在新程式打舊 API，兩個都要一起回。

### 8.3 D1

- schema 遷移是**只加不減**；回滾程式不需要降級 schema。
- 遷移前先匯出（含使用者資料，**不要提交、不要放 repo**）：

```bash
npx wrangler d1 export cv-builder-auth --remote --output ./d1-export-$(date +%Y%m%d-%H%M).sql
```

- 匯出檔要存在本機加密磁碟或密碼管理器管轄的儲存，用完刪除。
- 還原演練只在 staging／本機 D1 做，不要拿 production 練。

### 8.4 版本紀律

- 每次部署從 tag 出（目前 `v0.2.0`）；部署後在 `docs/QA-STATUS.md` §4 記一列：時間、commit、部署 id、結果。
- 回滾演練一季一次；「有沒有試過」要寫進 QA-STATUS，不是口頭說有。

---

## 9. 常見失敗對照

| 症狀 | 原因 | 處理 |
| --- | --- | --- |
| `/login` 一送出就 500 | 沒跑 `/api/migrate`，better-auth 表不存在 | 跑 §5 |
| `/api/*` 回 index.html 或 404 | Worker route 沒設，或網域不在同一個 zone | 設 `routes`（§4） |
| 登入後仍顯示未登入 | `BETTER_AUTH_URL` / `TRUSTED_ORIGINS` 與實際網域不一致；或跨網域沒設 `SameSite=None; Secure` | 改回同網域，或補 `VITE_AUTH_URL` 與 CSP |
| 500 且訊息提到 `D1 binding "DB" is missing` | binding 名稱不是 `DB` | 改 `wrangler.toml` |
| magic link 沒寄出 | `RESEND_API_KEY` 沒設、`EMAIL_FROM` 網域未驗證 | 設 secret、驗證 SPF/DKIM/DMARC |
| OAuth 按鈕全灰 | capabilities 回 false | 對應的 ID/secret 沒設，或 secret 名稱打錯 |
| 部署後仍是舊版 | Service worker／`_headers` 快取 | 確認 `/sw.js`、`/index.html` 是 `no-cache`；重新整理兩次 |

---

## 10. 這份文件還缺什麼（等決策，不要猜）

- 正式網域（`cv-builder.app` 是否可用）；已定案：**所有 feature／修正完成後才購買**，到時 `wrangler.toml` 的網域、`database_id`、`routes`、OAuth redirect URI 一次改完
- Cloudflare 帳號／API token 由誰持有
- OAuth app 的擁有者與 redirect URI 清單
- Resend 寄件網域
- 是否要保留 `workers_dev` 測試網址

以上任一未定，先不要對外宣布上線日期。
