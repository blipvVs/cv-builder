# CSP：強制政策、Report-Only 與違規聚合

最後更新：2026-11-24（M1 ③）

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
| `script-src` | `'self'` | 沒有任何 inline script；主題初始化腳本已外置成 `/theme-init.js`（見 §2）。沒有 `'unsafe-eval'`：`zod` 以 `jitless` 關掉 `new Function` 探測（見 §3）。 |
| `style-src` | `'self' 'unsafe-inline'` | React／Tiptap／Radix 會寫 inline `style` 屬性與動態樣式。`'unsafe-inline'` 只放寬樣式，不放寬 script；XSS 要執行 JavaScript 仍被 `script-src 'self'` 擋住。 |
| `img-src` | `'self' data: blob:` | 照片以 data URL 存在 IndexedDB；`html2canvas-pro` 與列印預覽會產生 blob 圖片。不允許 `https:`，匯入的外部圖片網址不會被載入。 |
| `font-src` | `'self' data:` | 所有字型（含 Noto Sans/Serif TC）由 `@fontsource` 打包進 `dist/assets`，沒有 CDN。 |
| `connect-src` | `'self'` | 前端只呼叫同源 `/api/*`（登入、加密備份、違規報告）。沒有任何 analytics 或第三方端點。 |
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
