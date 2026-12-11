# Task A1 — 靜態預渲染（行銷／法務頁）

狀態：**完成，未 push、未部署**
分支：`feat/prerender-marketing`
commit：`6734af4` feat(build): prerender the public pages as complete HTML
　　　　`df42ccb` fix(routing): keep editor URLs on the editor shell
日期：2026-12-11
範圍：`/`、`/privacy`、`/terms`、`/contact`、`/support`；`/app`、`/editor`、`/login` 不動文案、不動 i18n 鍵值、不放寬 CSP。

---

## 1. 做法與理由

用 **build 後跑 `react-dom/server`**（`renderToString`），沒有引入 `vite-plugin-ssg`，也不用 puppeteer。

理由：
- `react-dom/server` 已經是專案依賴（react-dom 19），零新增依賴、零新工具鏈，符合「不引入新的大型依賴」。
- puppeteer 快照要起真瀏覽器、依賴字型與時序，CI 與本機容易不一致；SSR 是純函式，同一份碼輸出同一份 HTML。
- `vite-plugin-ssg` 會改變路由與 entry 的形狀，行銷頁現在是純 `switch (pathname)`，沒有 router 需要整合。

`npm run build` 現在是三段：

```
tsc -b
vite build                                   # client bundle + dist/index.html（SPA 殼）
vite build --ssr src/entry-server.tsx --outDir dist-ssr
node scripts/prerender.mjs                   # 把 renderToString 的結果寫進 dist/*.html
```

輸出檔（Cloudflare `auto-trailing-slash` 會把 `/privacy` 對到 `privacy.html`，200、不改網址）：

| URL | 檔案 | bytes |
| --- | --- | --- |
| `/` | `dist/index.html` | 55,226 |
| `/privacy` | `dist/privacy.html` | 17,971 |
| `/terms` | `dist/terms.html` | 14,052 |
| `/contact` | `dist/contact.html` | 12,722 |
| `/support` | `dist/support.html` | 12,900 |
| `/app`, `/login` | `dist/app.html`, `dist/login.html`（原封不動的 SPA 殼，含 boot screen） | 4,958 |

`src/entry-server.tsx` 只認得這五條路徑，editor 不會被 SSR。head（title／description／canonical／og:url／og:title／twitter:title）由 `src/lib/staticRoutes.ts` 產生，**同一支模組也是頁面 `useEffect` 的來源**，所以靜態 head 與執行期 head 不會漂移。

Hydration：`#root` 會帶 `data-prerendered="/privacy"`。`src/lib/prerender.ts` 只在「標記＝目前路徑、locale＝en、主題＝light」時 `hydrateRoot`，其餘（深連結被 SPA fallback 接走、非英文、深色偏好、editor）照舊 `createRoot`，不會有 hydration mismatch 噪音。實測 hydration 真的接手：在靜態 HTML 的 `<h1>` 節點上做標記，boot 後是同一個 DOM node（`/` 與 `/privacy` 都是 `sameNode: true`）。

路由／離線殼的配套（`df42ccb`）：
- `public/_redirects`：`/app/*`、`/editor`、`/editor/*` 以 200 重寫到 `/app`（editor 殼），深連結不再先閃行銷頁；網址列不變，`_headers` 仍依原始路徑套嚴格 CSP。
- `public/sw.js`：離線導覽在 editor 路徑回 `/app`（install 順便 precache `/app`），其餘回 `/index.html`。沒有這條，離線 `/app` 會拿到landing 文件並去要它沒快取到的 Lora 字型（`offline-sw` ⑨ 就是這樣抓到的）。

## 2. 檔案

新增
- `src/entry-server.tsx` — build-time 渲染器（五條路徑，強制 light theme）
- `src/lib/staticRoutes.ts` — 路徑清單＋title／description 單一來源
- `src/lib/prerender.ts` — 「這份文件能不能 hydrate」的判斷
- `scripts/prerender.mjs` — 注入 markup、寫 head、產出 `app.html`／`login.html`、大小與 `<h1>` 自檢
- `public/_redirects` — editor 路徑的 200 重寫

修改
- `package.json` — build 串上 SSR 與 prerender
- `src/main.tsx` — `hydrateRoot`／`createRoot` 分流
- `src/i18n/index.tsx` — `useLayoutEffect` 在 Node 的等價物（消掉 SSR 警告）
- `src/pages/LandingPage.tsx`、`LegalPage.tsx`、`SupportPage.tsx` — 改用 `staticTitle`／`staticDescription`（文案、鍵值不變）
- `public/sw.js` — 離線 fallback 分 editor／行銷

`public/_headers` **未改**：`/app*`、`/editor*` 的嚴格 CSP 原封不動，CSP 沒有放寬。

## 3. 驗收（實際輸出）

### 3.1 typecheck / build

```
npm run typecheck   → exit 0
npm run build       → exit 0
[prerender] /         dist/index.html      55226 bytes  h1=1
[prerender] /privacy  dist/privacy.html    17971 bytes  h1=1
[prerender] /terms    dist/terms.html      14052 bytes  h1=1
[prerender] /contact  dist/contact.html    12722 bytes  h1=1
[prerender] /support  dist/support.html    12900 bytes  h1=1
```

### 3.2 `curl`（`vite preview`，127.0.0.1:4173）

```
/         status=200 bytes=55226 h1=1
/privacy  status=200 bytes=17971 h1=1
/terms    status=200 bytes=14052 h1=1
/contact  status=200 bytes=12722 h1=1
/support  status=200 bytes=12900 h1=1
/app      status=200 bytes=4958  h1=0   ← SPA 殼（boot screen），不變
/login    status=200 bytes=4958  h1=0   ← SPA 殼，不變
```

首頁 HTML 內含 hero（`A CV that never leaves your browser.`）、features、FAQ 全文（含 `Is my CV uploaded` 等答案），不只是 meta。

### 3.3 生產形狀（`wrangler dev --local`，同一份 `wrangler.toml` 的 assets 設定）

```
/              200 55226  adsense-csp=2   ← 站台政策（script-src 有 pagead2）
/privacy       200 17971  adsense-csp=2
/terms         200 14052  adsense-csp=2
/contact       200 12722  adsense-csp=2
/support       200 12900  adsense-csp=2
/app           200 4958   adsense-csp=0   ← 嚴格 CSP，沒有 Google 來源
/app/doc/1     200 4958   adsense-csp=0   ← 深連結留在 editor 殼
/editor        200 4958   adsense-csp=0
/editor/doc/1  200 4958   adsense-csp=0
/login         200 4958   adsense-csp=2
/privacy.html  → 307 /privacy；/app.html → 307 /app（clean URL，不產生重複網址）
```

### 3.4 關閉 JS 的可讀性（Chromium, `javaScriptEnabled: false`）

```
/         h1: "A CV that never\nleaves your browser."   body 12,617 chars
/privacy  h1: "Privacy Policy"                          body  7,525 chars
```

### 3.5 測試

```
tests/security/adsense.spec.ts                    10/10 passed
tests/smoke/routes.spec.ts                        17/17 passed（chromium、webkit 各一輪）
tests/e2e/v04/copy.spec.ts                         8/8  passed
（與 adsense + smoke 合跑）                        35 passed
tests/security/csp.spec.ts + copy + language
  + not-found（chromium）                          22 passed
tests/unit/sw-cache.spec.ts + tests/e2e/offline-sw.spec.ts   10 passed
```

`adsense.spec` 的 10 條全綠（含 `/app`、`/app/doc/1`、`/editor`、`/editor/doc/1` 對 Google 0 請求，以及 `/`、`/terms`、`/privacy`、`/contact` 的 loader 放行與 `.adsbygoogle` push）。

## 4. 已知限制

1. 法務頁（privacy／terms／contact）**沒有自己的 meta description**：執行期它們從來沒設過，會沿用首頁描述；靜態 HTML 也照這個行為。要各自一句描述屬於內容任務，需新增 i18n 鍵，這輪不動。
2. 非英文讀者（或存了深色主題）不 hydrate：靜態 HTML 是英文＋light，JS boot 後（數百毫秒）才切成他的語言／主題。之前看到的是 boot screen，現在會先看到英文頁面。這是預渲染的固有限制，等 i18n 內容頁再處理。
3. 行銷頁仍會在 boot 時初始化 IndexedDB（原本的行為），hydration 發生在 storage bootstrap 之後。
4. `vite preview` 不讀 `public/_redirects`，所以本機跑 Playwright 時 `/app/doc/1` 會先拿到 landing 文件再由 React 換掉；生產形狀要用 `npx wrangler dev --local` 驗（上面 3.3）。`_redirects` 的 200 重寫是 Workers static assets 官方支援的 proxying。
5. 這輪**沒有**新增 About 頁或 10 篇指南，sitemap 仍是 5 條 URL。內容（任務 B）不做，AdSense 仍會判 low value；A 只是把「內容輸出」這件事修好。
6. 未 push、未部署；`dist/`、`dist-ssr/` 都是 gitignored，部署流程需照舊跑 `npm run build`（`wrangler deploy` 讀 `dist/`）。

## 5. 留給 @測試上線 的驗證點

1. 部署後 `curl -s https://localcvbuilder.com/ | wc -c` > 40000，且 `curl -s https://localcvbuilder.com/privacy | grep -c "<h1"` = 1。
2. 瀏覽器「檢視原始碼」看 `/privacy` 有 Privacy Policy 全文；停用 JS 後首頁與 `/privacy` 仍可讀完。
3. `/app/doc/<id>` 直接開（含硬重新整理）不會閃行銷頁，網址保留 doc id；DevTools Network 對 Google 0 請求。
4. 離線：載入 `/app` 一次後斷網重新整理，editor 仍開、console 無 ERR_FAILED 字型錯誤。
5. `wrangler dev --local` 下 `curl -I /app` 的 CSP 不含 `googlesyndication`，`curl -I /privacy` 含。
6. AdSense 重審前確認 `/about` 與 10 篇指南已上線、sitemap 已更新（任務 B）。

## 6. A1-fix：`/app`、`/login` 的靜態 head（2026-12-11）

問題：`dist/app.html`、`dist/login.html` 是 client build 殼的原封複製，head 仍帶 `<meta name="robots" content="index, follow">` 與指向首頁的 `<link rel="canonical" href="https://localcvbuilder.com/">`。執行期 `applyPageMeta({ noindex: true })` 會改掉，但 Googlebot 先讀靜態 head，會把 `/app`、`/app/doc/1`、`/login` 當成首頁的重複內容。

改法（`scripts/prerender.mjs`，只動寫出 app.html／login.html 的那一步）
1. 先把 `shell` 轉成 `appShell`：`<meta name="robots">` 就地換成 `content="noindex, follow"`，移除 `<link rel="canonical">`；其餘位元組不動。
2. 加一道 build 檢查：`appShell` 不含 `content="noindex, follow"`、或仍含 `rel="canonical"` 就讓 build 失敗，避免日後改了殼卻靜默回歸。
3. 五條行銷／法務頁的 head、`public/_headers`、`pageMeta.ts` 的執行期行為、app.html head 的 AdSense loader 全部未動。

驗收（實跑）
```
npm run typecheck                                              exit 0
npm run build                                                  exit 0
grep -c 'noindex, follow'  dist/app.html dist/login.html        app.html:1  login.html:1
grep -c 'rel="canonical"'  dist/app.html dist/login.html        app.html:0  login.html:0
grep -c 'index, follow'    dist/index.html dist/privacy.html    index.html:1  privacy.html:1
npx playwright test tests/security/adsense.spec.ts tests/smoke/routes.spec.ts --project=chromium
                                                               27 passed (41.6s)
```

`wrangler dev --local`（port 8792）：
```
GET /app/doc/1   4896 bytes  == dist/app.html（cmp 相同）；robots = noindex, follow；不含 landing hero；CSP 無 pagead2
GET /login       4896 bytes  robots = noindex, follow
GET /            55226 bytes robots = index, follow
GET /privacy     17971 bytes
```

**與派工單的預期差 62 bytes**：原本 `/app/doc/1` 是 4,958 bytes，現在 4,896。差的正是被移除的 `<link rel="canonical" href="https://localcvbuilder.com/">`（連同前面換行）。robots 標籤只是內容等長替換，不影響大小。除此之外位元組與舊殼一致（`cmp` 對 `dist/app.html` 完全相同）。

commit：`fix(seo): keep /app and /login out of the static index`
