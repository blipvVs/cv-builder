# Privacy Policy — 定稿文字（2026-11-25）

狀態：**定稿**，對應 `src/pages/LegalPage.tsx` 的 `Privacy` 元件。頁面是唯一真實來源；本檔若與畫面不同，以畫面為準。
生效日：**25 November 2026**。不具法律意見；如需 PDPO／GDPR 的正式審閱，交由專業人士。
營運主體：**LocalCVBuilder**，香港特別行政區個人獨資（sole proprietorship）。公開地址只寫「Hong Kong SAR」；沒有街道地址、沒有公司註冊號，也不要補。
信箱：`hello@localcvbuilder.com`（客服／隱私）、`security@localcvbuilder.com`（安全）。
**mailbox routing pending owner confirmation** — 兩個信箱的 Cloudflare Email Routing 尚未完成驗證，對外已公布，但實際收信要等業主點驗證信。
未接的服務（不要寫進頁面）：Resend（email sign-in 未啟用）、Sentry、Cloudflare Web Analytics、任何支付服務。

---

cv-builder is a local-first CV editor operated by LocalCVBuilder, a sole proprietorship established in the Hong Kong Special Administrative Region (“we”, “us”, “our”). The document you create is stored in your browser, not on a cv-builder document server. This policy explains the small amount of data that does leave your device when you use the hosted site.

## 1. The short version

- Your CVs, photos, drafts and theme stay in this browser’s storage, separated by the account signed in there, unless you upload an encrypted backup.
- Importing a PDF, DOCX, TXT or JSON file happens on your device.
- A free sign-in is needed to open the editor; the CV is still written, stored and exported in this browser.
- We do not sell personal data or use advertising cookies.
- Clearing site data deletes the local working copy. Export a backup first.

## 2. Data stored on your device

The editor stores your resume versions, theme settings and interface preferences in your browser (IndexedDB and, for small preferences, localStorage). This data is not transmitted to us. It remains until you clear it, use a private window that discards it, or the browser evicts it under storage pressure.

## 3. Data we may receive

The hosted site is delivered by a static hosting provider. Like any web server, that provider may process request metadata such as your IP address, user agent, requested URL and timestamp for delivery, security and abuse prevention. Those requests do not carry your CV content.

The public beta does not include third-party advertising, cross-site tracking or a CV analytics pipeline. If privacy-friendly, cookieless analytics are added, this page will name the provider and the data collected before it is enabled.

## 4. Accounts and encrypted backup

A free account is needed to open the editor. When you sign in, Better Auth stores an email address or OAuth subject identifier, a session record and — only if you explicitly create one — an encrypted backup of your document. The encryption key is derived from a passphrase in your browser. We receive the ciphertext, IV and salt, but not the passphrase or the plaintext; without the passphrase, the backup cannot be read by us, and there is no recovery mechanism if it is lost.

Deleting your account removes the identity, sessions and encrypted backup, and also the drafts this browser stored for that account. Drafts belonging to other accounts in the same browser are not affected.

## 5. Cookies

The editor uses browser storage for preferences, not advertising cookies. Signing in sets a strictly necessary session cookie; nothing else is set by the editor. If non-essential cookies are introduced, we will ask for consent where required.

## 6. Service providers

- **Cloudflare** — static hosting, CDN, DNS, D1 database and the auth Worker. Request metadata may be processed to deliver and protect the site.

Email sign-in is not enabled during the public beta, so no email delivery provider is listed. If we enable it, or add any other processor, this page will name the provider and the data it receives before it is switched on.

## 7. Retention

We do not retain CV content. Hosting and security logs are retained by the hosting provider for the short period needed for operations and abuse prevention. Local data remains until you delete it.

## 8. Your rights

Depending on where you live, you may have rights to access, correct, export, delete or restrict processing of personal data. Because the CV is local, you can exercise most of these directly: export a JSON backup, clear site data, or use a private window. For account data or hosting logs, contact us at the address below.

## 9. Security

We use HTTPS, a restrictive Content Security Policy, dependency review and local-only document processing. No system is perfectly secure: if you use a shared computer, export your data and clear the site when you finish.

## 10. Children

The service is intended for people aged 16 and over.

## 11. Changes

We will update this page before changing what data leaves your device. The effective date at the top will change with each material revision.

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
