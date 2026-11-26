# 工單 fix/v03-defects（v0.3.1 修復包）

專案：/Users/genshi/Documents/_Self/ai-workspace/CV-editor
Base：`master` = `2c94fe3`（已合併 fix/backup-download）
分支：`fix/v03-defects`，三個 bug 各一顆 commit，最後加一顆 P3 小修
不 push master、不部署、不碰 `.env`／`.dev.vars`、不加任何 `/api/cv*` 或上傳。

## BUG-1（P1）5 MB JSON 匯入讓 renderer crash

現況（組長實查）：
- `src/components/preview/PreviewPane.tsx:446` 用 `Array.from({ length: pages })`，**每頁完整渲染一次 `DocumentRenderer`**。
- `pages` 由 `ceil(contentHeight / pageHeight)` 得出，沒有上限 → 5 MB 內容可能算出上千頁，等於上千份完整 DOM → Target crashed。
- 同檔 `:47` `const pageLimit = PAGE_LIMIT` 寫死常數，沒有讀 `theme.pageLimit`（目前值同為 3，但應改讀 theme 以免日後不一致）。

要做：
1. 預覽 sheet 數**鉗在 pageLimit**（最多 3 張）。超出的內容不再產生第 4 張以後的 sheet，改用既有 `preview.outside` / `preview.overMany` 文案顯示超頁提示。
2. 用一次量測的 `contentHeight` 判斷是否超頁，不要靠渲染更多 sheet 才知道。
3. `PrintDocument` 的列印分頁邏輯不要動；列印仍由瀏覽器自然分頁。
4. `pageLimit` 改讀 `theme.pageLimit`，保留 fallback 3。

驗收（附數字）：
- QA 的 5 MB fixture 匯入完整結束、無 `Target crashed`（用測試端同一份 fixture；找不到就跟 @測試上線 要路徑，不要自己生一份小的）。
- 預覽 1 張 sheet ⇔ `page.pdf()` 1 頁。
- 12 段內容：預覽 2 張 ⇔ PDF 2 頁。
- 內容超過 3 頁時：正好 3 張 sheet ＋ 超頁提示，DOM 節點數不隨內容長度爆增（附 `document.querySelectorAll('.page-sheet').length`）。

## BUG-2（P1）訪客草稿登入後沒有「帶進帳號／下載」

現況（組長實查）：
- `src/components/app/LocalDraftsClaim.tsx` 元件還在，但 `ee7eae3` 之後**沒有任何地方 render 它**（基線 `15395ff` 在 `EditorAccessGate.tsx:437` 有）。
- `src/lib/storageMigration.ts` 的 `claimableGuestDrafts()` 與 `adoptScopeIntoUser()` 都還在，可直接用。

要做：
1. 在 `EditorAccessGate` 的「伺服器說是別的帳號（guest → user）」分支，寫 session hint 與 reload **之前**：若 `claimableGuestDrafts().count > 0`，先 render `<LocalDraftsClaim email userId count />`，不要直接 reload。
2. 已是同一帳號、或 guest 沒有任何草稿 → 行為不變，直接進編輯器。
3. 不得造成 reload 迴圈：使用者選完（bring 或 download）才寫 hint 並 replace('/app')，沿用元件現有流程。

驗收：
- 訪客建 1 份 → Google 登入 → 出現選擇框；「帶進帳號」後該份出現在帳號工作區且可編輯；「下載」得到備份檔；兩條路都不留訪客副本。
- 訪客沒有草稿 → 登入直接進編輯器，無多餘對話框。
- 連續登入登出兩次不迴圈。

## BUG-3（P2）選了非預設模板仍渲染 Executive

現況（組長實查）：`src/store/useResumeStore.ts:640` 的 blank 分支 `theme: { ...DEFAULT_THEME }`，把 `options.template` 丟掉；只有 sample 分支有套。兩個入口（`VersionManagerDialog.tsx:131`、`ImportDialog.tsx:252`）都已經傳 `{ template }`。

要做：blank 分支改成 `{ ...DEFAULT_THEME, pageLimit: 3, template: options?.template ?? DEFAULT_THEME.template }`；匯入走 blank 的路徑也要吃到同一份 template。

驗收：8 個版型逐一選 → 建立後 `DocumentRenderer` 的模板 class／`data-template` 與所選一致（附實際值），版面不是 Executive。

## P3（同一分支，最後一顆 commit）

1. 訪客 `0 / 1` 不該顯示 near-limit 提示。規則：`count > 0 && count >= limit - 1` 才顯示（limit 1 時只有 `1 / 1` 顯示，limit 5 時 `4 / 5` 起顯示）。
2. `/login` 未登入狀態加一個低調連結「不用帳號，直接編輯」→ `/app`（沿用現有 i18n key，缺就補 5 語系、key 數保持一致）。

## 回報格式

每顆 commit：hash、改了哪些檔、一句話說明。
驗證：`npm run typecheck`、`npm run typecheck:worker`、`npm run build` 的 exit code；`V03_E2E=1 npx playwright test tests/e2e/v03 --project=chromium` 的 passed/failed；BUG-1 的 5 MB 實測結果與三個頁數數字。
不要改 `tests/e2e/v03/`（@測試上線 的地盤）。
