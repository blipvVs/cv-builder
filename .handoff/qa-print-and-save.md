# 工單：v0.4.2 列印鈕 — 測試、合併與上線

業主需求：桌機要同時看得到「列印」和「一鍵下載 PDF」。
分支 `feat/print-and-save-pdf`，目前 head `513ad1b`（`8b9a822` 實作 → `90ce8e5` 組長審查修正 → `513ad1b` 看板）。基線 `master 8a27061`。

## 已驗（組長，2026-11-27）
- `npm run typecheck`／`npm run typecheck:worker`／`npm run build` 全 exit 0。
- 實測（built dist + Chromium，en／ja／zh-TW）：1440、1400、1399、1280、1200、1100、1025 → `.topbar` `scrollWidth === clientWidth`，`[data-testid="download-pdf"]` 右緣完整可見；`[data-testid="print-pdf"]` 在 ≥1025 可見且有文字，1024／768 只剩下載鈕，360 是下載鈕＋⋯。
- 1280 點 `print-pdf` → `window.print` 1 次；360 開 ⋯ → 點「列印／另存為 PDF」→ `window.print` 1 次。
- `npx playwright test tests/smoke/routes.spec.ts --project=chromium` → 17 passed。

## 要你做的事
1. **補 case**（新檔 `tests/e2e/v04-2/print-visible.spec.ts` 或既有 spec 內新增）：
   - 1440／1280：`download-pdf` 與 `print-pdf` 同時 visible，`header.scrollWidth === header.clientWidth`，`download-pdf` 的 `boundingBox().x + width <= viewport.width`。
   - 點 `print-pdf` → `window.print` 恰 1 次（`addInitScript` 覆寫）。
   - 360：`print-pdf` hidden、⋯ 可見、選單內有列印項。
   - 加一條 1200 寬的回歸（本次修正的重點：加鈕後不能切到「下載 PDF」）。
2. **跑全量**：`npm run build` 後 chromium 全量＋`V03_E2E=1`；WebKit 至少跑新的這幾條。有失敗照舊回報，不要改斷言來遷就。
3. **合併**：fast-forward／merge 進 `master`（不要 force push），保持 `8b9a822` 的 commit 訊息。
4. **部署＋複驗**：照 v0.4.1 的流程（Pages＋Worker），回報 worker version id、首頁 `index-*.js`、回滾點；正式站 live 實查：`/app` 200、`print-pdf` 與 `download-pdf` 同時存在、header 無水平溢出、CSP header 不變（不得新增任何連線）。

## 已知未解（master 既有，別順手改）
- 640px 寬 header 溢出約 50px。
- ≤1024 桌機沒有 top bar 列印鈕（print 靠 preview 工具列與 ⌘P；⋯ 選單是手機專用）。
若你要動這兩項，先回報組長，另開 `fix/header-narrow`。
