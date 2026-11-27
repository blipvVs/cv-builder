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

---

## QA 結果（2026-11-27 14:4x，測試上線）

- **新增** `tests/e2e/v04/print-visible.spec.ts`（4 cases）：1440／1280／1200 兩鈕可見、`header.scrollWidth === clientWidth`、下載鈕右緣 ≤ viewport；列印點擊 → `window.print` 恰 1 次；360 `print-pdf` 隱藏、⋯ 選單有列印項且觸發 1 次；1025 斷點（1024 只有下載、1025 兩顆且不切）。
- **typecheck／typecheck:worker／build**：全 exit 0。
- **chromium**：`V03_E2E=1 npx playwright test --project=chromium` → **235 passed / 13 skipped / 0 failed**（3.8m）。新 spec 4/4。
- **WebKit**：新 spec 4/4 passed。
- **合併**：`master` fast-forward `8a27061 → 5924f40`（未 force push）。
- **部署**：`npx wrangler deploy` → Worker `62c4da41-0860-4eb0-ab59-6940e9a7c761`；回滾點 `c23af304-dc9c-4d2f-b3ac-d8da5e356e72`。
- **正式站（乾淨 context）**：
  - `/`、`/app`、`/login` 200；`/api/health` ok；get-session 200；migrate 無 secret 403；csp-report 204。
  - 1440／1280／1200／1025：兩鈕可見、overflow 0、下載鈕右緣 1424／1264／1184／1009（皆 ≤ viewport）。
  - 1440 點列印 → `window.print` 1 次；360 `print-pdf` 隱藏、⋯ 選單列印項可見且觸發 1 次。
  - live `/assets/App-DIPT3GrR.js` 含 `print-pdf`；入口 `index-BlLtRZ9c.js` 不含（TopBar 在 lazy 的 App chunk，符合預期）。
  - CSP（強制＋Report-Only）與 v0.4.1 相同；外部請求只有既有的 `static.cloudflareinsights.com`（RUM），無新增連線。
- **未驗**：iOS Safari／Android Chrome 實機列印；640px 溢出與 ≤1024 無 top bar 列印鈕（master 既有，未動）。
