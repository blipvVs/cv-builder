# STATUS — CV-editor（localcvbuilder.com）

> 交接靠這份檔案，不靠聊天記錄。任何 bot 接手前先讀這裡，收工前更新這裡。
> 單一任務的細節寫在 `.handoff/<task>.md`，聊天只貼路徑。

## 現況
- 正式站：https://localcvbuilder.com（Cloudflare Worker）
- 技術棧：Vite + React + TS、Worker、D1（cv-builder-auth）
- 待處理：Cloudflare Web Analytics RUM / Bot Fight 造成每頁 CSP console error（需在 dashboard 關閉）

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
- **T2 文案 QA 完成 2026-11-26** → `.handoff/copy-review-t2.md`（4 high／7 medium／7 low；`src/` 未動）。high 4 條全是字串／缺狀態專用句，程式判定不受影響；**部署前**用一顆 i18n commit 收掉（另含 M1「這個瀏覽器」其實是「這個帳戶」、`autoFocus` 落在 disabled 的「保留兩份」）。不開在 T4。
- 一任務一 thread；正式部署與正式 D1 migration 待 Chief 核准。

## 待使用者
- 在 Cloudflare dashboard 關閉 Web Analytics 自動注入

## 下一步
1. **開 T4 thread + 分支** `feat/t4-cloud-documents`（從 master `ee8f6cb`；不可與其他分支並行，`ImportDialog.tsx` 與 `i18n/locales/*` 會撞）。範圍：`0002_cv_documents.sql`、多份 API、legacy lazy 遷移、跨帳號測試；順便收斂 `.handoff/t2-review.md` §3 的三個上限／命名缺口。
2. **T2 文案修正（部署前，另開一顆 i18n commit，不是 T4）**：`.handoff/copy-review-t2.md` 的 4 條 high＋7 條 medium；M1 要改的是 `versions.limitTitle`／`versions.addBlocked` 的「這個瀏覽器」，用量列不動。
3. **卡在使用者**（不擋 T4）：Q4 第二個測試 Google 帳號（T4 跨帳號驗證必需）；T1（2026-11-26）：上線前用兩個真帳號在正式站或 `wrangler dev` 走一次 A/B。
4. **仍等 Chief 明示**：正式部署、`wrangler d1 migrations apply --remote`。T4 只跑 `--local`。
5. **T1 上線清單**（部署時一起做）：`public/sw.js` 的 cache 升 `cvbuilder-shell-v2` 並在 activate 刪 v1（設計 R2③，本輪刻意未動）；法務生效日由業主決定。
