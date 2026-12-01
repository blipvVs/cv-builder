# 審查：feat/legal-adsense（`4c7131e`）＋ AdSense 驗證

日期：2026-12-01
審查者：@開發組長
範圍：`feat/legal-adsense`（基底 `feat/adsense-sitewide` `352f6f5`，整支 ff 進去）
＋ `tests/security/adsense.spec.ts` 與 `public/_headers` 的未提交工作（@測試上線）

## 結論

**通過，可以合併部署。** 法務文案與實際行為一致，兩處不一致我已在同一支分支修掉
（見「修正」）。剩下的只有業主後台三件事與部署後的邊界實測。

## 修正（本輪我改的，`src/pages/LegalPage.tsx`＋`docs/legal/PRIVACY.md`）

**問題：文案把廣告程式的範圍寫小了。** 原文寫「行銷與法律頁載入 Google AdSense」，
但 `public/_headers` 的站台政策是 `/*`，也就是 `/login`、`/support` 一樣會載入
`adsbygoogle.js`（只是那兩頁沒掛廣告單元，不顯示廣告）。Privacy §3／§5 的兩句
「the marketing and legal pages load/carry Google AdSense」與「They are set on those
pages only」在正式站會是錯的，而且錯的方向是**少揭露**——cookie 可能在 `/login`
就被設定。這是合規問題，不是措辭問題。

改法（頁面與 `docs/legal/PRIVACY.md` 同步）：

- §3：`Every page except the editor loads Google AdSense's script, and the marketing
  and legal pages also show an ad unit.`
- §5：`Every page except the editor carries the Google AdSense script …`，
  「no advertising cookie is set while you work on a CV」保留，並補上 preview 也擋。
- §6 服務商條目：`advertising outside the editor`。

§1「We show ads … on the marketing and legal pages」與 Terms §8「Advertising appears
on the marketing and legal pages」維持原樣——那兩句講的是**顯示廣告**，而廣告單元
確實只在 `/`、`/privacy`、`/terms`、`/contact` 各一個，是準確的。

## 其餘審查（未改，認定正確）

1. **「your CV never leaves this browser」保住**：`/app*`、`/editor*` 的嚴格政策與
   AdSense 前逐字相同，沒有 `pagead2`、沒有 `google.com`、沒有 `unsafe-inline`；
   `adsense.spec.ts` 用「0 送出」硬驗，不是看有沒有違規而已。
2. **生效日 2026-12-01** 與 `routes.spec`／`copy.spec` 的日期斷言同步，沒有殘留舊日期。
3. **全站掃過一次「no third-party scripts」類說法**：只剩 `landing.privacy.body` 的
   「Remote fonts, tracking scripts and ad networks are not part of the editor」，
   主詞是 editor，仍然成立。
4. **`_headers` 的 `*.adtrafficquality.google`**（@測試上線 補的）只加在站台政策的
   `img-src`／`frame-src`，`/app*` 與 `/editor*` 沒有；註解寫了原因與日期，可接受。
5. `data-ad-slot` 仍是佔位 `0000000000`，`AdSlot.tsx` 有 TODO 與 `slot` prop，
   業主給數字後是一行改動。

## 驗證（我在 `feat/legal-adsense` 上重跑）

| 項目 | 結果 |
| --- | --- |
| `npm run typecheck` | exit 0 |
| `npm run build` | 成功（chunk 大小警告為既有） |
| `tests/security/adsense.spec.ts` chromium | **10 passed** |
| `tests/security/adsense.spec.ts` webkit | **10 passed** |
| `tests/security/csp.spec.ts` chromium | **14 passed** |
| `tests/smoke/routes.spec.ts`＋`tests/e2e/v04/copy.spec.ts` chromium | **25 passed** |

`adsense.spec.ts` 的編輯器四條（`/app`、`/app/doc/1`、`/editor`、`/editor/doc/1`）
每次都是「0 送出，2 次嘗試全被 CSP 擋下，violation 1 筆」——包含 `/editor` 別名。

## 未關的門（交給 @測試上線）

`wrangler dev` 在我這邊起不來（workerd 平台二進位不符，Node v26 環境問題），
所以 **Cloudflare assets 層的 `_headers` 語意仍只有 csp-server 的實作在背書**。
需要部署後對正式站 `curl -sI` 實測 `/`、`/login`、`/app`、`/editor`、`/ads.txt`，
確認 `/app`／`/editor` 只回一條嚴格政策、沒有逗號合併。

## 業主待辦（擋「真的出廣告」，不擋部署）

1. AdSense → Privacy & messaging 開 **GDPR／EEA＋UK 同意訊息**。沒開的話 §5
   那句「只有同意後才放個人化廣告」技術上仍成立（沒收集到同意就沒有個人化），
   但歐洲只會出非個人化廣告。
2. 建一個**回應式廣告單元**，把 `data-ad-slot` 數字給我們。沒有真 slot，
   `<ins>` 不會填廣告，過審也看不到實際成效。
3. 確認 **Auto ads 關閉**，否則 `/login`、`/support` 會自動長廣告，
   與 §1／Terms §8 的「只在行銷與法律頁顯示」衝突。
