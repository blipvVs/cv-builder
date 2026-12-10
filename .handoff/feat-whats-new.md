# feat: 每次改版只出現一次的「更新說明」卡片（v0.4.9）

日期：2026-12-10　負責：@開發組長　狀態：已上線（v0.4.9，Worker `b3a5fe3e`，回滾點 `47b4bbaf`）

## 行為

- `/app` 載入後約 0.6 秒，從中間浮出「What's new」卡片；同一版本只出現一次。
- 關閉方式：主要按鈕「回到我的履歷」、右上 X、`Esc`、點卡片外面。任一方式都會把目前版號寫進 `cvbuilder.whats-new.v1`，視為已讀。
- 之後重新整理、重開瀏覽器都不再出現；`package.json` 版號一變（`APP_VERSION`），就會再出現一次，並顯示新版號。
- 無痕模式或瀏覽器擋 localStorage 時：關掉只對這次有效，下次仍會出現（不影響編輯器）。
- 只在編輯器 `/app` 出現，首頁、登入、法務頁不會。

## 版面

- 五語系文案（en／ja／ko／zh-TW／zh-CN），跟既有字典同一套 `MessageKey`，缺一鍵 `typecheck` 就會紅。
- 圓角 26px 奶油色卡片、頂部暖色漸層、虛線「NEW IN THIS VERSION」徽章、襯線標題、三張彩色圖示小卡（錯開進場）、深藍主要按鈕；深色模式另有一套漸層與圖示底色。
- 標題／說明用 Radix Dialog，焦點一開始落在卡片本身（避免載入時 X 出現藍色焦點圈），Tab 可到 X 與主要按鈕；`prefers-reduced-motion` 由既有全域規則關掉動畫。
- 本機截圖：`qa/whats-new-light.png`、`qa/whats-new-dark.png`；正式站 `qa/prod-whats-new.png`。

## 版本

`0.4.8` 已是正式站（AdSense 輪），所以本輪 bump 到 **`0.4.9`**：`package.json`、`package-lock.json`、release gate `tests/e2e/v03/r02-version.spec.ts`。上線後既有使用者會看到一次這張卡。

## 檔案

新增

- `src/lib/whatsNew.ts`：storage key、`hasUnreadRelease()`、`markReleaseSeen()`、三個公告項目的 key 對照。
- `src/components/app/WhatsNewDialog.tsx`：卡片本體。
- `tests/e2e/whats-new.spec.ts`：2 條（首次出現→關閉寫入已讀→reload 不再出現；版號變舊→再出現→Esc 關閉也算已讀）。

修改

- `src/App.tsx`：掛載 `<WhatsNewDialog />`。
- `src/i18n/locales/*.ts`：`whatsNew.*` 共 12 鍵 × 5 語系。
- `src/index.css`：`.whats-new*` 樣式與 3 個 keyframes（`whats-new-in`／`-rise`／`-float`）。
- `tests/support/session.ts`：`stubSignedInSession`／`stubSignedOutSession`／`installSignedInSession` 預設先寫入「本版已讀」，避免這張卡在既有測試中途擋點擊；要驗這張卡的 spec 用 `seedRelease: false` 或後加的 init script 覆寫。另外匯出 `seedReadRelease` 給自己 route session 的 spec 用。
- `tests/e2e/v04/session.spec.ts`：該測試自行 route session，補一行 `seedReadRelease(page)`。
- `tests/e2e/v03/r02-version.spec.ts`：release gate → `0.4.9`。
- `package.json`／`package-lock.json`：`0.4.9`。

## 驗證

- `npm run typecheck` exit 0；`npm run build` exit 0（`dist/` 已更新，`Root-*.js` 內含 `0.4.9`）。
- `whats-new.spec.ts`：chromium 2 passed、webkit 2 passed。
- 全套 chromium（排除 production live）`259 passed / 28 skipped`，唯一紅是 `v04/session.spec.ts` 自行 route session、沒種已讀 → 已補 `seedReadRelease`，重跑該檔＋新 spec 5 passed。
- `tests/unit` ＋ `canvas-section-focus`、`language`、`user-storage-isolation`、`editor-panel-state`：142 passed。
- 截圖用 preview（`dist/`）＋stub session 實際拍攝，淺色／深色各一張。

## 本機自己看

```bash
cd /Users/genshi/Documents/_Self/ai-workspace/CV-editor
npm run build && npm run preview
```

開 `http://127.0.0.1:4173/app`。若要再看一次，在 console 執行：

```js
localStorage.removeItem('cvbuilder.whats-new.v1')
```

重新整理即可。`npm run dev` 也一樣，但 dev 版號同樣是 `0.4.9`。

## 上線紀錄

2026-12-10 20:20 HKT：`1f7df7d` ff 進 `master` 並 push，`wrangler deploy` → Worker `b3a5fe3e-a7e1-4eae-b585-f6e246f398a7`，回滾點 `47b4bbaf`。正式站 `/app` 實測 `v0.4.9`、卡片出現一次、關閉後 `cvbuilder.whats-new.v1 = 0.4.9`、reload 後 0 張、畫布點擊面板捲動 1603px、pageerror 0。全量 515 passed／60 skipped、1 條 webkit hit-target 假失敗（隔離重跑 5/5）。

## 風險／未做

- 用 `APP_VERSION` 當觸發條件，所以每次 bump 都會出現一次；這是需求本身。若某版不想打擾，發版時先把 `WHATSNEW` 項目清單換成該版內容，或暫時在 `App.tsx` 不掛載。
- 尚未做「版本說明歷史頁」；卡片關掉後就看不到舊公告。要的話可把 `WHATS_NEW_ITEMS` 改成多版本陣列，加一個入口在帳號頁。
- 文案目前把三個亮點（畫布點擊對位、版本快照、PDF 文字層）一起講，其中第一個是本輪新功能，另外兩個是既有能力。若業主只想講本輪新增，把 `WHATS_NEW_ITEMS` 留一項即可，UI 不用改。
