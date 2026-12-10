# 畫布點擊 → 左側面板對應區塊（2026-12-10）

業主需求：在畫布上點某個區塊（例如捲到 CV 底部改 experience），左側編輯面板要自動捲到該區塊，不要停在「Profile」。

## 行為

- 點畫布上任一個 section 內的東西 → 左側 `.editor-panel__body` 捲到對應 `.section-card`；已對齊（差距 < 8px）就不動，避免同一區塊內每點一次都重捲。
- 點 section 內的某一筆 entry → 對應「該 section」的卡片（最近的 `data-section-id` 勝出）。
- 點姓名／抬頭／照片／聯絡資訊（含 split-sidebar 的左欄）→ 捲回面板最上面的 Profile。
- 捲動範圍到面板底為止：最後幾張卡片無法頂到面板最上方（下方沒有內容可捲），會停在面板底部、卡片仍完整可見。
- 手機預覽模式下面板是 `display:none`，刻意不動作（避免把 0 高度算成「捲到頂」再被既有的 restore 邏輯寫回去）。

## 改了哪些檔

| 檔 | 改動 |
| --- | --- |
| `src/lib/constants.ts` | 新增 `PERSONAL_SECTION_ID = 'personal'`（CV 抬頭的 pseudo section id） |
| `src/store/useUiStore.ts` | 新增 `editorFocus: { id, token }` 與 `focusEditorSection(id)`；token 讓「再點同一區塊」也會重新捲 |
| `src/components/preview/PreviewPane.tsx` | `.stage-scroll` 上做點擊委派：找最近的 `[data-section-id]` → `focusEditorSection` |
| `src/components/editor/EditorPanel.tsx` | 監看 `editorFocus`，用即時 rect 算出目標 scrollTop，`scrollTo({ behavior: 'smooth' })` |
| `src/components/editor/SectionCard.tsx` | 卡片根節點加 `data-section-id={section.id}` |
| `src/components/editor/PersonalForm.tsx` | Profile 區塊加 `data-section-id="personal"` |
| `src/components/templates/index.tsx` | 8 個模板的 `.doc-header`／`.doc-main-header`／`.doc-rail` 加 `data-section-id={PERSONAL_SECTION_ID}` |
| `tests/e2e/canvas-section-focus.spec.ts` | 新增回歸測試（底部區塊帶下面板、上方區塊對齊、entry 對到 section、抬頭回 Profile） |

用同一個 `data-section-id` 當唯一標記，沒有新增第二套屬性；`data-section-id` 原本只被寫入、沒有任何程式讀取，所以不影響 inline 編輯與拖放（`closest` 取最近節點，entry 會落在所屬 section）。

## 驗證（本機，未部署）

- `npm run typecheck` → exit 0
- `npm run build` → exit 0（僅原有的 chunk > 500 kB 警告）
- `npx playwright test tests/e2e/canvas-section-focus.spec.ts --project=chromium` → 1 passed
- 同上 `--project=webkit` → 1 passed
- `npx playwright test tests/unit tests/e2e/editor-panel-state.spec.ts --project=chromium` → 133 passed

## 風險／已知限制

- 手機（<1024px）在「預覽」分頁點畫布不會跳到「編輯」分頁；要跨分頁自動切換是另一個決定，沒做。
- 平滑捲動途中再點另一區塊，會以當下位置重算，終點仍正確。
- 沒有改動資料格式、儲存鍵、CSP、Worker，也沒有碰 `.env`／`.dev.vars`。

## 下一步

等業主本機確認手感（`npm run dev` → 捲到 CV 底部點一段經驗，或點抬頭姓名）。確認後再開 `feat/canvas-panel-sync` 分支 commit，等指示才合併／部署。
