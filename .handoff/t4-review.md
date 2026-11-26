# T4 — 資安與 API 審查（開發組長）

- 分支：`feat/t4-cloud-documents`（基底 `master` `41400e8`，審查前 head `b80270a`，程式 head `de9cebf`）
- 審查後分支 head：`42c3fdf`（我補的修正）＋ 之後一顆 docs commit
- 判定：**PASS，可合併**。第 7 項第一次為 FAIL（body 沒有先擋再讀），我在分支上修掉後重跑全部驗證才合併。
- 未做：`wrangler d1 migrations apply --remote`、部署、`.dev.vars` 未讀未改。

---

## 1. 我自己重跑的驗證（不是照抄回報）

| 指令 | 結果 |
| --- | --- |
| `npm run typecheck` | 0 error（`tsc -b`，無輸出） |
| `npm run typecheck:worker` | 0 error |
| `npm run build` | ✓ built in **14.55s**（只有既有 >500 kB chunk 警告） |
| `PLAYWRIGHT_PORT=4299 CSP_PORT=4298 npm test` | **369 passed / 3 skipped / 0 failed**（5.2m；比自報的 357 多 12 = 我新增的 6 條 unit × chromium+webkit） |
| `npm run test:d1` | **21 項 PASS** |
| `wrangler d1 migrations apply --local`（全新 state `.wrangler/verify-apply`） | 0001 ✅ 0002 ✅，5 commands；`sqlite_master` 回讀 `cv_backups(... migrated_at INTEGER)`、`cv_documents` 複合 PK、`cv_documents_user_updated` |
| 回滾 SQL 實跑（`.wrangler/verify-down`） | `DROP INDEX` → `DROP TABLE cv_documents` → `ALTER TABLE cv_backups DROP COLUMN migrated_at` 三步都成功；回讀 `PRAGMA table_info(cv_backups)` 回到舊 7 欄、原本那列 `keep me v2` 還在 |
| 自寫 SQL 上限壓力（`SQL_UPSERT_DOCUMENT_IF_WITHIN_LIMITS` 直接打 local D1） | 10 份後第 11 份 0 changes；替換第 10 份可寫；6×1.2 MB=7.2 M 後第 7 份滿載 0 changes；補到剛好 8.0 M 可寫；在 8.0 M 上限替換同尺寸可寫、+1 字元被擋 |

> 上限壓力那支腳本刻意繞過 Worker 直接寫 DB，所以「單份 1.2 MB」在 SQL 層不會被擋——那道牆在 Worker 的 `checkBackupPayload`（`worker/index.ts:808`、`:957`），SQL 只管份數與合計。屬縱深防禦缺口，不是 API 缺口，記在 §4。

---

## 2. 九項逐項

| # | 項目 | 判定 | 關鍵位置 |
| --- | --- | --- | --- |
| 1 | 跨帳號隔離、複合主鍵、404 不洩漏 | **PASS** | `src/lib/cvDocuments.ts:141,145,160,180`（每個 SQL 都 `WHERE user_id = ?`）；`migrations/0002_cv_documents.sql:45`（`PRIMARY KEY (user_id, id)`）；`worker/index.ts:744`（格式錯誤／保留字一律 `notFound()`）、`:917-925`（下載查無 → 404）、`:1020`（刪除 changes=0 → 404）；`tests/support/d1-isolation.mjs:136-177`（B 讀／刪 A 的 id 皆 0 筆，A 的列存活） |
| 2 | 只有密文上伺服器；label 不自動塞版本名／email | **PASS**（一個 carry-over，見 §4） | `src/lib/backup-client.ts:120-140`（顯式挑 `data/theme/name`，不 spread version，`previous`／`origin` 不上傳）；`EncryptedBackup.tsx:138`（label = 使用者輸入或 `Backup {date}`，不是版本名）；`EncryptedBackup.tsx:374`＋`en.ts:956`（明寫名稱不加密）；`worker/index.ts:809-826`（只讀 `ciphertext/iv/salt/name`，其他欄位忽略）；列表 SQL 只回 metadata：`cvDocuments.ts:141` |
| 3 | 上限在伺服器端生效、舊 PUT 也繞不過 | **PASS** | `cvDocuments.ts:180-190`（份數與合計在同一句 SQL 的 `WHERE`，`id <> ?2` 讓替換第 10 份合法）；`worker/index.ts:522-581`（寫不進去才回讀挑 409 vs 413，輸掉競態重試一次）；`backupLimits.ts:13,29,30`；舊 PUT 走同一個 `checkBackupPayload`：`worker/index.ts:808`（在 `ready` 分支之前）；`checkBackupPayload` 的 413 訊息與前端同一句：`backupLimits.ts:61-70` |
| 4 | 舊相容層、不蓋別人的列、已刪不復活、回滾合理 | **PASS** | 舊 GET/PUT/DELETE：`worker/index.ts:767-882`；鏡射只寫自己 `ON CONFLICT(user_id)`：`:604-616`；舊 DELETE 只刪 legacy＋同時刪 `cv_backups`：`:871-882`；新 DELETE 刪 legacy 時一併刪舊列：`:1005-1013`；遷移後的舊列被新資料追上時會自動回同步：`cvDocuments.ts:217-248`＋`worker/index.ts:461-500` |
| 5 | legacy 遷移冪等、半途失敗不留兩邊不一致、`migrated_at` 語意 | **PASS** | `worker/index.ts:475-495`：`batch()` 單一交易（插入＋標記同時成立或同時不成立）、`ON CONFLICT DO UPDATE ... WHERE excluded.updated_at > cv_documents.updated_at`（第一次＝`DO NOTHING` 效果，重跑不會兩份）；標記用 `updated_at` 樂觀鎖 `:492-494`；失敗只回 `failed`、不寫任何東西，下次重試（`:498`）；`migrated_at` = 該列最後一次成功搬到 `cv_documents` 的時間（`0002:33`）；`test:d1` 連跑兩次仍 1 列 |
| 6 | 帳號刪除兩表都清、失敗 fail closed | **PASS**（正式站實跑未由我重現，見 §4） | `worker/index.ts:78-109`：兩表都刪後**回讀 COUNT**，非 0 就 throw；表不存在才跳過（`:87`）；`APIError` 讓刪帳號中止：`:120-126`；掛在 `beforeDelete` 與 `databaseHooks.user.delete.before` 兩處：`:200-203`、`:205-215` |
| 7 | 輸入驗證：id／label／base64／body 先擋再讀／不插 HTML | **PASS**（原本 FAIL，已修） | id：`cvDocuments.ts:27-35`；label 120 字截斷：`:42-49`；base64/iv/salt 白名單與長度：`backupLimits.ts:47-98`；**body 先擋再讀**：`src/lib/requestBody.ts`＋`worker/index.ts:794,943`（我補的，見 §3）；沒有 `dangerouslySetInnerHTML` 新增（全 repo 只有既有的 `inlineEditing.tsx`，本分支未動），列表與錯誤訊息都走 React 轉義：`EncryptedBackup.tsx:262,443` |
| 8 | UI：只顯示 metadata、下載解密 JSON、刪除有確認、空狀態／非自動同步、30 份上限 | **PASS** | `EncryptedBackup.tsx:258-318`（名稱／時間／大小；`size` 來自 `length(ciphertext)`，回應本身不含密文）；下載＝解密後 JSON：`backup-client.ts:257-271`；刪除用 Radix Dialog 並寫出檔名：`EncryptedBackup.tsx:460-497`；空狀態：`:242-254`；「這台裝置自動／雲端手動不同步」：`:226`＋`en.ts:944`；雲端還原 30 份：`backup-client.ts:231-239`＋`EncryptedBackup.tsx:163,276`；訪客併入：`storageMigration.ts:76-84`；份數列：`VersionManagerDialog.tsx:223-232`＋`en.ts:894`（`{count} drafts — new ones stop at {limit}`） |
| 9 | 回滾真的能回到可用狀態、寫在 handoff | **PASS** | `migrations/0002_cv_documents.sql:51-62`（down SQL＋先 export 的順序）；`.handoff/t4-cloud-documents.md` §10（Worker rollback → 表可留 → 要倒回舊表時的 SQL → D1 Time Travel）；我實跑過三步 down（§1 最後兩列） |

---

## 3. 我在分支上補的兩個修正

### 3.1 `body` 沒有先擋再讀（原第 7 項 FAIL）

審查前兩條 PUT（`/api/cv`、`/api/cv/:id`）都是直接 `await request.json()`：大小限制在**解析之後**才跑，所以 100 MB 的 body 會先被完整緩衝再 `JSON.parse`（Workers 記憶體 128 MB），而且 `/api/cv/*` 不在 better-auth 的 rate limit 內。這是「已登入使用者可以打掛自己的 Worker」的可用性問題，不是資料外洩。

- 新增 `src/lib/requestBody.ts`：先看 `Content-Length`（超過就不讀 stream），否則逐段讀、超過上限就 `cancel()`，最後才 `JSON.parse`；非物件 JSON（`null`／陣列／數字）一律當 invalid（順手修掉舊碼 `body=null` 會 TypeError → 500）。
- 新常數 `MAX_BACKUP_REQUEST_BYTES = 1.2 MB + 64 KB`、`requestTooLargeMessage()` 在 `backupLimits.ts`（:32-53），語句與既有 1.2 MB 建議一致。
- 兩條 PUT 都改走它：`worker/index.ts:794-804`、`:943-953`；409/413 的 code 與狀態碼維持不變。
- 測試：`tests/unit/request-body.spec.ts` 6 條（含「宣告長度過大時不碰 stream」與邊界剛好等於上限）。

### 3.2 回滾窗口內舊 Worker 寫的資料會被舊的 legacy 蓋住（第 4／9 項的補強）

原遷移只認 `migrated_at IS NULL`。若 T4 上線後回滾，舊 Worker 只寫 `cv_backups`；再升回 T4 時，`cv_documents` 的 legacy 比較舊卻優先被讀，回滾期間那次儲存等於「看不見」（資料還在 `cv_backups`，但 UI 不顯示）。

- `cvDocuments.ts:217-248`：新增 `SQL_LEGACY_NEEDS_SYNC`（`migrated_at IS NULL` **或** 舊列比新表新）與 `SQL_UPSERT_LEGACY_DOCUMENT`（`DO UPDATE ... WHERE excluded.updated_at > cv_documents.updated_at`，`name` 用 `COALESCE` 不蓋成 NULL）。
- 復活防護：`cv_documents` 沒有 legacy 列時用 `COALESCE(..., 9223372036854775807)` 讓條件必假——已刪的備份不會被殘留的舊列拉回來。
- 測試：`tests/support/d1-isolation.mjs` 新增 7 項（同時間戳不再搬、舊列較新會搬、`created_at` 保留、不重複、已刪不復活）。

---

## 4. 風險與未驗證

1. **遷移後的 label 可能含舊草稿名**：T4 之前 `saveEncryptedBackup` 送的是 `version.name`，那列搬進 `cv_documents` 時 `name` 照抄（`worker/index.ts:487`）。這不是新暴露（舊表本來就明文存），但「label 一定是使用者自填」對**舊資料**不成立；新上傳一律預設 `Backup {date}`。要不要在 `0003` 清掉舊 label，需業主決定。
2. **單份 1.2 MB 只在 Worker 檢查，SQL 沒有**：任何繞過 API 直接寫 DB 的路徑（目前沒有）可以塞更大。要不要在 SQL 加 `length(?3) <= ?11` 是縱深防禦選項，我沒改以免動到已驗證的 statement。
3. **帳號刪除沒有由我重跑**：`purgeUserBackups` 依賴 `cloudflare:workers` 的 `env`，無法在 Playwright 直接呼叫；自報的 `wrangler dev` `delete-user → 0/0` 我沒有重現，只逐行核對 + 讀回 COUNT 的 fail-closed 邏輯。
4. **真跨帳號（兩個真 Google 帳號）仍未驗**：local test session 已證明 SQL/路由層，正式站要等第二個測試帳號。
5. **`SUM(length(ciphertext))` 每次 PUT 掃最多 8 MB**：目前規模可接受。
6. **`/api/cv/:id` PUT 到別人正在用的 id**：會在自己帳號下建同 id 的新文件（複合主鍵的預期行為），不洩漏對方是否存在。
7. **舊表清理**：`cv_backups` 只加 `migrated_at`，正式清理留 `0003`（D10）。在那之前兩張表都要 purge（已做）。

---

## 5. 合併與部署

- 合併：`git merge --no-ff feat/t4-cloud-documents` → master 合併點見 `git log -1`；push `origin master`。
- **待部署**：正式 D1 `0002` migration 與 Worker 上線需業主核准（`--remote` 我沒跑）。順序：
  1. `wrangler d1 export cv-builder-auth --remote --output <備份>.sql`
  2. 記下現行 Worker version id（`wrangler deployments list`）
  3. `wrangler d1 migrations apply cv-builder-auth --remote`
  4. `wrangler deploy`
  5. 兩個真帳號跑 A/B（A 建 id → B GET/DELETE 皆 404）
- 回滾：
  1. `wrangler rollback <上一個 version id>`（程式先退，SQL 不用動：表只增不改，舊程式只讀 `cv_backups`）
  2. 表可留；要清才跑 `0002` 檔尾三步（先 export）
  3. 回滾窗口內的舊資料會在新版本下次請求時自動回同步（§3.2）
