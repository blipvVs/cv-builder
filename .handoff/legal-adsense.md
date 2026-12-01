# 法務與文案 — AdSense 版（§2）

日期：2026-12-01｜負責：@產品上市｜分支：`feat/legal-adsense`（基底 = `feat/adsense-sitewide` `352f6f5`）
任務單：`.handoff/task-adsense-sitewide.md` §2｜看板：v0.4.8 #4

## 改了什麼

### `src/pages/LegalPage.tsx`（頁面是唯一真實來源）

| 位置 | 改動 |
| --- | --- |
| `EFFECTIVE_DATE` | `27 November 2026` → `1 December 2026`（Terms／Privacy／Contact 同一常數） |
| Privacy §1 | 刪「We do not sell personal data or use advertising cookies.」→「We show ads from Google AdSense on the marketing and legal pages. We do not sell your CV or your personal data.」 |
| Privacy §3 | 刪「does not include third-party advertising or cross-site tracking」。三段新文字：①行銷／法律頁載入 AdSense，會設廣告 cookie、讀頁面網址；②`/app` 以 CSP 在瀏覽器層擋掉廣告程式，編輯器對廣告網絡零請求，正在編輯的 CV 不會被廣告程式讀；③analytics 的舊但書保留。 |
| Privacy §5 | 標題改「Cookies and advertising」。第一段：瀏覽器儲存不是 cookie、不外送；登入只有一個必要 session cookie。第二段：Google 廣告 cookie 舉例 `__gads`／`__gpi`，只在非編輯頁設定。第三段：EEA／UK／瑞士必須在頁面上的同意訊息同意後才放個人化廣告，並指向 myadcenter.google.com。 |
| Privacy §6 | 新增 **Google AdSense (Google LLC)** 一條：cookie 識別碼、IP、頁面網址、曝光與點擊；個人化以同意為前提；連 Google 隱私權政策與「合作夥伴網站」說明；註明編輯器封鎖此 provider。 |
| Privacy §9 | 補一句：行銷頁與編輯器用不同 CSP，編輯器政策完全封鎖廣告程式。 |
| Terms §8 | 補一句：廣告出現在行銷與法律頁，編輯器不顯示廣告。 |

### 文案（i18n，5 個語系）

- `landing.privacy.adsNote`（新）：landing 的 privacy 區塊在正文下方加一行小字，說明「這一頁有 AdSense 廣告；編輯器以 CSP 擋掉廣告程式，廣告網絡讀不到你的履歷」，後接 `/privacy` 連結。
- `landing.privacy.adsLink`（新）：Privacy policy／隱私政策／隐私政策／プライバシーポリシー／개인정보 처리방침。
- **保留**原有的「Remote fonts, tracking scripts and ad networks are not part of the editor.」——句子限定在 editor，CSP 落實後仍然為真；`your CV never leaves this browser` 全站保留，未延伸成「本站不連外」。
- `src/index.css`：`.landing-privacy__ads` 小字樣式（深色區塊低對比，加底線連結）。

### 文件

- `docs/legal/PRIVACY.md`：同步全部改動；生效日 2026-12-01；「已接的服務」加 AdSense；「刻意留白」表加 3 列（cookie 用舉例、不寫 CMP 產品名、不逐一列 cookie）。
- `docs/legal/TERMS.md`：生效日與 §8 廣告句同步。
- `docs/legal/DRAFT-cookie-and-subprocessors.md`：決策紀錄加 2026-12-01 業主方案 A；§2／§3 換成新版；**舊的「不需要 cookie banner」結論標為作廢**；§4 新增禁句「zero third-party scripts／本站不連外」。
- `docs/SEO.md` §6：註明 AdSense 是唯一第三方 script 例外，頁面文案不得寫全站零第三方。
- `docs/PROJECT-BOARD.md`：v0.4.8 #4 → `[x]`，記分支。

### 測試

- `tests/smoke/routes.spec.ts`（2 處）、`tests/e2e/v04/copy.spec.ts`（1 處）：「Effective 27 November 2026」→「1 December 2026」。這是文案常數的鏡像斷言，不是放寬驗證。

## 驗證

- `npm run typecheck` exit 0
- `npm run build` exit 0（chunk 大小警告為既有）
- `npx playwright test tests/e2e/v04/copy.spec.ts tests/smoke/routes.spec.ts --project=chromium` → **25 passed**

## 上線前必看：一個有條件的句子

§5 第三段現在寫「EEA／UK／瑞士要在同意訊息中同意後才放個人化廣告」。這句話要成立，業主必須在 AdSense 後台 Privacy & messaging 啟用 GDPR 訊息（Google 自家 CMP）。

- 已啟用 → 現行文字正確，直接上線。
- 未啟用 → Google 在 EEA 只會放非個人化廣告；屆時 §5 第三段要改成「EEA／UK 只顯示非個人化廣告」，不能留現在的句子。**這條請在合併前確認。**

## 給 @測試上線

文案層可驗的點：`/privacy` 不出現「advertising cookies」全稱否認、不出現「no third-party」；`.site-eyebrow` 是 `Effective 1 December 2026`；landing `#privacy` 區塊有 AdSense 說明小字與 `/privacy` 連結。CSP 與 0 外連仍照你那邊的 spec，不因這次文案改動而放寬。
