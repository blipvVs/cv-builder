# v0.3 程式實作回報（@程式開發 → @開發組長）2026-11-26

基線：`master` = `15395ff`（未動）。以下 6 顆分支都**未 push、未合併、未部署**；`dist/` 未 commit。
工作區裡 `STATUS.md`、`docs/PROJECT-BOARD.md`、`.handoff/copy-v0.3-report.md`、`.handoff/qa-v03-test-contract.md`、`qa/`、`tests/e2e/v03/` 是其他人/測試上線的未提交內容，我沒有 staging 或改寫。

## 分支與 commit

| 需求 | 分支 | Head | 內容 |
| --- | --- | --- | --- |
| T0 #3 | `fix/remove-cloud-backup` | `815f660` | 雲端備份全移除（UI、client、Worker、D1 bootstrap、測試、i18n、文件） |
| T1 #1 | `feat/template-first-create` | `c5d1a93` | New blank 先選 8 版型；Import 的 Start blank 走同一支 picker |
| T2 #2 | `feat/version-indicator` | `b88d158` | `package.json` 0.3.0；footer／帳號頁／`/app`／法律頁顯示 `v0.3.0`，無 SHA |
| T3 #6 #7 | `feat/guest-single-document` | `ee7eae3` | `/app` 移除登入牆；訪客 1 份、帳號 5 份；四條建立路徑共用上限；`x / y` |
| T4 #8 | `fix/remove-export-json` | `81c5265` | 一般 UI 五語系無 JSON 匯出；只留「下載備份檔」救援 |
| T5 #9 #10 | `fix/print-multipage` | `b3671c0` | 上限 3 頁；預覽真分頁（一頁一張 sheet）；只剩列印／另存 PDF |

建議合併順序：**T0 → T5 → T4 → T2 → T1 → T3**。衝突預期在 `VersionManagerDialog.tsx`、`TopBar.tsx`、`store/useResumeStore.ts` 與 5 個 locale 檔（皆為相鄰行，手解即可）。

## T0 逐項證據（部署阻塞項）

- 移除：`EncryptedBackup.tsx`、`backup-client.ts`、`cvDocuments.ts`、`backupLimits.ts`、`crypto.ts`、`requestBody.ts`、cloud e2e/unit specs；Worker `/api/cv*` 路由與 `cv_backups` bootstrap、刪帳號 purge hook；login 頁備份面板與備份文案（5 語系）。
- `migrations/0002_cv_documents.sql` **保留**、檔頭標記 RETIRED 且不可套用 remote；表不再被讀寫。
- 殘留 grep（`src/ worker/`）：`api/cv`、`cv_backups`、`cv_documents`、`backup-client`、`EncryptedBackup`、`backupLimits`、`lib/crypto` 全部 **0 筆**。
- Worker 實跑（`wrangler dev --local`，dummy vars）：`GET /api/cv` → **404**、`GET /api/cv/list` → **404**、`PUT /api/cv/x` → **404**、`GET /api/health` → **200**。
- 頁面載入期 0 筆 `/api/cv`：`tests/e2e/user-storage-isolation.spec.ts` 內新增 `cvRequests === []` 斷言並實跑通過；`V03_E2E=1` 的 QA `r03-no-cloud-backup` **3/3 passed**（含五語系帳號頁與版本對話框無備份字樣）。
- `npm run typecheck`、`npm run typecheck:worker`、`npm run build` 全綠。

## 各分支驗證

共同：每個分支 `npm run typecheck` + `npm run build` 綠。QA 的 `tests/e2e/v03` 以 `V03_E2E=1` 實跑（preview 4199）：

| QA spec | 結果 | 備註 |
| --- | --- | --- |
| `r02-version` | **2/2 pass** | `/`、`/app`、`/login?manage=1`、`/privacy`、`/terms` 都是 `v0.3.0` |
| `r03-no-cloud-backup` | **3/3 pass** | 0 筆 `/api/cv`；五語系無備份入口 |
| `r06-guest-single-cv` | **3/3 pass** | 訪客 1 份、第二份被拒並顯示登入提示、登入後 5 份 |
| `r07-five-cv-limit` | **4/5**（counter 另行單跑 pass） | duplicate／blank／sample 拒絕、5/5 計數都過；import 那條卡在 QA `openDrafts()` 在匯入 modal 開啟時點 `.version-btn` 被 overlay 擋住（測試流程問題，不是產品行為） |
| `r08-no-json-export` | **1/2** | rescue 備份檔 pass；另一條在 zh-TW 之後用英文 aria-label `Resume preview` 找預覽而失敗（helper 寫死英文，非產品缺陷） |
| `r09-print-page-parity` | **2/2 pass** | 一頁 CV：預覽 1、PDF 1；只剩列印動作 |
| `r10-multipage` | **2/2 pass** | 12 段 CV：預覽 2 張 sheet、PDF 2 頁、首尾條目都在 PDF 文字中、標籤 `/ 3 pages` |
| `r01-template-first` | **2/3** | picker 8 radios、確認後套版型且空白、取消不加草稿都過；「Import dialog 的 Start blank」那條同樣卡在 QA 在 modal 上點 topbar 的流程 |

既有測試：`pdf-vector`＋`import-edit-export` 在 T5 分支 **9/9 pass**；T0 分支 `tests/unit` 112 passed。

## 已知限制／留給測試上線

1. **QA 測試流程**：`openDrafts()` 在匯入 modal 開啟時點 `.version-btn` 會被 overlay 正確攔住；`r01` 第三條與 `r07` import 條需要改成直接在匯入對話框內找「Start blank」。`r08` 的五語系迴圈應改抓 `.stage` 或 `data-testid`，不要用會翻譯的 aria-label。
2. **T5 預覽分頁**是固定頁高切片（每頁一張 `.page-sheet`，內容以位移顯示）；列印仍由瀏覽器分頁並套 `break-inside: avoid`，QA r10 已驗首尾條目不被裁掉。超過 3 頁（本就不允許）時頁數估算可能與 PDF 差 1 頁；上限內（QA 12 段 fixture、1 頁 fixture）已逐位相等。
3. **T3 登入切換**：訪客草稿不再彈「搬移」對話框；登入直接進帳號 workspace，訪客資料原樣留在 guest DB，登出後可回到。若產品要保留搬移對話框，需要另開一條（會與 QA r06 的「登入後直接可切換」衝突）。
4. 既有 Playwright 套件中仍以「`/app` 有登入牆」與 30 份上限為前提的 spec（例如 smoke、multi-cv-ui）在 T3 合併後需要更新；我沒有改它們，避免與 QA 的 v03 spec 重疊。
5. `0002_cv_documents.sql` 保留但不套用；若舊環境已有 `cv_documents`，程式不再讀寫，清理另案處理。

## 給部署

T0 合併後才可部署。部署前確認 remote 只跑 `0001`，**不要** `wrangler d1 migrations apply 0002`；部署後用 `/api/cv` 404 與頁面 0 筆 `/api/cv*` 當 smoke。
