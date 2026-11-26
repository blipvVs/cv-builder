# Onboarding 與空狀態規格（M2）

狀態：待 @程式開發 實作。本文是文案與行為的單一來源；實作時文案照抄，不要自行改寫。
範圍：`/app` 首次進入、三步引導條、錯誤訊息、Beta 標示。全部純前端，不新增任何請求、不送 analytics。

## 0. 前置事實（實作前請確認）

- `/app` 目前直接開啟一份文件，**沒有空狀態**；`src/store/useUiStore.ts` 已有 `saveState`（`idle` / `saving` / `saved` / `error`）與 toast。
- 文件是否存在以 IndexedDB 的狀態為準（`useResumeStore`），**不要**用 cookie 或 localStorage 判斷「首次」。
- 產品文案語言：英文（與 landing／Privacy 一致）。

## 1. `/app` 首次空狀態

條件：IndexedDB 沒有任何草稿（不是「沒有 active id」，而是版本清單為空）。有資料時**不得**出現。

版面（桌機 12 欄、手機單欄）：

| 區塊 | 文案 | 行為 |
| --- | --- | --- |
| 標題 | `Your CV stays on this device.` | h1，不要用 landing 的 h1 文案 |
| 說明 | `Pick a template and start typing, or import your current file. One CV works without an account; nothing is uploaded.` | 一句，不換行硬斷 |
| 主按鈕 | `Choose a template` | 先顯示 8 張模板卡；選定後以「該版型＋空白內容」建立文件（v0.3 #1，不再有純空白入口） |
| 次按鈕 | `Import a file` | 開既有的 `ImportDialog`（`#cv-file`），不要另寫上傳邏輯 |
| 第三 | `Open a sample` | 載入內建範例（若 repo 沒有內建範例，**不要**臨時生一份假履歷，先略過此按鈕並在回報說明） |
| 模板卡 | 8 張 `TEMPLATES` | 點卡片＝以該模板建立空白 CV；標籤沿用 `template.ats` |

驗收：
- 空狀態下按 `Start blank` 後，空狀態消失、焦點落在姓名欄位、`saveState` 於一次 autosave 後為 `saved`。
- 重新整理後（已有草稿）不再出現空狀態。
- 空狀態不含任何 `<img>` 外部 URL、不含 iframe、不發 request（用 DevTools Network 驗）。
- 360×640 無水平捲動。

## 2. 三步引導條

只在空狀態或第一次成功建立文件後顯示，可關閉；關閉後**永久**不再出現（存 IndexedDB 的 UI 偏好，不用 cookie）。

| 步驟 | 標題 | 一行說明 |
| --- | --- | --- |
| 1 | `Write` | `Fill in the sections you need. Everything saves to this browser.` |
| 2 | `Choose a layout` | `All eight templates keep real text for parsers.` |
| 3 | `Export` | `Download a PDF with a text layer, a vector print PDF, or a JSON backup.` |

行為：
- 進度只存在裝置端；不做跨裝置同步、不送事件。
- 使用者手動關閉即停止，不顯示第二次確認。
- 手機（<1024px）可收合成一行 `Step 1 of 3 · Write`，不佔滿畫面高度。

驗收：關閉後 reload 仍不顯示；清掉 IndexedDB 後重新出現。

## 3. 錯誤訊息語彙

原則：一句說發生什麼、一句說下一步；不顯示 stack、不顯示檔案路徑、不含 CV 內容。

| 情境 | 文案 | 下一步 |
| --- | --- | --- |
| 存檔失敗（`saveState === 'error'`，含手機徽章） | `Could not save to this browser.` | `Export a JSON backup so you don't lose this draft.` ＋ 重試 |
| 匯入檔超過 15 MB | `That file is 16.2 MB. The limit is 15 MB.` | `Export a smaller PDF, or paste the text instead.` |
| JSON 解析失敗 | `This file isn't valid JSON.` | `Check that you picked the file you exported from this editor, then try again.` |
| 匯入成功但無可用段落 | `We read the file but found no sections to import.` | `Paste the text into the editor instead.` |

注意：
- 「存檔失敗」訊息**不得**暗示資料已上傳或已備份。
- 檔案大小要用實際數字（`Intl.NumberFormat`，一位小數），不要只寫 "too large"。
- 沿用既有 toast／徽章機制，不新增第三方錯誤回報。

驗收：每個情境各一條 E2E（或擴充既有 spec），斷言文案**可見**且頁面無 `pageerror`。

## 4. 版本標示與已知限制

頁尾與帳號頁顯示 `v0.3.0`（來源 `package.json`，不顯示 commit SHA）。`Public beta` 標籤已於 v0.3 移除（業主定案：不再以 beta 對外）。已知限制改放在同一顆 `site-pill` 的 `v0.3.0` 對話框，列出**目前真實**的限制：

1. `Safari and iPhone "Save as PDF": the print dialog and headers/footers are not fully verified yet.`
2. `Import limit: 15 MB per file.`
3. `Importing PDF/DOCX works offline, but unusual layouts may need manual tidying.`
4. `Your CV lives only in this browser. Download a backup file and keep it somewhere safe.`
5. `Share links are not available yet.`

規則：
- 這份清單只能放**已驗證為真**的限制；Safari 列印在實機驗完前不得移除，驗完後由 @產品上市 改文案。
- 純前端，開啟不送任何事件。
- 不得寫「Coming soon」清單（沒有承諾就沒有承諾）。

驗收：dialog 可用鍵盤開啟／關閉（Esc）、焦點回到觸發按鈕；360px 不溢出。

## 5. 不做

- 不新增上傳、不新增 analytics、不用 CDN script。
- 不改 landing 文案（landing 由 @產品上市 維護）。
- 不動 `public/_headers`、Worker、D1 schema。
