# cv-builder — 執行看板

> 最後更新：2026-11-24（M0 開發組長負責項完成）
> 這份看板是「現在做什麼」；產品定位與完整規劃在 [launch-plan.md](./launch-plan.md)。
> 每完成一項就把 `[ ]` 改成 `[x]`，並在下面補一行日期與 commit。

---

## 0. 現況（2026-11-24 實測）

| 項目 | 狀態 |
| --- | --- |
| 分支 | `feat/sprint2-consolidation`（領先 `master` 9 顆：7 顆 Sprint 2 + 版本對齊 + 本看板；**未 push**） |
| 基線 | `c5a4f1a`（Sprint 2 收斂，7 顆語意 commit：`3df6ec9` → `c5a4f1a`） |
| Tag | `v0.2.0` → `4714875`（annotated；含 `chore(release)` 版本對齊） |
| 未提交改動 | 無（工作區乾淨） |
| 型別檢查 | `npm run typecheck` 通過（`v0.2.0`） |
| 生產建置 | `npm run build` 通過（`v0.2.0`），約 7 秒 |
| 產物 | `dist` 8.1 MB；`App` chunk 674 kB（gzip 209 kB）、首頁 `index` 71.6 kB gzip |
| 測試 | 無。CI 只有 typecheck + build（`.github/workflows/ci.yml`） |
| 已完成 | Sprint 0+1：Landing／legal／routes、IndexedDB、PDF 文字層、CSP、PWA、CI、`/app` 分包 |
| 已完成 | Sprint 2：Better Auth + Worker + D1、Google/GitHub/LinkedIn OAuth、magic link、E2EE 備份、`/login` |
| 最大缺口 | PDF 仍是 `html2canvas` 點陣圖 + 文字層（不是真向量）；零自動化測試 |

**結論：M0 中「拆 commit、審 diff、tag、git hygiene、版本對齊」已收斂（工作區乾淨、基線綠燈）。README 修正、`docs/deploy.md`、`npm run preview` 走查三項仍在，屬 @產品上市 與 @測試上線。下一個技術風險是 M1 的真向量 PDF。**

**基線驗證備註：** 逐腳本重建結果——`3df6ec9`（storage）與 `7e5bd2d`（PDF）兩顆單獨 checkout 時 typecheck/build 失敗（`saveSnapshot` 改 async 後呼叫端未同步、`@/lib/backup` 尚未建立），`c01b4c8` 之後的 5 顆全綠，`c5a4f1a`／`v0.2.0` 全綠。也就是說**基線綠燈、但中間兩顆不可單獨建置**；不影響上線，但 bisect 時要注意。

---

## 1. 里程碑

| ID | 名稱 | 建議期間 | 完成定義 |
| --- | --- | --- | --- |
| **M0** | 基線整理 | 11/24–11/25 | Sprint 2 全部進 git、有 tag、README 與實作一致 |
| **M1** | 上線阻礙（P0） | 11/26–12/05 | 真向量 PDF、匯入防護、schema 驗證、CSP 正式啟用 |
| **M2** | 公開發布準備 | 12/06–12/15 | Playwright + CI、landing/legal/OG 定稿、監控上線 |
| **M3** | 差異化（Sprint 3） | 12/16–12/26 | 分享連結、ATS 檢查、LinkedIn 匯入、DOCX、i18n |
| **M4** | 正式上線 | 12/27–12/31 | 網域、production 部署、實機驗證、回滾演練 |
| **M5** | 成長 | 2027-01 起 | 付費、SEO 內容、推薦 |

日期是建議值，可以整體平移；順序不建議改，尤其 M0 不能跳。

---

## 2. 任務清單

### M0 基線整理（11/24–11/25）

- [x] 把 22 個修改 + 27 個新檔拆成 4–6 個語意 commit（auth / backup / storage / pwa / landing / docs），不要一個 giant commit — **程式開發**（2026-11-24 完成：7 顆，`3df6ec9` → `c5a4f1a`）
- [x] 確認 `.env`、`.dev.vars`、`.wrangler/`、`dist/` 都沒進版控 — **測試上線**（2026-11-24 完成：`git ls-files` 只含 `.dev.vars.example`；`.gitignore` 已涵蓋 `.dev.vars`／`.wrangler/`／`dist/`）
- [x] 建 `v0.2.0` annotated tag；之後每個 milestone 一個 tag — **開發組長**（2026-11-24 完成：`v0.2.0` → `4714875`）
- [x] `package.json` 版本對齊看板基線 0.2.0（原為 1.1.0）— **開發組長**（2026-11-24 完成：`4714875`）
- [x] 審查 Sprint 2 全部 diff（型別／隱私／local-first／夾帶改動）— **開發組長**（2026-11-24 完成：結論見下方「M0 審查結論」）
- [ ] README 修正：PDF 現況（點陣 + 文字層）、pageLimit 行為、Better Auth 架構圖 — **產品上市**
- [ ] 補 `docs/deploy.md`：Cloudflare Pages + Worker + D1 的完整部署步驟（不含任何 secret） — **測試上線**
- [ ] `npm run preview` 手動走一遍：`/`、`/app`、`/login`、`/privacy`、404 — **測試上線**

**M0 審查結論（2026-11-24，開發組長）**

| Commit | 內容 | 結論 |
| --- | --- | --- |
| `3df6ec9` | IndexedDB 儲存 + 舊資料 migration + 儲存提示 | 過（單獨 checkout 建置失敗，屬呼叫端問題，`c01b4c8` 修好） |
| `7e5bd2d` | PDF 文字層 + 向量列印、`dossier:*` → `cvbuilder:*` | 過（同上，依賴前一顆的 async 改動） |
| `c01b4c8` | 選用登入 + E2EE 備份 UI + `/login` | 過 |
| `7835395` | Worker（Better Auth + D1 + 備份端點） | 過；`worker/index.ts` 單檔混 auth 與 backup **不是部署問題**（同一個 Worker 就是一個部署單位），真正的問題是路由與環境變數，見 M4 |
| `bfacc87` | Tiptap 卸載防護 + 照片白名單 | 過 |
| `83a63e9` | Landing／legal／路由／PWA／CSP／`_headers` | 過 |
| `c5a4f1a` | 文件、看板、設計系統、CI | 過 |

隱私與 local-first 複核：bundle 內無 secret（只出現 `RESEND_API_KEY` 這個**變數名**的 UI 文案）；前端外送只有 `/api/auth/*` 與 `/api/cv*`，備份內容在瀏覽器內以 PBKDF2+AES-GCM 加密後才上傳；無 CDN script、字型自帶；免登入可編輯、匯出 JSON/PDF。

### M1 上線阻礙 P0（11/26–12/05）

- [ ] **真向量 PDF**：以 print CSS 或 pdf-lib 產生可選取文字、可被 ATS 讀取的 PDF；`html2canvas` 只留作 fallback — **程式開發**（最關鍵，沒有這個不能公開發布）
- [ ] PDF 輸出一致性：八個模板逐一比對畫面與 PDF（斷行、字型、頁數） — **測試上線**
- [ ] 匯入防護：15 MB 上限、解壓後上限、Web Worker 解析、timeout；惡意 PDF/DOCX 測試樣本 — **程式開發 + 測試上線**
- [ ] JSON 匯入 zod schema 驗證 + `schemaVersion` migration runner（現有 `version` 欄位正式化） — **程式開發**
- [ ] 照片來源只允許 `data:image/(jpeg|png|webp)`，其餘拒絕並顯示原因 — **程式開發**
- [ ] 大資料壓力測試：5 MB JSON、含照片、10 個版本、Safari 私密瀏覽 — **測試上線**
- [ ] CSP 用 Report-Only 跑一週，確認無漏網域後切正式；`securityheaders.com` 達 A — **測試上線**

### M2 公開發布準備（12/06–12/15）

- [ ] Playwright smoke：首頁、`/app` 編輯、匯入 JSON、匯出 PDF、`/login`、離線載入 — **測試上線**
- [ ] CI 加入 smoke，PR 必須綠燈 — **測試上線**
- [ ] Landing 內容定稿：hero、隱私四證明、模板畫廊、三步驟、ATS、FAQ、CTA — **產品上市**
- [ ] OG image、favicon 組、`sitemap.xml`、`robots.txt`、結構化資料 — **產品上市**
- [ ] Privacy／Terms／Cookie 最終版（列出 subprocessor：Cloudflare、Resend、Sentry）＋ `security.txt` — **產品上市**
- [ ] Onboarding 首次進入（模板／匯入／空白）與各區塊空狀態 — **產品上市 → 程式開發**
- [ ] Sentry（關閉 PII、遮罩 email）＋ Cloudflare Web Analytics ＋ uptime 監控 — **測試上線**
- [ ] 效能：App chunk 674 kB 拆分；確認 pdfjs／mammoth 只在需要時載入；字型子集化 — **程式開發**

### M3 差異化 Sprint 3（12/16–12/26）

- [ ] 唯讀分享連結：E2EE、到期、撤銷、`noindex`、key 放 fragment — **程式開發**
- [ ] 本地 ATS 檢查器：貼 JD、關鍵字比對、密度與缺漏，全程瀏覽器 — **程式開發**
- [ ] LinkedIn PDF 匯入（最強獲客點）— **程式開發**
- [ ] DOCX 匯出 — **程式開發**
- [ ] i18n：en + zh-TW，字串集中、日期格式分市場 — **程式開發**
- [ ] 新增 2–4 個模板，標 ATS 分級與縮圖 — **程式開發 + 產品上市**

### M4 正式上線（12/27–12/31）

- [ ] 網域購買與 DNS（Cloudflare Registrar 或 Porkbun）— **需要使用者**
- [ ] Cloudflare Pages production：`npm run build` / `dist` / `NODE_VERSION=22` / `_redirects` / `_headers` — **測試上線**
- [ ] Worker `/api/*` 綁自訂網域、D1 production migration、R2（若啟用）— **測試上線**
- [ ] **`wrangler.toml` 目前寫死 `BETTER_AUTH_URL`／`APP_URL`／`TRUSTED_ORIGINS` = `https://cv-builder.app`（含 www）與 `database_id = b7558097-…`；上線前必須換成正式網域與 production D1 id，並啟用 `routes`（現在是註解狀態）。否則 `/api/*` 不會落在 Worker，登入與備份全部 404** — **測試上線**
- [ ] 清掉 `cv_backups.ciphertext` 的 1.2 MB 上限風險：含照片的備份可能超過，會回「Invalid encrypted payload」— **程式開發**（M1 可先處理）
- [ ] OAuth redirect URI 換正式網域；Resend 網域驗證 SPF/DKIM/DMARC — **需要使用者 + 測試上線**
- [ ] 實機：Safari iOS、Chrome Android、Firefox、Safari 桌面 — **測試上線**
- [ ] 上線演練：備份 → 還原、刪帳號 → 確認 D1/R2 無殘留、撤銷 session — **測試上線**
- [ ] 24 小時監控與回滾方案（上一個 Pages deployment 一鍵回滾）— **開發組長**

### M5 成長（2027-01 起）

- [ ] 付費（Paddle／Lemon Squeezy 作為 Merchant of Record，處理 VAT）
- [ ] SEO 內容與比較頁
- [ ] 推薦／聯盟
- [ ] 履歷健康分數、版本裁剪比較

---

## 3. 上線前安全關卡（每次 release 必跑）

- [ ] `npm audit` 無 high/critical
- [ ] `npm run typecheck`、`npm run build`、Playwright smoke 全綠
- [ ] bundle 內搜不到 secret（`grep -r "sk-\|secret\|password" dist/assets`）
- [ ] CSP Report-Only 一週無異常，正式 CSP 生效
- [ ] 匯入 15 MB／惡意 JSON／惡意 PDF 不會凍結
- [ ] 照片外部 URL 被拒
- [ ] 分享連結過期與撤銷有效（M3 後）
- [ ] 刪帳號會刪 D1/R2 所有資料
- [ ] Sentry 無 PII
- [ ] 備份還原演練一次

---

## 4. 需要你（業主）處理的事

前 4 項會直接阻塞上線；後面是決定，不急但越早越好。

| # | 項目 | 為什麼要你 | 卡住什麼 | 我的預設／建議 |
| --- | --- | --- | --- | --- |
| 1 | **網域** | 要付款與帳號 | M4 全部、OAuth redirect、Resend、OG | 先查 `cv-builder.app`；不行就 `cv-builder.dev`／`getcvbuilder.com` |
| 2 | **OAuth app 憑證** | Google／GitHub／LinkedIn 開發者帳號是你的 | 登入實測、M4 | 三個都建；LinkedIn 需先有公司／個人頁 |
| 3 | **Cloudflare 登入狀態** | 需確認這台機器 `wrangler whoami` 已登入正確帳號 | 部署、D1 migration | 若未登入，我給你一條指令，你在終端機跑 |
| 4 | **Resend 帳號＋寄信網域** | 需網域與帳號 | magic link 正式運作 | 免費 3,000 封/月修夠用 |
| 5 | 首發市場／語言 | 產品決策 | i18n 順序、landing 文案 | 建議先英文全球，zh-TW 第二 |
| 6 | 是否開源客戶端 | 授權與品牌策略 | README、信任文案 | 建議先不開源，隱私靠技術說明而非開源 |
| 7 | 品牌最終名稱／商標 | 法務與 SEO | logo、網域、社群帳號 | 先用 cv-builder，M4 前做一次商標檢索 |
| 8 | 免費版界線（要不要現在定） | 商業決策 | 模板／功能分級 | 建議上線先全免費，30 天後再定 |
| 9 | Sentry 帳號 | 需註冊 | 錯誤監控 | 或用 Cloudflare 內建先頂著 |

---

## 5. 工作流程

1. 任務從這份看板挑，一次一個；開始前在頻道說一句你要做哪一項。
2. `feat/<name>`、`fix/<name>` 開分支；conventional commits。
3. 完成定義：typecheck + build 通過、看板打勾、回報驗證指令與結果。
4. 「程式開發」的 diff 由「開發組長」審；「測試上線」只改測試／CI／部署設定。
5. 不合併、不發布的改動要明確說「停在分支」。
6. 只有使用者能決定的事（網域、憑證、市場、付費）→ 寫進第 4 節，不要自己猜。

---

## 6. 風險登記

| 風險 | 影響 | 對策 | 狀態 |
| --- | --- | --- | --- |
| Sprint 2 工作未 commit，硬碟壞就全沒 | 極高 | M0 已完成：8 顆 commit + `v0.2.0` tag；**尚未 push**，備援仍只在本機 | 已處理（未 push） |
| 點陣 PDF 被 ATS 讀不到 | 產品核心承諾失效 | M1 真向量 PDF | 未處理 |
| 沒有自動化測試，動 auth/storage 易回歸 | 高 | M2 Playwright + CI | 未處理 |
| OAuth／Resend 沒在正式網域測過 | 上線首日登入壞 | M4 前用正式網域完整走一次 | 未處理 |
| IndexedDB 被瀏覽器清除 | 使用者失去 CV | 已有 persist + 備份提醒；補 E2E 驗證 | 部分 |
| `html2canvas` 已停止維護的風險 | 長期 | M1 換掉 | 未處理 |
