# STATUS — CV-editor（localcvbuilder.com）

> 交接靠這份檔案，不靠聊天記錄。任何 bot 接手前先讀這裡，收工前更新這裡。
> 單一任務的細節寫在 `.handoff/<task>.md`，聊天只貼路徑。

## 現況
- 正式站：https://localcvbuilder.com（Cloudflare Worker）**v0.4.0**，Worker `7f08aeb1-e168-4531-bbc7-bb642643913b`，首頁 `index-D212htBA.js`；回滾點 `cfdd1120-a200-41b7-b6a7-c7fd55b8e1fc`（v0.4 行為輪）。
- 技術棧：Vite + React + TS、Worker、D1（cv-builder-auth）
- **2026-11-27 v0.4 已上線**：CV 份數 unlimited（登入與訪客）、New blank 骨架、section 標題加大加粗、new blank 後對話框關閉、登出回 landing、首次登入草稿可選搬、`/support` 頁、CSP 放行 Cloudflare RUM、v0.4.0。
- **2026-11-27 文案輪已上線**（`9c0174d`）：五語系 51 條（公開、免費、無付費方案、開源、BMC）、landing 比較段與價格連結移除、法律頁 8 段替換、JSON 字樣清除、`/support` 全文。
- 待處理（非程式）：GitHub repo 轉 public 後把 `src/lib/site.ts` 的 `GITHUB_LINK_ENABLED` 改 `true` 再部署（Open source 窄帶與 GitHub FAQ 會同時出現）；Buy Me a Coffee 帳號 `localcvbuilder` 尚未註冊（目前 404），註冊後按鈕即生效；法律頁生效日由業主確認。

## v0.4 文案輪（2026-11-27，`1d3fb44`／merge `9c0174d`，已部署）
- 來源：`.handoff/copy-v0.4.md`（對 `ee75930` 的修訂）。套用方式：51 個 block 由文件解析後寫入五份字典（14 新增、34 改值、3 改名），33 條 `landing.compare.*` 刪除；`COMPARISON`、比較段、兩個外部價格連結、`.landing-compare` CSS 一併移除。
- landing：badge「Free · Open source · No account needed」；hero／privacy／FAQ 用「這個瀏覽器存得下多少份就多少份」的誠實版本；FAQ 新增 funding；「Is the code open source?」與 Open source 窄帶**只在 `GITHUB_LINK_ENABLED=true`** 時渲染。
- `/support`：h1「Keep cv-builder free」、BMC 按鈕、tip 條款、`No paid tier`、`otherWays`、`thanks`；無 paywall／Donations／Free stays free。`BUYMEACOFFEE_ENABLED=true`（業主要求先上；handle 未註冊前會 404）。
- 法律頁：Privacy P-1／P-2a／P-3／P-4／P-5、Terms T-1／T-2／T-3 替換；`docs/legal` 同步；生效日維持 26 November 2026（待業主確認）。
- 其他：`import.backupRestored`、9 條 JSON 字樣改「backup file」、`/support` 進 sitemap、footer 加 `footer.supportNote` 與 `footer.freeToUse`。
- 驗證：typecheck／typecheck:worker／build exit 0；Chromium **194 passed / 0 failed / 33 skipped**；`V03_E2E=1` **27 passed**；新增 `tests/e2e/v04/copy.spec.ts`（landing／support／legal 文案閘門）。
- 正式站（Worker `7f08aeb1`、首頁 `index-D212htBA.js`）：live **18/18 passed**；`/support` 200、`/terms` 200、`/api/cv` 404、sitemap 有 `/support`、dist 0 筆 GitHub 連結。
- 刻意未套：BMC 的 `BUYMEACOFFEE_ENABLED=false` 建議（業主明示按鈕要上，故 `true`）；P-2b（正式站 HTML 未見 RUM beacon，用 P-2a）；法律生效日不改（待業主）。

## v0.4（2026-11-27，已合併 `ad3cdec`、已部署）
- 計畫：`.handoff/task-v0.4.md`；設計與拆工：`.handoff/design-v0.4.md`；測試基線：`.handoff/qa-v0.4.md`；secret 掃描：`.handoff/qa-secrets-v0.4.md`。
- 分支：`feat/v04-strings-scaffold` `ee75930`（五語系 key＋site 常數）→ `feat/v04-core-unlimited` `f9c4681`（A/B/C/D/E/F/G/J）＋ `feat/v04-open-source-support` `13e4fe2`／`39e5860`（H/I）→ `integration/v0.4` → `test/v04-verify` `e876381`／`4dd4a4a` → master 合併 `ad3cdec`。
- **A unlimited**：`GUEST/ACCOUNT_DOCUMENT_LIMIT = Infinity`，`canAddVersion` 恆 true、`versionCapacity` 恆 ok、`wouldExceedVersionCap` 恆 false；store 與 UI 移除 x/y、near-limit、擋新增；只剩 `QuotaExceededError` 的可行動 banner（下載備份／開草稿／重試），`storage.export` 保留。
- **B 骨架**：`createBlankResume()` 只建 summary／experience／education／skills，`skeleton: true` 令空區塊標題仍渲染；entry 為空、無假資料。
- **C**：`.doc-h2` 800 字重、`--doc-h2-boost` ×1.15（含 sidebar rail）；Preview／PrintDocument／向量 PDF 共用。
- **D**：`VersionManagerDialog.createBlank` 成功後 `onOpenChange(false)`。
- **E**：`performSignOut` → `window.location.replace('/')`；只有 remove 勾選才 `deleteScopeDatabase`。
- **F**：`LocalDraftsClaim` 三選一（搬進帳號／存副本只下載／Not now 預設），關閉＝Not now、不搬。
- **G**：`public/_headers` 兩條政策加 `static.cloudflareinsights.com`（script）與 `cloudflareinsights.com`（connect）；不放 `unsafe-inline`，取捨與 challenge-platform 說明在 `docs/CSP.md §9`；`console-guard`／`csp.spec` 過濾 Cloudflare 注入。
- **H/I/J**：`/support`＋nav/footer、MIT `LICENSE`、`SECURITY.md`、README 開源段、GitHub 連結旗標關閉、`0.4.0`。
- **組長補修**（`53c98ec`）：法律頁移除「1 份／5 份」、counter 單複數（`1 CV`）、claim「Save a copy」不再寫「then remove」、刪死字串。
- **驗證**：typecheck／typecheck:worker／build exit 0；Chromium 全量 **188 passed / 0 failed / 28 skipped**；`V03_E2E=1` **27 passed**；`npm audit` 0。
- **正式站 live**（`LIVE_VERIFY=1`）：production 6/6＋v0.4 live 5/5 passed — 免登入建第 2、3 份、blank 四標題無假資料、字重 800、new blank 後兩對話框關閉、`/support` 200 且 BMC 正確無 GitHub、CSP 正確、`/api/cv` 404。
- **未在正式站驗**：真帳號登出回 `/`、登入 claim 對話框（需業主 Google 帳號）；RUM 是否實際注入（目前 HTML 未見 `beacon.min.js`）。
- **開源閘門**：全 history（227 commit objects）secret 掃描 0 筆、`.env`／`.dev.vars` 未入庫；GitHub 仍 private，轉 public 由業主授權。

## 舊況（v0.3.1）

## 進行中
- 2026-11-26：多 CV × 帳號綁定（T1 本機分區 → T3 覆蓋快照 → T2 多份 UX → T4 雲端多份）。總計畫 `.handoff/plan-multi-cv.md`。
- 設計：開發組長 → `.handoff/design-multi-cv.md`。
- 文案與法務一致性：**完成 2026-11-26** → `.handoff/copy-multi-cv.md`（五語系 64 新增／22 改寫／9 刪除；Privacy 9 句、Terms 4 句待業主審；3 個設計決定 D1–D3 待組長回覆；`src/` 未動）。
- **T1 合併完成 2026-11-26**：`feat/t1-user-scoped-storage` 已 `--no-ff` 併入 master，合併點 `ce6eeb7`（其後只有 STATUS／handoff 的 docs commit）。**未部署、未跑正式 D1 migration。**
  審查兩輪：F1–F9 全部 PASS（覆核表與 file:line → `.handoff/t1-review.md` §5）；實作細節、驗證證據、偏離設計、回滾腳本 → `.handoff/t1-user-scoped-storage.md`。
  **卡在使用者**：第二個 Google 測試帳號才能做真跨帳號驗證（mock 已完成）。
- **T3 合併完成 2026-11-26**：`feat/t3-import-snapshot` 已 `--no-ff` 併入 master，合併點 **`c4b07c3`**（分支 head `3874f91`，基底 `225f229`，11 顆 commit），已 push `origin/master`。
  覆蓋前存單層 `previous`（`keptAt` 起算 30 天、交換式還原、undo 不跨界）；unit 19 條、e2e 3 條，`npm test` 293 passed / 3 skipped。
  審查兩輪：第一輪 REQUEST CHANGES（TTL 起算點、測試固定日期）→ 第二輪 F1／F2／F3 全部 PASS（`.handoff/t3-review.md`）。
  細節、偏離設計（7 項）、舊資料相容、回滾 → `.handoff/t3-import-snapshot.md`。**未部署、未跑正式 D1 migration。**
- **T2 合併完成 2026-11-26**：`feat/t2-multi-cv-ui` 已 `--no-ff` 併入 master，合併點 **`b52169c`**（程式 head `1999775`，基底 `03362db`，分支收在 `9ccbaa6`；其後只有 docs commit），已 push `origin/master`。**未部署、未跑正式 D1 migration。**
  25 份提示／30 份擋新增（不擋覆蓋）、版本視窗份數＋「這個網站在這個瀏覽器」用量列、同名上傳三選一（保留兩份 `(2)`／`(3)`）、版本列來源標籤、landing 五語系改「最多 30 份」。
  審查八項全部 PASS（覆核表與 file:line → `.handoff/t2-review.md`）；`npm test` **329 passed / 3 skipped / 0 failed**（我是用 4299／4298 重跑，預設 4173 會被其他 worktree 的 preview 搶走）。
  **雲端還原可超過 30 份，由 T4 收斂**（`importResume` 非覆蓋分支、`storageMigration` 的訪客併入）；同批交接：`storageMigration` 第二份命名實作、雲端還原來源標籤、多分頁 → `.handoff/t2-review.md` §3。
- **T4 合併完成 2026-11-26（待部署）**：`feat/t4-cloud-documents` 已 `--no-ff` 併入 master，合併點 **`e5d5a7a`**（分支基底 `41400e8`，5 顆實作 commit＋組長 1 顆審查補修 `42c3fdf`），已 push `origin/master`。`0002_cv_documents.sql`（複合 PK、`migrated_at`、只增不改＋回滾步驟）、`/api/cv/list`／`PUT/GET/DELETE :id`＋舊 `/api/cv` 相容、lazy 遷移、10 份／1.2 MB／8 MB 三種上限（409/413 可行動）、帳號頁列表／上傳／下載／刪除／還原、device-vs-cloud 文案；同時收斂 T2 缺口（雲端還原與訪客併入都計入 30 份、份數列不再出現「31 of 30」）。
  **九項資安／API 審查全部 PASS**（逐項 file:line → `.handoff/t4-review.md`）。第一輪第 7 項 FAIL（body 沒有先擋再讀），組長在分支補修後重跑：typecheck／typecheck:worker／build 綠、`npm test` **369 passed／3 skipped／0 failed**、`npm run test:d1` **21 項 PASS**、全新 local state `wrangler d1 migrations apply --local` 過、回滾 SQL 三步實跑成功、自寫 SQL 上限壓力（10 份、8 MB 邊界）全過。
  **待部署：正式 D1 migration 與 Worker 上線需業主核准**。順序：`wrangler d1 export --remote` → 記現行 Worker version → `wrangler d1 migrations apply --remote` → `wrangler deploy` → 兩個真帳號跑 A/B。回滾：`wrangler rollback <上一個 version id>`（SQL 不用退，表只增不改；要清才跑 `0002` 檔尾三步）。**未跑 `--remote` migration、未部署。**
- **T2 文案 QA** → `.handoff/copy-review-t2.md`：high 4／medium 7 已於 T4 一併套用（五語系同一顆 commit）；low 7 條未做，清單記在 T4 handoff §7。**`src/` 已改，不再是建議稿。**
- 一任務一 thread；正式部署與正式 D1 migration 待 Chief 核准。

## 待使用者
- Buy Me a Coffee 帳號 `localcvbuilder` 尚未註冊（2026-11-27 仍是 404）；註冊後按鈕立即生效，或給新 handle 由我改常數
- GitHub repo 轉 public（授權後把 `GITHUB_LINK_ENABLED` 改 `true` 重新部署；掃描已 0 筆；轉 public 後 landing 的 Open source 窄帶與 GitHub FAQ 才會出現）
- 法律頁生效日確認（現為 26 November 2026）
- 真 Google 帳號在正式站走一次：登出回 `/`、登入 claim 對話框
- 第二個可登入的測試帳號（A/B 跨帳號驗證用）

## 上線前最後一關（2026-11-26 16:20）
- 測試上線在 `acdf83a` 獨立重跑：typecheck／typecheck:worker／build 全綠、`npm test` **369 passed / 3 skipped / 0 failed**（4299／4298）、`npm run test:d1` **21 PASS**、`npm audit --omit=dev` 0、dist 無 secret；全新 local D1 0001＋0002 兩次 apply（第二次 No migrations to apply）；`wrangler dev` 16 項 API 行為全 PASS（401、列表無密文、第 11 份 409、1,200,001 字元 413、A 讀 B 404、舊端點可用、20 MB body 76ms 內 413）。
- 證據：`qa/t4-verify-acdf83a.md`。部署與回滾步驟（可直接照做）：`.handoff/t4-deploy-runbook.md`。
- CI Run #39（`acdf83a`）：quality 1m7s 綠、chromium 186 passed；**webkit 當時仍在跑** → 全綠前不放行。
- 未跑任何 `--remote` 操作、未部署。仍缺：第二個 Google 帳號、`sw.js` cache v2、法務生效日、關閉 Web Analytics 注入。

## 下一步
1. **v0.4 已上線**（`ad3cdec`／Worker `cfdd1120`）。回滾：`npx wrangler rollback 4d26c0e6-2848-4c53-b450-cb49c92185df`（或 `versions deploy`）。
2. **文案最終版**：`.handoff/copy-v0.4.md` 已到，是對 `ee75930` 的修訂（新增 13 條、3 條改名、landing.compare 33 條移除、support 全文）。等 Chief 指示後在 `feat/v04-copy-final` 套用 → 全量測試 → 部署。
3. **開源切換**：repo 轉 public 後改 `GITHUB_LINK_ENABLED=true`、重跑 build／support 測試（會從 0 個 GitHub 連結變成 2 個）→ 部署。
4. **業主驗證**：真帳號登出／claim、BMC 實際帳號、A/B 第二個 Google 帳號。
5. **非阻擋後續**：webkit 專案、Safari iOS／Chrome Android 實機、`sw.js` 快取版本策略。

## 2026-11-26 16:30 更新（CI 綠、SW v2 已併）
- CI Run #39（`acdf83a`）已全綠：quality 1m7s、chromium 3m22s（186 passed）、webkit 12m55s，總 14m10s。webkit 之前是 runner 排隊，不是測試失敗。
- `feat/sw-cache-v2` 已審併入 master（merge `fa14944`）：快取升 `cvbuilder-shell-v2`、activate 以白名單刪所有舊快取、`/sw.js` 不經 SW、不強制 reload。unit 9 項＋offline e2e 20 passed。
- 部署前注意：`sw.js` 由 `public/` 原樣複製，部署前必須重新 `npm run build`；部署後第一個新 commit 的 CI 也要綠才動正式站。
- 唯一仍擋上線：業主的正式 D1 migration／deploy 核准，與第二個真 Google 帳號（部署後 A/B）。

## 2026-11-26 22:00 更新（v0.3 完成，本機優先）
- 業主定案：登入 5 份／訪客 1 份、多頁上限 3 頁、版本 `v0.3.0`、**移除加密雲端備份**（CV 內容永不送 D1）。
- 七條分支在 `integration/v0.3` 整合並由組長解衝突：`fix/remove-cloud-backup`（`815f660`，P0）、`fix/print-multipage`（`b3671c0`）、`fix/remove-export-json`（`81c5265`）、`feat/version-indicator`（`b88d158`）、`feat/template-first-create`（`c5d1a93`）、`feat/guest-single-document`（`ee7eae3`）、`fix/copy-v0.3`（`ab7e49e`）。
- 組長補修：模板選擇器在父對話框關閉時殘留 → 兩個入口補同步關閉（Escape 可正常退出）。
- 驗證：`typecheck`／`typecheck:worker`／`build` 全綠；5 份字典 815 key 對齊；v0.3 十條 E2E 21/25（4 條為測試定位器問題）；`/api/cv*` 實跑 404、頁面載入 0 筆請求。
- 未套用 migration 0002（`cv_documents` 不再需要）；正式站部署後要複驗 #4／#5。
- 待辦：測試上線更新 22 條寫死舊行為的舊 spec（登入牆、30 份上限、直接建立空白、JSON 匯出）；業主 dashboard 關 RUM。
