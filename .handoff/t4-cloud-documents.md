# T4 — 雲端多份備份（實作交接）

- 分支：`feat/t4-cloud-documents`（基底 `master` `41400e8`）
- 狀態：**已合併 2026-11-26（見 `.handoff/t4-review.md`）**；合併前 5 顆實作 commit（程式 head `de9cebf`）＋ 1 顆審查補修（`42c3fdf`）。**未部署、未跑正式 D1 migration。**
- 審查補修（組長，`42c3fdf`）：① 兩條 PUT 改成先看 `Content-Length`、再限長 stream、最後才 parse（原碼直接 `request.json()`）；② 回滾窗口內舊 Worker 寫的 `cv_backups` 會自動覆蓋較舊的 `legacy`，已刪的仍不會復活。以下 §2/§7 的敘述已含這兩點。
- 範圍：`migrations/0002`、`/api/cv/*` 多份 API＋舊相容、lazy 遷移、帳號頁列表、T2 上限缺口、T2 文案 high/medium
- 驗證：typecheck／typecheck:worker／build 全綠；`npm test` **357 passed / 3 skipped / 0 failed**；`npm run test:d1` 全 PASS；`wrangler dev` 真請求 20 項 PASS

---

## 1. Schema（`migrations/0002_cv_documents.sql`）

```sql
ALTER TABLE cv_backups ADD COLUMN migrated_at INTEGER;

CREATE TABLE IF NOT EXISTS cv_documents (
  user_id TEXT NOT NULL, id TEXT NOT NULL,
  ciphertext TEXT NOT NULL, iv TEXT NOT NULL, salt TEXT NOT NULL,
  name TEXT, version INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, id)
);
CREATE INDEX IF NOT EXISTS cv_documents_user_updated
  ON cv_documents (user_id, updated_at DESC);
```

- 複合主鍵 `(user_id, id)`：每個帳號都能有自己的 `legacy`，且所有查詢在結構上必須帶 `user_id`。
- `cv_backups` **只加欄、不刪列**（D10）；舊 Worker 回滾後仍讀得到資料。
- **偏離設計（必要）**：0002 先 `CREATE TABLE IF NOT EXISTS cv_backups`（與 `ensureAppTables()` 同形狀）。原本 `cv_backups` 只在第一次 Worker 請求時建立，全新的 local DB／CI 直接 `d1 migrations apply` 會在 `ALTER TABLE` 失敗（已實測）。`IF NOT EXISTS` 對正式站是 no-op。
- `ensureAppTables()` **沒有**建 `cv_documents`（單一建表來源）。
- 回滾步驟寫在 SQL 檔尾端：`DROP INDEX` → `DROP TABLE cv_documents` → `ALTER TABLE cv_backups DROP COLUMN migrated_at`（SQLite 3.35+；若被拒絕，留著 nullable 欄位對舊程式無害）。執行前先 `wrangler d1 export`。**不要刪 `cv_backups` 的列**。

## 2. API 契約（`worker/index.ts` + `src/lib/cvDocuments.ts`）

所有 `/api/cv/*`：無 session → 401；`Cache-Control: no-store`；`withCors`；回應錯誤一律 `{error, code}`。
路由順序：`/api/cv/list` → `/api/cv/:id/download` → `/api/cv/:id`；`id` 只收 `^[A-Za-z0-9_-]{1,64}$`，`list`／`download` 保留；不合法或保留字 → **404**（不洩漏格式或存在性）。

| 方法 | 路徑 | 成功 | 錯誤 |
| --- | --- | --- | --- |
| GET | `/api/cv/list` | `{documents:[{id,name,version,createdAt,updatedAt,size}], limits, usage, legacyMigration}` | 401、503 `storage_not_ready` |
| PUT | `/api/cv/:id` | `{ok,id,name,version,createdAt,updatedAt,usage}` | 400 `invalid_payload`、401、404、409 `document_limit`、413 `document_too_large`／`total_too_large`、503 |
| GET | `/api/cv/:id/download` | `{exists,id,ciphertext,iv,salt,version,name,updatedAt}` | 401、404、503 |
| DELETE | `/api/cv/:id` | `{ok:true}` | 401、404、503 |
| GET | `/api/cv`（舊） | `{exists,name,version,updatedAt}` | 401 |
| GET | `/api/cv/download`（舊） | 舊格式 | 401、404 |
| PUT | `/api/cv`（舊） | 舊格式，寫 `id='legacy'`、version+1 | 400、401、409、413 |
| DELETE | `/api/cv`（舊） | `{ok:true}`，**只刪 legacy** | 401 |

- `size` 由 SQLite `length(ciphertext)` 產生；列表不含密文。
- 跨帳號一律 404：`WHERE user_id = ? AND id = ?`，`test:d1` 逐條驗過。
- `OPTIONS` 的 `Access-Control-Allow-Methods` 已補 `PUT, DELETE`。
- 表不存在：新端點 503 `storage_not_ready`（訊息說明本機草稿未動）；舊端點照舊。已用 `DROP TABLE cv_documents` 實測。
- 舊 DELETE 只刪 `legacy`；舊 PUT 額外鏡射回 `cv_backups`，讓 Worker 回滾仍看到最新一份；刪 `legacy` 時同時刪 `cv_backups`，避免 fallback 讓已刪的備份復活（實測）。

## 3. 上限（`src/lib/backupLimits.ts`）

- `MAX_DOCUMENTS_PER_USER = 10`、`MAX_TOTAL_CIPHERTEXT_LENGTH = 8_000_000`、單份維持 `1_200_000`。
- 份數／合計在**同一句 SQL**（`SQL_UPSERT_DOCUMENT_IF_WITHIN_LIMITS`）內以 `WHERE` 判斷；`id <> ?2` 讓「替換既有第 10 份」不被自己的份數擋下。並行 PUT 不會同時穿過。
- 訊息由 `documentLimitMessage()`／`totalTooLargeMessage()` 產生，**前後端同一句**；前者說「刪一份雲端備份」，後者說「8 MB 帳號上限、刪一份或縮小照片」。
- 前端上傳前用同一句量單份；份數／合計由伺服器權威判定，409/413 原文顯示。

## 4. 舊資料 lazy 遷移

- 任何新端點第一次進入先跑 `migrateLegacyBackup(userId)`：`SELECT ... WHERE migrated_at IS NULL` → `DB.batch([INSERT ... ON CONFLICT DO NOTHING, UPDATE migrated_at WHERE updated_at = ?])` → 讀回 `legacy` 是否存在，回 `done/failed/not-needed`。
- 失敗只標記，下一次重試；`DO NOTHING` 保證幂等（`test:d1` 連跑兩次仍 1 列）。
- 舊列不複製 `previous`／`origin`／檔名（只有 ciphertext/iv/salt/name/version/updated_at）。
- `GET /api/cv`、`GET /api/cv/download` 在 `cv_documents` 沒有 legacy 時 fallback 到 `cv_backups`，遷移失敗也看得到。
- 帳號刪除 `purgeUserBackups` 改為兩張表都刪、兩張都回讀 0；表不存在就跳過該表。`wrangler dev` 實際呼叫 `delete-user` 後 `cv_backups=0, cv_documents=0`。

## 5. 帳號頁（`src/components/account/EncryptedBackup.tsx`）

- 列表：名稱、更新時間、大小（`formatBytes`）、`Restore`／`Download`／`Replace`／刪除。
- 空狀態；`{count}/{limit}` 徽章；`legacyMigration:'failed'` 顯示警告（下次再試）。
- 上傳：可選本機草稿（預設現行版）、名稱（預設「Backup YYYY-MM-DD」、可改）、密碼片語＋確認；明寫「這個名稱不加密」（D2：不自動送版本名）。
- `Restore`：解密後新增成本機版本，名稱衝突用 `uniqueVersionName`，**不覆蓋**本機。
- `Download`：解密後下載 JSON 副本（給「刪除前先留一份」一個真出口）。
- 刪除：Radix Dialog 寫出文件名稱，不用 `window.confirm`。
- 401：顯示「登入已過期…這台裝置沒有被更動」＋重新登入連結；不清任何本機資料。
- 頂部一句分清「這台裝置＝自動、免密碼」與「雲端＝手動、每份加密、不自動同步」。

## 6. T2 缺口收斂

- 雲端還原：`restoreCloudDocument` 在發請求前先 `canAddVersion`，30 份時擋下並要求先刪一份（unit 驗證連 fetch 都不發）。
- 訪客併入：`adoptScopeIntoUser` 在任何寫入前用 `wouldExceedVersionCap(account, guest)` 檢查，超過就整批不動、兩邊都保留，訊息寫出 account／guest／limit。
- 份數列：`count > 30` 改印 `versions.countOver`，不再出現「31 of 30」。
- 命名：移除 `storageMigration` 的第二份 `uniqueName`，改用 `uniqueVersionName`。

## 7. 文案（copy-review-t2 high/medium）

已套用：H1（`countOver`＋超額顯示）、H2（`import.blockedNewImport`）、H3（`import.conflictChoiceAtCap`／`keepBothBlocked`、`autoFocus` 改到「取代」）、H4（`replacedUnsaved` 加 reload 警告）、M1（`limitTitle`／`addBlocked` 改「在此登入的帳戶」）、M2（`nearLimitBody`／`limitBody` 不再說匯出可騰位）、M3（`previousRestored` 描述位置）、M4（`previousNote` 從取代／還原起算）、M5（ImportDialog 25–29 份單行提示）、M6（`landing.compare.limit.label`）、M7（ko 助詞與引號）、`guest.moveFailed`。

**未做（low，依指示記錄）**：L1 `previousExpired`、L2 `footer`（undo 也會在取代／還原重設）、L3 `spaceUsed`、L4 `versions.description`、L5 版本／草稿用詞、L6 `guest.exportConfirmBody`、L7 ko `sourceSample`。

---

## 8. 驗證（實際輸出）

### 指令

| 指令 | 結果 |
| --- | --- |
| `npm run typecheck` | 0 error |
| `npm run typecheck:worker` | 0 error |
| `npm run build` | ✓ built in 6.90s（只有既有 >500 kB chunk 警告） |
| `PLAYWRIGHT_PORT=4299 CSP_PORT=4298 npm test` | **357 passed / 3 skipped / 0 failed**（chromium + webkit，3.6m） |
| `npm run test:d1` | 14 項全 PASS |

### `wrangler d1 migrations apply --local`

```
Migrations to be applied:
│ 0001_csp_reports.sql  │
│ 0002_cv_documents.sql │
🌀 Executing on local database cv-builder-auth ... from .wrangler/verify-t4/v3/d1
🚣 5 commands executed successfully.
│ 0001_csp_reports.sql  │ ✅
│ 0002_cv_documents.sql │ ✅
```

Schema 回讀（`sqlite_master`）：`cv_backups` 多出 `migrated_at INTEGER`；`cv_documents` 有複合 PK；`cv_documents_user_updated (user_id, updated_at DESC)`。

### `npm run test:d1`（節錄）

```
PASS  migrations apply locally — 0001 + 0002
PASS  A lists only its own copy — ["doc_a"]
PASS  list returns metadata, never ciphertext — ["created_at","id","name","size","updated_at","version"]
PASS  B reading A’s id returns nothing — 0
PASS  B deleting A’s id changes nothing — 0
PASS  composite key: B writing id doc_a leaves A untouched
PASS  A usage counts only A — [1,100]
PASS  legacy migration is idempotent — 1
PASS  B has no legacy row — 0
```

### `wrangler dev` 真請求（local D1；兩個 test session）

```
PASS  A creates 10 cloud copies — 10/10
PASS  11th copy returns 409 document_limit with actionable text
PASS  list has 10 documents
PASS  list never includes ciphertext — id,name,version,createdAt,updatedAt,size
PASS  replacing an existing copy bumps version, keeps count at 10 — v2 n10
PASS  delete removes one copy; a second delete is 404 — 200/404/9
PASS  1,200,001 characters returns 413 document_too_large
PASS  B stores six full-size copies (7.2 MB) — 6/6
PASS  7th full copy returns 413 total_too_large with actionable text
PASS  A cannot read or delete B’s id (404), and B keeps it — 404/404/200
PASS  malformed and reserved ids are 404, not 400 — 404/404
PASS  first list migrates the old row to one legacy copy — id=legacy,v4
PASS  second list does not duplicate legacy — not-needed/1
PASS  old GET /api/cv still returns the legacy copy — 200 v4
PASS  old GET /api/cv/download returns the same ciphertext — 200
PASS  old PUT /api/cv still writes and increments version — v5
PASS  deleting legacy removes the old row too (no resurrection) — 200/false
```

帳號刪除（同一 local D1，`POST /api/auth/delete-user` → 200）：

```
backups: 0, documents: 0
```

表不存在（`DROP TABLE cv_documents`）：

```
GET /api/cv/list  → 503 {"code":"storage_not_ready", "...No local draft was changed."}
GET /api/cv       → 200 {"exists":false}
PUT /api/cv       → 200 {"ok":true,...}
```

## 9. 風險與待辦

1. **真跨帳號手動驗證未做**：local 用兩個 test session 驗過；正式站/`wrangler dev` 的「兩個真 Google 帳號」仍需第二個測試帳號（NEEDS INPUT）。
2. **正式 D1 migration 未跑**：只跑 `--local`；`--remote` 等 Chief。部署前先 `wrangler d1 export`，記下前一個 Worker version id。
3. **`SUM(length(ciphertext))` 每次 PUT 掃該帳號最多 8 MB**：目前規模可接受；上傳變多再改 `cv_document_usage` 計數表。
4. **`cv_backups` 的 `migrated_at` 與舊列仍在**：下一個 release 用 `0003` 清理（D10）；在這之前兩張表都要 purge（已做）。
5. **合計上限約第 7 份滿載就會先撞**（6×1.2M = 7.2M，第 7 份 → 8.4M）。刻意；訊息已說明。
6. **訪客工作區本身 >30 份**（T1 前的舊資料）時，併入會被整批擋下，訊息會顯示 account 0／guest 31；資料不丟，但需要先手動處理。這是「不為上限刪資料」的取捨。
7. **`wrangler dev` 的 delete-user origin**：專案 `.dev.vars` 的 `BETTER_AUTH_URL` 會蓋過 CLI `--var`，所以本地驗證用 `.wrangler/verify-config/wrangler.toml`（未 commit）跑另一個 port，才測到 purge。沒有讀取或修改 `.dev.vars`。
8. **T2 review §3.5 雲端還原來源標籤**：仍顯示 `Created here`（`sourceType` 不新增 `cloud` 值，避免擴散到 T1/T2/T3）。列為後續。
9. **UI 沒有 e2e 覆蓋 25–29 份的單行提示**（只有 ImportDialog 條件與 unit/既有 30 份 e2e）；low 文案未套用。
10. **Download 的定義**：實作為「解密後下載 JSON」，不是下載密文檔。若產品要的是密文封存檔，需另一個動作與匯入路徑。

## 10. 回滾

1. `wrangler rollback <上一個 Worker version id>`（前端與 API 一起退）。
2. SQL 只增不改；`cv_documents` 留著不影響舊程式；`cv_backups` 未被刪，舊程式照常讀。
3. 若要把新資料倒回舊表（少數情況）：先 `wrangler d1 export`，再
   `INSERT INTO cv_backups (user_id,ciphertext,iv,salt,version,name,updated_at) SELECT user_id,ciphertext,iv,salt,version,name,updated_at FROM cv_documents WHERE id='legacy' ON CONFLICT(user_id) DO UPDATE SET ...`。
4. D1 Time Travel（付費方案 30 天）是最後保險。
5. 不要 drop `cv_documents` 除非 Worker 已回滾且已 export。
