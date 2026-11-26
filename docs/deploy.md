# 部署與回滾 — cv-builder（單一 Worker ＋ 靜態資產 ＋ D1）

> 狀態：正式網域 **`localcvbuilder.com`**（2026-11-25 定案，zone 已 active）。
> 事實來源：`wrangler.toml`、`worker/index.ts`、`public/_headers`、`migrations/0001_csp_reports.sql`，以及 2026-11-25 對 production 帳號的實查（首次 deploy、`/api/migrate`、D1 表清單）。
> 這份文件只寫「變數名稱／用途／在哪裡設」，**不含任何值**。

---

## 0. 架構、現況與部署順序

```
瀏覽器
  └── https://localcvbuilder.com
        └── Worker：cv-builder-auth（同一個 origin，同一支程式）
              ├── /api/*        → worker/index.ts（better-auth、CV 備份、CSP 回報、health、migrate）
              └── 其餘路徑      → 靜態資產 dist/（SPA、字型、_headers、sw.js）
                                    └── D1: cv-builder-auth
                                        ├── better-auth：user / session / account / verification
                                        ├── cv_backups（加密備份，`/api/migrate` 建立）
                                        └── csp_reports（0001 migration，已套用）
```

**沒有 Cloudflare Pages 專案**：wrangler 4.166 的 `pages project create` 會直接部署一個同名 Worker（§10），而 Workers 的靜態資產功能已能提供和 Pages 等價的 `_headers`／SPA fallback（`f0243cb` 已用一次性探針實測）。所以靜態站與 API **一次 `wrangler deploy` 一起上**。

**沒有 `public/_redirects`**：`/* /index.html 200` 會讓資產層回 `100324 Infinite loop detected`，整個 deploy 失敗（2026-11-25 首次上線實測）。SPA fallback 由 `wrangler.toml` 的 `not_found_handling = "single-page-application"` 提供，`/app`、`/app/deep/path` 實測 200。

**`run_worker_first = ["/api/*", "/api"]` 不可以拿掉**：SPA fallback 會在 Worker 之前接走「導覽請求」（瀏覽器上一頁的 GET，帶 `Sec-Fetch-Mode: navigate`），把 `index.html` 以 200 回給任何找不到檔案的路徑。OAuth 回呼 `GET /api/auth/callback/google` 正是這種請求，2026-11-25 首次真登入就因此被 SPA 接走、前端以未知路徑渲染 404「Page not found」，登入永遠走不完（`curl` 不帶 `Sec-Fetch-*` 時看不到，所以先前驗證漏掉）。加上這個設定後 `/api/*` 一律先進 `worker/index.ts`，其他路徑仍由資產層的 SPA fallback 服務。驗證方式必須帶瀏覽器標頭：

```sh
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' \
  -H 'Accept: text/html' -H 'Sec-Fetch-Mode: navigate' -H 'Sec-Fetch-Dest: document' \
  'https://localcvbuilder.com/api/auth/callback/google?code=x&state=y'
# 必須是 302（到 /api/auth/error 或 /login），不能是 200 text/html
```

**同網域是預設且必要的做法**：session cookie 是 same-origin，`VITE_AUTH_URL` 不用設，CSP 的 `connect-src 'self'` 也不用改。`workers_dev = false`，所以**不要**用 `*.workers.dev` 測登入。

### 0.1 目前 production 實況（2026-11-25）

| 項目 | 狀態 |
| --- | --- |
| Cloudflare 帳號 | `12aaeed51b13ed53f37b76f5fe2e98ac`（wrangler 已登入 `blipvvs@gmail.com`） |
| Zone | `localcvbuilder.com`，zone id `035b4f7a34c43f5b40b7398bd015c03a`，status **active**，NS `aiden.ns.cloudflare.com`／`sima.ns.cloudflare.com` |
| D1 | `cv-builder-auth`，id `b7558097-ed15-4bdf-a242-71da09cf6f75`，binding `DB` |
| D1 migrations | `0001_csp_reports.sql` **已套用**；目前表：`_cf_KV`、`csp_reports`、`d1_migrations`、`sqlite_sequence` |
| better-auth 表 | **尚未建立**，要等 Worker 部署後 `POST /api/migrate`（§5） |
| Workers | **無**（乾淨起點；兩支探針已刪） |
| Pages 專案 | **不需要、也沒有**（§6.1 說明為何不走 Pages） |
| DNS | 尚無 A／CNAME，`localcvbuilder.com` 現在沒有網站 |
| API token 權限 | Workers／D1／routes 可寫；**DNS 記錄不可寫**（zone 只能讀），DNS 與自訂網域由業主在 dashboard 操作 |

### 0.2 首次上線順序

每一步都有「成功長什麼樣」與「失敗怎麼退」（§7）。

1. 建 D1 ✅、跑 repo migrations ✅
2. `wrangler.toml` 的網域／assets／binding／route ✅（`f0243cb`）
3. 業主設 Worker secrets（§3）
4. `npm run build` → `npx wrangler deploy`（**Worker ＋ 靜態站一起上**）
5. DNS 記錄／自訂網域（業主，§6.2）
6. **手動 `POST /api/migrate`**（沒做這步，登入會 500）
7. 驗證 API、D1 表、首頁與 `/app`
8. 跑部署後驗證清單（§8）
9. 做一次回滾演練（§9）

> 步驟 4 之前 DNS 是空的也沒關係：`wrangler deploy` 會成功上傳，只是打網域還看不到東西。反過來（先有 DNS、沒有 Worker）會得到 522／1016。

---

## 1. 前置條件

| 項目 | 需求 |
| --- | --- |
| Cloudflare 帳號 | Workers + D1 權限；zone 必須在同一個帳號（routes 才能掛） |
| Node | 22 |
| CLI | `npx wrangler login`（CI 用 `CLOUDFLARE_API_TOKEN`，權限只給 Workers／D1／routes） |
| 網域 | **`localcvbuilder.com`（已定案）**；`www` 走 301 轉 apex |
| 方案 | Workers 免費方案：靜態資產請求免費、每日 100,000 次 Worker 請求；D1 免費額度足夠早期 |
| 憑證 | `BETTER_AUTH_SECRET`、`MIGRATION_SECRET` 必備；OAuth／Resend 選配（§3） |

> 網域已是 active，但 **DNS 記錄與自訂網域不由這台機器建立**：目前 token 對 DNS 只有讀取權。需要業主在 dashboard 做（§6.2）。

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

| 名稱 | 目前值（`f0243cb` 實查） | 注意 |
| --- | --- | --- |
| `BETTER_AUTH_URL` | `https://localcvbuilder.com` | 必須是正式 https 網域；它決定 cookie 是否 `secure` |
| `APP_URL` | `https://localcvbuilder.com` | 宣告用；Worker 目前沒有實際讀取 |
| `TRUSTED_ORIGINS` | `https://localcvbuilder.com,https://www.localcvbuilder.com` | 與實際網域一致；`www` 轉址前也要在名單內 |
| `EMAIL_FROM` | `cv-builder <login@localcvbuilder.com>` | 必須是 Resend 已驗證網域；**不能用 gmail** |

### 3.3 前端建置變數

| 名稱 | 用途 | 何時需要 |
| --- | --- | --- |
| `NODE_VERSION` | 固定 Node 22（CI／建置環境） | 有自動建置時設；本機手動建置不需要 |
| `VITE_AUTH_URL` | 只有「前端與 Worker 不同網域」才要 | 預設不用；用了要同步改 CSP `connect-src`、`TRUSTED_ORIGINS`、cookie |

> 靜態檔與 Worker **同 origin**，所以沒有 Pages 那一層環境變數要設。

---

## 4. `wrangler.toml` 的重點（`f0243cb`）

```toml
name = "cv-builder-auth"
main = "worker/index.ts"
compatibility_date = "2026-11-01"
compatibility_flags = ["nodejs_compat"]
workers_dev = false

# 這個 root key 必須在 [vars] 之前。
routes = [
  { pattern = "localcvbuilder.com/*", zone_name = "localcvbuilder.com" }
]

assets = { directory = "./dist", binding = "ASSETS", not_found_handling = "single-page-application", run_worker_first = ["/api/*", "/api"] }

[[d1_databases]]
binding = "DB"
database_name = "cv-builder-auth"
database_id = "b7558097-ed15-4bdf-a242-71da09cf6f75"

[vars]
BETTER_AUTH_URL = "https://localcvbuilder.com"
# …
```

三個不能改錯的地方：

1. **`routes` 必須在 `[vars]` 之前**，否則 TOML 會把它吸進 `[vars]`（dry-run 顯示成 `env.routes`）。
2. **`route pattern` 是 `/*` 不是 `/api/*`**：靜態站也由這支 Worker 提供，只掛 `/api/*` 會讓首頁沒有 Worker 承接。
3. **`assets.directory` 必須是 `./dist`、binding 必須是 `ASSETS`**（Worker 若沒用到 `env.ASSETS` 也仍要對得上，未來若要自訂 fallback 才不會臨時改設定）。

### 4.1 先 dry-run 檢查設定有沒有被 TOML 吃掉

```bash
npx wrangler deploy --dry-run
```

看輸出：

- 正確：`env.DB`、`env.ASSETS`、`env.BETTER_AUTH_URL`、`env.APP_URL`、`env.TRUSTED_ORIGINS`、`env.EMAIL_FROM`，以及 `Total Upload` 含 460 個左右資產（`f0243cb` 實測 462，會隨建置內容小幅變動）。
- **錯誤：出現 `env.routes`** —— `routes` 被寫在 `[vars]` 之後，搬回前面。
- **錯誤：沒有 `env.ASSETS` 或資產數是 0** —— `dist/` 不存在（先 `npm run build`）或 `assets.directory` 寫錯。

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

## 6. 部署（單一 Worker：API 與靜態站一起上）

### 6.1 為什麼沒有 Pages 專案

**2026-11-25 實測（wrangler 4.166.0）**：`npx wrangler pages project create …` 已委派給新的「Pages（Workers）」路徑：

- 在空目錄：`Could not detect a directory containing static files` → 建不起來。
- 在 repo 內：它讀到 `wrangler.toml` 的 `main = "worker/index.ts"`，直接上傳並**部署了一個名為 `cv-builder` 的 Worker**，連 `localcvbuilder.com/*`（當時是 `/api/*`）trigger 都掛上去——這不是「只建專案」，而是一次未預期的部署。

該次誤建的 Worker 已刪除，帳號回到「無 Worker、無 Pages」的乾淨狀態。**不要重跑這個指令。**

改用 Workers 靜態資產（`f0243cb`）後，Pages 那層完全不需要：

| Pages 的功能 | Workers 靜態資產的對應 |
| --- | --- |
| `public/_headers` | ✅ 一樣套用（CSP 實測有送出） |
| `public/_redirects` | ❌ 不再使用（`/* /index.html 200` 被資產層判為無限迴圈，deploy 失敗）；改用 `not_found_handling = "single-page-application"` |
| SPA fallback（深層網址回 index.html） | ✅ `not_found_handling = "single-page-application"`，`/app/...` 實測 200 |
| 自訂網域 | ✅ Worker route／Custom Domain |
| 建置（`npm run build`） | ⚠️ 要在本機或 CI 先跑，Worker 不代跑建置 |

代價只有一個：建置不再由 Cloudflare 代跑，**`dist/` 沒建好就 deploy 會上舊版**（§7 步驟 3 的檢查點）。

### 6.2 自訂網域與 www

**apex 已用 Workers Custom Domain 上線**：`wrangler.toml` 的 `routes = [{ pattern = "localcvbuilder.com", custom_domain = true }]`，`wrangler deploy` 會自己建立 DNS 記錄與憑證，**不需要 DNS 寫入權限，也不必在 dashboard 手動加 A 記錄**（2026-11-25 實測：deploy 後 `dig` 直接回 Cloudflare 兩顆 anycast IP、`/api/health` 200）。

`www` 目前**沒有** DNS 記錄（`dig www.localcvbuilder.com` 空），要三步：

1. `wrangler.toml` 的 `routes` 加 `{ pattern = "www.localcvbuilder.com", custom_domain = true }`。
2. Worker 對 `www.` 開頭的 host 回 301 到 apex（不能只加 custom domain，否則 www 是第二個 origin，session cookie 會對不上）。
3. 重新 `wrangler deploy`，驗 `curl -I https://www.localcvbuilder.com/` 是 301 且 `Location` 指 apex。

> 順序很重要：先有記錄（custom domain 會建）才有 301；`www` 沒記錄時瀏覽器直接失敗，不是 301。

### 6.3 部署指令

```bash
npm ci
npm run build          # 產生 ./dist，Worker 會上傳它
npx wrangler deploy
```

- `public/_headers`、`public/sw.js`、`.well-known/` 會被 Vite 原樣複製到 `dist/`；不要在 dashboard 另設一套 redirect，避免兩套規則打架。
- **不要**再用 `wrangler pages deploy`；靜態檔已由 `wrangler deploy` 一起帶上。

---

## 7. 金鑰到位後的完整上線順序

以下順序**不要跳步**；每一步都寫了成功訊號與失敗退法。

### 步驟 1：確認本機登入與設定

```bash
npx wrangler whoami
npx wrangler deploy --dry-run
```

成功：帳號是 `12aaeed…`；bindings 有 `env.DB`／`env.ASSETS`，沒有 `env.routes`，資產數 > 400。
失敗：`env.routes` 出現 → 把 `routes` 搬回 `[vars]` 之前；`env.ASSETS` 不見或 0 → 先 `npm run build`。

### 步驟 2：設 secrets

照 §3.1 逐個 `wrangler secret put`，再 `wrangler secret list` 確認名稱。
失敗：名稱打錯 → 用正確名稱重設；secret 不能「改名」，錯的那個用 `wrangler secret delete <NAME>` 刪掉。

### 步驟 3：建置並部署（Worker ＋ 靜態站）

```bash
npm run build
npx wrangler deploy
```

成功訊號：

- 輸出有 `Uploaded cv-builder-auth`、`Deployed cv-builder-auth triggers`，且 `Total Upload` 含數百個資產。
- 觸發器列出 `localcvbuilder.com/*`（zone: `localcvbuilder.com`）。
- 回 dashboard 看 `cv-builder-auth` 版本時間是剛剛。

失敗與退法：

- build 失敗 → 修好再來，**不要拿舊 `dist/` 硬上**。
- `env.ASSETS` binding 錯誤 → 改 `assets` 那行後重新 deploy。
- 部署成功但網域還是空白 → 正常，DNS 還沒設；做步驟 4。
- 需要退回上一版 → §9.1。

### 步驟 4：DNS／自訂網域＋www（業主）

照 §6.2。

成功：`curl -sI https://localcvbuilder.com` 有回應（不是 522／1016）；憑證狀態 Active。
失敗：522／1016 → DNS 記錄缺或沒 proxied；憑證卡住 → 等簽發，必要時移除再重新加入 custom domain。

### 步驟 5：跑 migration

```bash
curl -sS -X POST https://localcvbuilder.com/api/migrate \
  -H "x-migration-secret: $MIGRATION_SECRET"
```

成功：`Migrations completed.` 或 `No migrations needed.`。
失敗：403 → header／secret 不符；500 → 看回傳錯誤訊息，修好後可重跑（idempotent）。

### 步驟 6：驗證 API、D1 與靜態站

```bash
HOST=https://localcvbuilder.com

curl -sS $HOST/api/health
curl -sS $HOST/api/auth/capabilities
curl -sS -o /dev/null -w '%{http_code}\n' $HOST/api/auth/get-session
curl -sS -o /dev/null -w '%{http_code}\n' -X POST $HOST/api/migrate          # 預期 403
curl -sS -o /dev/null -w '%{http_code}\n' -X POST $HOST/api/csp-report       # 預期 204

for p in / /app /login /privacy /terms /sitemap.xml; do
  printf "%-12s %s\n" "$p" "$(curl -s -o /dev/null -w '%{http_code}' $HOST$p)"
done
curl -sI $HOST/ | grep -iE 'content-security-policy|strict-transport|x-frame|referrer-policy|permissions-policy'

npx wrangler d1 execute cv-builder-auth --remote --command \
  "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
```

成功：health `ok:true`；capabilities 的 boolean 與實際 secrets 一致；get-session 200；未帶 secret 的 migrate 403；csp-report 204；五條路由 200；CSP／HSTS／frame／referrer／permissions 五個標頭都在；表含 `user`／`session`／`account`／`verification`／`cv_backups`／`csp_reports`。
失敗：畫面回 JSON `{"error":"Not found"}` → 請求沒被靜態資產接住，檢查 `assets.directory`／`dist` 是否上傳；capabilities 全 false 但 secrets 已設 → secret 名稱大小寫或 Worker 名稱不對；表缺 → 回步驟 5。

### 步驟 7：跑部署後驗證（§8）

全部打勾才對外宣布。**任何一項失敗，先回滾（§9），不要邊修邊對外。**

### 步驟 8：記錄

在 `docs/QA-STATUS.md` §4 記一列：時間、commit、Worker version id、結果。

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
HOST=https://localcvbuilder.com
for p in / /app /login /privacy /terms; do
  printf "%-10s %s\n" "$p" "$(curl -s -o /dev/null -w '%{http_code}' $HOST$p)"
done
curl -sI $HOST/ | grep -iE 'content-security-policy|strict-transport|x-frame|referrer-policy|permissions-policy'
```

- [ ] 五條路由全 200；`/app` hard refresh 與 `/app/deep/path` 都進得了編輯器（SPA fallback）
- [ ] 首頁 HTML 含 canonical `https://localcvbuilder.com/`；`/app`、`/login` 在瀏覽器內為 `noindex`
- [ ] CSP／HSTS／frame／referrer／permissions 五個標頭都在
- [ ] CSP 先以 Report-Only 跑一週（`_headers` 已有），再切強制
- [ ] 用實際網址跑一次：`PLAYWRIGHT_BASE_URL=$HOST npx playwright test`
- [ ] Service worker 更新後不卡舊版（重整兩次、關掉再開）
- [ ] `securityheaders.com` ≥ A
- [ ] Safari iOS／Chrome Android 實機各一次（QA-STATUS §3.3）

---

## 9. 回滾

### 9.1 Worker（含靜態站，因為是同一支）

```bash
npx wrangler deployments list --name cv-builder-auth
npx wrangler rollback --name cv-builder-auth <version-id>
```

- 靜態資產隨 Worker 版本一起回滾，**不需要另外處理 Pages**。
- 回滾的是程式碼與資產，**secrets 與 `[vars]` 不會跟著回滾**；若這次改了變數，要手動改回。
- 回滾後跑 `/api/health`、`/api/auth/capabilities`、`/api/auth/get-session` 三條，並開一次首頁與 `/app`。

### 9.2 D1

- schema 遷移是**只加不減**；回滾程式不需要降級 schema。
- 遷移前先匯出（含使用者資料，**不要提交、不要放 repo**）：

```bash
npx wrangler d1 export cv-builder-auth --remote --output ./d1-export-$(date +%Y%m%d-%H%M).sql
```

- 匯出檔要存在本機加密磁碟或密碼管理器管轄的儲存，用完刪除。
- 還原演練只在 staging／本機 D1 做。

### 9.3 版本紀律

- 每次部署從 tag 出（目前 `v0.2.0`）；部署後在 `docs/QA-STATUS.md` §4 記一列。
- 回滾演練一季一次；「有沒有試過」要寫進 QA-STATUS，不是口頭說有。

---

## 10. 常見失敗對照

| 症狀 | 原因 | 處理 |
| --- | --- | --- |
| `/login` 一送出就 500 | 沒跑 `/api/migrate`，better-auth 表不存在 | 跑 §5 |
| 打網域回 522／1016 | DNS 記錄缺或沒 proxied | §6.2 |
| 首頁回 JSON `{"error":"Not found"}` | 請求沒進靜態資產：`dist` 沒建、`assets.directory` 錯，或 routes 只掛了 `/api/*` | 重新 `npm run build` → `wrangler deploy`；確認 dry-run 有 `env.ASSETS` 與數百個資產 |
| 部署後仍是舊版 | `dist/` 沒重新建置，或 service worker／`_headers` 快取 | 先 `npm run build` 再 deploy；確認 `/sw.js`、`/index.html` 是 `no-cache`；重整兩次 |
| `pages project create` 反而部署了 Worker | wrangler 4.166 把 Pages 委派給 Workers，且需要靜態檔 | **不要用** CLI 建空專案；改走 `wrangler deploy`（§6）；已誤建的 Worker 用 `npx wrangler delete --name <name> --force` 刪除 |
| `env.routes` 出現在 dry-run | `routes` 寫在 `[vars]` 之後 | 搬回 `[vars]` 之前 |
| 登入後仍顯示未登入 | `BETTER_AUTH_URL`／`TRUSTED_ORIGINS` 與實際網域不一致 | 改回同網域；確認 `www` 也在 `TRUSTED_ORIGINS` |
| 500 且訊息提到 `D1 binding "DB" is missing` | binding 名稱不是 `DB` | 改 `wrangler.toml` 後重新部署 |
| magic link 沒寄出 | `RESEND_API_KEY` 沒設、`EMAIL_FROM` 網域未驗證 | 設 secret、驗證 SPF/DKIM/DMARC |
| OAuth 按鈕全灰 | capabilities 回 false | 對應的 ID／secret 沒設，或名稱打錯 |
| `www` 憑證卡住 | DNS 記錄缺、或 Redirect Rule 與 custom domain 衝突 | 先讓 `www` 解析且 proxied，再加 301 rule |

---

## 11. 還缺什麼（等業主／決策）

| 項目 | 狀態 | 誰做 |
| --- | --- | --- |
| `BETTER_AUTH_SECRET`、`MIGRATION_SECRET` | **未設** | 業主用 `wrangler secret put` 輸入 |
| Worker 首次 `wrangler deploy` | **未做** | 這台機器可做，卡在上一列的 secrets |
| `POST /api/migrate`（better-auth 四表＋`cv_backups`） | **未做** | 部署後執行（§5） |
| OAuth app（Google／GitHub／LinkedIn）與 redirect URI | 未建立 | 業主；redirect 用 `https://localcvbuilder.com/api/auth/callback/<provider>`（better-auth 預設，部署後以實測確認） |
| Resend 寄件網域 `localcvbuilder.com` | 未驗證 | 業主在 Resend 加 DNS 記錄（SPF／DKIM／DMARC） |
| DNS A／CNAME 記錄 | 尚無 | 業主在 dashboard（token 不能寫 DNS，§6.2） |
| `www` 301 轉址 | 未設定 | 業主在 dashboard（§6.2） |
| Pages 專案 | **不需要** | 已改為 Workers 靜態資產（§6.1） |

以上完成前不要對外宣布上線日期。
