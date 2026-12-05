# Privacy Policy — 定稿文字（2026-11-25）

狀態：**定稿**，對應 `src/pages/LegalPage.tsx` 的 `Privacy` 元件。頁面是唯一真實來源；本檔若與畫面不同，以畫面為準。
生效日：**1 December 2026**（AdSense 版：行銷／法律頁放廣告、`/app` 以 CSP 封鎖廣告程式；免登入與登入皆無份數上限、沒有付費方案、開源 MIT）。不具法律意見；如需 PDPO／GDPR 的正式審閱，交由專業人士。
營運主體：**LocalCVBuilder**，香港特別行政區個人獨資（sole proprietorship）。公開地址只寫「Hong Kong SAR」；沒有街道地址、沒有公司註冊號，也不要補。
信箱：`hello@localcvbuilder.com`（客服／隱私）、`security@localcvbuilder.com`（安全）。
**mailbox routing pending owner confirmation** — 兩個信箱的 Cloudflare Email Routing 尚未完成驗證，對外已公布，但實際收信要等業主點驗證信。
已接的服務：**Google AdSense（Google LLC）** — 僅行銷與法律頁；`/app` 由 CSP 擋掉 `pagead2.googlesyndication.com`，廣告程式不在編輯器執行。
未接的服務（不要寫進頁面）：Resend（email sign-in 未啟用）、Sentry、Cloudflare Web Analytics、任何支付服務。

---

cv-builder is a local-first CV editor operated by LocalCVBuilder, a sole proprietorship established in the Hong Kong Special Administrative Region (“we”, “us”, “our”). The document you create is stored in your browser, not on a cv-builder document server. This policy explains the small amount of data that does leave your device when you use the hosted site.

## 1. The short version

- Your CVs, photos, drafts and theme stay in this browser’s storage, in a workspace per account. Nothing is uploaded unless you export a file yourself.
- Importing a PDF, DOCX, TXT or JSON file happens on your device.
- The editor opens without an account and keeps as many CVs as this browser can store. Signing in with Google gives each account its own workspace in this browser. Nothing is uploaded either way.
- We show ads from Google AdSense on the marketing and legal pages. We do not sell your CV or your personal data.
- Clearing site data deletes the local working copy. Download a backup file and keep it somewhere safe.

## 2. Data stored on your device

The editor stores your resume versions, theme settings and interface preferences in your browser (IndexedDB and, for small preferences, localStorage). This data is not transmitted to us. It remains until you clear it, use a private window that discards it, or the browser evicts it under storage pressure.

## 3. Data we may receive

The hosted site is delivered by a static hosting provider. Like any web server, that provider may process request metadata such as your IP address, user agent, requested URL and timestamp for delivery, security and abuse prevention. Those requests do not carry your CV content.

Every page except the editor loads Google AdSense's script, and the marketing and legal pages also show an ad unit. The script may set advertising cookies and read the address of the page you are on in order to choose an ad. Sections 5 and 6 describe what that involves and how consent works.

The editor is not one of those pages. **/app** is served with a Content Security Policy that blocks advertising code in the browser, so no ad runs there and no request goes from the editor to an ad network. A CV you are editing is never read by ad code. Section 9 covers that policy.

If cookieless, privacy-friendly analytics are enabled, this page will name the provider and the data collected before they start.

## 4. Accounts and local drafts

An account is optional. Without one you can write, keep and export as many CVs as this browser can store. Signing in gives each account its own workspace in this browser, so CVs from different accounts do not mix. When you sign in, Better Auth stores an email address or OAuth subject identifier and a session record. No CV content, photo or draft is sent to us or stored on our servers.

Deleting your account removes the identity and sessions, and also the CVs this browser stored for that account. CVs belonging to other accounts in the same browser are not affected.

## 5. Cookies and advertising

The editor stores your CVs and preferences in browser storage, which is not a cookie and is never sent to us. Signing in sets one strictly necessary session cookie; the editor sets nothing else.

Every page except the editor carries the Google AdSense script, which may set Google advertising cookies — for example `__gads` and `__gpi` — and read them on later visits to measure and personalise ads. Because **/app** and the preview block the ad script, no advertising cookie is set while you work on a CV.

In the European Economic Area, the United Kingdom and Switzerland, personalised ads are shown only after you agree in the consent message Google provides on the page, and you can change or withdraw that choice there at any time. Advertising cookies are also covered by your own Google ad settings, which you control at [myadcenter.google.com](https://myadcenter.google.com).

## 6. Service providers

- **Cloudflare** — static hosting, CDN, DNS, D1 database and the auth Worker. Request metadata may be processed to deliver and protect the site.
- **Google AdSense (Google LLC)** — advertising outside the editor. Google may process cookie identifiers, IP address, the page address, and ad impressions and clicks to serve, cap and measure ads, and to personalise them where you have consented. Google handles this under its own [privacy policy](https://policies.google.com/privacy) and [explains how it uses information from sites that use its services](https://policies.google.com/technologies/partner-sites). The editor blocks this provider, so no CV is exposed to it.
- **Buy Me a Coffee** — optional tips. The support page links to buymeacoffee.com; the payment and any details you enter there are handled by Buy Me a Coffee under its own terms and privacy policy. We receive the amount and any name or message a supporter chooses to publish, never your CV or payment details.

Email sign-in is not enabled, so no email delivery provider is listed. If we enable it, or add any other processor, this page will name the provider and the data it receives before it is switched on.

## 7. Retention

We do not retain CV content. Hosting and security logs are retained by the hosting provider for the short period needed for operations and abuse prevention. Local data remains until you delete it.

## 8. Your rights

Depending on where you live, you may have rights to access, correct, export, delete or restrict processing of personal data. Because the CV is local, you can exercise most of these directly: download a backup file, clear site data, or use a private window. For account data or hosting logs, contact us at the address below.

## 9. Security

We use HTTPS, a restrictive Content Security Policy, dependency review and local-only document processing. The marketing pages and the editor are served with different policies: the editor's policy blocks advertising code entirely, so a CV cannot be read by an ad script. No system is perfectly secure: if you use a shared computer, download a backup file and clear the site when you finish.

## 10. Children

The service is intended for people aged 16 and over.

## 11. Changes

We will update this page before changing what data leaves your device. The effective date at the top will change with each material revision.

cv-builder is free to use and has no paid plan. If a paid feature is ever introduced, its price and terms will be published on this page before anything is charged.

## 12. Who we are

The controller of the personal data described in this policy is LocalCVBuilder, a sole proprietorship established in the Hong Kong Special Administrative Region. We do not maintain a public street address; use the email addresses below for any privacy request or legal notice.

## 13. Contact

Privacy questions and data requests: hello@localcvbuilder.com
Security reports: security@localcvbuilder.com

---

## 刻意留白／未寫的

| 欄位 | 現況 | 為什麼 |
| --- | --- | --- |
| 街道地址 | 只寫 Hong Kong SAR | 業主未提供，且不應編造 |
| 公司／商業登記號 | 不寫 | 個人獨資在香港不必然有可供公開查閱的編號；不編 |
| 資料保護主任（DPO） | 不寫 | 未指定；PDPO 不強制，規模也未到 |
| 跨境轉移條款 | 不寫 | 目前只有 Cloudflare 全球邊緣；未做正式轉移評估前不宣稱 |
| Cookie 名稱 | 頁面只寫「strictly necessary session cookie」 | 名稱待正式站實查後，才寫進 `DRAFT-cookie-and-subprocessors.md` 的專段 |
| Google 廣告 cookie 清單 | 只寫 `__gads`／`__gpi` 這兩個代表例，用「for example」 | Google 會不定期增減名稱；逐一列舉一定會過時，寫成例子才不會變假 |
| AdSense 同意管理平台 | 文字寫「Google 在頁面上提供的同意訊息」，不寫 CMP 產品名 | 名稱會隨 AdSense 後台改版；行為（同意後才放個人化廣告）才是要承諾的 |
