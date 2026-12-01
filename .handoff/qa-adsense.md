# QA：AdSense 分流（`tests/security/adsense.spec.ts`）

日期：2026-12-01
執行：@測試上線 寫的 spec，@開發組長 在 `feat/legal-adsense` 重跑
分支：`feat/legal-adsense`（含 `feat/adsense-sitewide` 全部）

## 這支 spec 驗什麼

刻意**不用** `attachConsoleGuard()`（它會 `stubAdNetwork()` 換掉廣告網路，就驗不到
真實請求）。跑的是 `tests/support/csp-server.mjs`，header 直接讀 `public/_headers`。

### 1. 編輯器：loader 在 HTML，但對 Google 0 請求（4 條）

`/app`、`/app/doc/1`、`/editor`、`/editor/doc/1`，每條四個斷言：

- 回傳的 HTML 含 `adsbygoogle.js?client=ca-pub-7950600836091508`（審核抓的是這個）。
- 對廣告網路（`googlesyndication`／`doubleclick`／`adtrafficquality`／
  `googletagservices`／`googleadservices`／`fundingchoicesmessages`／`www.google.com/ads|pagead`）
  **沒有任何一次請求真的送出去**——被 CSP 擋下的 `requestfailed` 記為 `csp`，
  仍算「沒送出」。
- `window.adsbygoogle` 是 `undefined`（廣告程式沒跑起來）。
- 擋下的理由必須是 CSP：`script-src` 違規且 blockedURI 是 `pagead2.googlesyndication.com`，
  恰好 1 筆。

實測輸出：四條都是 `0 送出，2 次嘗試全被 CSP 擋下（violation 1 筆）`。

### 2. 行銷與法律頁：放行且真的 push（4 條）

`/`、`/terms`、`/privacy`、`/contact`：200、`script-src` 放行 `pagead2` 且沒有
`'unsafe-inline'`、HTML 有 1 個 loader、`.adsbygoogle` 恰好 1 個且
`data-ad-client` 正確、`adsbygoogle` 佇列長度 > 0、沒有 CSP 違規
（`cloudflareinsights.com` 的邊緣注入忽略）。

### 3. Header 分流與 ads.txt（2 條）

- `/`、`/login`、`/support`、`/terms` 走站台政策；`/app`、`/app/`、`/app/doc/1`、
  `/editor`、`/editor/doc/1` 只有一條嚴格政策，且不含
  `googlesyndication|doubleclick|adtrafficquality|google.com`；兩邊都檢查
  `default-src` 只出現一次（防止 Cloudflare 逗號合併兩條政策）。
- `/ads.txt` 200 且內容為 `google.com, pub-7950600836091508, DIRECT, f08c47fec0942fa0`。

## 結果

| 指令 | 結果 |
| --- | --- |
| `npx playwright test tests/security/adsense.spec.ts --project=chromium` | 10 passed (16.4s) |
| `npx playwright test tests/security/adsense.spec.ts --project=webkit` | 10 passed (19.9s) |
| `npx playwright test tests/security/csp.spec.ts --project=chromium` | 14 passed |
| `npx playwright test tests/smoke/routes.spec.ts tests/e2e/v04/copy.spec.ts --project=chromium` | 25 passed |

`npm run typecheck` exit 0、`npm run build` 成功（在法務文案修正後重跑）。

## 沒做到的一條

`wrangler dev` 在本機起不來：

```
You installed workerd on another platform than the one you're currently using.
```

（`@cloudflare/workerd-darwin-arm64` 存在但載入失敗，Node v26.7.0。）
所以 **csp-server 的 `_headers` 語意仍是我們照文件實作的，不是 Cloudflare 本體**。
部署後必須對正式站實測，這條只能在上線那一步關：

```
curl -sI https://localcvbuilder.com/ | grep -i content-security-policy
curl -sI https://localcvbuilder.com/login | grep -i content-security-policy
curl -sI https://localcvbuilder.com/app | grep -i content-security-policy
curl -sI https://localcvbuilder.com/editor | grep -i content-security-policy
curl -s https://localcvbuilder.com/ads.txt
```

判準：`/` 與 `/login` 的 `script-src` 有 `pagead2`；`/app` 與 `/editor` 完全沒有
`google`；四條都只出現一次 `default-src`（沒有逗號合併）。
