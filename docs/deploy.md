# 部署與回滾 — cv-builder（Cloudflare Pages + Worker + D1）

> 狀態：正式網域 **`localcvbuilder.com`**（2026-11-25 定案，zone 已 active）。
> 事實來源：`wrangler.toml`（`bc3fd28`）、`worker/index.ts`、`public/_redirects`、`public/_headers`、`migrations/0001_csp_reports.sql`，以及 2026-11-25 對 production 帳號的實查（D1 migration、Workers／Pages 清單）。
> 這份文件只寫「變數名稱／用途／在哪裡設」，**不含任何值**。

---

## 0. 架構、現況與部署順序

```
瀏覽器
  ├── 靜態：Cloudflare Pages（dist/：SPA、字型、_headers、_redirects）
  └── /api/*：同網域 route → Cloudflare Worker（better-auth + D1 + CSP 回報）
                                   └── D1: cv-builder-auth
                                       ├── better-auth：user / session / account / verification
                                       ├── cv_backups（加密備份，`/api/migrate` 建立）
                                       └── csp_reports（0001 migration，已套用）
```

**同網域是預設且建議的做法**：session cookie 是 same-origin，`VITE_AUTH_URL` 不用設，CSP 的 `connect-src 'self'` 也不用改。

### 0.1 目前 production 實況（2026-11-25 12:0x HKT）

| 項目 | 狀態 |
| --- | --- |
| Cloudflare 帳號 | `12aaeed51b13ed53f37b76f5fe2e98ac`（wrangler 已登入 `blipvvs@gmail.com`） |
| Zone | `localcvbuilder.com`，zone id `035b4f7a34c43f5b40b7398bd015c03a`，status **active**，NS `aiden.ns.cloudflare.com`／`sima.ns.cloudflare.com` |
| D1 | `cv-builder-auth`，id `b7558097-ed15-4bdf-a242-71da09cf6f75` |
| D1 migrations | `0001_csp_reports.sql` **已套用**；目前表：`_cf_KV`、`csp_reports`、`d1_migrations`、`sqlite_sequence` |
| better-auth 表 | **尚未建立**，要等 Worker 部署後 `POST /api/migrate`（§5） |
| Workers | **無**（乾淨起點） |
| Pages 專案 | **無**（見 §6.1：新版 wrangler 不能用 CLI 建空專案） |
| DNS | 尚無 A／CNAME，`localcvbuilder.com` 現在沒有網站 |
| API token 權限 | Workers／Pages／D1／routes 可寫；**DNS 記錄不可寫**（zone 只能讀），DNS 與自訂網域由業主在 dashboard 操作 |

### 0.2 首次上線順序

**先 Worker、後 Pages**；每一步都有「成功長什麼樣」與「失敗怎麼退」（§7）。

1. 建 D1 ✅、跑 repo migrations ✅
2. `wrangler.toml` 的網域／binding／route ✅（`bc3fd28`）
3. 設 Worker secrets（§3）
4. `wrangler deploy`（Worker）
5. **手動 `POST /api/migrate`**（沒做這步，登入會 500）
6. 驗證 Worker：health、capabilities、D1 表
7. 建 Pages 專案（dashboard，§6.1）、部署 `dist/`
8. 接自訂網域＋`www` 轉址（dashboard）
9. 跑部署後驗證清單（§8）
10. 做一次回滾演練（§9）

---

## 1. 前置條件

| 項目 | 需求 |
| --- | --- |
| Cloudflare 帳號 | Pages + Workers + D1 權限；zone 必須在同一個帳號 |
| Node | 22（Pages 建置環境也要 `NODE_VERSION=22`） |
| CLI | `npx wrangler login`（CI 用 `CLOUDFLARE_API_TOKEN`，權限只給 Pages／Workers／D1） |
| 網域 | **`localcvbuilder.com`（已定案）**；`www` 走 301 轉 apex |
| 方案 | Pages 免費方案：無限靜態請求、500 builds/月、20,000 檔；Workers／D1 免費額度足夠早期 |
| 憑證 | `BETTER_AUTH_SECRET`、`MIGRATION_SECRET` 必備；OAuth／Resend 選配（§3） |

> 網域已是 active，但 **DNS 記錄與自訂網域不由這台機器建立**：目前 token 對 DNS 只有讀取權。需要業主在 dashboard 做（§6.3）。

---

## 2. D1

已建立，`wrangler.toml` 的 binding 與 id 都已就位：

```toml
[[d1_databases]]
binding = "DB"
database_name = "cv-builder-auth"
database_id = "b7558097-ed15-4bdf-a242-71da09cf6f75"
```

**binding 名稱必須是 `DB`**：Worker 啟動時會檢查 `env.DB`，名稱不一致會直接回 500 並提示。

### 2.1 repo migrations（目前只有 CSP 回報表）

```bash
npx wrangler d1 migrations apply cv-builder-auth --remote -y
npx wrangler d1 execute cv-builder-auth --remote --command \
  "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
```

2026-11-25 實跑結果：

```
0001_csp_reports.sql  ✅
csp_reports           ← 已存在
d1_migrations
```

`csp_reports` 只存「directive + blocked origin + 次數 + 首末時間」，不存原始 report、文件網址、referrer、IP 或 UA。

### 2.2 better-auth 表

**不是**由 repo migrations 建立，而是 Worker 的 `POST /api/migrate`（§5）。漏跑這一歩，`/login` 送出會 500。

> 本機開發可先 `--local`；production 一定要 `--remote`。

---

## 3. 變數與 secrets（只列名稱）

### 3.1 Worker secrets

**值只由業主用 `npx wrangler secret put <NAME>` 輸入**；不進 repo、不進聊天、不寫進這份文件。Worker 名稱取自 `wrangler.toml`（`cv-builder-auth`），所以不必加 `--name`。

| 名稱 | 用途 | 必要性 |
| --- | --- | --- |
| `BETTER_AUTH_SECRET` | 簽 session／加密 token；換掉等於所有 session 失效 | **必要** |
| `MIGRATION_SECRET` | `POST /api/migrate` 的 `x-migration-secret` 比對值 | **必要（首次遷移）**；遷移後可輪替或移除 |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth | 選配；沒設就自動隱藏按鈕 |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | GitHub OAuth | 選配 |
| `LINKEDIN_CLIENT_ID` / `LINKEDIN_CLIENT_SECRET` | LinkedIn OAuth | 選配 |
| `RESEND_API_KEY` | 寄 magic link | 選配；沒設就只剩 OAuth |

設定方式（一次一個，值在提示後輸入）：

```bash
npx wrangler secret put BETTER_AUTH_SECRET
npx wrangler secret put MIGRATION_SECRET
# 選配：
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
npx wrangler secret put GITHUB_CLIENT_ID
npx wrangler secret put GITHUB_CLIENT_SECRET
npx wrangler secret put LINKEDIN_CLIENT_ID
npx wrangler secret put LINKEDIN_CLIENT_SECRET
npx wrangler secret put RESEND_API_KEY
```

確認名稱到位（**只會列出名稱，不會顯示值**）：

```bash
npx wrangler secret list
```

`BETTER_AUTH_SECRET` 的產生方式（值不要貼進任何檔案）：

```bash
openssl rand -base64 32
```

`MIGRATION_SECRET` 建議同樣用 32 bytes 隨機值；遷移完成後可再 `wrangler secret put` 換掉，避免舊值長期有效。

### 3.2 Worker 一般變數（`wrangler.toml` 的 `[vars]`，不是 secret）

| 名稱 | 目前值（實查） | 注意 |
| --- | --- | --- |
| `BETTER_AUTH_URL` | `https://localcvbuilder.com` | 必須是正式 https 網域；它決定 cookie 是否 `secure` |
| `APP_URL` | `https://localcvbuilder.com` | 宣告用；Worker 目前沒有實際讀取 |
| `TRUSTED_ORIGINS` | `https://localcvbuilder.com,https://www.localcvbuilder.com` | 與實際網域一致；`www` 轉址前也要在名單內 |
| `EMAIL_FROM` | `cv-builder <login@localcvbuilder.com>` | 必須是 Resend 已驗證網域；**不能用 gmail** |

### 3.3 Pages 建置環境變數

| 名稱 | 用途 | 何時需要 |
| --- | --- | --- |
| `NODE_VERSION` | 固定 Node 22 | 一律設 |
| `VITE_AUTH_URL` | 只有「前端與 Worker 不同網域」才要 | 預設不用；用了要同步改 CSP `connect-src`、`TRUSTED_ORIGINS`、cookie |

---

## 4. 部署 Worker

`wrangler.toml` 已把 route 打開（`bc3fd28`），`workers_dev = false`：

```toml
name = "cv-builder-auth"
workers_dev = false

# 這個 root key 必須在 [vars] 之前。
routes = [
  { pattern = "localcvbuilder.com/api/*", zone_name = "localcvbuilder.com" }
]

[vars]
BETTER_AUTH_URL = "https://localcvbuilder.com"
# …
```

### 4.1 先 dry-run 檢查設定有沒有被 TOML 吃掉

```bash
npx wrangler deploy --dry-run
```

看輸出裡的 bindings：

- 正確：`env.DB`、`env.BETTER_AUTH_URL`、`env.APP_URL`、`env.TRUSTED_ORIGINS`、`env.EMAIL_FROM`。
- **錯誤：出現 `env.routes`** —— 代表 `routes` 被寫在 `[vars]` 之後，TOML 把它吸進 `[vars]` 了。把 `routes` 搬回 `[vars]` 之前（`bc3fd28` 已修正）。

### 4.2 部署

```bash
npx wrangler deploy
```

成功訊號：

- 輸出有 `Uploaded cv-builder-auth`、`Deployed cv-builder-auth triggers`。
- 觸發器列出 `localcvbuilder.com/api/*`（zone: `localcvbuilder.com`）。
- `workers_dev = false`，所以不會有 `*.workers.dev` 測試網址；**不要**拿 workers.dev 測登入（cookie 會失敗）。

> 沒有這段 route，`/api/*` 會落到 Pages，回傳 `index.html` 或 404，登入與備份全部失敗。
> 部署後 Secrets 不會自動補；§3 必須先做完，否則 Worker 啟動但 auth 會壞。

---

## 5. 手動遷移（漏了登入會 500）

Worker 部署完成、`MIGRATION_SECRET` 設好之後，**跑一次**：

```bash
curl -sS -X POST https://localcvbuilder.com/api/migrate \
  -H "x-migration-secret: $MIGRATION_SECRET"
```

預期：

```json
{"message":"Migrations completed.","created":["user","session","account","verification"],"added":[]}
```

- 已跑過會回 `{"message":"No migrations needed."}`（idempotent，可以重跑）。
- `403 {"error":"Forbidden"}`：header 名稱錯、secret 沒設或值不符。
- `500`：D1 binding 不是 `DB`、`database_id` 錯、`BETTER_AUTH_SECRET` 沒設，或 better-auth 設定壞掉。
- `/api/migrate` 也會建立 `cv_backups` 表（程式內 `ensureAppTables`）；`csp_reports` 已由 §2.1 的 migration 建好。

驗證表真的存在：

```bash
npx wrangler d1 execute cv-builder-auth --remote --command \
  "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
```

預期看到 `account`、`csp_reports`、`cv_backups`、`session`、`user`、`verification`（外加 `d1_migrations`、`sqlite_sequence`、`_cf_KV`）。

---

## 6. 部署 Pages

### 6.1 建專案：用 dashboard，不要用 `pages project create`

**2026-11-25 實測（wrangler 4.166.0）**：`npx wrangler pages project create …` 已委派給新的「Pages（Workers）」路徑：

- 在空目錄：`Could not detect a directory containing static files` → 建不起來。
- 在 repo 內：它讀到 `wrangler.toml` 的 `main = "worker/index.ts"`，直接上傳並**部署了一個名為 `cv-builder` 的 Worker**，連 `localcvbuilder.com/api/*` trigger 都掛上去——這不是「只建專案」，而是一次未預期的部署。

該次誤建的 Worker 已刪除，帳號回到「無 Worker、無 Pages」的乾淨狀態。**不要重跑這個指令**。

正確做法（dashboard）：

1. Cloudflare Dashboard → Workers & Pages → Create → **Pages**。
2. 選 Direct Upload 或連 Git；專案名 **`cv-builder`**，production branch **`master`**。
3. 建置設定：Framework preset `None`、Build command `npm run build`、Output directory `dist`、環境變數 `NODE_VERSION=22`。
4. 建好後先不要加自訂網域。

> 新控制台若把 Pages 顯示成「Worker + static assets」，就改用 `wrangler deploy` 搭配 `assets` 設定（需要改 `wrangler.toml`，屬程式開發的變更）。第一次真正部署時以控制台顯示的型態為準，這條路徑**尚未實跑驗證**。

### 6.2 部署靜態檔

```bash
npm ci
npm run build
npx wrangler pages deploy dist --project-name cv-builder
```

- `public/_redirects`、`public/_headers`、`public/sw.js` 會被 Vite 原樣複製到 `dist/`；不要在 dashboard 另設一套 redirect，避免兩套規則打架。
- 若控制台把專案視為 Worker-with-assets，`pages deploy` 會被拒；改用該專案的 `wrangler deploy` 流程，不要同時用兩種。

### 6.3 自訂網域與 www

由業主在 dashboard 操作（token 不能寫 DNS）：

1. Pages 專案 → Custom domains → 加入 `localcvbuilder.com` 與 `www.localcvbuilder.com`。
2. 依指示建立 DNS 記錄（同帳號通常一鍵完成）。`localcvbuilder.com` 要 proxied（橙雲）。
3. 加一條 Redirect Rule：`www.localcvbuilder.com/*` → `https://localcvbuilder.com/$1`，301。
4. SSL/TLS → Edge Certificates：開 Always Use HTTPS、HSTS（`_headers` 已有 HSTS，仍建議在 edge 再開）。

---

## 7. 金鑰到位後的完整上線順序

以下順序**不要跳步**；每一步都寫了成功訊號與失敗退法。

### 步驟 1：確認本機登入與設定

```bash
npx wrangler whoami
npx wrangler deploy --dry-run
```

成功：帳號是 `12aaeed…`；bindings 沒有 `env.routes`。
失敗：`env.routes` 出現 → 把 `routes` 搬回 `[vars]` 之前，重新 dry-run。

### 步驟 2：設 secrets

照 §3.1 逐個 `wrangler secret put`，再 `wrangler secret list` 確認名稱。
失敗：名稱打錯 → 用正確名稱重設；secret 不能「改名」，錯的那個用 `wrangler secret delete <NAME>` 刪掉。

### 步驟 3：部署 Worker

```bash
npx wrangler deploy
curl -sS https://localcvbuilder.com/api/health
```

成功：`{"ok":true,"service":"cv-builder-auth"}`。
失敗：
- 404／HTML → route 沒生效或 DNS 還沒有 proxied 記錄；先完成 §6.3 的 DNS，再重試。
- 500 且訊息是 `D1 binding "DB" is missing` → 檢查 `wrangler.toml` binding 名稱，重新部署。
- TLS／522 → DNS 記錄還沒 proxied 或憑證未簽發；等 dashboard 顯示 Active。

退法：Worker 第一次部署沒有前一版可 rollback，修正設定後重新 `wrangler deploy` 即可；不要把 Pages 指到壞掉的 API。

### 步驟 4：跑 migration

```bash
curl -sS -X POST https://localcvbuilder.com/api/migrate \
  -H "x-migration-secret: $MIGRATION_SECRET"
```

成功：`Migrations completed.` 或 `No migrations needed.`。
失敗：403 → header／secret 不符；500 → 看回傳錯誤訊息，修好後可重跑（idempotent）。

### 步驟 5：驗證 API 與 D1（部署後第一批）

```bash
HOST=https://localcvbuilder.com

curl -sS $HOST/api/health
curl -sS $HOST/api/auth/capabilities
curl -sS -o /dev/null -w '%{http_code}\n' $HOST/api/auth/get-session
curl -sS -o /dev/null -w '%{http_code}\n' -X POST $HOST/api/migrate   # 預期 403
curl -sS -o /dev/null -w '%{http_code}\n' -X POST $HOST/api/csp-report # 預期 204

npx wrangler d1 execute cv-builder-auth --remote --command \
  "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
```

成功：health `ok:true`；capabilities 的 boolean 與實際 secrets 一致；get-session 200；未帶 secret 的 migrate 403；csp-report 204；表含 `user`／`session`／`account`／`verification`／`cv_backups`／`csp_reports`。
失敗：capabilities 全 false 但 secrets 已設 → secret 名稱大小寫或 Worker 名稱不對；表缺 → 回步驟 4。

### 步驟 6：建 Pages 專案並部署靜態檔

照 §6.1（dashboard 建）→ §6.2（`npm run build` + deploy）。
成功：專案頁顯示第一個 deployment 為成功，`*.pages.dev` 網址可開首頁。
失敗：build 失敗 → 看 log，不要用本機 `dist` 硬上；deploy 被拒 → 確認專案型態（§6.1 註記）。

退法：Pages 的 deployment 可在 dashboard rollback；尚未接網域前，對外沒有影響。

### 步驟 7：接自訂網域＋www

照 §6.3。
成功：`curl -sI https://localcvbuilder.com` 回 200；`curl -sI https://www.localcvbuilder.com` 回 301 到 apex；憑證狀態 Active。
失敗：522／1016 → DNS 記錄缺或沒 proxied；憑證卡住 → 等簽發，必要时移除再重新加入 custom domain。

### 步驟 8：跑部署後驗證（§8）

全部打勾才對外宣布。**任何一項失敗，先回滾（§9），不要邊修邊對外。**

### 步驟 9：記錄

在 `docs/QA-STATUS.md` §4 記一列：時間、commit、Worker deployment id、Pages deployment id、結果。

---

## 8. 部署後驗證清單（每項都要留輸出）

### 8.1 API 與 D1

- [ ] `/api/health` → `{"ok":true,"service":"cv-builder-auth"}`
- [ ] `/api/auth/capabilities` 與實際 secrets 一致
- [ ] `/api/auth/get-session` → 200（未登入 body 為 `null`）
- [ ] 未帶 secret 的 `POST /api/migrate` → 403
- [ ] `POST /api/csp-report` → 204（回報端點不因壞 payload 回 5xx）
- [ ] `csp_reports` 表存在（§2.1）且 `SELECT COUNT(*) FROM csp_reports` 可查
- [ ] 登入一次（OAuth 或 magic link），`get-session` 回傳 user
- [ ] **備份上傳一次**：`/login` → 設 passphrase → 儲存 → D1 出現 1 列 `cv_backups`
- [ ] **備份下載／還原一次**：清站台資料 → 還原 → 內容與主題一致
- [ ] **刪除備份**：UI 刪除 → D1 該列消失
- [ ] **刪帳號**：UI 按 Delete account → 200 → `user`／`session`／`account` 該使用者資料消失，**且 `cv_backups` 該使用者 0 列**（`beforeDelete` 先清備份，`1787e9e`）
      - 失敗是 fail-closed：備份刪不掉時回 500 `BACKUP_PURGE_FAILED`，帳號與備份全部保留。要故意製造一次（例如本機 D1 暫停寫入）確認前端有顯示錯誤。

### 8.2 靜態站與標頭

```bash
for p in / /app /login /privacy /terms; do
  printf "%-10s %s\n" "$p" "$(curl -s -o /dev/null -w '%{http_code}' $HOST$p)"
done

curl -sI $HOST/ | grep -iE 'content-security-policy|strict-transport|x-frame|referrer-policy|permissions-policy'
```

- [ ] 五條路由全 200；`/app` hard refresh 進得了編輯器
- [ ] CSP／HSTS／frame／referrer／permissions 五個標頭都在
- [ ] CSP 先以 Report-Only 跑一週（`_headers` 已有），再切強制
- [ ] 用實際網址跑一次：`PLAYWRIGHT_BASE_URL=$HOST npx playwright test`
- [ ] Service worker 更新後不卡舊版（重整兩次、關掉再開）
- [ ] `securityheaders.com` ≥ A
- [ ] Safari iOS／Chrome Android 實機各一次（QA-STATUS §3.3）

---

## 9. 回滾

### 9.1 Worker

```bash
npx wrangler deployments list --name cv-builder-auth
npx wrangler rollback --name cv-builder-auth <deployment-id>
```

- 回滾的是程式碼，**secrets 與 `[vars]` 不會跟著回滾**；若這次改了變數，要手動改回。
- 回滾後跑 `/api/health`、`/api/auth/capabilities`、`/api/auth/get-session` 三條。

### 9.2 Pages

- Dashboard → 專案 → Deployments → 上一個成功的 deployment → **Rollback**。
- 或 `npx wrangler pages deployment list --project-name cv-builder` 查 id 後在 dashboard 操作。
- 靜態回滾不影響 API；若問題在新程式打舊 API，兩個都要一起回。

### 9.3 D1

- schema 遷移是**只加不減**；回滾程式不需要降級 schema。
- 遷移前先匯出（含使用者資料，**不要提交、不要放 repo**）：

```bash
npx wrangler d1 export cv-builder-auth --remote --output ./d1-export-$(date +%Y%m%d-%H%M).sql
```

- 匯出檔要存在本機加密磁碟或密碼管理器管轄的儲存，用完刪除。
- 還原演練只在 staging／本機 D1 做。

### 9.4 版本紀律

- 每次部署從 tag 出（目前 `v0.2.0`）；部署後在 `docs/QA-STATUS.md` §4 記一列。
- 回滾演練一季一次；「有沒有試過」要寫進 QA-STATUS，不是口頭說有。

---

## 10. 常見失敗對照

| 症狀 | 原因 | 處理 |
| --- | --- | --- |
| `/login` 一送出就 500 | 沒跑 `/api/migrate`，better-auth 表不存在 | 跑 §5 |
| `/api/*` 回 index.html 或 404 | Worker route 沒設、route 被寫進 `[vars]`、或 DNS 沒 proxied | 看 `deploy --dry-run` 有沒有 `env.routes`；修正後重新部署；完成 §6.3 |
| 部署後仍是舊版 | Service worker／`_headers` 快取 | 確認 `/sw.js`、`/index.html` 是 `no-cache`；重整兩次 |
| `pages project create` 反而部署了 Worker | wrangler 4.166 把 Pages 委派給 Workers，且需要靜態檔 | 不要用 CLI 建空專案；用 dashboard（§6.1）；已誤建的 Worker 用 `npx wrangler delete --name <name> --force` 刪除 |
| 登入後仍顯示未登入 | `BETTER_AUTH_URL`／`TRUSTED_ORIGINS` 與實際網域不一致 | 改回同網域；確認 `www` 也在 `TRUSTED_ORIGINS` |
| 500 且訊息提到 `D1 binding "DB" is missing` | binding 名稱不是 `DB` | 改 `wrangler.toml` 後重新部署 |
| magic link 沒寄出 | `RESEND_API_KEY` 沒設、`EMAIL_FROM` 網域未驗證 | 設 secret、驗證 SPF/DKIM/DMARC |
| OAuth 按鈕全灰 | capabilities 回 false | 對應的 ID／secret 沒設，或名稱打錯 |
| `www` 憑證卡住 | DNS 記錄缺、或 Redirect Rule 與 custom domain 衝突 | 先讓 `www` 成功加為 custom domain，再加 301 rule |

---

## 11. 還缺什麼（等業主／決策）

| 項目 | 狀態 | 誰做 |
| --- | --- | --- |
| `BETTER_AUTH_SECRET`、`MIGRATION_SECRET` | **未設** | 業主用 `wrangler secret put` 輸入 |
| OAuth app（Google／GitHub／LinkedIn）與 redirect URI | 未建立 | 業主；redirect 用 `https://localcvbuilder.com/api/auth/callback/<provider>`（better-auth 預設，部署後以實測確認） |
| Resend 寄件網域 `localcvbuilder.com` | 未驗證 | 業主在 Resend 加 DNS 記錄（SPF／DKIM／DMARC） |
| Pages 專案 | 未建立 | dashboard（§6.1）；CLI 建不起來 |
| 自訂網域與 `www` 301 | 未設定 | 業主在 dashboard（token 不能寫 DNS） |
| DNS A／CNAME | 尚無 | 加到 Pages 自訂網域時一併建立 |
| 是否改成單一 Worker + static assets | 未定 | 程式開發評估（可少一層 Pages，但要改 `wrangler.toml`） |

以上完成前不要對外宣布上線日期。
