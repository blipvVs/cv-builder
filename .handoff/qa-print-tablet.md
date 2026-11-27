# QA／上線紀錄：v0.4.2 追加輪 — 平板寬度（640–1024px）列印鈕

日期：2026-11-27　執行：@測試上線
分支：`fix/print-tablet`（基線 `master 338b1aa`，head `f2b9410` → QA 追加 `e030d91`）
專案：`/Users/genshi/Documents/_Self/ai-workspace/CV-editor`

## 結論

**可發布，已上線。** 640–1024px 現在與桌機一樣同時看得到「列印」（圖示）與「下載 PDF」（圖示），header 0 溢出；360 仍是「下載 PDF」＋⋯ 選單。

## 程式變更（唯讀審查）

| 檔案 | 變更 | 判定 |
| --- | --- | --- |
| `src/components/layout/TopBar.tsx` | 列印鈕 `hide-md`→`hide-sm`；label `hidden min-[1025px]:inline` | OK，只影響斷點與 label |
| `src/index.css` | `max-width:1024px` 內 `.pdf-label{display:none}` | OK，下載鈕有 `aria-label`／`title`，圖示化不掉可讀名稱 |
| `tests/e2e/v04/print-visible.spec.ts` | 斷點斷言改成 639 隱藏／640・768・1024 兩鈕可見且 0 溢出／1025 仍可見 | OK |

未動：匯出邏輯、後端、CSP、任何請求路徑、preview 工具列版面。

## 本輪我自己加的一顆（測試穩定性）

`tests/e2e/v04/helpers.ts`：WebKit 偶發在「Dismiss local storage notice」上被 `<html>` 攔截（banner 進場 transform 尚未落定）。第一次跑 webkit 時 3 條因此 17s timeout，隔離重跑 4/4 全過；hit-test 在靜止狀態完全正常（`elementFromPoint` 為按鈕本身），不是產品問題。改成 3 秒正常點擊、失敗才 forced click 收尾，斷言完全不變 → `e030d91`。

## 測試結果

| 項目 | 指令 | 結果 |
| --- | --- | --- |
| typecheck | `npm run typecheck` | exit 0 |
| worker typecheck | `npm run typecheck:worker` | exit 0 |
| build | `npm run build` | exit 0（6.05s） |
| chromium 全量 | `V03_E2E=1 npx playwright test --project=chromium` | **235 passed / 13 skipped / 0 failed**（5.0m） |
| WebKit 新 case | `npx playwright test tests/e2e/v04/print-visible.spec.ts --project=webkit` | **4 passed** |
| Chromium 新 case | 同上 `--project=chromium` | **4 passed** |

新 case 覆蓋：639 隱藏、640／768／1024 兩鈕可見＋`scrollWidth === clientWidth`＋下載鈕右緣 ≤ viewport、1025 仍可見、1440／1280／1200 不回歸、列印點擊 `window.print` 恰 1 次、360 走 ⋯ 選單。

## 合併與部署

- `master` fast-forward `338b1aa → e030d91`，已 push（無 force push）。
- `npx wrangler deploy` → **Worker version `9bf56b30-71b6-4dbf-ad3c-2d4fcfb22068`**（100%）。
- **回滾點：`62c4da41-0860-4eb0-ab59-6940e9a7c761`**
  `npx wrangler rollback --name cv-builder-auth 62c4da41`
- 入口 `index-BIk-z57e.js`；`print-pdf` 在 lazy 的 `App-EbQ2nqzh.js`（線上已含）。
- Bindings 與部署前相同：D1 `cv-builder-auth`、ASSETS、`BETTER_AUTH_URL`／`APP_URL`／`TRUSTED_ORIGINS`／`EMAIL_FROM`。

## 正式站實查（乾淨 context，`https://localcvbuilder.com`）

| 寬度 | 列印鈕 | 下載鈕 | header scroll/client | 下載鈕右緣 | print 呼叫 |
| --- | --- | --- | --- | --- | --- |
| 1440 | visible（文字） | visible | 1440 / 1440 | 1424 | — |
| 1025 | visible（文字） | visible | 1025 / 1025 | 1009 | — |
| 1024 | visible（圖示） | visible（圖示） | 1024 / 1024 | 1008 | — |
| 768 | visible（圖示） | visible（圖示） | 768 / 768 | 752 | — |
| 640 | visible（圖示） | visible（圖示） | 640 / 640 | 636.2 | **1** |
| 360 | hidden（走 ⋯ 選單） | visible | — | — | **1**（選單列印項） |

- 外部連線：只有 `localcvbuilder.com` 與既有的 `static.cloudflareinsights.com`（RUM），**無新增**。
- CSP（強制＋Report-Only）與上一版一字不差：`script-src 'self' https://static.cloudflareinsights.com; … connect-src 'self' https://cloudflareinsights.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`（Report-Only 另有 `report-uri /api/csp-report`）。
- `/`、`/assets/index-BIk-z57e.js` 200；`/api/health` 200；`POST /api/migrate` 403。

## 未驗／待辦

- iOS Safari／Android Chrome **實機**列印（含「另存 PDF」實際產出）：無實機，未驗。
- preview 工具列的印表機圖示在 640–1024 仍為 0 寬：**master 既有、本輪刻意未動**，另開一輪。
- ≤639 列印仍只走 ⋯ 選單（設計如此）。
- CI：已 push `master`，本機無 `gh`，runner 結果未確認。
