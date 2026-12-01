# Cookie 與 subprocessor 最終文案（M2 草稿）

狀態：草稿，等業主審閱。不具法律效力；上線前建議由懂 GDPR／PDPO 的人看過一次。
現況：Cookie 併在 Privacy §5、subprocessor 在 §6。**2026-12-01 起有 AdSense**：行銷與法律頁會設 Google 廣告 cookie，因此 `docs/legal/PRIVACY.md` §5 換成下方雙段文字；EEA／UK／瑞士需要同意訊息（Google 自家 CMP），**不再適用「不需要 cookie banner」**。編輯器（`/app`）由 CSP 封鎖廣告程式，仍不設任何廣告 cookie。

## 1. 決策紀錄

| 日期 | 決策 | 決定者 |
| --- | --- | --- |
| 2026-11-25 | M2 **不接 Sentry**；beta 期用 Worker 端聚合計數 | @測試上線 |
| 2026-11-25 | Cloudflare Web Analytics 尚未啟用，先不列進 subprocessor | 待業主 |
| 2026-11-25 | 營運主體：**LocalCVBuilder（香港獨資）**；公開地址只寫 Hong Kong SAR | 業主 |
| 2026-11-25 | 準據法與管轄：**香港法律／香港法院專屬管轄** | 業主 |
| 2026-11-25 | **不使用 Resend**；email sign-in 在 beta 未啟用，subprocessor 不列 | 業主 |
| 2026-11-25 | 對外信箱：`hello@`（客服／隱私）、`security@`（安全）；**mailbox routing pending owner confirmation** | 業主 |
| 2026-12-01 | **接 Google AdSense（pub-7950600836091508）**：全站 `<head>` 有 loader，廣告單元只放行銷／法律頁，`/app*` 與 `/editor*` 由 CSP 擋掉 → 需要廣告 cookie 揭露與 EEA 同意訊息 | 業主（方案 A） |

## 2. 可直接替換 Privacy §5 的文字

> **5. Cookies and advertising**
>
> The editor stores your CVs and preferences in browser storage, which is not a cookie and is never sent to us. Signing in sets one strictly necessary session cookie; the editor sets nothing else.
>
> The marketing and legal pages carry Google AdSense, which may set Google advertising cookies — for example `__gads` and `__gpi` — and read them on later visits to measure and personalise ads. They are set on those pages only. Because **/app** blocks the ad script, no advertising cookie is set while you work on a CV.
>
> In the European Economic Area, the United Kingdom and Switzerland, personalised ads are shown only after you agree in the consent message Google provides on the page, and you can change or withdraw that choice there at any time. Advertising cookies are also covered by your own Google ad settings, which you control at myadcenter.google.com.

實作注意：
- cookie 名稱請 @程式開發 在正式站以 DevTools 實查一次再定稿（Better Auth 版本升級可能改前綴）；名稱不對比寫得籠統更糟。
- `__gads`／`__gpi` 刻意寫成「for example」：Google 的廣告 cookie 名稱會變動，逐一列舉一定會過時。
- 第三段的前提是 AdSense 後台 Privacy & messaging 的 GDPR 訊息已啟用。**未啟用就上線的話，這句要改成「EEA／UK 只放非個人化廣告」**；兩者只能選一個，不要留著舊的「不需要 banner」說法。
- 「不需要 cookie banner」的前提（沒有第三方 iframe）**已不成立**，本檔舊版結論作廢。

## 3. 可直接替換 Privacy §6 的表格

| Provider | Role | Data it processes | Region |
| --- | --- | --- | --- |
| Cloudflare | Static hosting, CDN, DNS, D1 database, auth Worker | Request metadata (IP, user agent, URL, timestamp); account email and session records; encrypted backup ciphertext | Global edge; D1 location per account configuration |
| Google AdSense (Google LLC) | Advertising on the marketing and legal pages only; blocked in the editor by CSP | Cookie identifiers (`__gads`, `__gpi`, others Google sets), IP address, page URL, ad impressions and clicks; personalised only with consent in EEA/UK/CH | Global; Google acts as an independent controller for advertising |

~~Resend~~ — **不列**：業主 2026-11-25 決定不使用 Resend，email sign-in 未啟用（`/api/auth/capabilities` 回 `magicLink: false`）。若之後改用其他寄信服務，先更新 Privacy §6 再開啟功能。

共用規則：
- 只列**已啟用**的服務。沒有接 Sentry、沒有接 analytics、沒有接支付、沒有寄信服務，就不要列「for future use」。
- 每個 provider 都要有 DPA 狀態；上線前向 Cloudflare 確認一次 Standard DPA 已接受（標準條款，不需要客製合約）。AdSense 沒有可簽的 DPA：Google 以**獨立控制者**身分投放廣告，揭露方式就是 Privacy 的文字加上 Google 自家政策連結，不要寫成「我們的處理者」。
- 若是香港使用者為主，補一句 PDPO 的資料當事人權利；若是歐盟，補 GDPR Art. 6 的法律依據（目前是「履行合約」＋「正當利益：安全與防濫用」；廣告另計，EEA 走同意）。

## 4. 不要寫的句子

- ❌「100% private」「完全匿名」「我們看不到你的任何資料」——帳號、IP、備份密文都在我們手上。
- ✅「Your CV stays in your browser unless you turn on encrypted backup.」
- ❌「軍規加密」「bank-level security」。
- ❌「zero third-party scripts」「本站不連外」「no third-party requests」——行銷／法律頁現在有 AdSense，這些句子已經變假。可以寫的只有範圍限定的版本：「the editor loads no ad code」。
- ❌ 任何使用者數、評價、獎項。

## 5. 待業主決定

1. ~~正式營運主體與地址~~ → **已定 2026-11-25**：LocalCVBuilder（香港獨資），公開只寫 Hong Kong SAR（見 `PRIVACY.md` §12）。
2. ~~準據法與管轄地~~ → **已定 2026-11-25**：香港法律／香港法院專屬管轄（見 `TERMS.md` §10）。
3. ~~`security@` 信箱~~ → **已定 2026-11-25**：`security@localcvbuilder.com`；**mailbox routing pending owner confirmation**（要業主點 Cloudflare 驗證信）。
4. **Cookie 名稱實查**：`better-auth.session_token` 這個名字要 @程式開發 在正式站 DevTools 確認（Better Auth 升版可能改前綴）。在確認前，Privacy 只寫「strictly necessary session cookie」，不寫名稱。
5. **Cloudflare Web Analytics 要不要開**：開了就要在 Privacy §3／§6 指名並更新本檔；不開就維持現狀。
6. **AdSense 後台三件事**（業主）：GDPR／EEA＋UK 同意訊息、回應式廣告單元 id（`data-ad-slot`）、Auto ads 確認關閉。同意訊息沒開之前，§5 第三段要換成非個人化版本。
