# fix/preview — 打字未提交就滾走會掉字（QA r2 唯一紅項）

分支：feat/pdf-preview-confirm
狀態：修好、已驗、待 QA 全量複驗後 merge／deploy

## 根因
`useSheetWindow` 只依可見範圍決定哪些 sheet 掛 DocumentRenderer。sheet 被卸載時不會觸發 `blur`，`InlineEditProvider` 的 commit 沒跑，未提交的文字隨 DOM 一起消失（store 仍是舊值）。

## 修法（2 檔）
- `src/components/preview/useSheetWindow.ts`：回傳第三個值 `focused`（含 `document.activeElement` 的那張 sheet 索引，無則 -1）。在 update 內以 `closest('[data-page]')` 取得，並監聽 `focusin`／`focusout`（rAF 後重算，避開 focusout 早於 focusin 的順序）。
- `src/components/preview/PreviewPane.tsx`：`sheetMounted` 增加 `index === focusedSheet`。有焦點的 sheet 永遠掛著（一份文件 DOM 的成本），其餘仍維持視窗化。

## 驗證
- `typecheck` / `typecheck:worker` / `build` exit 0（dist 已重建，Playwright 跑的是 dist）。
- 自寫重現腳本（120 筆＝14 頁，chromium＋webkit）：捲到第 10 頁、點可見欄位打字不按 Enter → 捲回最上 → 該 sheet 仍 mounted（1）、捲回文字仍在（true）→ Enter 提交 → reload 後仍在（true）。
- `pdf-preview-window` + `pdf-preview` + `save-pdf` 於 chromium＋webkit 共 28 passed。
- `import-stress ⑧1` 5.07 MB：1 passed，import 5114 ms、frame after 14 ms、無 crash。
