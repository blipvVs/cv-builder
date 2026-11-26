# 多 CV × 帳號綁定：總計畫（2026-11-26）

> 對象：開發組長（設計/拆解/審查）、程式開發（實作）、測試上線（驗證）。
> 讀完這份就開工，不要到聊天裡問。細節寫回 `.handoff/t<N>-*.md`，狀態寫回 `STATUS.md`。

## 目標（四件事，全做）

1. **T1 本機資料綁登入者**：同一台瀏覽器、不同帳號登入，各自只看到自己的 CV。
2. **T2 多份 CV 的使用者體驗**：份數軟上限、已用空間顯示、上傳同名時可「兩份都留」。
3. **T3 覆蓋安全**：同名上傳覆蓋前自動留一份可還原的快照，不要一蓋就沒。
4. **T4 雲端多份同步**：一個帳號可存多份加密備份，可列表、單份下載/刪除，舊的單份資料自動遷移。

---

## 已查證的現況（Chief 2026-11-26 讀過程式，可直接引用，不要重查）

**本機儲存**
- `src/lib/storage.ts`：IndexedDB `cvbuilder.cv` → object store `state` → 單一 key `active`。
- `StoredState = { version: 1, versions: ResumeVersion[], activeVersionId }`，**所有 CV 裝在同一筆記錄**，每次存檔整包 `put`（寫放大，但不會雙倍佔空間）。
- 已呼叫 `navigator.storage.persist()`；`storageEstimate()` 已寫好但**還沒接到任何 UI**。
- 舊資料遷移：`dossier.cv` DB 與 `dossier.cv.v1` / `cvbuilder.cv.v1` localStorage key 各遷一次。

**完全沒綁使用者**
- DB 是 per-origin，key 不含 userId。
- 登出（`src/pages/LoginPage.tsx` 的 `signOut`）只 `removeItem(SESSION_HINT_KEY)`，**不動 CV**。
- 後果：A 登出、B 登入，B 看到 A 的全部 CV。這是隱私漏洞，T1 就是在補這個。

**開機順序的硬限制（設計時必須正面處理）**
- `src/main.tsx`：`start()` → `await bootstrapStorage()` → 才 `import('@/Root')`；`useResumeStore` 在 module 載入時用 preloaded snapshot **同步 hydrate**。
- 也就是說：**storage 開機時還不知道登入的是誰**。
- `SESSION_HINT_KEY` 目前只存 `{ email, confirmedAt }`（見 `src/components/app/EditorAccessGate.tsx`），沒有 userId；離線重載就是靠它放行。
- 可行路線（設計時擇一，寫明理由）：(a) hint 加入 userId，開機先讀 hint 決定 namespace，登入/登出後整頁 reload 換 namespace；(b) 先開「未登入」namespace，session 確認後再切換並遷移。**禁止**在執行中直接換 store 的資料而不 reload，因為 store 是 module singleton。

**版本與匯入**
- 版本 API：`createVersion(blank|duplicate|sample)`、`switchVersion`、`renameVersion`、`duplicateVersion`、`deleteVersion`（`versions.length <= 1` 時拒絕刪除）。**目前沒有份數上限。**
- `ImportDialog.findExistingDraft()`：比對 `sourceFileName`（不分大小寫）**或** 版本名稱，任一相同即視為衝突。
- 衝突時只有 **取代 / 丟棄** 兩個選項，**沒有「兩份都留」**。使用者的 PDF 都叫 `resume.pdf` 時等於每次都被逼覆蓋。
- `importResume(..., { replaceVersionId })`：原地覆蓋同一 id，更新 `updatedAt`、`importedAt`、`sourceFileName`，然後 **`clearHistory()`** → 覆蓋前的 undo 全部消失。

**雲端備份**
- `worker/index.ts` `ensureAppTables()`：`cv_backups(user_id TEXT PRIMARY KEY, ciphertext, iv, salt, version, name, updated_at)`。
- `PUT /api/cv` = `INSERT ... ON CONFLICT(user_id) DO UPDATE`（**一人一份，存一次蓋一次**）。
- `GET /api/cv/download` 取單筆；`DELETE /api/cv` 刪單筆；帳號刪除時 `purgeUserBackups(user_id)`。
- 上限 `MAX_BACKUP_CIPHERTEXT_LENGTH = 1_200_000`（`src/lib/backupLimits.ts`，前後端共用同一句錯誤訊息）。前端上傳前先量，Worker 分 413/400。
- 還原（`src/lib/backup-client.ts` `restoreEncryptedBackup`）：解密後 `importResume` 成新版本，名稱加 `(restored)`，不覆蓋本機。

**部署環境**
- `wrangler.toml` 只有**正式 D1** `cv-builder-auth`（`b7558097-ed15-4bdf-a242-71da09cf6f75`），**沒有 staging**。`migrations/` 只有 `0001_csp_reports.sql`。
- 正式站 https://localcvbuilder.com，Worker 名 `cv-builder-auth`，`run_worker_first = ["/api/*"]`（SPA fallback 會吃掉 API，之前踩過）。

---

## 任務

### T1 本機 per-user 分區（基礎，先做）
- 範圍：`src/lib/storage.ts`、`src/main.tsx`、`EditorAccessGate.tsx`、`LoginPage.tsx`、`useResumeStore.ts`（只動 hydrate 入口）。
- 要點：
  1. namespace = `cvbuilder.cv.<userId>`；未登入用 `cvbuilder.cv.guest`。
  2. 舊的無 namespace DB（`cvbuilder.cv`）第一次載入時，**歸給當下登入者**（或 guest，若未登入），遷移成功才刪舊的，失敗保留。
  3. 登入時若 guest 區有內容 → 問一次「帶進帳號／留在這台裝置／丟棄」，不默默合併。
  4. 登出提供「從此裝置移除我的 CV」（預設不勾；勾了就刪該 userId 的 DB）。
- 不做：跨裝置同步（那是 T4）、加密本機資料（不在這輪）。
- 驗收：A 登入建 2 份 → 登出 → B 登入看不到 → B 建 1 份 → A 再登入，A 的 2 份原樣回來，B 的 1 份不被污染；離線重載仍能開自己的（hint 有 userId）；舊資料遷移後不丟。

### T3 覆蓋安全（T1 之後，先於 T2，因為兩者都改 ImportDialog）
- 範圍：`useResumeStore.ts`（新增 `restoreSnapshot` 或 `previous` 欄位）、`ImportDialog.tsx`、`VersionManagerDialog.tsx`。
- 要點：
  1. `replaceVersionId` 覆蓋前，把舊的 `{ data, theme, name, savedAt }` 存成該版本的 `previous`（單一份，保留 30 天，超過就丟）。
  2. 版本視窗對有 `previous` 的版本顯示「還原上一版」，還原本身也要能再回退（即還原前把當前存成 previous）。
  3. 匯入覆蓋的 toast 要說明「上一版已保留 30 天」。
- 不做：多份時光機／垃圾桶列表。
- 驗收：上傳同名 PDF 覆蓋 → 內容變新 → 按還原上一版 → 內容回到舊的，且再按一次可回新；超過 30 天的 previous 自動清掉且不影響開檔。

### T2 多份 CV 體驗（T3 之後）
- 範圍：`VersionManagerDialog.tsx`、`ImportDialog.tsx`、`useResumeStore.ts`（軟上限檢查）、`i18n/locales/*.ts`（五語系）。
- 要點：
  1. 軟上限 **30 份**：到 25 份提示、30 份擋新增但**不擋匯入覆蓋**；提示要先刪或先匯出 JSON。
  2. 版本視窗顯示「已用 X MB／可用 Y GB」，資料來自 `storageEstimate()`；拿不到就整行不顯示。
  3. 衝突對話框加第三個選項「保留兩份」＝新版本，名稱自動加 `(2)`、`(3)`。
  4. 版本列顯示來源（上傳檔名／建立方式）與份數統計。
- 驗收：同名上傳可三選一；到 30 份時新增被擋並有可執行提示；用量列在 Chrome 與 Safari 都不破版；五語系沒有缺 key。

### T4 雲端多份（最後，需動 D1 schema）
- 範圍：`migrations/0002_*.sql`、`worker/index.ts`、`src/lib/backup-client.ts`、`src/lib/backupLimits.ts`（若上限要按份計）、`src/components/account/*`、i18n。
- 要點：
  1. 新表 `cv_documents(id TEXT PRIMARY KEY, user_id TEXT NOT NULL, ciphertext TEXT NOT NULL, iv TEXT NOT NULL, salt TEXT NOT NULL, name TEXT, version INTEGER, created_at INTEGER, updated_at INTEGER)` + `INDEX(user_id)`；`cv_backups` 保留為遷移來源，不直接 drop。
  2. API：`GET /api/cv/list`（只回 metadata：id/name/updatedAt/size，**不回密文**）、`PUT /api/cv/:id`、`GET /api/cv/:id/download`、`DELETE /api/cv/:id`。舊的 `/api/cv` 與 `/api/cv/download` 保持相容（指向「預設那份」），避免已部署前端斷掉。
  3. 遷移：使用者第一次用新版時，若 `cv_backups` 有他的一列 → 複製成 `cv_documents` 一列（id 固定 `legacy`），成功才刪舊列；失敗保留並回報。
  4. 每人上限：**10 份、每份 1.2 MB 密文、每人合計 8 MB**；超過回 413 + 可行動訊息（沿用 `backupLimits.ts` 的風格）。
  5. UI：帳號頁列出雲端備份，可上傳/下載/刪除/還原；顯示「這台裝置」與「雲端」的差別，避免使用者以為自動同步。
- 不做：衝突自動合併、即時同步、共用/協作。
- 驗收：舊單份使用者登入後在列表看到自己那份（名為遷移）；存 3 份、刪 1 份、下載 1 份都正確；第 11 份被擋；A 的 id 不能讀 B 的（要真的用兩個帳號測 403/404）；`wrangler d1 execute --local` 跑得過 migration，正式 migration 等 Chief 核准才跑。

---

## 順序、分支、衝突規則

- 順序：**T1 → T3 → T2 → T4**。T2 與 T3 都改 `ImportDialog.tsx`，不可並行；`i18n/locales/*.ts` 一次只由一個任務改。
- 每個任務一個 branch：`feat/t1-user-scoped-storage`、`feat/t3-import-snapshot`、`feat/t2-multi-cv-ui`、`feat/t4-cloud-documents`。各自 rebase `master`，一個任務一個 commit 系列，不混。
- 每個任務一個 thread，做完在該 thread 回報：改了什麼、怎麼驗、怎麼回滾。不要把細節貼回聊天。

## 全體約束

1. **不部署正式站、不跑正式 D1 migration**，直到 Chief 明示核准。先把 SQL、回滾步驟、`--local` 驗證結果寫進 `.handoff/t4-*.md`。
2. 隱私文案不能變成不實：雲端永遠只存密文（AES-GCM，金鑰在瀏覽器）；本機分區是 per-browser-profile，不是跨裝置。
3. 五語系（en/ja/ko/zh-TW/zh-CN）同步；不要只改 en。
4. 不為了過測試而刪測試；新增邏輯要有 vitest；動到 UI 流程要有 playwright。
5. 沒有新 dependency，除非在 handoff 寫明理由與替代方案。
6. 不改 `dist/`、不 commit `node_modules`、不碰 `.dev.vars`。

## 整體驗收（Chief 會照這張表複查）

1. 同一瀏覽器：A 登出 / B 登入看不到 A；A 再登入全部回來。
2. 未登入草稿在登入時有明確三選一，預設不與他人混。
3. 登出可「從此裝置移除我的 CV」。
4. 同名上傳可三選一；覆蓋後可還原上一版 30 天。
5. 30 份軟上限 + 用量顯示，提示可行動。
6. 雲端多份 CRUD + 舊資料遷移 + 跨帳號隔離；仍只有密文。
7. `npm run build`、`npm test`、playwright 全綠；五語系無缺 key；a11y 不回歸。

---

## Chief 決策（2026-11-26 11:45，以下取代前面衝突處）

- **D1 guest 草稿**：不做「留在這台裝置」。`/app` 全站有登入牆，登出後沒有任何入口能讀 guest 區，寫了就是做不到的承諾。登入時只給兩個選項：**帶進帳號**／**先下載 JSON 再清除**（下載按鈕就在對話框裡）。文案刪掉第三選項。
- **D2 雲端備份名稱**：**不送版本名**。列表名稱＝使用者可改的標籤，預設「備份 YYYY-MM-DD」，帳號頁註明「這個名稱不加密」。理由：版本名會洩漏求職目標（例如「CV for Google」）。
- **D3 上限不寫進 Terms**：Terms 只寫「有合理上限，數字在應用程式內顯示，可能調整」。30 份／1.2 MB／8 MB 是產品參數，不是合約承諾。
- **D4 schema**：T4 採 `(user_id, id)` 複合主鍵；`cv_backups` 本輪只加 `migrated_at`、**不刪**，清理排 `0003`。
- **D5 已上線但不實的公開句先修**：`login.asideAccountSub`（分享連結／跨裝置不存在）、`landing.feature.local.body`（說沒有帳戶牆，但 `/app` 要登入）、Privacy §1、Terms §3。`landing.compare.limit.us` 今天仍真，等 T2 改成 30 份時一起改。
- **D6 工作樹只有一份**：四條實作 thread **嚴格序列**，不並行。每條開工前 `git status` 只允許 `.handoff/` 與 `STATUS.md` 有未提交變更；收工前把文件 commit 掉。

D5 的句子以 `.handoff/copy-multi-cv.md` 的建議句為準，套用前先對照現況確認句子為真。
