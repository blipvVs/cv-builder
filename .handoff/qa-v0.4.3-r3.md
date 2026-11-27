# QA v0.4.3 rev2 — caret fix, merge, deploy

日期：2026-11-27 16:40–17:00 HKT（QA r3）
分支：`feat/pdf-preview-confirm` = `6d0bd66`（程式修正），測試 `0e72d4c`
合併：`master` = `7af433f`（--no-ff，保留 `368c157`、`397ccbe`、`6d0bd66`）
部署：Worker version `377030fa-530f-42db-a386-f8138fa76339`（100%）
回滾點：`57a49ab6-cfac-4998-8824-5512ba4f70c1`（2026-11-27 14:51 HKT，100%）
首頁 asset：`assets/index-DJTspxx9.js`（dist/index.html 與線上一致）
結論：**可發布，已上線。**

## 新增／更新的測試

- `tests/e2e/v04/pdf-preview-window.spec.ts` 新增「a sheet holding the caret stays mounted, then goes back to lazy」
  - 最後一頁聚焦、打字不按 Enter → 捲到最頂 → 該 sheet 仍掛載且含輸入文字
  - `blur()` 後 → 該 sheet 被回收（`count = 0`）
  - 捲回 → 重新掛載，文字已由 blur commit（仍在新文字）
  - 用 `focus()` 而非點擊：相鄰 page sheet 疊在 stage 上，pointer 會命中上層（與焦點行為無關）
- `tests/e2e/production/v043-live.spec.ts` 新增（LIVE_VERIFY=1 + PLAYWRIGHT_BASE_URL）
  - 正式站由對話框存真 PDF：`href=blob:`、`.pdf`、`%PDF-`、pdf-lib 頁數＝預覽頁數、文字層有姓名
  - 正式站預設 sample 按「縮小至符合」→ 頁數變 1、提示條消失

## 結果

| 項目 | 結果 |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm run typecheck:worker` | exit 0 |
| `npm run build` | exit 0（17.2s，dist 重 build 後才 deploy） |
| Chromium 全量 | **221 passed / 35 skipped / 0 failed**（4.0m；skip 為 `LIVE_VERIFY`、`V03_E2E` 等環境 gate） |
| Chromium `import-stress` ⑧1 | passed，5.07 MB、import 5097 ms、frame after 23 ms、無 crash |
| Chromium `r09`／`r10`（V03_E2E=1） | 4 passed（preview 1／dialog 1／pdf 1；preview 2／pdf 2） |
| WebKit `pdf-preview`／`pdf-preview-window`／`save-pdf`／`print-visible` | **19 passed** |
| 正式站 Chromium＋WebKit `v043-live` | **4 passed**（含實下載 PDF 與實按縮小至符合） |

## 上線後驗證

- `deployments status`：只有 `377030fa…` 100%，無進行中的部署。
- `GET https://localcvbuilder.com/` 與 `/app`：`assets/index-DJTspxx9.js`（＝本次 build）。
- CSP／CSP Report-Only 標頭仍由 `public/_headers` 生效，未變更。
- 正式站實下載：PDF 檔名 `.pdf`、`%PDF-` 開頭、頁數與對話框張數一致（2 頁）；WebKit 與 Chromium 各一次。
- 正式站「縮小至符合」：預設 sample 2 頁 → 1 頁，提示條 hidden。

## 未驗（需實機／憑證）

- Safari iOS 與 Chrome Android 實機下載（Playwright WebKit 桌面版已過，實機檔名／分享表單未驗）。
- 兩個真 Google 帳號的 A/B 隔離（需第二個帳號）。
- Cloudflare RUM 關閉（需 dashboard 權限，前一輪已回報）。

## 回滾

```
npx wrangler rollback 57a49ab6-cfac-4998-8824-5512ba4f70c1 --name cv-builder-auth -y
```

回滾只切 Worker＋靜態資產，不動 D1；本輪無 migration。
