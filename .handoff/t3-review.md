# T3 審查（開發組長）

狀態：**PASS — 已合併**（第二輪，2026-11-26 下午）
分支：`feat/t3-import-snapshot`（程式碼 head `138d8fb`，基底 `master` `225f229`，10 顆 commit；本檔另以一個 docs commit 收在同一分支）
第一輪判 REQUEST CHANGES（F1 TTL 起算點、F2 測試固定日期）；程式開發以 `8dbfb3f`、`cfe9f77`、`138d8fb` 修正。本檔為第二輪覆核記錄，第一輪的內容見 §5。

## 0. 驗證（我自己重跑，不照抄回報）

| 指令 | 結果 |
| --- | --- |
| `npm run typecheck` | 0 error |
| `npm run typecheck:worker` | 0 error |
| `npm run build` | ✓ 6.97s（只有既有 >500 kB chunk 警告） |
| `PLAYWRIGHT_PORT=4299 CSP_PORT=4298 npm test` | **293 passed / 3 skipped**（3.4m，chromium + webkit） |
| `npx playwright test tests/unit/version-snapshots.spec.ts`（單獨） | **38 passed**（19 條 × 2 projects） |

換 port 的原因同第一輪：`playwright.config.ts` 的 `reuseExistingServer` 會吃到另一個 worktree 佔住的 4173，4299／4298 才保證跑本 repo 的 `dist`。

## 1. 三項覆核

| # | 項目 | 結論 |
| --- | --- | --- |
| F1 | TTL 由 `keptAt` 起算、覆蓋時寫 `now`、舊資料退化 `savedAt`、三處 prune 同一判定 | **PASS** |
| F2 | unit 無固定日期依賴，12 月後不會自爆 | **PASS** |
| F3 | 還原存檔失敗顯示失敗句、五語系齊、成功路徑未被誤改 | **PASS** |

### 1.1 F1 — PASS

- 型別：`src/types/resume.ts:150` `keptAt: number`；`savedAt`（:143）保留為「內容最後現行時間」的標籤。
- 判定：`src/lib/versionSnapshots.ts:23-31` `snapshotKeptAt()` 先取有限數字的 `keptAt`，缺才退化 `savedAt`，兩者皆非法 → 不可用；`:40-48` `isSnapshotFresh` 只用這個值，`<=` 邊界不變（剛好 30 天仍可用）。
- 建立：`src/lib/versionSnapshots.ts:58-77` 的 `savedAt`、`keptAt` 改為必填參數，不再有隱含 `Date.now()`；覆蓋時 `src/store/useResumeStore.ts:522` 傳 `keptAt = now`、`:521` 保留 `savedAt = existing.updatedAt`；還原時 `:736-737` 兩者皆 `now`。
- 三處 prune 同一判定：開機 `src/lib/storage.ts:332`、認領搬移 `src/lib/storage.ts:270`、存檔 `src/store/useResumeStore.ts:816`，全部呼叫 `pruneExpiredSnapshots` → `isSnapshotFresh`，沒有第二套判斷。
- 40 天情境的測試是真的在驗那個情境（`tests/unit/version-snapshots.spec.ts:174-194`）：`updatedAt = Date.now() - 40 * DAY` → 同名覆蓋 → 斷言 `previous.savedAt === stale`（標籤仍是舊時間）、`isSnapshotFresh(...) === true`、`pruneExpiredSnapshots(...).pruned === 0`、`restoreSnapshot('a') === 'ok'` 且內容回到舊版。不是只驗 happy path。
- 舊資料：`tests/unit/version-snapshots.spec.ts:77-89` 刪掉 `keptAt` 後，2 天前仍新鮮、31 天前過期；e2e 的 31 天種子資料（`tests/e2e/import-overwrite-snapshot.spec.ts:147`）也走 fallback 並如預期過期。

### 1.2 F2 — PASS

- `tests/unit/version-snapshots.spec.ts:41` `draft()` 預設 `updatedAt = Date.now() - 3 * DAY`，非固定日期。
- 全檔只剩 `Date.UTC(2026, 10, 26)` 作為**明確傳入的 `now` 參數**（:62、:78、:92、:99、:119），配合相對位移使用；不依賴真實時鐘，跨 12 月不會改變結果。
- `grep 2026- / 固定 timestamp`：本次新增／修改的 unit 與 e2e 只有相對時間（e2e 種子用 `now - 31 * DAY`）。其餘命中（`tests/unit/backup-limits.spec.ts:31`、`tests/support/fixtures.ts:121`）是分支外既有資料，固定 `exportedAt` 不參與新鮮度判定。

### 1.3 F3 — PASS

- `src/components/editor/VersionManagerDialog.tsx:102` `const saved = await saveSnapshot();`，`:105-110` 三元的兩支：成功才用 `versions.previousRestored`（success），失敗用 `versions.previousRestoredUnsaved`（danger）。成功路徑的字句與 tone 未變。
- 五語系齊：`en.ts:880`、`ja.ts:850`、`ko.ts:846`、`zh-CN.ts:829`、`zh-TW.ts:832`，placeholder 只有 `{date}`；`Dict = Record<MessageKey, string>`（`src/i18n/core.ts:25`）讓缺 key 直接 typecheck 失敗，已綠。
- 失敗句語意正確：說明「已還原但目前只在記憶體，重載會回到還原前」，與 `import.replacedUnsaved` 的切法一致。
- 未驗到：沒有 e2e 讓 IndexedDB `put` 失敗（分支文件 §8.4 已自述），失敗分支靠型別＋程式路徑審查，非執行驗證。

## 2. 合併

- `git merge --no-ff feat/t3-import-snapshot` → master 合併點 **`c4b07c3`**（分支 head `3874f91`）。
- push `origin master`；`STATUS.md` 更新為 T2 接棒並註明 master SHA。
- 未部署、未跑正式 D1 migration、未開 T2／T4。

## 3. 不擋合併的觀察（留給後續）

1. 還原存檔失敗的文案只有程式路徑覆核，沒有可執行的失敗注入測試；若 T2 動到存檔流程，值得補一條。
2. 覆蓋「開啟中」草稿時 `savedAt` 仍取 `existing.updatedAt`，而快照內容取自即時的 `state.data`（`useResumeStore.ts:499-501`）。兩者可能差一個 autosave debounce，只影響標籤顯示的相對時間，不影響 TTL 或內容正確性。
3. 認領搬移的 prune（`storage.ts:270`）仍只有純函式單元測試；T4 碰多份文件前值得補 e2e。

## 4. 本輪沒有做的事

未改 `src/`（只寫本檔與 `STATUS.md`）、未部署、未跑正式 D1 migration、未開 T2／T4、未動 `.env`／`.dev.vars`。

## 5. 第一輪（2026-11-26）REQUEST CHANGES 摘要

- **F1**：覆蓋「超過 30 天沒編輯」的草稿時，快照以 `savedAt = existing.updatedAt` 起算 TTL，一建立就過期，與畫面「保留 30 天」矛盾。修法：新增 `keptAt`。已修並覆核。
- **F2**：`draft()` 預設 `Date.UTC(2026, 10, 1)`，UTC 12/1 起多條測試必紅。已改相對時間。
- **F3（第一輪列為建議）**：還原存檔失敗仍顯示成功句。已修。
- 第一輪其餘項目（`previous` 不外流、交換式還原、undo 不跨版本、saveSnapshot 前置、舊資料相容、五語系）當時已 PASS，第二輪未見回歸：對應測試在 `npm test` 中全綠。
