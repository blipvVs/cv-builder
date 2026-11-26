# fix/v03-defects — 回報

分支：`fix/v03-defects`，base `2c94fe3`（master 的 f06cbd9 只是看板 docs，程式基底相同）。
未 push、未合併、未部署；工作區乾淨（只有`?? .handoff/backup-download.md`，前一批未 commit 的紀錄）。

## Commits

| hash | commit | 檔案 |
|---|---|---|
| `efc46f9` | fix(preview): draw at most three sheets and count pages like the print engine | `src/components/preview/PreviewPane.tsx` |
| `a7f1c2c` | fix(gate): offer the signed-out drafts before switching into the account | `src/components/app/EditorAccessGate.tsx` |
| `03e5c4a` | fix(store): keep the chosen template when a blank draft is created | `src/store/useResumeStore.ts` |
| `6dba668` | fix(ui): no near-limit warning at zero drafts, and a way into the editor from sign-in | `src/lib/versionLimits.ts`, `src/pages/LoginPage.tsx`, `src/index.css` |

## BUG-1：預覽 sheet 數與頁數

- sheet 數鉗在 `theme.pageLimit`（fallback 3）；列印路徑（`PrintDocument`）未動。
- 量測改為「padding-aware 預算」：原本用整頁高度估頁數，長 CV 會少算一頁（30 段讀 `3 / 3`、PDF 實際 4 頁），超頁提示因此不出現。改後 1–60 段全部與 `page.pdf()` 一致。
- 單頁內容直接判 1 頁（避免保守預算把 1 頁算成 2 頁）。

實測（chromium，`page.pdf({preferCSSPageSize:true})`，A4）：

| 經歷段數 | sheet 數 | 標籤 | 超頁提示 | PDF 頁數 |
|---|---|---|---|---|
| 1 | 1 | `1 / 3` | 無 | 1 |
| 5 | 1 | `1 / 3` | 無 | 1 |
| 8 | 1 | `1 / 3` | 無 | 1 |
| 10 | 2 | `2 / 3` | 無 | 2 |
| 12 | 2 | `2 / 3` | 無 | 2 |
| 16 | 2 | `2 / 3` | 無 | 2 |
| 20 | 3 | `3 / 3` | 無 | 3 |
| 25 | 3 | `3 / 3` | 無 | 3 |
| 30 | 3 | `4 / 3` | 有 | 4 |
| 40 | 3 | `5 / 3` | 有 | 5 |
| 60 | 3 | `7 / 3` | 有 | 7 |

- 5 MB JSON 匯入（QA fixture，公開測試 `tests/e2e/import-stress.spec.ts ⑧1`）：通過，`import 9400 ms`，無 `Target crashed`，主執行緒 frame idle 29 ms。
- 超 3 頁時 DOM 不再隨內容爆增：sheet 固定 3 張（每張一份 `DocumentRenderer`）。

## BUG-2：訪客草稿登入後沒有選擇框

- `EditorAccessGate` 在「伺服器說是別的帳號」分支、寫 hint 與 reload 之前，若 `claimableGuestDrafts().count > 0` 就 render `LocalDraftsClaim`。
- 實測：訪客建 1 份（改名 Guest Draft Person）→ 登入 → 出現「Drafts from before you signed in」；按「Move them into <email>」→ 回到編輯器，姓名仍為 `Guest Draft Person`；訪客沒有草稿時登入直接進編輯器（0 個 dialog）。

## BUG-3：8 個版型

`createVersion('blank')` 改為與 sample 共用同一分支，套 `options.template`。
逐一選版型後實際渲染的 `.doc` class：

executive / modern / sidebar / swiss / compact / banner / editorial / timeline → `doc--` 全部一致（8/8）。

## P3

- `versionCapacity(0, 1)` 現在回 `ok`：訪客 `0 / 1` 不再顯示 near-limit（`tests/unit/version-limits.spec.ts` 15/15 綠）。
- `/login` 的「只是在看看？」區塊新增 `data-testid="login-open-editor"` 連結 → `/app`，沿用 `login.openEditor`（5 語系既有 key，key 數不變）；實測可點進編輯器。

## 驗證

```
npm run typecheck          exit 0
npm run typecheck:worker   exit 0
npm run build              exit 0（28.5s）
V03_E2E=1 playwright tests/e2e/v03 --project=chromium
                           22 passed / 4 failed（皆測試端，見下）
import-stress ⑧1（5 MB）    passed
unit/version-limits         15 passed
```

v03 的 4 條失敗都不是產品行為：

1. `r01:83`、`r07:93`：drafts 對話框仍開著時去點 topbar，被 modal overlay 正確攔住（測試定位器）。
2. `r06:59`：找已移除的「Open now」按鈕。
3. `r01:66`：`createFromTemplate` 之後對話框未關，接著 `fill('#personal-name')` 打不进 store。已在 base `2c94fe3` 用同一段腳本重現（同樣得到空的值與空文件）→ 不是本次改動造成，屬 QA `test/v03-update` 的定位器修正範圍。

## 已知限制

- 頁數仍是幾何估算，不是瀏覽器真正的分頁結果；1–60 段實測全對，極端字型／混合模板仍可能在頁界差 1 頁。
- 超 3 頁時只畫 3 張 sheet，頁碼標籤會顯示真實估算（如 `4 / 3`），這是刻意：讓使用者知道超過了。
- 沒有 push、沒有部署；未跑 webkit（本機 webkit 輸入座標問題，QA 已記錄）。

## 留給 @測試上線

- 5 MB 匯入應維持不 crash；`.stage .page-sheet` 應 ≤ 3。
- 1 頁／2 頁：`sheet 數 === page.pdf()`；超過 3 頁：3 張 + `.page-warning`。
- 訪客登入帶草稿：dialog → primary 按鈕 → 內容進帳號；無草稿時 0 dialog。
- `/login` `login-open-editor` 可達 `/app`。
