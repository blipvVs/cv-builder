# 任務單：v0.4.5 預設 CV 改成空白＋提示文字（測試更新與驗證）

分支：`feat/placeholder-default-cv`（基準 `874cfbd`；實作 commit `46cf4a0`）
專案：`/Users/genshi/Documents/_Self/ai-workspace/CV-editor`
負責：@測試上線（測試更新、全量 E2E、部署後正式站複驗）
審查：@開發組長（已審過實作，測試改動不用再等我，紅了直接修）

## 1. 行為變更（業主 2026-11-28 要求）

1. 第一次進站（Guest 或新帳號）不再 seed Elena Marchetti 示範 CV，改 seed `createBlankResume()`：Professional Summary／Work Experience／Education／Skills 四個標題骨架＋空欄位，欄位顯示灰色提示文字；打字就變成自己的內容，刪光後提示文字回來（原生 input placeholder ＋ `InlineText` 的 `data-placeholder` `:empty::before`）。
2. 舊版留下的、**完全沒改過的**示範草稿會升級成空白框一次（`StoredState.seed = 2` 之後不再跑）：`isSeedDemoResume()` 只認 Elena／`elena.marchetti@hey.com`／九個 section 的組合，且有 `importedAt`／`sourceType` 的匯入稿永不改寫。真的有編輯過的草稿不動。
3. 「範例」草稿還在：Drafts & resumes → `Sample` 一鍵新增（`createVersion('sample')`），內容與以前一樣。
4. 「清除所有資料」現在回到空白框（不再是範例 CV），`storage.resetBody` 5 語系文案已改。
5. 編輯器右側表單提示文字不再是人名／公司／學校（`Elena Marchetti`→`Your full name`、`Northwind Labs`→`Company`、`Delft University of Technology`→`School or university` 等，5 語系 `item.placeholder.*`）。預覽列印面（`PrintDocument`，沒有 inline edit context）本來就不會印出提示文字，這點沒動。

只影響「預設／新空白」這條路徑；匯入、既有草稿、範例草稿的行為不變。

## 2. 已驗證（組長自己做過）

- `npm run typecheck`、`npm run build` exit 0（`46cf4a0`）。
- 新測試 `tests/e2e/v04/default-blank.spec.ts`：chromium＋webkit 6 passed。
  - 第一次進站沒有 Elena／Northwind／Delft／TypeScript，四個 section 標題在，`.doc-name` 的 `::before` 是「Your name」。
  - 預覽打 `Ada Lovelace` → blur 後文字在、提示消失；全選刪除 → blur 後文字空、提示回來、文件裡沒有殘留。
  - 舊 payload（沒有 `seed`、只有一份未改過的示範稿）在第二個分頁載入後變成空白框。
- 已知會紅（都是種子資料改變的預期結果，不是產品壞掉）：
  - `tests/e2e/v04/reset-all-data.spec.ts`（等 `Elena Marchetti`，現在是空白；390px 那條我順手修了動畫量測的 flake）
  - `tests/e2e/v04/save-pdf.spec.ts`（`SEED_NAME`，4 條）
  - `tests/e2e/v04/session.spec.ts`（帳號對話框找 `Frontend Resume`，現在叫 `My Resume`）
  - `tests/e2e/v04/pdf-preview.spec.ts`（「縮小至符合」需要 1.5 頁示範內容）
  - `tests/e2e/pdf-vector.spec.ts`（4 條吃種子內容）
  - `tests/e2e/user-storage-isolation.spec.ts`（`SAMPLE_NAME`，3 條）
  - 正式站 spec `tests/e2e/production/v043-live.spec.ts` 也會紅（等部署後再處理）。

## 3. 建議改法

在 `tests/e2e/v04/helpers.ts` 加一個共用 helper，凡是需要示範內容的測試先自己把範例加進來，不要靠 seed：

```ts
/** Adds the demo CV as a draft, the way a person does: Drafts → Sample. */
export async function addSampleDraft(page: Page) {
  const dialog = await openDrafts(page)
  await dialog.getByRole('button', { name: 'Sample' }).click()
  await page.keyboard.press('Escape')
  await expect(page.locator(PREVIEW)).toContainText('Elena Marchetti')
}
```

- `pdf-vector.spec.ts`／`user-storage-isolation.spec.ts` 有自己的 setup：一樣先開 Drafts → `Sample`（或直接把測試改成空白 CV＋自己填姓名，PDF 文字層那幾條用哪一種都可以，重點是不要再假設「一進站就有 Elena」）。
- `session.spec.ts`：`Frontend Resume` → 現在種子叫 `My Resume`（`origin: 'blank'`）。
- `reset-all-data.spec.ts`：清除後應看到四個 section 標題、沒有 `Elena`，`draftCount === 1`。
- `pdf-preview.spec.ts` 的兩頁 case：`addSampleDraft(page)` 之後再操作。

## 4. 驗收

1. `npm run typecheck`、`npm run build` exit 0。
2. `npx playwright test` 全量：chromium＋webkit 0 failed（允許既有 skip），console guard 不得有新錯。
3. 新 `default-blank.spec.ts` 保持綠，不要為了讓別的測試好寫而改掉它的斷言。
4. 不要改 seed 行為、不要改 `default-blank.spec.ts` 的產品斷言；只改測試。要動產品程式碼先在頻道說明。
5. 回報：跑了什麼指令、通過數、改了哪些檔、還有什麼風險。

## 5. 上線（等業主／組長點頭才做）

- 部署前記下現行 Worker version id 當回滾點（現行 v0.4.4：`0c753c73-feef-497b-8943-5d2d09f528ea`）。
- 部署後正式站實測：無痕開 `localcvbuilder.com/app` → 空白框＋提示文字、打字後可編輯、刪光提示回來、Drafts 裡的 `Sample` 還在、`Clear all data` 回到空白框。
- 正式站 spec（`production/v043-live`、`production/v04-live`）依新行為更新。
