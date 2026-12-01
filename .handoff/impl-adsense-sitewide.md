# 實作回報：AdSense 全站載入（方案 A）— v0.4.8

日期：2026-12-01｜分支：`feat/adsense-sitewide`（基底 `master` 105cb29）
任務單：`.handoff/task-adsense-sitewide.md` §1

## 做了什麼

1. `index.html`：`<head>` 加上 Google 的 AdSense snippet（`async`、`crossorigin="anonymous"`），
   每一頁（含 `/app` 的 HTML 外殼）都有，AdSense 審核看得到。
2. `public/ads.txt`：`google.com, pub-7950600836091508, DIRECT, f08c47fec0942fa0`。
3. `public/_headers`：CSP 依路徑分兩套。
   - `/*`＝站台政策，放行 AdSense 所需來源；`/app*`＝原本的嚴格政策，一字未改。
   - 用 Cloudflare 的 `! Header` detach 語意（兩條規則都匹配時，同名 header 會被
     **逗號合併**，合併兩條 CSP 等於交集，會把首頁廣告也擋掉）。所以 `/*` 先寫、
     `/app*` 後寫並先 detach。
   - 兩套的 Report-Only 同步。
4. `src/components/ads/AdSlot.tsx`：`<ins class="adsbygoogle">` ＋ mount 後 push；
   `window.adsbygoogle` 不存在時（開發機、廣告封鎖、`/app`）靜默跳過，不拋錯。
   放入 `LandingPage`（hero 下方、`#features` 前 1 個）與 `LegalPage`（內文後 1 個）。
5. 測試基礎設施：
   - `tests/support/csp-server.mjs` 改為解析 `_headers` 全部規則、照檔案順序實作
     「合併／`!` 刪除」，依路徑送不同 CSP；啟動時斷言 `/app` 不含 AdSense、`/` 含。
   - `tests/support/console-guard.ts`：新增 `stubAdNetwork()`，用惰性 stub 回應廣告
     網路（CI 不依賴 Google 可達、不把頁面網址送出去）；`/app` 被 CSP 擋下時那一筆
     console error 列為預期。
   - `tests/security/csp.spec.ts`：首頁步驟加驗「HTML 有 loader、CSP 放行、
     AdSlot 有 push」；`/app` 只過濾那筆刻意的 AdSense 違規。
6. `docs/CSP.md` §10：分兩套政策的理由、`!` 語意、代價與部署後必驗項目。

## 驗證（本機）

| 指令 | 結果 |
| --- | --- |
| `npm run typecheck` | exit 0 |
| `npm run build` | exit 0（只有既有的 chunk size 警告） |
| `npx playwright test tests/security/csp.spec.ts`（chromium＋webkit） | 14 passed |
| `npx playwright test tests/smoke/routes.spec.ts --project=chromium` | 18 passed |
| `npx playwright test tests/e2e/offline-sw.spec.ts --project=chromium` | 1 passed |

CSP 分流實測（本機 `csp-server`，即 `_headers` 解析結果）：

- `curl -sI /app` → 嚴格版（無 `pagead2`）
- `curl -sI /` → 站台版（含 `pagead2.googlesyndication.com`）
- `/app/settings` → 嚴格版

真廣告載入實測（chromium、無 stub、真連 Google）：載入器正常執行、
`googleads.g.doubleclick.net` 廣告 iframe 出現 3 個、`<ins>` 高度 280px。
過程中抓到一個**任務單清單沒列到**的必要來源，已補進站台政策：
`https://*.adtrafficquality.google`（`ep2` 的 `sodar2.js` 是 `script-src`，
`ep1` 的 `/getconfig/sodar` 是 XHR），並把 `img-src`／`connect-src` 的
`*.googlesyndication.com`、`*.doubleclick.net` 補成萬用子網域。

## 已知限制／風險

1. `data-ad-slot` 目前是佔位 `0000000000`（程式內有 TODO）。業主在 AdSense 後台
   建好回應式廣告單元後要換掉，否則不會有真實收益。
2. `/app` 每次載入會有**一筆** `script-src` CSP 違規與一句 console error（廣告
   載入器被擋）。這是方案 A 的既定代價；`/app` 對 Google 仍是 0 請求。
3. Report-Only 政策現在也放行 AdSense 來源；若 Google 之後要更多來源，會先在
   報告表看到再決定，不會默默放寬。
4. Google 對「純工具站內容不足」的退件風險仍在（任務單已載明）。
5. `/app*` 的 detach 是否照文件生效**只能部署後實測**（本機用的是同一份規則的
   解析器）。若 preview 的 `/app` 拿到寬鬆版，改用 Worker 覆寫，並把 `/app*`
   加進 `run_worker_first`。

## 留給 @測試上線

- `curl -sI https://<preview>/app | grep -i content-security` 必須是嚴格版；
  `/` 必須含 `pagead2.googlesyndication.com`；兩者 `script-src` 都不得有
  `'unsafe-inline'`。
- 新增 `tests/security/adsense.spec.ts`：`/app` 對
  `pagead2.googlesyndication.com`／`doubleclick.net`／`googlesyndication.com`
  **0 請求**（含被 CSP 擋下前的請求）；`/`、`/terms`、`/privacy` 的 HTML 有
  `adsbygoogle.js?client=ca-pub-7950600836091508`；`/ads.txt` 200 且內容正確。
  注意：`attachConsoleGuard()` 會自動 stub 廣告網路；要驗真實請求，
  請先掛自己的 `page.route` 或不使用 guard（`stubAdNetwork` 可單獨呼叫）。
- 全量 chromium＋webkit。
