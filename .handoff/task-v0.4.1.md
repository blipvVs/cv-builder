# v0.4.1：移除 GitHub／開源，加入「直接存 PDF」

來源：業主 2026-11-27 11:33（Chief 對話）。基線 `master` = `872e191`，正式站 Worker `8233ff4e`。
版本：`0.4.1`。

## 1. 移除 GitHub 與所有開源對外內容

業主決定：**不要公開 repo，網站也不要再有 GitHub／開源這一塊。**
repo 已由 Chief 轉回 private（`github.com/ssgterrence/cv-builder` 現在 404），**不得再改回 public**。

要移除（不是用開關藏起來，是整段刪）：
- `src/lib/site.ts` 的 `GITHUB_URL`／`GITHUB_LINK_ENABLED` 與所有使用點；若型別或測試引用，一併清。
- header nav、footer 的 GitHub 連結；footer 的「Open source · MIT licensed」。
- landing 的 Open source 窄帶（`landing.open.*`）、FAQ「Is the code open source?」與答案。
- landing badge／meta description／`gate.free` 等所有「Open source／open source」字樣；landing.badge 改成只講免費與免帳號。
- `/support` 的 repo 入口與「star the repository」句子；保留 BMC 與其他方式（回報 bug、建議模板）。
- 法律頁提到 MIT／源碼公開的段落（Privacy／Terms），`docs/legal/*` 同步；不要留下「MIT licensed」承諾。
- 任何 `ssgterrence`／`github.com/ssgterrence` 的對外連結或字串。

保留：`LICENSE` 檔可留在 private repo，但網站不得再聲稱開源或 MIT。
驗收：`rg -i "open source|ssgterrence|MIT licensed" src public docs/legal` = 0（一般使用者履歷 sample 裡的 `github.com/alexm` 不算）。
測試：更新 copy／live spec，斷言頁面沒有 GitHub 連結、沒有 Open source 字樣、`/support` 沒有 repo 入口。

## 2. 直接「Save PDF」功能（不開列印對話框）

現況：只有 `Print / Save as PDF`，走瀏覽器列印對話框；`downloadResumePdf()`（html2canvas＋jsPDF＋隱形文字層）已存在但沒有接 UI。

業主要求：按一下就能把 PDF 存到本機，不要先跳列印對話框。

優先做法（組長先做技術判斷，回報選型）：
- **首選：真向量文字**。沿用既有 `collectTextRuns()` 的文字幾何，用 jsPDF／pdf-lib 畫出可見文字，嵌入目前使用的字型（含 Noto Sans TC／Serif TC 子集），背景色塊、分隔線用向量矩形／線條；8 個模板與 A4／Letter 都要對。
- **可接受的回退**：現有 raster＋隱形文字層（`downloadResumePdf`），但必須：3× 解析度、JPEG ≥0.95、文字層可被 `pdftotext`／pdfjs 抽出且順序合理；並在 UI 誠實標示與列印版的差別。
- 不可把 CV 內容送到伺服器；不得新增網路請求。

UI：
- 編輯器 top bar 與 preview 各一個主要按鈕（例如「Download PDF」），按下直接下載 `<CV 名稱>.pdf`。
- 既有「Print / Save as PDF（vector）」保留為次要路徑。
- 產生中：按鈕 disabled＋進度／spinner；失敗：可行動錯誤（重試／改用列印）；成功：toast 帶檔名。
- 五語系字串；不要出現 JSON。

驗收（必須有數字）：
- 1／2／3+ 頁：PDF 頁數 = 預覽 sheet 數（超頁行為照舊）。
- A4 與 Letter 各一份；8 模板各抽 1 份；en／ja／ko／zh-TW／zh-CN 各 1 份，CJK 文字可選取、可抽取。
- 用 `pdfjs-dist` 或 `pdftotext` 斷言：姓名、職稱、第一段 experience 都在文字層；頁數正確。
- 檔案大小上限：單頁 ≤ 1.5 MB、三頁 ≤ 4 MB（raster 回退時）；向量版應明顯更小。
- e2e：點按鈕→收到 download→解析 PDF→斷言文字與頁數；Chromium 全量 0 failed；live 複驗。
- 既有列印向量路徑不得回歸（page.pdf 對照）。

## 共同約束

- 一任務一分支；組長審查後 `--no-ff` 併 `master`；部署授權照舊（全綠＋live 後可 deploy，記回滾點）。
- 五語系 key 對齊；typecheck／typecheck:worker／build exit 0。
- 更新 `STATUS.md`、`docs/PROJECT-BOARD.md`、`.handoff/v04-1-*.md`。

## 待業主

無（BMC handle 已確認可用；法律生效日已定 2026-11-27）。
