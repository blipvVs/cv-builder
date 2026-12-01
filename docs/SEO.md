# SEO 與分享卡（M2）

狀態：規格已定稿，**卡在正式網域**。網域一到，照本文件一次套用；在此之前不改 `index.html` 的相對路徑。
現況：`index.html` 已有 title／description／OG／Twitter（相對路徑）、`public/og/cv-builder-og.png`（1200×630）、`robots.txt` 刻意不給 sitemap。

## 1. 唯一來源：`SITE_ORIGIN`

買定網域後，只在**一個**地方填值：

```ts
// src/lib/site.ts（新增；Worker 與前端都可 import）
export const SITE_ORIGIN = 'https://{{SITE_ORIGIN}}' // 例：https://cv-builder.app，結尾不加斜線
export const SITE_NAME = 'cv-builder'
export const CONTACT_EMAIL = '{{CONTACT_EMAIL}}' // 見 docs/legal/DRAFT-security.txt
```

- 不散落硬編碼：`index.html`、`sitemap.xml`、`security.txt`、canonical、JSON-LD 全部引用同一值。
- 品牌名一律 `cv-builder`；品牌未定案前不改名。

## 2. 每頁的 head（`index.html` ＋ 路由層）

| 項目 | 值 |
| --- | --- |
| `<link rel="canonical">` | `{{SITE_ORIGIN}}/`（landing）；`/privacy`、`/terms`、`/contact` 各自 canonical |
| `<meta property="og:url">` | 同 canonical |
| `og:image` / `twitter:image` | 改**絕對** URL `{{SITE_ORIGIN}}/og/cv-builder-og.png`（Facebook／LinkedIn／Slack／WhatsApp 需要絕對路徑） |
| `/app`、`/login`、404 | `<meta name="robots" content="noindex,follow">`，且不進 sitemap |

實作提醒：目前 `document.title` 由各頁 `useEffect` 設定；canonical／`og:url` 也要跟著路由切換（同一支 effect 內處理，別只換 title）。

驗收：`curl -s {{SITE_ORIGIN}}/ | grep canonical` 有值；`/app` 有 `noindex`；rich preview 用 LinkedIn Post Inspector 與 opengraph.xyz 各驗一次（這步需要網域）。

## 3. `sitemap.xml`（`public/sitemap.xml`）

只放可索引的公開頁；`<lastmod>` 用真實部署日期，不要每次 build 自動蓋成今天（會被視為造假）。

```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>{{SITE_ORIGIN}}/</loc><lastmod>2026-12-06</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>
  <url><loc>{{SITE_ORIGIN}}/privacy</loc><lastmod>2026-12-06</lastmod><priority>0.3</priority></url>
  <url><loc>{{SITE_ORIGIN}}/terms</loc><lastmod>2026-12-06</lastmod><priority>0.3</priority></url>
  <url><loc>{{SITE_ORIGIN}}/contact</loc><lastmod>2026-12-06</lastmod><priority>0.3</priority></url>
</urlset>
```

`robots.txt` 改成（拿掉目前「No sitemap」的註解）：

```
User-agent: *
Allow: /
Disallow: /app
Disallow: /login

Sitemap: {{SITE_ORIGIN}}/sitemap.xml
```

`public/_redirects` 不需要為 sitemap 加規則；確認 `sitemap.xml` 以 `application/xml` 回應即可。

## 4. 結構化資料（JSON-LD，放在 landing 的 `index.html` 或路由 head）

只放**能驗證**的欄位：沒有評價、沒有使用者數、沒有獎項。

```json
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "cv-builder",
  "applicationCategory": "BusinessApplication",
  "operatingSystem": "Any (web browser)",
  "url": "{{SITE_ORIGIN}}/",
  "description": "A local-first CV editor. Your CV stays in your browser — there is no document server.",
  "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" },
  "featureList": [
    "Eight ATS-aware templates",
    "Local PDF and DOCX import",
    "PDF export with a selectable text layer",
    "One CV without an account, five when signed in"
  ]
}
```

不要加 `aggregateRating`、`review`、`author` 假資料。驗收：Google Rich Results Test 無錯誤、無警告級別的「缺少 rating」。

## 5. 語言與地區用語

- 現況**只有英文**，所以**不要**放 `hreflang`；空 hreflang 或自我指向的假 hreflang 會被抓。
- M3 若加繁體中文（`zh-Hant`）：
  - `hreflang="en"`（x-default）、`hreflang="zh-Hant"`。
  - 台灣用「履歷」、香港用「履歷／CV」皆通；避免中國大陸用語（「簡歷」「文檔」「軟件」）。
  - 日期格式：英文 `Nov 2026`、中文 `2026 年 11 月`；貨幣與隱私用語（GDPR／PDPO）分開寫，不共用一句。
  - 中文版**不直譯** hero：「A CV that never leaves your browser」→「一份不離開瀏覽器的履歷」，不要翻成「永不外流」（過度承諾）。

## 6. 不做

- 不做關鍵字堆疊、不買假評論、不做 `FAQPage` 結構化資料直到 FAQ 與頁面內容 1:1 對應（目前 FAQ 在 landing，可做，但等網域後一起）。
- 不加 analytics script（cookieless 與否都還沒定案；定案前不送第三方）。
- 唯一的第三方 script 例外是 Google AdSense（2026-12-01 業主決定）：只在行銷／法律頁執行，編輯器由 CSP 封鎖。因此頁面文案不要再寫「zero third-party scripts／本站不連外」，只能寫「the editor loads no ad code」。若日後開 analytics，要與 Privacy §3 同版更新。
