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
- **T1 實作完成 2026-11-26（待組長審）**：分支 `feat/t1-user-scoped-storage`（基底 `a4929a8`，未 merge、未 push、未部署）。
  細節、驗證證據、偏離設計、回滾腳本 → `.handoff/t1-user-scoped-storage.md`。typecheck／typecheck:worker／build／`npm test` 全綠（243 passed）；§1.10 四個 e2e 在 chromium＋webkit 都過。
  順手修掉一個 e2e 抓到的 bug：編輯器未 mount 時 unload 也會存檔（會在登出刪除後重建 DB）。
  **卡在使用者**：第二個 Google 測試帳號才能做真跨帳號驗證（mock 已完成）。
- 一任務一 thread；正式部署與正式 D1 migration 待 Chief 核准。

## 待使用者
- 在 Cloudflare dashboard 關閉 Web Analytics 自動注入

## 下一步
1. **T1 待審**：`feat/t1-user-scoped-storage`（基底 `a4929a8`；`a4929a8` 另含兩個 landing commit，合併前確認是否一起進）。
   審完 → 合併 → 才開 T3。真正跨帳號驗證需要第二個 Google 帳號。
2. **依序開剩下三條 thread + 分支**（不可並行，`ImportDialog.tsx` 與 `i18n/locales/*` 會撞）：
   - `feat/t3-import-snapshot` → T3（`ResumeVersion.previous`、交換式還原、30 天清理）
   - `feat/t2-multi-cv-ui` → T2（30 份軟上限、用量列、同名三選一）
   - `feat/t4-cloud-documents` → T4（`0002_cv_documents.sql`、多份 API、legacy lazy 遷移、跨帳號測試）
3. **卡在使用者**（不擋 T3／T2）：Q4 第二個測試 Google 帳號（T4 跨帳號驗證必需）；T1（2026-11-26）：上線前用兩個真帳號在正式站或 `wrangler dev` 走一次 A/B。
4. **仍等 Chief 明示**：正式部署、`wrangler d1 migrations apply --remote`。T4 只跑 `--local`。
5. **T1 上線清單**（部署時一起做）：`public/sw.js` 的 cache 升 `cvbuilder-shell-v2` 並在 activate 刪 v1（設計 R2③，本輪刻意未動）；法務生效日由業主決定。
