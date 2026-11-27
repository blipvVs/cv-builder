# v0.4 需求輪（2026-11-27 業主指示）

來源：業主 2026-11-27 09:07 於 Chief 對話。基線 `master` = `8a9e999`（= origin/master），正式站 Worker `4d26c0e6`、首頁 `index-BMj42uxK.js`。
版本號：`v0.4.0`（頁尾／帳號頁／版本徽章）。

## 十項需求與定案

| # | 業主原話（摘要） | 定案 | 負責 |
|---|---|---|---|
| 1 | 文案改成「公開使用、不收費」；另做一個 buymeacoffee 頁面 | landing／FAQ／`/login`／法律頁一律「免費、公開、無付費方案」；新增站內 `/support` 頁（Buy Me a Coffee 按鈕，預設 handle `localcvbuilder`，可換） | 產品上市（文案）＋程式開發（頁面） |
| 2 | CV 數量提高到 unlimited | 登入與訪客都不設份數上限；移除 `0/5`、`4/5`、near-limit、`canAddVersion` 擋新增的所有 UI 與邏輯；保留儲存配額不足時的可行動錯誤（IndexedDB quota，寫入失敗要提示＋可重試／下載備份） | 開發組長 → 程式開發 |
| 3 | New blank 要從零但有框架 | 建立所選模板的空 CV，但保留區塊骨架：Profile／Job title/headline／Summary／Experience／Education／Skills（含既有 section 名稱）可見可編輯，內容為空；不得印出假資料或 lorem | 開發組長 → 程式開發 |
| 4 | Section 名稱字大一點、粗體 | 文件內 `.section-title` 放大加粗（PrintDocument 與 Preview 同步，列印／PDF／預覽一致）；編輯器側欄標題不變 | 開發組長 → 程式開發 |
| 5 | 不關 Cloudflare Web Analytics（安全理由），也不要再對它跑測試 | 保留 RUM 注入；CSP 放行 `https://static.cloudflareinsights.com`（script-src）與 `https://cloudflareinsights.com`（connect-src）；challenge-platform inline script 不得用 `'unsafe-inline'` 硬開，由組長做安全取捨並記錄；smoke／CSP 測試忽略 Cloudflare 注入資源，不再把它的 console error 當失敗 | 開發組長 → 程式開發＋測試上線 |
| 6 | 把 GitHub repo 放上 landing，開源 | landing footer／nav 加 GitHub 連結（`https://github.com/ssgterrence/cv-builder`）、README 開源段、MIT `LICENSE`、SECURITY.md；**repo 目前仍是 private（API 404）**，上線前必須先做全 history secret 掃描，再由業主把 repo 轉 public（或授權我代轉）；連結在 repo 公開前不得上正式站 | 產品上市（文案）＋測試上線（掃描）＋業主（轉 public） |
| 7 | 訪客可編輯不只 1 份；登入只是可選，用來綁定帳號 | 與 #2 同：訪客 unlimited；登入只決定 workspace namespace（哪個帳號的 CV），不強制、不擋編輯 | 開發組長 → 程式開發 |
| 8 | New blank 建立後對話框要關掉 | 建立成功後版本對話框／模板選擇器一起關閉，回到編輯器且新 CV 已選取 | 開發組長 → 程式開發 |
| 9 | 登出要回 landing，不要留在編輯器 | 登出後導向 `/`（landing），清 session state；若同時「從此裝置移除」才刪本機 workspace | 開發組長 → 程式開發 |
| 10 | 首次登入不要問「儲存草稿」；給選擇：存到這個帳號／不用 | 登入後若有訪客草稿，顯示可選對話框：「把草稿存到這個帳號」／「不用，直接開始」；**預設／關閉＝不搬**，直接進預設 workspace；不得擋登入流程 | 開發組長 → 程式開發 |

## 共同約束

- 一任務一分支，`feat/v04-*`／`fix/v04-*`；組長審查後 `--no-ff` 併 `master`。
- 不動 D1 schema、不加任何把 CV 內容送上伺服器的請求；`/api/cv*` 維持 404。
- 五語系字典 key 對齊（en／ja／ko／zh-TW／zh-CN），不得出現 JSON 字樣。
- 完成定義：`typecheck`／`typecheck:worker`／`build` exit 0、Chromium 全量綠、`V03_E2E=1` v0.3 十條不回歸、正式站 live 複驗。
- 部署授權：本輪由 Chief 依業主指示授權，測試全綠＋live 驗證通過後可直接 `wrangler deploy`；部署前記回滾 version id。
- 文件：`.handoff/v04-*.md` 各任務細節；`STATUS.md`／`docs/PROJECT-BOARD.md` 收工更新。

## 待業主

1. Buy Me a Coffee 帳號 handle（未給則用 `localcvbuilder`，頁面先上、連結可改）。
2. GitHub repo 轉 public（需他的 GitHub 授權；轉前我方先掃 secret）。
