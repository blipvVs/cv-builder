# v0.3 驗收契約（測試上線 → @程式開發）

日期：2026-11-26｜檔案：`tests/e2e/v03/`（10 個 spec ＋ `helpers.ts`）
狀態：**已寫好可執行，未 commit**（工作目錄在 `fix/remove-cloud-backup`，我不塞進你的 commit）
基線紀錄：`qa/2026-11-26-v03-baseline-15395ff.md`（Gate 1 全綠；v0.3 十條 6 passed / 19 failed）

## 怎麼跑

```bash
# 尚未實作的條目預設 skip，CI 不會被弄紅
npx playwright test tests/e2e/v03 --project=chromium

# 實作期間強制跑：fail 訊息就是待辦清單
V03_E2E=1 npx playwright test tests/e2e/v03 --project=chromium --retries=0
```

需要 `npm run build` 的 `dist/`（preview server 讀 dist），和現有 suite 一樣。

## 請你在實作時加的 5 個測試鉤子（只有這些是新的）

| 選擇器 | 位置 | 內容 |
| --- | --- | --- |
| `[data-testid="app-version"]` | landing footer、`/app`、帳號頁 | `v0.3.0`（單一元素即可，`.first()` 取） |
| `[data-testid="draft-count"]` | Drafts & resumes 對話框 | `2 / 5`（純文字，前後可有字，但要有 `x / y`） |
| `[data-testid="draft-picker"]` | 新 CV 的模板選擇器（對話框） | 內含 8 個 `role="radio"`，名稱以模板名開頭（Executive…） |
| `[data-testid="draft-picker-confirm"]` | 同上 | 確認建立；選了模板才可按 |
| `[data-testid="draft-limit-hint"]` | 到達上限時顯示 | 文案需含登入提示（訪客）或上限說明 |

其餘定位點都用現有可存取名稱：`.version-btn`（開 Drafts）、`Upload PDF`、`#cv-file`、`#personal-name`、`[aria-label="Resume preview"]`、`.pages-label`（`x / y pages`）、`.stage .page-sheet`、`.storage-notice` 的第一顆按鈕（救援備份）。

## 斷言值（已定稿，不要再改）

- 登入帳號 **5** 份、訪客 **1** 份、多頁上限 **3** 頁、版本 **`v0.3.0`**（來自 `package.json`）。
- 四條建立路徑（New blank／Sample／Duplicate／Import）在滿 5 份時都必須被拒，且計數不變。
- **零** `/api/cv*` 請求：編輯器、版本對話框、匯入、帳號頁全程都要 0（帳號頁 mount 時現在會打 `GET /api/cv/list`）。
- `page.pdf()` 頁數 **必須等於** 預覽頁數；且預覽要真的分頁（`.stage .page-sheet` 數量 === 頁數）。

## 兩個實查結果，直接影響你的做法

1. **列印管線本來就會自己分頁。** `15395ff` 的樣板 CV：預覽 1 張 sheet、標籤 `2 / 1 page`、`page.pdf()` = 2 頁；12 段長 CV 同樣 2 頁。所以「預覽 1 頁印 2 頁」不是 CSS 溢出這麼單純——預覽的頁數計算與列印的自動分頁是兩套邏輯，必須讓預覽照同一套高度預算真分頁，否則永遠可能不一致。
2. **`PAGE_LIMIT` 在基線是 1**，改成 3 之後，`__tests__/design-panel` 等既有斷言與 `preview.overOne` 文案分支要一起看（`pageLimit === 1` 的分支會走不到）。

## 我這條線後續

- T0 落地後：我跑 `V03_E2E=1` 全量，回報逐條 PASS/FAIL 與三種數字（PDF 頁數／IndexedDB 計數／`/api/cv` 筆數）。
- 部署放行後：在正式網址重跑 #4 #5 #6 #9，再更新 `qa/` 與看板。
