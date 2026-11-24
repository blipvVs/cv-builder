# cv-builder — 執行看板

> 最後更新：2026-11-24（M1 ①⑥ 落地並複審完成；`79cd2f4`）
> 這份看板是「現在做什麼」；產品定位與完整規劃在 [launch-plan.md](./launch-plan.md)。
> 每完成一項就把 `[ ]` 改成 `[x]`，並在下面補一行日期與 commit。

---

## 0. 現況（2026-11-24 實測）

| 項目 | 狀態 |
| --- | --- |
| 分支 | `feat/sprint2-consolidation`（領先 `master` **27 顆**；**未 push**、無 upstream） |
| 基線 | `c5a4f1a`（Sprint 2 收斂，7 顆語意 commit：`3df6ec9` → `c5a4f1a`）；HEAD `79cd2f4`；`master` 仍 `f9fdf4f` |
| Tag | `v0.2.0` → `4714875`（annotated，未隨 M1 移動；下一個 milestone 再 tag） |
| 未提交改動 | 無（工作區乾淨） |
| 型別檢查 | `npm run typecheck` 通過（`79cd2f4`，**已含 `playwright.config.ts` 與 `tests/`**）；`npm run typecheck:worker` 通過 |
| 生產建置 | `npm run build` 通過（`79cd2f4`），約 8–16 秒 |
| 產物 | `dist` 約 8.1 MB；`App` chunk 675 kB（gzip 209.5 kB）、首頁 `index` 71.6 kB gzip；`dist/og/cv-builder-og.png` 已產出 |
| 測試 | Playwright **20 passed / 2 skipped / 0 failed**（chromium 11 全過、webkit 9 過 2 略）。略過的只有 `page.pdf()` 兩條（Chromium 專屬）；`emulateMedia('print')` 與按鈕 wiring 在兩個引擎都跑 |
| 已完成 | Sprint 0+1：Landing／legal／routes、IndexedDB、PDF 文字層、CSP、PWA、CI、`/app` 分包 |
| 已完成 | Sprint 2：Better Auth + Worker + D1、Google/GitHub/LinkedIn OAuth、magic link、E2EE 備份、`/login` |
| 已完成 | M1 ①：真向量 PDF（列印面為主匯出、`html2canvas` 降 fallback）＋八模板文字層測試；M1 ⑥：landing 三處文案 |
| 最大缺口 | 匯入驗證、CSP Report-Only、備份 1.2 MB 上限（M1 ②③④）；CI 尚未在 GitHub 實跑；正式網域與環境變數（M4，業主決策：所有 feature／bug 完成後才買） |

**結論：M0 收工，M1 已走到一半（①真向量 PDF、⑥landing 文案完成）。下一棒是 M1 ②匯入 zod 驗證＋schema migration。上線前的四項設定（網域／OAuth 憑證／正式環境變數／D1 首次 migrate）已由業主定調「最後一次改完」，在那之前刻意不動 `wrangler.toml`。**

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
- [x] README 修正：PDF 現況（點陣 + 文字層）、pageLimit 行為、Better Auth 架構圖 — **產品上市**（2026-11-24 完成：六處不一致已改，`e9201f1`；pageLimit 確認實作一致，需求單取消）
- [x] Landing 分享卡與範例履歷標示：`og:image` 改 1200×630 PNG 規格、`twitter:card=summary_large_image`、hero 假履歷加 `Sample` 標籤（「80k monthly writers」原文保留）— **產品上市 → 程式開發**（`7d7c77c`）
- [x] 隱私文案對齊已上線的加密備份（meta、hero lead、`0 bytes` 證明、privacy 段、Privacy 頁、TopBar tooltip、FAQ 時態）— **產品上市 → 程式開發**（`f65833e`）
- [x] Playwright：5 條 route smoke + 匯入→編輯→匯出 PDF E2E、console 守門、`docs/QA-STATUS.md` — **測試上線 → 程式開發**（`72ca247`）
- [x] CI 觸發分支改 `master`／`main`／PR／`feat/*`…，拆 quality + Playwright matrix job，secret 掃描與 audit 入 CI — **測試上線 → 程式開發**（`1efcd09`）
- [x] 補 `docs/deploy.md`：Cloudflare Pages + Worker + D1 的完整部署步驟（含手動 `POST /api/migrate`，不含任何 secret） — **測試上線 → 程式開發**（2026-11-24 完成：`79cd2f4`；開頭已寫「網域與 `database_id` 於上線前統一替換」）
- [x] `npm run preview` 手動走一遍：`/`、`/app`、`/login`、`/privacy`、`/terms`、亂打路徑 — **測試上線**（2026-11-24 完成：五條已知路由全 200 且 `/app` hard refresh 進得去；亂打路徑回 **200 + 首頁**，console 0 error。修法見 M1 第 12 項）
- [ ] CI 在 GitHub 實跑一輪（首次 push／開 PR 才會驗） — **測試上線**

**M0 第二批審查結論（2026-11-24，開發組長，`2de3fe3` → `1efcd09`）**

| Commit | 內容 | 結論 |
| --- | --- | --- |
| `7d7c77c` | `og:image` 換 1200×630 PNG 規格＋hero `Sample` 標籤與紙下說明 | 過；標籤為 `aria-hidden`、說明文字在紙外可被讀到，文案原句保留 |
| `e9201f1` | README 六處與實作對齊 | 過；僅文件。註記一處小瑕疵：文中寫「`NODE_VERSION=22`」，實際 CI 用 `node-version: 22`，沒有這個變數名 |
| `f65833e` | 隱私文案對齊加密備份現況 | 過；「No server can read your CV」與 E2EE 實作相符，未把備份寫成預設上雲，`0 bytes` 改為「by default」 |
| `72ca247` | Playwright 設定、5 smoke + 1 E2E、console 守門、QA-STATUS | 過；無絕對路徑、無硬編時間等待，選 preview 而非 dev、單 worker 與關錄影都有理由。註記：`tests/` 與 `playwright.config.ts` **不在任何 tsconfig 內**，型別錯誤只會在執行時炸 |
| `1efcd09` | CI 觸發與 job 拆分 | 過；權限收在 `contents: read`、artifact 有留存、`needs: quality` 順序正確。註記：`wrangler deploy --dry-run` 尚未在 CI 真跑過 |

隱私與 local-first 複核（本批）：新增測試只用假資料且全程本機；無新增外部請求、無 CDN script、無 secret；免登入編輯與匯出未受影響，`/login` 在無 Worker 時仍降級不炸。

**本批留下的三條待辦（不擋上線）**
1. `src/pages/LandingPage.tsx:286` 寫「two are marked for review」，實際只有 `sidebar` 一個（`src/lib/constants.ts:28`）；M1 文案一起改。
2. `/og/cv-builder-og.png` 不存在，meta 已指向它 → 預覽空白。需真圖（見 §4 第 10 項）。
3. `wrangler.toml` 仍是舊帳：`https://cv-builder.app`（含 www）、`database_id` 寫死、`routes` 註解。上線前必改，不擋開發。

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

依序做，前一項綠燈才開下一項。每項的驗收條件都要能一行判斷。

1. [x] **真向量 PDF**：列印面（`PrintDocument` + `@media print`）當主匯出，`html2canvas` 只留 fallback — **程式開發**
   驗收：8 個模板各匯出一份，PDF 每字都是真向量（0 個影像繪製指令、0 個隱形文字層）、姓名與職稱抽得出來、頁數與畫面一致；E2E 加文字層斷言。
   狀態（2026-11-24）：`871d334` 主匯出、`339e800` 八模板測試、`1ce11fd` 拆 `:has`、`6d611d7` 補按鈕 wiring 與 webkit 覆蓋、`2e78924` 列印指引。
   **尚未關閉的三條（不擋 M1 ②，屬實機驗收）**：真機 Safari（macOS／iOS）「Save as PDF」一次、CJK／zh-TW 內容列印確認字型嵌入、landing 頁列印不變白頁的自動測試。
2. [ ] **匯入 zod 驗證 + schema migration**：`schemaVersion` 正式化，舊檔 migration runner；15 MB 上限、解壓後上限、惡意 JSON 不凍結 — **程式開發**
   驗收：6 種壞檔（截斷 JSON、錯型別、超大、未知 schemaVersion、缺 sections、非 JSON）都回可讀錯誤且不寫入 store；舊版 fixture 可升級。
3. [ ] **CSP Report-Only**：先以 `Content-Security-Policy-Report-Only` 上線收報告，一週無違規後轉強制；`securityheaders.com` 達 A — **測試上線**
   驗收：Report-Only 期間 console 無 blocked 資源；`/`、`/app`、`/login`、`/privacy`、PDF 匯出皆正常。
4. [ ] **備份 1.2 MB 上限**：含照片的 CV 可能超過 `base64LooksValid(body.ciphertext, 1_200_000)` — **程式開發**
   驗收：一張 480px 照片 + 10 段經歷的備份可成功上傳／還原；超過上限回可行動的錯誤訊息而不是 `Invalid encrypted payload`。
5. [ ] **storage async 註記**：`saveSnapshot` 改 async 後呼叫端仍以同步方式判斷（`3df6ec9` 起）— **程式開發**
   驗收：呼叫端全部 `await`／處理 rejected promise；`3df6ec9` 與 `7e5bd2d` 單獨 checkout 可 build（可選，主要為 bisect 可用）。
6. [x] **Landing 文案三處**：`two are marked for review` 改成實際數量、補 ATS 區塊、競品比較表改具名可查證 — **產品上市 → 程式開發**
   驗收：頁面不再出現與 `constants.ts` 不符的數量；ATS 段含「不保證任何特定 ATS 讀得完整」；比較表每列有來源與查閱日期。
   狀態（2026-11-24）：`3296a06`（改成「Split Sidebar 是唯一 Review layout」）、`4707312`（`#ats` 區塊＋限制段，指向既有 `#faq`）、`df2136b`（Novoresume Basic／Canva Free 六列＋2026-11-24 讀取日期）。Novoresume 四項條款已對 `novoresume.com/pricing` 原文覆核；Canva 頁面阻擋自動抓取，維持 @產品上市 的實讀紀錄，上線前一週重查。
7. [ ] PDF 輸出一致性：八個模板逐一比對畫面與 PDF（斷行、字型、頁數） — **測試上線**（自動化部分已由 `339e800` 覆蓋；剩實機與 CJK）
8. [ ] 匯入防護壓力測試：5 MB JSON、含照片、10 個版本、Safari 私密瀏覽 — **測試上線**
9. [ ] 大資料與離線：`/app` 斷網重載 service worker 撐得住（Playwright 目前封鎖 SW，需另開一條） — **測試上線**
10. [x] 把 `tests/` 與 `playwright.config.ts` 納入 typecheck — **程式開發**（`64b1800`：新增 `tsconfig.test.json` 並掛進 `tsconfig.json` references）
    驗收：故意在測試檔加一行型別錯誤，`npm run typecheck` 會紅。**實測通過**（加錯即紅、移除即綠）。
11. [ ] `docs/QA-STATUS.md` 更新：§4 還寫 HEAD `c5a4f1a`、§5 寫 8 顆 commit、§6 兩列說 Playwright 未進 repo — **測試上線**（草稿已在 @測試上線 手上，本輪定稿）
    驗收：文件內不再出現 `c5a4f1a` 當現況、commit 數與 `package.json` 一致。
12. [ ] 前端 NotFound：亂打路徑目前回 **200 + 首頁**，不是 404 — **程式開發**
    驗收：亂路徑顯示可見的 NotFound 頁、`/app` hard refresh 仍進得去；真 HTTP 404（Pages Function catch-all）留 M4，不在這項。

**M1 ①⑥ 批次審查結論（2026-11-24，開發組長，`3610dce` → `79cd2f4`，8 顆）**

| Commit | 內容 | 結論 |
| --- | --- | --- |
| `3296a06` | review 數量改成事實 | 過；與 `constants.ts:28`（只有 `sidebar` 是 `Review layout`）一致 |
| `4707312` | `#ats` 區塊與限制段 | 過；兩條下載路徑的描述與實作相符（直下＝可選取文字層、列印＝全向量），`#ats` 錨點可達、`#faq` 存在、`Check` 圖示為 `aria-hidden` |
| `df2136b` | 比較表改具名 Novoresume／Canva | 過；四條 Novoresume 條款對官網原文覆核一致，Canva 未標註可查證的項目寫 `Not listed`／`Not verified`，無貶損語、無假數字 |
| `1ce11fd` | 不再靠 `:has()` 收起 App | 過；`body.print-active` 由 `PrintDocument` effect 掛上、卸載移除，`:has(` 在 `index.css` 已 **0 處**；頁面幾何依賴 `#cvbuilder-page-style` 已補註解 |
| `6d611d7` | 按鈕 wiring＋webkit 覆蓋 | 過（附註記）；webkit 實跑 `emulateMedia('print')` 那條通過，wiring 斷言呼叫一次／列印當下標題為檔名／之後還原／無 pageerror。**註記：把 `print-active` 移除後該測試仍綠**（`.app-shell` 無條件收起使 `#root` 變成零高度），所以那條守的是 CSS，不是 class wiring；要真的守住 wiring 需再加一行 `expect(body).toHaveClass(/print-active/)` |
| `2e78924` | 匯出列印指引 | 過；選單標籤與 toast 都寫明紙張／邊界／頁首頁尾，無數字承諾。小 nit：選單內放純文字 `div` 而非 `menuitem`，讀屏在 menu 模式下的朗讀順序未實測 |
| `64b1800` | `tests/` 納入 typecheck | 過；實測塞入一行型別錯 → `npm run typecheck` 立即紅，移除後恢復綠 |
| `79cd2f4` | `docs/deploy.md` | 過；全文掃描無 secret 值，`/api/health`、`/api/auth/capabilities`、`/api/cv`、`/api/cv/download`、`/api/migrate`（403 文案、`created`/`added` 回應）與 `worker/index.ts` 一致，開頭與 §10 都寫明網域／`database_id` 上線前統一替換、不要照著改一半 |

隱私與 local-first 複核（本批）：landing 只新增 `href`（Novoresume／Canva 條款連結，`rel="noopener noreferrer"`），無新增執行期外送、無 CDN script；列印面只讀本機 DOM；`public/og/cv-builder-og.png` 不在 SW precache；免登入可編輯、可列印、可匯出 JSON／PDF 未變。

### M2 公開發布準備（12/06–12/15）

- [x] Playwright smoke：首頁、`/app` 編輯、匯入 JSON、匯出 PDF、`/login`（提前於 M0 完成：`72ca247`）
- [x] CI 加入 smoke，PR 必須綠燈（提前於 M0 完成：`1efcd09`；首次 GitHub 實跑待驗）
- [ ] 離線載入 smoke（SW 啟用情境）— **測試上線**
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
- [ ] 刪帳號會刪 D1/R2 所有資料（`1787e9e` 已實作 fail-closed 並在本機 D1 實測；部署後仍要真的按一次）
- [ ] Sentry 無 PII
- [ ] 備份還原演練一次

---

## 4. 需要你（業主）處理的事

前 4 項會直接阻塞上線；後面是決定，不急但越早越好。

| # | 項目 | 為什麼要你 | 卡住什麼 | 我的預設／建議 |
| --- | --- | --- | --- | --- |
| 1 | **網域**（已定調：**所有 feature／bug 完成後才買**） | 要付款與帳號 | M4 全部、OAuth redirect、Resend、OG 絕對 URL | 到時 `wrangler.toml`（`BETTER_AUTH_URL`／`APP_URL`／`TRUSTED_ORIGINS`／`EMAIL_FROM`、`database_id`、`routes` 註解）與三個 OAuth redirect URI 用**同一顆 commit 一次改完**，不要分次改一半。先查 `cv-builder.app`；不行就 `cv-builder.dev`／`getcvbuilder.com` |
| 2 | **OAuth app 憑證** | Google／GitHub／LinkedIn 開發者帳號是你的 | 登入實測、M4 | 三個都建；LinkedIn 需先有公司／個人頁 |
| 3 | **Cloudflare 登入狀態** | 需確認這台機器 `wrangler whoami` 已登入正確帳號 | 部署、D1 migration | 若未登入，我給你一條指令，你在終端機跑 |
| 4 | **Resend 帳號＋寄信網域** | 需網域與帳號 | magic link 正式運作 | 免費 3,000 封/月修夠用 |
| 5 | 首發市場／語言 | 產品決策 | i18n 順序、landing 文案 | 建議先英文全球，zh-TW 第二 |
| 6 | 是否開源客戶端 | 授權與品牌策略 | README、信任文案 | 建議先不開源，隱私靠技術說明而非開源 |
| 7 | 品牌最終名稱／商標 | 法務與 SEO | logo、網域、社群帳號 | 先用 cv-builder，M4 前做一次商標檢索 |
| 8 | 免費版界線（要不要現在定） | 商業決策 | 模板／功能分級 | 建議上線先全免費，30 天後再定 |
| 9 | Sentry 帳號 | 需註冊 | 錯誤監控 | 或用 Cloudflare 內建先頂著 |
| 10 | **OG 分享圖**（`/og/cv-builder-og.png` 1200×630） | ~~品牌視覺~~ **已解決（placeholder）** | 分享卡預覽 | 2026-11-24 由 @產品上市 用純文字 HTML 排 1200×630（68,329 bytes，文案全部取自 landing 現有句子，無人名／數字／星等），`3610dce` 已進 `public/og/`。正式品牌視覺出來時同檔名覆蓋，meta 不用動；上線前再把 meta 換成絕對 https URL |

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
| Sprint 2 工作未 commit，硬碟壞就全沒 | 極高 | M0 已完成：27 顆 commit + `v0.2.0` tag；**尚未 push**，備援仍只在本機 | 已處理（未 push） |
| 點陣 PDF 被 ATS 讀不到 | 產品核心承諾失效 | M1 ① 已完成：主匯出走瀏覽器列印管線，8 模板皆為真向量（0 影像指令、0 隱形文字層） | 已處理（實機 Safari／CJK 待驗） |
| 沒有自動化測試，動 auth/storage 易回歸 | 高 | Playwright smoke + E2E 已進 repo，20 passed／2 skipped；CI 待首次實跑 | 部分 |
| OAuth／Resend 沒在正式網域測過 | 上線首日登入壞 | M4 前用正式網域完整走一次 | 未處理 |
| IndexedDB 被瀏覽器清除 | 使用者失去 CV | 已有 persist + 備份提醒；補 E2E 驗證 | 部分 |
| `html2canvas` 已停止維護的風險 | 長期 | M1 ① 已降為 fallback（選單內）；主路徑不再依賴它 | 部分（依賴仍在） |
| 列印對話框的「頁首頁尾」（網址＋日期）只能靠使用者關 | 使用者可能交出一張帶網址日期的 CV | `2e78924` 在選單標籤與 toast 寫明「Margins None · Headers off」；瀏覽器無法用 CSS 強制 | 部分（已知使用風險） |
| 刪帳號沒清雲端備份 | 隱私承諾失效 | `1787e9e` 已修：`beforeDelete` 先清 `cv_backups`、回讀 0 列才刪帳號（fail-closed），本機 D1 實測 500/200 兩條路徑 | 已處理（部署後需再驗一次） |
| `:has()` 在不支援的引擎會整條規則失效 → 印出兩份 CV | 匯出被毀 | `1ce11fd` 已拆成獨立規則並改用 `body.print-active`；`index.css` 已無 `:has(` | 已處理 |
