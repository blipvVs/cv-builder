# CSP：強制政策、Report-Only 與違規聚合

最後更新：2026-12-01（v0.4.8，AdSense 上線：政策依路徑分兩套；見 §10）

這一頁說明 `public/_headers` 裡那條 CSP 為什麼長這樣、Report-Only 收什麼、
刻意不收什麼，以及一週後怎麼判斷能不能把報告模式收掉。

> 單一來源：`public/_headers`。`tests/support/csp-server.mjs` 在跑 E2E 時直接
> 讀這一條當真正的 response header，沒有第二份手抄政策。

## 1. 強制政策（逐項）

```
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:;
font-src 'self' data:;
connect-src 'self';
worker-src 'self' blob:;
frame-src 'self' blob: data: about:;
object-src 'none';
base-uri 'none';
frame-ancestors 'none';
form-action 'self'
```

| 指令 | 值 | 為什麼 |
| --- | --- | --- |
| `default-src` | `'self'` | 沒列到的資源一律只准同源，避免新功能默默引入外部網域。 |
| `script-src` | `'self' https://static.cloudflareinsights.com` | 沒有任何 inline script；主題初始化腳本已外置成 `/theme-init.js`（見 §2）。Cloudflare Web Analytics（RUM）由邊緣注入，腳本來自 `static.cloudflareinsights.com`，業主要求保留，所以放行這個來源。沒有 `'unsafe-eval'`：`zod` 以 `jitless` 關掉 `new Function` 探測（見 §3）。challenge-platform 的 inline bootstrap 不放行（見 §9）。 |
| `style-src` | `'self' 'unsafe-inline'` | React／Tiptap／Radix 會寫 inline `style` 屬性與動態樣式。`'unsafe-inline'` 只放寬樣式，不放寬 script；XSS 要執行 JavaScript 仍被 `script-src 'self'` 擋住。 |
| `img-src` | `'self' data: blob:` | 照片以 data URL 存在 IndexedDB；`html2canvas-pro` 與列印預覽會產生 blob 圖片。不允許 `https:`，匯入的外部圖片網址不會被載入。 |
| `font-src` | `'self' data:` | 所有字型（含 Noto Sans/Serif TC）由 `@fontsource` 打包進 `dist/assets`，沒有 CDN。 |
| `connect-src` | `'self' https://cloudflareinsights.com` | 前端只呼叫同源 `/api/*`（登入、違規報告），加上 Cloudflare RUM 的 beacon 端點（`cloudflareinsights.com`）。沒有任何其他 analytics 或第三方端點；CV 內容永不外送。 |
| `worker-src` | `'self' blob:` | pdf.js 的 worker 由打包後的同源檔案載入，備援路徑會用 blob worker；service worker `/sw.js` 也走這條。 |
| `frame-src` | `'self' blob: data: about:` | 列印與 PDF 匯出用同源／blob iframe；`about:` 是空白 iframe 的預設值。 |
| `object-src` | `'none'` | 不用 `<object>`／`<embed>`。 |
| `base-uri` | `'none'` | 防止注入 `<base>` 改寫所有相對路徑。 |
| `frame-ancestors` | `'none'` | 禁止被嵌入（與 `X-Frame-Options: DENY` 重複，防禦縱深）。 |
| `form-action` | `'self'` | 表單只能送回自己。 |

## 2. 為什麼沒有 inline script

`index.html` 只剩兩個 `<script>`：外部的 `/theme-init.js` 與 Vite 的 module
entry。主題腳本在 head 同步執行，先讀 `localStorage`（`cvbuilder.ui.v1`）再
決定 `html.dark`，避免第一次繪製閃白；它不需要 inline，所以
`script-src 'self'` 就夠。**launch-plan §6.2 那條「CSP 衝突：inline theme
script」的警告已解決**，不需要 hash 或 `'unsafe-inline'`。

## 3. 為什麼沒有 `'unsafe-eval'`

`zod` 預設會用 `new Function('')` 探測能不能走 JIT 錯誤格式化。拋出的例外會被
接住、功能不受影響，但瀏覽器仍會發一個 `securitypolicyviolation`，把真正的
回歸淹掉。`src/lib/zod-config.ts` 在建立任何 schema 之前呼叫
`z.config({ jitless: true })`，zod 改走解譯路徑，頁面從頭到尾不碰 eval。

E2E 的 CSP 測試守著這件事：若有人把 `jitless` 拿掉，`/app` 會立刻出現
`directive=script-src blockedURI=eval` 而失敗。

## 4. Report-Only（一週觀察窗）

`public/_headers` 另有一條 `Content-Security-Policy-Report-Only`，內容與強制
政策逐字相同，只多了 `report-uri /api/csp-report`。**強制那一條不動。**

選擇 `report-uri` 而不是 `report-to`：

- `report-uri` 在 Chromium、Firefox、Safari 都直接支援，瀏覽器送
  `application/csp-report`，body 是 `{ "csp-report": {...} }`（Chromium 新版本
  也可能用 Reporting API 陣列，端點兩種都收）。
- `report-to` 需要額外一個 `Report-To`（或 `Reporting-Endpoints`）標頭與
  group 名稱，而 Cloudflare Pages 的 `_headers` 對多標頭／JSON 值的支援要多驗
  一次；為了同一個目的多一層設定，現階段不值得。
- 之後若需要批次與重試，再升級 `report-to`，端點解析已經同時支援兩種格式。

端點行為（`worker/index.ts`）：

- 解析與隱私縮減在 `src/lib/cspReport.ts`（無框架依賴、Worker 以相對路徑
  import），由 `tests/unit/csp-report.spec.ts` 直接驅動——「path／query／
  `data:` 內容永不進 D1」是測出來的，不是只寫在文件裡。`worker/index.ts`
  只留需要 `Request` 的 stream 讀取。
- `POST /api/csp-report` **一律 204**，包含非 JSON、超過上限、缺表、D1 寫入
  失敗；報告管道壞掉不會變成使用者看到的錯誤。
- body 上限 8 KB，用 stream 讀，超過就丟，不會整包讀進記憶體。
- 只做聚合，不存原始報告。

## 5. 收什麼、刻意不收什麼

D1 表 `csp_reports`（migration：`migrations/0001_csp_reports.sql`）：

| 欄位 | 內容 |
| --- | --- |
| `directive` | `effective-directive`（沒有才用 `violated-directive`），只接受 `^[a-z][a-z0-9-]{0,63}$`，否則記 `unknown`。 |
| `blocked_origin` | 只留 `scheme://host`。`data:`、`blob:`、`inline`、`eval`、`self`、`none` 只留關鍵字。 |
| `count` | 同一組 `(directive, blocked_origin)` 的次數。 |
| `first_seen` / `last_seen` | Unix ms。 |

**刻意不讀、不存**：`blocked-uri` 的 path／query／fragment（query 可能帶 CV
內容或 token）、`data:`／`blob:` 的內容（照片可能就是 data URL）、
`script-sample`（可能含頁面文字）、`document-uri`、`referrer`、`source-file`、
`line-number`、IP、User-Agent、cookie。表格只有上面五欄，沒有可以塞原始資料的
地方。

隱私立場：這張表只用來回答「哪一條 directive 擋到哪個來源幾次」。任何需要
逐字內容才查得出來的問題，改用本機 E2E 重現（見 §7），不靠線上報告。

## 6. 一週後怎麼看

先確認 `/api/*` 在正式網域有路由到 Worker（`wrangler.toml` 的 `routes`
註解）；否則 `report-uri` 會落到 Pages 靜態 404，表會是空的。

```bash
npx wrangler d1 execute cv-builder-auth --remote --command \
  "SELECT directive, blocked_origin, count, first_seen, last_seen
   FROM csp_reports ORDER BY count DESC, directive"
```

判讀：

1. `count = 0` 或只有 `directive=img-src blocked_origin=data:` 這類**預期內**
   的條目 → 可把 Report-Only 拿掉（或保留成永久監測，成本只是一張小表）。
2. 出現 `script-src`、`connect-src`、`font-src` 的新來源 → 先找出來源與程式
   路徑。**不要**用 `'unsafe-inline'`／`'unsafe-eval'` 或萬用字元蓋掉；修程式
   或把該來源改成同源打包。
3. 出現 `frame-src`／`worker-src` 的 blob 變體很多 → 檢查是不是同一條流程
   每次產生新 blob URL（會讓聚合列變多），必要時在程式端收斂。

### 什麼情況才把 Report-Only 的東西併進強制政策

- 只有在「強制政策本身要新增合法來源」時才改強制那一條；Report-Only 不是
  自動升級機制。
- 修改流程：先改 `public/_headers` 的兩條（保持逐字相同）、跑
  `npx playwright test tests/security/csp.spec.ts` 確認零違規、再看一週報告。
- 任何為了「讓報告變少」而放寬 `script-src` 的提案一律駁回；隱私與 XSS 防線
  優先於方便。

## 7. 本機重跑

```bash
npm run build
npx playwright test tests/security/csp.spec.ts
```

Playwright 會另起一個 server（`tests/support/csp-server.mjs`），把
`public/_headers` 的強制 CSP 當真實 header 送出，涵蓋：首頁與主題切換、
`/app` 建新履歷與八個模板、列印面（CJK）、JSON 匯入／匯出、加密備份的
加解密、大量 CJK 字型子集、service worker 註冊。每一步都斷言
`securitypolicyviolation` 為 0；失敗訊息會帶 `directive`、`blockedURI`、
`sourceFile`。

## 8. 已知限制

- 正式的 `report-uri` 依賴 `/api/*` 同源路由到這個 Worker；純 Pages 靜態部署
  收不到報告（`public/_headers` 仍然有效，只是沒有聚合表）。
- `_headers` 只在 Cloudflare Pages 生效；`vite preview` 不會送 CSP，所以
  CSP 回歸一定要跑上面那條測試，不能只看 preview。
- 報告模式只覆蓋「瀏覽器實際執行到的路徑」；沒人走到的功能不會出現在表裡，
  仍要靠 E2E 補。

## 9. Cloudflare RUM 與 challenge-platform（v0.4，2026-11-27）

業主 2026-11-27 定案：**保留 Cloudflare Web Analytics 注入**（安全監控理由），
也不要再把它當成測試失敗。這代表政策必須合法放行它的兩個來源：

| 注入 | 來源 | 處理 |
| --- | --- | --- |
| RUM script（`/cdn-cgi/.../beacon.min.js` 由邊緣改寫） | `https://static.cloudflareinsights.com` | `script-src` 放行 |
| RUM beacon（`POST /cdn-cgi/rum`） | `https://cloudflareinsights.com` | `connect-src` 放行 |
| challenge-platform bootstrap（inline `<script>`） | 邊緣注入的 inline script | **不放行**（見下） |

### 為什麼不放 `'unsafe-inline'`

Cloudflare 的 Bot Fight／Managed Challenge 會在 HTML 裡注入一段 inline
script（`window.__CF$cv$params` 之類）。要讓它執行，唯一辦法是
`script-src 'unsafe-inline'`（或 nonce／hash，但內容由邊緣動態產生，我們拿不到
穩定的 hash）。這件事的代價是**整個站的 XSS 防線被拆掉**：任何一處 HTML 注入
都能直接執行 script，而這個產品處理的是使用者貼上的自由文字（匯入的 PDF／
DOCX 內文）。RUM 的統計 beacon 與 challenge 的統計欄位都不影響 challenge
本身是否通過，只影響它的遙測；用 `'unsafe-inline'` 換這段遙測不划算。

因此的取捨：

- challenge 的**外部** script（同源 `/cdn-cgi/challenge-platform/...js`）由
  `'self'` 正常放行，challenge 流程本身可用。
- inline bootstrap 會被擋，console 可能出現一筆 `script-src` 違規；那是
  Cloudflare 的遙測，不是本站功能回歸。
- 若未來真的需要 challenge 的完整遙測，正確做法是請 Cloudflare 提供可預測的
  script hash 再加進 `script-src`，而不是開 `'unsafe-inline'`。

### 測試怎麼處理

- `tests/support/console-guard.ts` 把 `cloudflareinsights.com`、
  `static.cloudflareinsights.com`、`/cdn-cgi/challenge-platform/` 的 console
  error／pageerror 視為外部噪音，不算本站回歸。
- `tests/security/csp.spec.ts` 的零違規斷言會過濾 `isCloudflareInjected()`
  的項目（本機 preview 不會出現，正式站掃描才會）。過濾只針對這三個來源，
  其他任何 `script-src`／`connect-src` 違規仍然失敗。
- 這條政策**不是**放寬 `'unsafe-inline'` 或 `'unsafe-eval'`；第 6 節「不為了
  讓報告變少而放寬 script-src」的規則仍然有效，這次是業主明示要保留的單一
  合法來源。

## 10. 兩套政策：站台（含 AdSense）與編輯器（嚴格版）

2026-12-01，業主決定用 Google AdSense 撐住免費服務。AdSense 要求
`adsbygoogle.js` 出現在**每個**頁面的 HTML 裡（它抓的是伺服器回應的原始碼，
動態注入會被判「找不到程式碼」）。所以 `index.html` 的 `<head>` 一律有那段
script，包含 `/app`。

這和「你的 CV 不離開瀏覽器」直接衝突：廣告程式會讀頁面 DOM 決定主題，而
`/app` 的 DOM 就是履歷全文。解法是把廣告**請求**擋在瀏覽器層，不是把 script
從 HTML 拿掉：

| 路徑 | 政策 | AdSense |
| --- | --- | --- |
| `/app`、`/app/*`、`/editor`、`/editor/*` | 原本的嚴格版，一字未改 | 被封鎖，**0 請求** |
| 其餘（`/`、`/privacy`、`/terms`、`/contact`、`/support`、`/login`） | 放行 AdSense 最小集合 | 載入 |

`public/_headers` 的寫法有三個必要細節：

1. **順序**：`/*` 在前、`/app*` 在後。Cloudflare 會把兩條規則都匹配到的同名
   header **用逗號合併**；兩條 CSP 合併等於交集（最嚴的生效），那樣廣告在首頁
   也會被擋掉。
2. **`! Header`**：`/app*` 先 `! Content-Security-Policy` 把寬鬆版拿掉，再設
   嚴格版。`!` 只刪「前面規則已加上的」header，所以不能把 `/app*` 放在前面。
3. **`/app*` 的 splat 可匹配空字串**，所以 `/app` 本身也吃到嚴格版。
4. **`/editor*` 要再寫一份**：`isEditorPath`（`src/lib/accessGate.ts`）把
   `/editor` 當第二個別名，畫的是同一個編輯器和同一份 CV。`_headers` 一個規則
   只能有一個 pattern，所以嚴格版那兩行要原樣重貼一次；漏了它，別名會落回
   `/*` 的寬鬆政策，廣告程式就在履歷上方執行。

放行的來源是 AdSense 官方清單的最小集合，`script-src` 仍然沒有
`'unsafe-inline'`／`'unsafe-eval'`。`style-src`、`object-src`、`base-uri`、
`frame-ancestors`、`form-action` 完全沒動。

### 代價與測試怎麼處理

- `/app` 每次載入會有**一筆** `script-src` 違規（`pagead2.googlesyndication.com`）
  和一句 console error。那是刻意的，`tests/security/csp.spec.ts` 只過濾這一個
  來源，其他任何違規仍然失敗；`tests/security/adsense.spec.ts` 用「0 筆外連」
  驗證編輯器真的沒有送請求。
- 行銷／法律頁的廣告請求在測試裡由 `stubAdNetwork`（`tests/support/console-guard.ts`）
  以惰性 stub 回應：CI 不依賴 Google 可達，也不會把頁面網址送給廣告網路。
- `tests/support/csp-server.mjs` 直接解析 `public/_headers`，照檔案順序實作
  「合併／`!` 刪除」，並在啟動時斷言 `/app*` 與 `/editor*` 的每個別名都不含
  AdSense、`/` 含 AdSense；規則寫反了會在跑第一條測試前就失敗。

### 部署後要實測

`_headers` 的合併與 `!` 語意是 Cloudflare 文件寫的行為，但**正式站一定要用
`curl -sI` 分別抓 `/`、`/app`、`/editor` 三條確認**（任務單 §3）。若 `/app` 拿到的是寬鬆版，
改成在 Worker 對 `/app*`、`/editor*` 覆寫 CSP，並把兩者加進 `run_worker_first`。
