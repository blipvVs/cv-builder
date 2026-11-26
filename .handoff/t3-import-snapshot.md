# T3 覆蓋安全（上一版快照）— 實作紀錄

分支 `feat/t3-import-snapshot`（基底 master `225f229`）
狀態：**完成，未 merge、未 push、`dist/` 未 commit**。工作區乾淨。

## 0. 一句話

同名上傳覆蓋前，把「畫面上真正的那一份」存成該草稿的 `previous`；`Restore` 是交換，不是單向還原；30 天後開機／存檔會清掉，草稿本身不動。

## 1. Commit

| SHA | 內容 |
| --- | --- |
| `a2c95ce` | `feat(storage)`：`VersionSnapshot`、`ResumeVersion.previous?`、`versionSnapshots.ts`（`SNAPSHOT_TTL_MS`、`isSnapshotFresh`、`snapshotFromVersion`、`pruneExpiredSnapshots`） |
| `2679a5d` | `feat(storage)`：開機讀到資料後 prune；舊資料庫／localStorage 認領時也 prune 後才寫入 |
| `67fad22` | `feat(store)`：覆蓋分支寫 `previous`（用 live `state.data`）、`restoreSnapshot` 交換、`duplicateVersion` 不帶 `previous`、`saveSnapshot` 在兩道前置之後 prune；`clearHistory` 一併取消 400ms 的 zundo 待寫入 |
| `1346a02` | `refactor(backup)`：JSON 匯出與雲端備份文件改成明確挑欄位（可被測試釘住，`previous` 不會被 spread 帶出去） |
| `b4273f6` | `feat(editor)`：Drafts & resumes 的「上一版」標籤／還原按鈕＋確認框；ImportDialog 覆蓋後的成功／失敗文案；五語系 key |
| `e8931dd` | `test(snapshot)`：`tests/unit/version-snapshots.spec.ts`（17 條）、`tests/e2e/import-overwrite-snapshot.spec.ts`（3 條） |

## 2. 行為

### 2.1 資料

```ts
interface VersionSnapshot {
  data: ResumeData; theme: ThemeConfig; name: string
  savedAt: number                    // 內容還是現行版的最後時間（標籤用）
  keptAt: number                     // 這份副本建立時間（30 天 TTL 起算）
  reason: 'import-overwrite' | 'restore'
  sourceFileName?: string; sourceType?: ImportSource
}
interface ResumeVersion { /* … */ previous?: VersionSnapshot }
```

- 不另開 map：同一筆 `put`、刪草稿即刪快照、不會有孤兒。
- 單層：第二次覆蓋直接取代上一個快照。
- `savedAt` 是「被覆蓋前該草稿的 `updatedAt`」；還原時新快照的 `savedAt = now`（現在這份內容的最後現行時間）。`keptAt` 一律是建立副本的當下。

### 2.2 覆蓋（`importResume` + `replaceVersionId`）

- 開著的草稿用 `state.data`／`state.theme` 當快照內容（`versions[]` 可能落後一個 debounce）；覆蓋非開啟中的草稿則用該草稿自己的副本。單元測試 `the open draft is snapshotted from state.data…` 釘住。
- 覆蓋後 `clearHistory()`，undo 不會走回被覆蓋的內容；回頭路只有按鈕。

### 2.3 還原＝交換（`restoreSnapshot`）

- 回傳 `'ok' | 'missing' | 'expired'`；`missing` = 沒快照（舊草稿／已交換過），`expired` = 超過 30 天，兩者都不動資料。
- 交換後 `previous.reason = 'restore'`，因此按第二次會回到較新的一份。
- 還原非開啟中的草稿時，對話框會 `switchVersion` 過去，否則畫面看起來沒變。
- `duplicateVersion` 不複製 `previous`；`deleteVersion` 不需改。

### 2.4 30 天

- `pruneExpiredSnapshots(state, now)` 只刪 `previous` 欄位；`now - keptAt > 30 天` 才算過期（剛好 30 天仍可用）；沒有 `keptAt` 的舊資料退化用 `savedAt`，兩者都不是數字（畸形舊資料）視為不可用。
- 時機：`bootstrapStorage` 讀到資料／認領舊資料後、`saveSnapshot` 產 payload 後。兩者都在 `saveSnapshot` 的 `!editorMounted` 與 boot-scope 兩道前置**之後**；`editorMounted`、`hydratedScope` 沒有拿掉。
- 沒有 timer；UI 每次 render 用 `isSnapshotFresh` 判斷，過期就不顯示。`restoreSnapshot` 自己再檢查一次（R13）。

### 2.5 zundo

- `partialize` 維持只有 `data`/`theme`，`previous` 在 `versions[]` 裡，undo 永遠碰不到它。
- `clearHistory()` 原本只清 stack，但 400ms 的 debounce 回呼會在 `clear()` 之後才把剛設定的 state 補進 history（覆蓋後 undo 會停在「覆蓋後」的內容）。本輪讓 `clearHistory()` 同時取消那個待寫入並用 generation 擋掉遲到的回呼，覆蓋／還原／切換後 history 真的是空的。
- 測試：`undo after an overwrite…`、`undo after a restore…`、`undo after switching drafts…`。

### 2.6 UI／文案

- 版本列：有未過期 `previous` 時顯示 `versions.previousLabel`（`上一版 · 相對時間`）與一顆 `RotateCcw` 按鈕，`aria-label = versions.restorePreviousNamed`（含草稿名）。
- 按鈕開第二層確認框：`versions.restorePreviousConfirm`（說明現有內容會存成上一版）、取消／確認；確認後 toast `versions.previousRestored`，存檔失敗用 danger tone（徽章仍是 `saveState='error'`，沒有假裝成功）。
- ImportDialog：成功覆蓋 → `import.replaced`（copy 文件改寫版，含 30 天）；**存檔失敗 → `import.replacedUnsaved`**，不再借用「已匯入 N 個章節」。
- 衝突提示 `import.conflictBody` 改寫成 T3 版本（說了 30 天、其他草稿不受影響），但**沒有**寫入 T2 的「保留兩份」；`conflictChoice` 也留給 T2。

## 3. 偏離設計（都刻意的）

1. **還原的存檔位置**：§2.3 說 `restoreSnapshot` 內立刻 `saveSnapshot()`。實作讓 action 只改 store，由唯一呼叫端（確認框 handler）在同一個 tick `await saveSnapshot()` 後才 toast／關窗。效果相同（reload 立刻看得到），但只寫一次、且 UI 能拿到成功／失敗。action 的註解寫明呼叫端必須立即存檔。
2. **還原快照也帶 `sourceFileName`/`sourceType`**：§2.3 的片段略過這兩個欄位，照抄會在「還原 → 再還原」後把檔名徽章永久弄丟。交換語意下兩邊都應帶自己的來源，故補上。
3. **`clearHistory` 取消 debounce 回呼**：§2.5 只寫 `clearHistory()`；不取消待寫入的話，覆蓋／還原後 undo 仍會多一步（內容不變但語意打架）。這是讓「覆蓋 → 還原 → undo」測試能真的成立的必要修正。
4. **`versions.restorePreviousNamed` 是新增 key**（copy 文件沒有）：設計要求 aria-label 含版本名，五語系同一個 commit 補齊。
5. **不用 `import.replacedWithSnapshot`**：copy 文件把既有 `import.replaced` 改寫成含「保留 30 天」，依指示以 copy 文件為準；`import.replacedUnsaved` 才是新增。
6. **舊資料庫認領路徑也 prune**：§2.4 只點名開機與存檔；認領是把舊資料搬進新 DB 的一次性寫入，順手 prune 可避免搬進一份已過期快照（不影響搬遷內容）。
7. **備份抽成純函式**：`portableResume()`、`backupDocumentFor()` 只為了讓「`previous` 不會被匯出／上傳」有單元測試可釘；行為與原本相同（檔名仍由原本的版本名產生）。

## 4. 驗證（本輪自己跑）

| 指令 | 結果 |
| --- | --- |
| `npm run typecheck` | 0 error |
| `npm run typecheck:worker` | 0 error |
| `npm run build` | ✓ 10.74s（只有既有 >500 kB chunk 警告） |
| `PLAYWRIGHT_PORT=4199 CSP_PORT=4198 npm test` | **289 passed / 3 skipped**（3.8m，chromium + webkit） |

- 4173 → 4199 的原因：`4173` 已被另一個 worktree（`.worktrees/landing-templates`）的 `vite preview` 佔用，Playwright `reuseExistingServer` 會吃到別人的舊 `dist`；沒有去殺那個程序，只換自己的 port。CI 沒有這個問題。
- 新增：unit 17 條 × 2 projects、e2e 3 條 × 2 projects。既有測試未刪、未改。
- e2e 實際走過：同名 JSON 上傳兩次 → 衝突提示含 30 天 → 覆蓋 toast → 草稿列見「上一版」→ 還原回舊內容 → 再按回新內容 → reload 後按鈕仍在；另用預先寫入的 31 天快照驗開機清理與存檔寫回；再用無 `previous` 的 T1 形狀 workspace 驗舊資料可開可改。

## 5. 舊資料相容

- `previous` 是 optional；T1／更早的 workspace 沒有這個欄位 → 不顯示按鈕、`restoreSnapshot` 回 `missing`，開檔／編輯／匯出都不受影響（e2e 第三條）。
- `isStoredState()` 沒有加任何必要欄位，舊 payload 照樣通過。
- 舊 build 讀到含 `previous` 的版本只會忽略它（version 物件多一個未知欄位），不會壞；快照留在 DB，升回新 build 仍可用。

## 6. 回滾

- 程式：`git revert e8931dd b4273f6 1346a02 67fad22 2679a5d a2c95ce`（或 revert 整個 merge）。**沒有 schema／migration**。
- 資料：已寫入的 `previous` 對舊 build 無害；不須清理。若要主動縮小用量，可留給下一次 30 天清理或手動刪欄位。
- 注意：回滾後「還原上一版」消失，但被覆蓋前的內容仍以 `previous` 留在本機，不會自動回到畫面。

## 7. 測不到／已知限制

- 「分頁開著超過 30 天後才存檔」的實際情境沒在瀏覽器模擬；`saveSnapshot` 的 prune 與開機 prune 用同一個純函式（邊界已 unit 測試），e2e 走的是「開機 prune → 存檔寫回」。
- 覆蓋存檔失敗的 toast 分支沒有 e2e（要讓 `put` 失敗；既有 `storage-failure.spec.ts` 只覆蓋徽章）。文案與分支已用型別／閱讀保證。
- 真實 30 天牆鐘時間、Safari 驅逐、配額壓力（R12）都沒模擬；兩份快照的用量只在 R12 記錄，T2 才做用量列。
- 還原非開啟中的草稿會順便切換到它（實作選擇，設計未明講）；若組長要「只交換不切換」，改 `confirmRestore` 一行即可。
- 正式站／兩個真帳號與部署驗證不在本輪（未 push、未部署）。

## 8. 審查修正（第二輪，2026-11-26）

審查 `.handoff/t3-review.md` 判 REQUEST CHANGES，兩項必修＋一項一併修：

### 8.1 F1 — TTL 改由 `keptAt` 起算（必修）

- `src/types/resume.ts`：`VersionSnapshot` 新增 `keptAt: number`（副本建立時間）；`savedAt` 保留給「內容最後現行時間」標籤。
- `src/lib/versionSnapshots.ts`：`isSnapshotFresh` 改看 `keptAt`；沒有 `keptAt` 的舊資料退化用 `savedAt`（兩者皆非有限數字 → 不可用，維持原行為）。`snapshotFromVersion(source, reason, savedAt, keptAt)` 兩個時間都必須明確傳入，不再有隱含的 `Date.now()`。
- `src/store/useResumeStore.ts`：覆蓋時 `savedAt = existing.updatedAt`、`keptAt = now`；還原時兩者都是 `now`。
- 開機 prune（`storage.ts:332`）、認領 prune（`storage.ts:270`）、存檔 prune（`useResumeStore.ts:814`）都走同一個 `pruneExpiredSnapshots`／`isSnapshotFresh`，因此一併改用 `keptAt`，else 分支不改。
- 沒有 migration：T3 未上線；舊紀錄缺 `keptAt` 時由 fallback 讀懂。
- 新增測試 `overwriting a draft last edited 40 days ago still leaves a restorable copy`：40 天未編輯的草稿被同名覆蓋 → 快照 `savedAt` 仍是 40 天前、`isSnapshotFresh` 為 true、`pruneExpiredSnapshots` 不刪、`restoreSnapshot` 回 `'ok'` 且內容回到舊版。

### 8.2 F2 — 單元測試改相對時間（必修）

- `tests/unit/version-snapshots.spec.ts`：`draft()` 預設 `updatedAt` 由 `Date.UTC(2026,10,1)` 改成 `Date.now() - 3 * DAY`；原本釘 `savedAt` 為固定日期的斷言改成釘「安裝時那份草稿的 `updatedAt`」。
- 視窗邊界測試（29／30／31 天）與 prune 測試改成同時明確傳 `savedAt`、`keptAt`，不再依賴真實時鐘。
- 新增 `a record written before keptAt existed falls back to its savedAt`：移除 `keptAt` 後，2 天前仍新鮮、31 天前已過期。
- 保留 `savedAt` 語意斷言（`savedAt` 是內容時間、`keptAt` 是副本時間，兩者不可混用）。

### 8.3 F3 — 還原存檔失敗文案（一併）

- `src/components/editor/VersionManagerDialog.tsx`：`saveSnapshot()` 失敗時改顯示新 key `versions.previousRestoredUnsaved`（danger tone），成功才用 `versions.previousRestored`；與 `import.replaced` / `import.replacedUnsaved` 的切法一致。
- 五語系（en / ja / ko / zh-CN / zh-TW）都補 `versions.previousRestoredUnsaved`，placeholder 只有 `{date}`。

### 8.4 本輪驗證

| 指令 | 結果 |
| --- | --- |
| `npm run typecheck` | 0 error |
| `npm run typecheck:worker` | 0 error |
| `npm run build` | ✓ 6.72s（只有既有 >500 kB chunk 警告） |
| `PLAYWRIGHT_PORT=4299 CSP_PORT=4298 npm test` | **293 passed / 3 skipped**（3.8m，chromium + webkit） |

- `version-snapshots.spec.ts` 由 17 條增至 19 條 × 2 projects，全綠。
- 仍需人工／部署後才看得到：真實 30 天牆鐘、瀏覽器配額失敗時的 F3 文案（沒有 e2e 讓 `put` 失敗）、舊資料（真的缺 `keptAt`）只以單元測試的合成資料驗過。
