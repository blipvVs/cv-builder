# T4 正式部署與回滾 Runbook（localcvbuilder.com）

- 適用 commit：`acdf83a`（master，含 T4 合併點 `e5d5a7a` 與 `migrations/0002_cv_documents.sql`）
- 撰寫：測試上線 2026-11-26 16:15 HKT（本輪**只驗證與寫文件**：未跑任何 `--remote` 操作、未部署、未動 `.dev.vars`、未改 source）
- 前置狀態（2026-11-26 16:12 HKT 實查）：
  - 正式站目前 Worker version `605903fb-8be1-4ce7-ab0b-71ad78d7fd04`（`wrangler deployments list` 最新一筆，100%，created `2026-11-26T02:29:25Z`＝10:29 HKT）。
  - 正式站仍是 T4 前的程式：`GET /api/cv/list` → **404**、`GET /api/cv` → **401**（舊格式）、`/api/health` → 200、`/app` 與 `/login` → 200。
  - 正式 D1 `cv-builder-auth`（id `b7558097-ed15-4bdf-a242-71da09cf6f75`）只有 `0001`；`cv_documents` 尚不存在。
- 本輪已在本機獨立驗過的數字：見 `qa/t4-verify-acdf83a.md`（同目錄）。

> 這份文件所有 `<...>` 都要在執行當下換成實際值。備份檔含使用者 email 與密文，只放 `.wrangler/backups/`（已被 `.gitignore` 忽略），不要 commit、不要貼到聊天。

---

## 0. 上線順序（一張圖）

```
① export 備份 → ② 記 version id → ③ 確認沒有進行中的部署
   → ④ migrations apply --remote（0002）→ ⑤ 檢查表與列數
   → ⑥ build + deploy → ⑦ 線上驗證 → ⑧ 兩個真帳號 A/B
```

**順序不能顛倒**：先 migration 再 deploy。反過來（先上 Worker）新端點會回 `503 storage_not_ready` 直到 migration 跑完；舊端點仍可用，但會多一段使用者看得到的錯誤視窗。migration 本身是 additive，舊 Worker 讀 `cv_backups` 不受影響，所以先跑 SQL 是安全方向。

---

## 1. 前置（全部做完才進第 2 節）

```bash
cd /Users/genshi/Documents/_Self/ai-workspace/CV-editor
git fetch origin
git status --short          # 必須乾淨
git log -1 --format='%H %s' # 必須是 acdf83a（或被核准的那顆 SHA）

mkdir -p .wrangler/backups
STAMP=$(date +%Y%m%d-%H%M%S)
npx wrangler d1 export cv-builder-auth --remote \
  --output ".wrangler/backups/d1-cv-builder-auth-$STAMP.sql" -y
ls -lh .wrangler/backups/
head -20 ".wrangler/backups/d1-cv-builder-auth-$STAMP.sql"      # 應看到 CREATE TABLE
grep -c '^INSERT INTO' ".wrangler/backups/d1-cv-builder-auth-$STAMP.sql"
```

**驗收**：檔案存在且非 0 bytes；看得到 `CREATE TABLE`；`INSERT INTO` 行數 > 0（正式站已有帳號與舊備份）。把檔名與行數記在下面「執行記錄」。

```bash
npx wrangler deployments status --name cv-builder-auth
```

**驗收**：只有一個 100% 的 version，把它的 id 記成 `OLD_VERSION`（2026-11-26 16:12 當時是 `605903fb-8be1-4ce7-ab0b-71ad78d7fd04`）。若顯示有部署在進行中，**停手**，等它結束再重來。

```bash
# 正式 D1 現況（改成 deploy 前的基準線）
npx wrangler d1 execute cv-builder-auth --remote --command \
  "SELECT (SELECT count(*) FROM cv_backups) AS legacy_rows, (SELECT count(*) FROM csp_reports) AS csp_rows"
```

**驗收**：`legacy_rows` 記下來，migration 後不得減少；`csp_reports` 通常很小。

**CI 閘門**：`https://github.com/ssgterrence/cv-builder/actions` 上 `acdf83a` 那一輪（Run #39）**全部 job 綠**才往下。quality job（typecheck／typecheck:worker／build／wrangler dry-run／secret scan／npm audit）＋ chromium＋webkit 都要成功；有任何紅或仍在跑，**不要部署**。

---

## 2. 部署步驟

### 2.1 正式 D1 migration（0002）

```bash
npx wrangler d1 migrations apply cv-builder-auth --remote -y
```

**預期輸出**（只有 0002，因為 0001 已在正式站）：

```
Migrations to be applied:
┌───────────────────────┐
│ name                  │
├───────────────────────┤
│ 0002_cv_documents.sql │
└───────────────────────┘
🌀 Executing on remote database cv-builder-auth (b7558097-ed15-4bdf-a242-71da09cf6f75):
🚣 5 commands executed successfully.
┌───────────────────────┬────────┐
│ name                  │ status │
├───────────────────────┼────────┤
│ 0002_cv_documents.sql │ ✅     │
└───────────────────────┴────────┘
```

若清單裡同時出現 `0001_csp_reports.sql`：正式站狀態與預期不符，**停手**，先查為什麼 0001 沒被記錄。

**跑完立刻檢查**（三條都要）：

```bash
npx wrangler d1 execute cv-builder-auth --remote --command \
  "SELECT name FROM sqlite_master WHERE type IN ('table','index') AND name IN ('cv_backups','cv_documents','cv_documents_user_updated','csp_reports') ORDER BY name"

npx wrangler d1 execute cv-builder-auth --remote --command \
  "PRAGMA table_info(cv_backups)"

npx wrangler d1 execute cv-builder-auth --remote --command \
  "SELECT (SELECT count(*) FROM cv_documents) AS documents, (SELECT count(*) FROM cv_backups) AS legacy_rows, (SELECT count(*) FROM cv_backups WHERE migrated_at IS NULL) AS unmigrated"
```

**驗收**：
- 4 個名稱都在：`csp_reports`、`cv_backups`、`cv_documents`、`cv_documents_user_updated`。
- `cv_backups` 欄位多出 `migrated_at`（型別 INTEGER，可為 NULL），其餘 7 欄不變。
- `documents = 0`；`legacy_rows` 與第 1 節記的基準線相同；`unmigrated` 應等於 `legacy_rows`（都還沒被任何帳號觸發遷移）。
- 到這裡為止，線上仍然是舊 Worker，功能沒有改變；可以安全停在這裡。

### 2.2 部署 Worker ＋ 靜態資產

```bash
npm run build          # 必須從這個 commit 重新 build，不要用舊 dist
npx wrangler deploy
```

**預期輸出**（重點三行）：

```
Uploaded cv-builder-auth (... sec)
Deployed cv-builder-auth triggers (... sec)
  https://localcvbuilder.com/*
  https://www.localcvbuilder.com/*
```

**部署後立刻檢查（每一條都要過）**：

```bash
curl -s https://localcvbuilder.com/api/health
curl -s -o /dev/null -w '%{http_code}\n' https://localcvbuilder.com/api/cv
curl -s -o /dev/null -w '%{http_code}\n' https://localcvbuilder.com/api/cv/list
curl -s -o /dev/null -w '%{http_code}\n' https://localcvbuilder.com/api/cv/download
curl -s -o /dev/null -w '%{http_code}\n' https://localcvbuilder.com/app
curl -s -o /dev/null -w '%{http_code}\n' https://localcvbuilder.com/login
npx wrangler deployments status --name cv-builder-auth
```

| 檢查 | 預期 | 意義 |
| --- | --- | --- |
| `/api/health` | `{"ok":true,"service":"cv-builder-auth"}` | Worker 起來了 |
| `/api/cv` | `401` | 舊端點仍在、未登入被擋 |
| `/api/cv/list` | `401`（部署前是 404） | 新程式上線的簽名 |
| `/api/cv/download` | `401` | 舊下載端點仍在 |
| `/app`、`/login` | `200` | 靜態資產與 SPA fallback 正常 |
| deployments status | 新 version id、100% | 流量真的切過去了 |

再確認 D1 列數沒有被 deploy 動到（migration 已在前一步完成，這裡應與 2.1 完全相同）：

```bash
npx wrangler d1 execute cv-builder-auth --remote --command \
  "SELECT (SELECT count(*) FROM cv_documents) AS documents, (SELECT count(*) FROM cv_backups) AS legacy_rows"
```

**記錄**：把新 version id 寫進「執行記錄」，這是回滾時要對照的「上一個版本」。

---

## 3. 回滾

### 3.1 先回程式（預設動作）

```bash
npx wrangler deployments status --name cv-builder-auth   # 確認目前 version
npx wrangler rollback <OLD_VERSION> --name cv-builder-auth -y -m "rollback T4: <原因>"
```

`rollback` 會把 Worker 程式與靜態資產一起切回舊 version，**不會**動 D1。

**回滾後 5 分鐘內複查**：

```bash
curl -s https://localcvbuilder.com/api/health                       # 200
curl -s -o /dev/null -w '%{http_code}\n' https://localcvbuilder.com/api/cv          # 401
curl -s -o /dev/null -w '%{http_code}\n' https://localcvbuilder.com/api/cv/list     # 404 ← 舊程式的簽名
curl -s -o /dev/null -w '%{http_code}\n' https://localcvbuilder.com/app             # 200
curl -s -o /dev/null -w '%{http_code}\n' https://localcvbuilder.com/login           # 200
npx wrangler deployments status --name cv-builder-auth               # OLD_VERSION 100%
```

再用一個真帳號走一次 Google 登入 → 進 `/app` → 帳號頁仍看得到舊的單份備份（`/api/cv` 路徑）。5 分鐘內在 Cloudflare 觀察沒有新增 5xx；若 rollback 後仍 5xx，改用 3.2 的資料層手段並立刻回報。

### 3.2 SQL 要不要退？**預設不退**

`0002` 只增不改：`cv_backups` 原封不動（只多一個 nullable 欄）、`cv_documents` 是全新表。舊 Worker 完全不知道 `cv_documents` 存在。退表只會丟掉「部署後到回滾前」使用者存進去的雲端備份，而且救不回任何東西，所以：

- **Worker 回滾後，schema 留著。** 重新部署 T4 時資料會直接回來；回滾期間舊 Worker 寫的 `cv_backups` 會由 legacy 同步邏輯補進 `cv_documents`（`migrated_at IS NULL` 或舊列較新都會同步；已刪的不會復活）。
- 只有在**確定要放棄這段期間的雲端資料**、且已再 export 一次時，才跑 `migrations/0002_cv_documents.sql` 檔尾三步：

```bash
npx wrangler d1 export cv-builder-auth --remote --output ".wrangler/backups/d1-before-down-$(date +%Y%m%d-%H%M%S).sql" -y

npx wrangler d1 execute cv-builder-auth --remote --command "DROP INDEX IF EXISTS cv_documents_user_updated"
npx wrangler d1 execute cv-builder-auth --remote --command "DROP TABLE IF EXISTS cv_documents"
npx wrangler d1 execute cv-builder-auth --remote --command "ALTER TABLE cv_backups DROP COLUMN migrated_at"
```

三步順序不可換。`DROP COLUMN` 若被拒絕，留著 nullable 的 `migrated_at` 對舊程式無害，不要硬幹。**絕對不要刪 `cv_backups` 的列**（T4 從不刪它，沒有東西可還原）。

### 3.3 最後一道網：D1 Time Travel

`npx wrangler d1 time-travel info cv-builder-auth` 查可用時間點、`restore` 回到某個 bookmark。它只保留有限時間，且會把整個資料庫倒回去（連帳號登入狀態都退），**不能代替第 1 節的 export**；只有在資料被錯誤 SQL 破壞時才用它。

---

## 4. 上線後驗證清單（真人、正式站）

兩個**真的** Google 帳號，各自用獨立瀏覽器 profile／不同裝置，不要共用 cookie。

| # | 動作 | 通過條件 |
| --- | --- | --- |
| 1 | A 登入 → 帳號頁 → 上傳一份雲端備份（自訂名稱＋密碼片語） | 列表出現 1 份、顯示 `1/10`、畫面明寫名稱不加密；重整後仍在 |
| 2 | B 登入（另一個 profile）→ 帳號頁 | 列表 0 份；看不到 A 的任何名稱 |
| 3 | B 用瀏覽器 DevTools 以 B 的 cookie 打 `GET /api/cv/<A 的文件 id>/download` | `404`，不是 403、也不是內容 |
| 4 | B 上傳自己的一份 | 成功，`1/10`；A 回來看不到 B 的 |
| 5 | A 回來 → 列表、下載、解密 | A 那份仍在，解密後 JSON 正確、可再還原成本機版本 |
| 6 | 用**T4 之前就存過雲端備份**的帳號開帳號頁 | 第一次載入後出現 1 份 `legacy`（名稱保留）；`legacyMigration: done`；重整變 `not-needed`、不重複 |
| 7 | 刪一份 → 重整 → 登出再登入 | 少一份且不復活；若刪的是 `legacy`，`GET /api/cv` 回 `exists:false` |
| 8 | 五語系：en／zh-TW／zh-CN／ja／ko 切帳號頁與上限文案 | 無缺字、無英文殘留；10 份／8 MB／1.2 MB 三句都翻譯到 |
| 9 | 選配：上傳 1.3 MB 的備份；帳號已有 10 份時再新增 | 413／409，訊息說「刪一份」且明寫本機資料未動 |
| 10 | Cloudflare 觀察 10 分鐘 | `/api/cv*` 沒有大量 5xx；沒有 `storage_not_ready` |

第 1–5 項沒過＝**不可宣布上線完成**（即使程式已部署）。第 6 項失敗時先看回應的 `legacyMigration` 是 `failed` 還是缺欄位，不要重試到手動改資料。

---

## 5. 風險與停手條件

**立刻 rollback（不要先調查再決定）**：

- 已登入使用者打 `/api/cv` 或 `/api/cv/download` 連續 5xx（舊功能壞掉＝影響所有既有使用者）。
- 登入流程壞：Google 回呼後回到 `/login` 或 500，或 `/api/auth/*` 大量錯誤。
- 任一帳號看到、下載到別人的文件（跨帳號外洩）——同時把該帳號的 access log 時間記下來。
- migration 回報失敗、`cv_documents` 或索引不存在、`cv_backups` 列數比備份前少。
- 部署後 `deployments status` 的 version 不是剛上傳的那個（部署沒真的生效）。
- 錯誤率明顯上升或出現大量 503 `storage_not_ready` 超過 5 分鐘。

**先停手、不要繼續下一步（調查後再決定）**：

- export 檔不存在、0 bytes、或 `INSERT INTO` 行數明顯少於預期。
- `acdf83a` 的 CI 不是全綠（quality／chromium／webkit 任一紅或還在跑）。
- `wrangler deployments status` 顯示有別的部署在進行。
- `npm audit --omit=dev --audit-level=high` 出現 high／critical，或 dist 掃到憑證樣式字串。
- 正式站有任何未預期的 schema 差異（例如 0001 不在 `d1_migrations`）。

**不要做的事**：不要在 migration 後手改 schema；不要為了讓檢查過而放寬 Worker 行為；不要刪 `cv_backups` 列；不要在 `*.workers.dev` 測登入（`workers_dev = false`，cookie 不會成立）。

---

## 6. 上線前仍缺（不阻擋程式合併，但阻擋「宣布完成」）

| # | 項目 | 為什麼 | 負責 |
| --- | --- | --- | --- |
| 1 | ~~`public/sw.js` 的 `CACHE` 由 `cvbuilder-shell-v1` 升到 `v2`，activate 時刪 v1~~ **已完成**：branch `feat/sw-cache-v2`，程式 `9934b1a`（未 merge、未 push） | 舊 Service Worker 可能繼續供應舊 shell，部署後使用者看到新舊混搭 | 程式開發（改完）→ 開發組長（審＋merge）→ 部署時一起上 |
| 2 | 第二個可登入的 Google 測試帳號 | 第 4 節第 2–5 項唯一缺口；本輪只有自簽 session 的本地 A/B | 業主 |
| 3 | 法務生效日（Privacy 9 句、Terms 4 句已改文案） | 文案已上，生效日未定 | 業主 |
| 4 | Cloudflare dashboard 關閉 Web Analytics 自動注入 | 每頁 CSP console error（既有待辦） | 業主 |
| 5 | 正式站 A/B 與舊資料遷移實測（第 4 節） | 只能在部署後做 | 測試上線 |
| 6 | 備份檔保存位置與保留期 | 回滾依據；含個資與密文 | 業主決定（建議放 `.wrangler/backups/`、30 天後刪） |
| 7 | `0003` 清理 `cv_backups`／舊 label（T4 審查 §4、D10） | 非阻擋，兩表 purge 已做 | 開發組長排程 |

### 6.1 第 1 項（SW 快取 v2）已完成 — 2026-11-26 16:35 HKT

- 分支 `feat/sw-cache-v2`（基底 `acdf83a`），程式 commit `9934b1a`；**未 merge、未 push、未部署**。
- `CACHE = 'cvbuilder-shell-v2'`；`activate` 以白名單 `KEEP = [CACHE]` 比對，刪掉所有其他快取名稱（不只 v1，之後的版本也會被下一版清掉），已不存在的快取不會讓 activate 失敗。
- 不強制 reload：`skipWaiting()` + `clients.claim()` 照舊，使用中的分頁照跑；導覽仍是 network-first，下一次導覽拿新 `index.html` 與新雜湊資產。`sw.js` 本身不攔截、不快取（`_headers` 的 `no-cache` 維持）。
- 驗證：`npm run typecheck` 綠、`npm run build` 綠（`dist/sw.js` 已是 v2）、`tests/unit/sw-cache.spec.ts` 新增 9 項（chromium＋webkit 皆綠）、`tests/e2e/offline-sw.spec.ts` 兩引擎綠（並新增「activate 後只剩目前快取」斷言）。
- 部署注意：這顆 commit 必須在這次 deploy 前 merge 進 master，否則上線的仍是 v1；`dist/` 要重新 build（sw.js 由 `public/` 原樣複製）。
- 殘留風險（已知、非阻擋）：分頁在部署前已載入、部署後才第一次載入某個尚未快取的雜湊 chunk 時，舊檔已被新版本取代 → 該匯入失敗，需重整。影響是「該次操作失敗後重整即可」，不是資料遺失；徹底解法是 install 時 precache 全部 build 資產（需 `vite-plugin-pwa` 或 build 時注入清單，屬新依賴決策）。

---

## 7. 本輪未驗證（不要當成已驗）

- 正式 D1 的 `--remote` migration 與實際 deploy（本輪禁止）。
- 正式站兩個真 Google 帳號的 A/B（缺第二個帳號）。
- 正式站舊單份備份的真實資料遷移（本地以種子資料驗過邏輯）。
- iOS Safari／Android Chrome 實機。
- `DELETE /api/auth/delete-user` 的 purge：本機用自簽 session 打會被 better-auth 的 origin 檢查擋下（403 `INVALID_ORIGIN`），本輪未獨立重現「兩表歸零」；T4 審查 §4 已註明由開發組長在 `wrangler dev` 實測過 `0/0`，上線後請用真帳號的「刪除帳號」再確認一次。
- CSP Report-Only 一週窗口的報告量與 `securityheaders` 掃描（另案清單）。

---

## 執行記錄（部署當天填）

| 項目 | 值 |
| --- | --- |
| 執行時間（HKT） | |
| HEAD SHA | |
| 備份檔 | `.wrangler/backups/d1-cv-builder-auth-______.sql`（___ bytes、`INSERT INTO` ___ 行） |
| `OLD_VERSION` | |
| migration 結果 | 0002 ✅ / ❌（錯誤訊息：） |
| migration 後 `cv_documents` / `cv_backups` | ___ / ___ |
| deploy 後新 version id | |
| 線上檢查 | health ___、/api/cv ___、/api/cv/list ___、/app ___、/login ___ |
| A/B 驗證 | 1☐ 2☐ 3☐ 4☐ 5☐ 6☐ 7☐ 8☐ 9☐ 10☐ |
| 結論 | 上線完成 / 已回滾（原因：） |
