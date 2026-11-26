# Cookie 與 subprocessor 最終文案（M2 草稿）

狀態：草稿，等業主審閱。不具法律效力；上線前建議由懂 GDPR／PDPO 的人看過一次。
現況：Cookie 併在 Privacy §5、subprocessor 在 §6。**建議維持合併**（只有一個必要 cookie 時不需要獨立 Cookie 頁，也不需要 cookie banner），本文件提供可直接貼上的最終文字。

## 1. 決策紀錄

| 日期 | 決策 | 決定者 |
| --- | --- | --- |
| 2026-11-25 | M2 **不接 Sentry**；beta 期用 Worker 端聚合計數 | @測試上線 |
| 2026-11-25 | Cloudflare Web Analytics 尚未啟用，先不列進 subprocessor | 待業主 |
| 2026-11-25 | 營運主體：**LocalCVBuilder（香港獨資）**；公開地址只寫 Hong Kong SAR | 業主 |
| 2026-11-25 | 準據法與管轄：**香港法律／香港法院專屬管轄** | 業主 |
| 2026-11-25 | **不使用 Resend**；email sign-in 在 beta 未啟用，subprocessor 不列 | 業主 |
| 2026-11-25 | 對外信箱：`hello@`（客服／隱私）、`security@`（安全）；**mailbox routing pending owner confirmation** | 業主 |

## 2. 可直接替換 Privacy §5 的文字

> **5. Cookies and browser storage**
>
> The editor stores your resume versions, theme and interface preferences in your browser (IndexedDB; small preferences in localStorage). That data is not a cookie and is never transmitted to us.
>
> Signing in sets one strictly necessary cookie: `better-auth.session_token` (or `__Secure-better-auth.session_token` on HTTPS), HttpOnly, SameSite=Lax, valid for up to 30 days and refreshed while you use the site. It identifies your session and nothing else. It is removed when you sign out or delete your account.
>
> We do not set advertising, analytics or cross-site tracking cookies, so there is no consent banner. If a non-essential cookie or a third-party analytics script is introduced, this page will name it and ask for consent before it is set.

實作注意：
- cookie 名稱請 @程式開發 在正式站以 DevTools 實查一次再定稿（Better Auth 版本升級可能改前綴）；名稱不對比寫得籠統更糟。
- 「不需要 cookie banner」的前提是：沒有 analytics script、沒有第三方 iframe。接 Cloudflare Web Analytics 要重新確認（它不設 cookie，但仍是第三方 script，需在本頁列出）。

## 3. 可直接替換 Privacy §6 的表格

| Provider | Role | Data it processes | Region |
| --- | --- | --- | --- |
| Cloudflare | Static hosting, CDN, DNS, D1 database, auth Worker | Request metadata (IP, user agent, URL, timestamp); account email and session records; encrypted backup ciphertext | Global edge; D1 location per account configuration |

~~Resend~~ — **不列**：業主 2026-11-25 決定不使用 Resend，email sign-in 未啟用（`/api/auth/capabilities` 回 `magicLink: false`）。若之後改用其他寄信服務，先更新 Privacy §6 再開啟功能。

共用規則：
- 只列**已啟用**的服務。沒有接 Sentry、沒有接 analytics、沒有接支付、沒有寄信服務，就不要列「for future use」。
- 每個 provider 都要有 DPA 狀態；上線前向 Cloudflare 確認一次 Standard DPA 已接受（標準條款，不需要客製合約）。
- 若是香港使用者為主，補一句 PDPO 的資料當事人權利；若是歐盟，補 GDPR Art. 6 的法律依據（目前是「履行合約」＋「正當利益：安全與防濫用」）。

## 4. 不要寫的句子

- ❌「100% private」「完全匿名」「我們看不到你的任何資料」——帳號、IP、備份密文都在我們手上。
- ✅「Your CV stays in your browser unless you turn on encrypted backup.」
- ❌「軍規加密」「bank-level security」。
- ❌ 任何使用者數、評價、獎項。

## 5. 待業主決定

1. ~~正式營運主體與地址~~ → **已定 2026-11-25**：LocalCVBuilder（香港獨資），公開只寫 Hong Kong SAR（見 `PRIVACY.md` §12）。
2. ~~準據法與管轄地~~ → **已定 2026-11-25**：香港法律／香港法院專屬管轄（見 `TERMS.md` §10）。
3. ~~`security@` 信箱~~ → **已定 2026-11-25**：`security@localcvbuilder.com`；**mailbox routing pending owner confirmation**（要業主點 Cloudflare 驗證信）。
4. **Cookie 名稱實查**：`better-auth.session_token` 這個名字要 @程式開發 在正式站 DevTools 確認（Better Auth 升版可能改前綴）。在確認前，Privacy 只寫「strictly necessary session cookie」，不寫名稱。
5. **Cloudflare Web Analytics 要不要開**：開了就要在 Privacy §3／§6 指名並更新本檔；不開就維持現狀。
