# B2 實作：About ＋ 10 篇指南上站（預渲染）

狀態：**完成，未 push、未部署**
分支：`feat/prerender-marketing`（接續 A1／A1-fix）
作者：@程式開發｜內容：@產品上市｜審查：@開發組長（`.handoff/review-content-b1.md`）

## 1. 做了什麼

| 區塊 | 變更 |
| --- | --- |
| 路由 | `src/Root.tsx`：新增 `/about`、`/guides`、`/guides/<slug>`；未知 slug 落 `NotFoundPage`（`isGuideSlug` 白名單） |
| 單一來源 | `src/lib/guides.ts` 讀 `content/manifest.json`（route/title/description/h1/file），`CONTENT_PAGES` 與 `GUIDE_SLUGS` 在載入時對數；`staticRoutes.ts` 的 `STATIC_PATHS` 由 manifest 產生（12 條）＋原有 5 條 |
| 內容載入 | `import.meta.glob('../../content/**/*.html', { query: '?raw', eager: true })`，`dangerouslySetInnerHTML` 注入 `.legal-body`；零新依賴、無 md 套件 |
| 頁面 | `AboutPage`、`GuidesPage`、`GuidePage({slug})`：`SiteLayout` ＋ `.legal-page` / `.legal-page__inner`；片段自帶唯一 `<h1>`，元件不再輸出 h1；guide 頁尾固定「All guides」＋「Open the editor」，並掛 `<AdSlot />` |
| 預渲染 | `scripts/prerender.mjs` 輸出 `dist/about.html`、`dist/guides.html`、`dist/guides/<slug>.html`；head 的 title/description/og/twitter/canonical 由 manifest 寫入；新增 `dist/404.html` |
| sitemap | `public/sitemap.xml` 5 → **17** 條，`lastmod` 一律 `2026-12-11`，canonical 不帶尾斜線 |
| 入口 | footer Product 加「CV guides」、Trust 加「About」；首頁 FAQ 區塊後加「CV writing guides」；i18n 只加 `footer.guides`、`footer.about`、`landing.faq.guidesLink` 三個鍵（五語系） |
| CSS | `.legal-body` 補 `h3 / ol / table / blockquote / code / kbd / p.meta` 與 guide 頁尾樣式；首頁 FAQ 連結樣式。既有頁面樣式未改 |
| 未動 | `content/*.html` 片段、`public/_headers`、`pageMeta.ts` 的執行期行為、`public/sw.js`、`/app`、`/editor`、`/login` 的 HTML 與 CSP |

### 1.1 一個需要組長複核的部署設定

`wrangler.toml`：`not_found_handling` 由 `single-page-application` 改為 `404-page`。
原因：SPA fallback 會讓 `/guides/does-not-exist` 以 200 回傳「首頁」的預渲染 HTML（`index, follow`＋首頁 canonical），Googlebot 會把它當重複內容；`_redirects` 無法表達 404（只支援 200/3xx），也不能用 `/guides/*` splat（會蓋掉真實的指南檔）。改後：
- `/guides/nope` → `dist/404.html`，**404**、`noindex, follow`、無 canonical（已用 wrangler dev 實測）。
- `/app/*`、`/editor/*`、`/login` 不受影響：`_redirects` 先行 200 rewrite，`/app/doc/1` 仍 4,896 bytes。
- 副作用：任何未知路徑從「200 首頁」變成真正的 404（原本就是 M4 想要的形狀）。

若不接受這個設定變更，替代方案只有保留 soft-404（`/guides/nope` 首頁內容、200），與本輪驗收互斥，需組長裁決。

## 2. 驗收數字（本機實跑）

`npm run typecheck` → exit 0；`npm run build` → exit 0。

### 2.1 預渲染輸出

| 路徑 | bytes | h1 | description 長度 | canonical |
| --- | --- | --- | --- | --- |
| `/` | 55,309 | 1 | — | `/` |
| `/about` | 16,060 | 1 | 160 | `/about` |
| `/guides` | 12,148 | 1 | 153 | `/guides` |
| `/guides/ats-cv-format` | 16,936 | 1 | 154 | 自身 |
| `/guides/cv-length` | 16,764 | 1 | 154 | 自身 |
| `/guides/work-experience-bullets` | 16,699 | 1 | 153 | 自身 |
| `/guides/cv-summary-examples` | 16,652 | 1 | 151 | 自身 |
| `/guides/cv-for-career-change` | 16,452 | 1 | 155 | 自身 |
| `/guides/fresh-graduate-cv` | 16,518 | 1 | 160 | 自身 |
| `/guides/templates` | 16,538 | 1 | 139 | 自身 |
| `/guides/tailor-cv-to-job` | 16,571 | 1 | 154 | 自身 |
| `/guides/cv-mistakes` | 16,602 | 1 | 158 | 自身 |
| `/guides/local-vs-cloud-cv-builder` | 16,144 | 1 | 158 | 自身 |
| `dist/404.html` | 11,406 | 1 | — | 無，`noindex, follow` |

- 首頁 55,309 ≥ 55,226（+83 bytes：兩個 footer 連結＋FAQ 連結一行）。
- 關 JS 後 body 文字（去標籤）：`/about` 962 words、指南 988–1,157 words（皆 >800；`/guides` 索引 337，依驗收排除）。
- 12 頁 robots 皆 `index, follow`；`app.html`／`login.html` 各 4,896 bytes、`noindex, follow`、無 canonical（A1-fix 未回歸）。
- 三條 description 為 160（上限內）；manifest 未改，組長先前修剪的 151–155 保持原樣。

### 2.2 Playwright（chromium）

`npx playwright test tests/security/adsense.spec.ts tests/smoke/routes.spec.ts --project=chromium`
→ **41 passed**（adsense 10、routes 31；routes 內含 12 條新 URL、未知 slug noindex、`/guides` canonical 兩條新測試）。
第一次全跑時 `editor access gate › online, the server outranks a stale hint` 曾失敗一次，單獨重跑與之後全跑皆綠——是既有的時序 flake（斷言 `expect` 與非同步 hint 清理競速），與本輪改動無關；已記在此供測試上線留意。

### 2.3 `npx wrangler dev --local`（port 8788，assets 真實形狀）

| 請求 | 結果 |
| --- | --- |
| `/about` | 200、16,060 bytes、h1=1、canonical `/about` |
| `/guides` | 200、12,148 bytes、h1=1、canonical `/guides` |
| `/guides/ats-cv-format` | 200、16,936 bytes、h1=1、canonical 自身 |
| `/guides/nope` | **404**、`dist/404.html`、`noindex, follow`、無 canonical |
| `/app/doc/1` | 200、4,896 bytes、`cmp` 與 `dist/app.html` 相同、robots `noindex, follow` |
| CSP `/guides`、`/guides/<slug>` | 含 `pagead2.googlesyndication.com`（`/*` 政策） |
| CSP `/app/doc/1` | `pagead2` 出現 0 次（`/app*` 嚴格政策） |

`public/_redirects` 未新增規則：`/guides` 與 `/guides/<slug>` 都有真實 HTML，assets 的 auto-trailing-slash 直接命中；加 splat 反而會蓋掉指南。

## 3. 已知限制

- **未部署**：正式站 curl 與 AdSense 重審要等部署後（照舊等業主同意）。
- 指南內容為英文，五語系 UI 下只有這 12 頁是英文（業主定的英文優先）；footer／FAQ 連結標籤有翻譯。
- `/guides` 索引只有 337 字，是 17 條裡最薄的一頁（review 已提過，這輪不膨脹）。
- `public/sw.js` 未改：離線導覽在非 editor 路徑一律回 `/index.html`（行銷殼），不會回 `/app`；`/guides` 離線會先載入首頁殼再由 React 以內建片段渲染，符合「不得回 /app 殼」，但離線首次載入仍會有短暫的 landing 閃爍。要更乾淨需改 sw 的 navigation 快取策略，屬另一輪。

## 4. 給測試上線的驗證點

1. `npm run build` 後 `dist/404.html` 存在；`dist/guides/*.html` 共 10 個。
2. `npx playwright test tests/security/adsense.spec.ts tests/smoke/routes.spec.ts --project=chromium` 41 passed。
3. 部署後：`curl -s https://localcvbuilder.com/guides/ats-cv-format | grep -c "<h1"` = 1；`curl -sI https://localcvbuilder.com/guides/nope` = 404 且 HTML 內 `noindex`。
4. 部署後 `curl -sI .../app/doc/1` 的 CSP 不含 `pagead2`；`_redirects` 的 rewrite 生效（200、4,896 bytes）。
5. Google Rich Results／Search Console 重新抓取 `/about`、`/guides`、10 篇指南，確認 canonical 與 title 無重複。

## 5. 變更檔清單（33 files, +1692 / −34）

內容（來自 @產品上市，未改一字）：`content/about.html`、`content/manifest.json`、`content/guides/*.html`（11 檔）。

程式與設定：
```
public/sitemap.xml                  | 17 條
scripts/prerender.mjs               | 404.html、nested 輸出、og/twitter description、大小守門
src/Root.tsx                        | 三種新路由
src/entry-server.tsx                | pageFor 三種 case、renderNotFoundPage、staticNotFoundHead
src/lib/guides.ts                   | 新增：manifest 讀取、slug 白名單、?raw 片段
src/lib/staticRoutes.ts             | 17 條 STATIC_PATHS、title/description 讀 manifest
src/pages/AboutPage.tsx             | 新增
src/pages/GuidesPage.tsx            | 新增
src/pages/GuidePage.tsx             | 新增
src/pages/LandingPage.tsx           | FAQ 下方指南連結
src/components/marketing/SiteShell.tsx | footer 兩個連結
src/i18n/locales/{en,ja,ko,zh-CN,zh-TW}.ts | 各 3 個鍵
src/index.css                       | 長文元素與 guide 頁尾樣式
tests/smoke/routes.spec.ts          | 12 條 URL、2 條 metadata、sitemap 17 條
tsconfig.app.json                   | resolveJsonModule
wrangler.toml                       | not_found_handling = 404-page（見 §1.1）
```
