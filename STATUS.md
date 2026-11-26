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
- 一任務一 thread；正式部署與正式 D1 migration 待 Chief 核准。

## 待使用者
- 在 Cloudflare dashboard 關閉 Web Analytics 自動注入

## 下一步
1. **設計已定稿**（2026-11-26 11:38）：`.handoff/design-multi-cv.md`。四任務決策、檔案級清單、done_when、回滾、風險都在裡面；source 未動。
2. **依序開四條 thread + 分支**（不可並行，`ImportDialog.tsx` 與 `i18n/locales/*` 會撞）：
   - `feat/t1-user-scoped-storage` → T1（hint 加 userId＋整頁 reload、per-user IndexedDB、guest 認領、登出可移除本機）
   - `feat/t3-import-snapshot` → T3（`ResumeVersion.previous`、交換式還原、30 天清理）
   - `feat/t2-multi-cv-ui` → T2（30 份軟上限、用量列、同名三選一）
   - `feat/t4-cloud-documents` → T4（`0002_cv_documents.sql`、多份 API、legacy lazy 遷移、跨帳號測試）
3. **文案先給 key 清單**：@產品上市 → `.handoff/copy-multi-cv.md`，五語系（en／ja／ko／zh-TW／zh-CN）一次到位。
4. **卡在使用者**（不擋前三個任務）：Q4 第二個測試 Google 帳號（T4 跨帳號驗證必需）；Q1 刪帳號時是否一併刪本機 CV（預設：是）。
5. **仍等 Chief 明示**：正式部署、`wrangler d1 migrations apply --remote`。T4 只跑 `--local`。
