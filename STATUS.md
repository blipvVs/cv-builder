# STATUS — CV-editor（localcvbuilder.com）

> 交接靠這份檔案，不靠聊天記錄。任何 bot 接手前先讀這裡，收工前更新這裡。
> 單一任務的細節寫在 `.handoff/<task>.md`，聊天只貼路徑。

## 現況
- 正式站：https://localcvbuilder.com（Cloudflare Worker）
- 技術棧：Vite + React + TS、Worker、D1（cv-builder-auth）
- 待處理：Cloudflare Web Analytics RUM / Bot Fight 造成每頁 CSP console error（需在 dashboard 關閉）
- **2026-11-26 landing 四版型已上線**：Worker version `ffc272ee-73e5-4d9a-80f4-671e05ea5541`、回滾點 `605903fb-8be1-4ce7-ab0b-71ad78d7fd04`、首頁 `assets/index-BAeKqZZ0.js`。正式站＝`8668012` 的建置（原 i18n ＋ 新首頁），**不含 T1–T4**；`master` 上那批待核准的 commit 要上線前先跑 `wrangler d1 migrations apply --remote`（`0002` 尚未套用）。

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
- 在 Cloudflare dashboard 關閉 Web Analytics 自動注入
- 第二個可登入的測試帳號（T4 真跨帳號驗證用；local test session 已完成，正式站仍需兩個真帳號）

## 上線前最後一關（2026-11-26 16:20）
- 測試上線在 `acdf83a` 獨立重跑：typecheck／typecheck:worker／build 全綠、`npm test` **369 passed / 3 skipped / 0 failed**（4299／4298）、`npm run test:d1` **21 PASS**、`npm audit --omit=dev` 0、dist 無 secret；全新 local D1 0001＋0002 兩次 apply（第二次 No migrations to apply）；`wrangler dev` 16 項 API 行為全 PASS（401、列表無密文、第 11 份 409、1,200,001 字元 413、A 讀 B 404、舊端點可用、20 MB body 76ms 內 413）。
- 證據：`qa/t4-verify-acdf83a.md`。部署與回滾步驟（可直接照做）：`.handoff/t4-deploy-runbook.md`。
- CI Run #39（`acdf83a`）：quality 1m7s 綠、chromium 186 passed；**webkit 當時仍在跑** → 全綠前不放行。
- 未跑任何 `--remote` 操作、未部署。仍缺：第二個 Google 帳號、`sw.js` cache v2、法務生效日、關閉 Web Analytics 注入。

## 下一步
1. **T4 已合併、待部署**：master 含 `0002` schema＋新 API。**不可在部署前再改 `worker/index.ts`**（下一個任務先 rebase）。正式上線需業主核准：`wrangler d1 export --remote` → 記 Worker version → `wrangler d1 migrations apply --remote` → `wrangler deploy` → 兩個真帳號 A/B。回滾步驟在 `.handoff/t4-review.md` §5。
2. **T4 上線清單**：`--local` 已驗（全新 state）；`--remote` 未跑。部署後記 `.handoff/t4-verify.md`。本地/正式都不要把 `previous` 或明文送上伺服器。
3. **卡在使用者**：Q4 第二個測試 Google 帳號（T4 跨帳號驗證必需）；T1（2026-11-26）：上線前用兩個真帳號在正式站或 `wrangler dev` 走一次 A/B。
4. **仍等 Chief 明示**：正式部署、`wrangler d1 migrations apply --remote`。T4 只跑了 `--local`。
5. **T1 上線清單**（部署時一起做）：`public/sw.js` 的 cache 升 `cvbuilder-shell-v2` 並在 activate 刪 v1（設計 R2③，本輪刻意未動）；法務生效日由業主決定。
6. **後續（非 T4 阻擋）**：T2 文案 low 7 條；T2 review §3.5 雲端還原來源標籤；`cv_document_usage` 計數表（若上傳量變大）；`cv_backups` 正式清理用 `0003`（D10）；遷移前的舊 label 可能含草稿名（T4 審查 §4，是否清理由業主決定）。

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
