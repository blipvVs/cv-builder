# fix/import-layout-real-pdf — real split-sidebar PDF import

日期：2026-12-02 · 業主真實檔（不進 repo，只用於本機驗證）

## 根因（與 MausBot 的定位一致）

- `detectColumns` 用「排序後相鄰起始 x 的差距 ≥ 15% 頁寬」找分欄。這份 PDF 的 rail 由逐顆技能 chip 排成，起始 x 是 19/22/27/45/51/59/77…，真正的欄間空白在 rail 右緣 ~168 到 body 224，只有 ~55px（9.2%）；15% 門檻永遠過不了 → 回 null。
- `extractPdfLines` 因此把同一 baseline 的左右欄 cell 用空格黏成一行（`Skills Experience`），`parsePersonal`、`splitBlocks` 都讀到錯的行。
- `parseResumeText` 再偵測一次時，`ParsedLine` 不帶寬度（width 固定 0），所以即使第一次切對了，第二次也會失敗、`orderForReading` 拿不到 columns → Summary 標題被吞、Skills 被拆成 `Languages` / `Frameworks` 兩個 section 並落到文件底部。

## 修法

1. `pdfLayout.ts`
   - 新增「空白帶偵測」：把每個 cell 的 `[x, x+width]` 佔用區間投影到整頁，找寬度 ≥ 3% 頁寬、中心在 25%–75% 頁寬、沒有 cell 跨越的垂直空白帶。
   - 候選帶沿用原有守門：兩側各 ≥ 5 cells、rail ≥ 6 cells、rail 字數占比 15%–45%、rail 寬 ≤ 45% 頁寬。
   - 沒有寬度資料（DOCX/text、舊式呼叫）時仍用原本的「起始 x 差距」後備路徑。
   - `ParsedLine` 新增 `width?`，讓 `parseResumeText` 的第二次偵測也能重建佔用區間。
2. `resumeParser.ts`
   - `extractPdfLines` → 抽成純函式 `linesFromPdfPages`（可單獨測試），輸出每行帶 `width`；rail 內多個 chip cell 以 ` · ` 串接（間距 > 4pt 才視為 chip 邊界，正文不受影響）。
   - `parseResumeText` 把 line 的 `width` 傳給 `detectColumns`。
   - Skills：`Languages:` / `Frameworks :` 這類「只有標籤」的行在 skills block 內視為群組標籤，不再被 `detectHeader` 切成新 section；`Python · beginner` 的 level 併回前一顆技能；`SQL(ORM)`、`Vue(2/3)` 保留括號（只有真的寫 level 才拆）。
   - 條列式學歷：日期印在標題下方時，下一個日期前面的短標題行歸給下一個 entry，不再併進上一個 entry 的 bullets、也不再讓「只有日期」的 entry 被丟掉。
   - Languages：`English` + `— Fluent` 兩行合併成一個 item。
   - Personal：location 改成逐行比對，避免「姓名 + 地區」跨行黏成一個假 location（連帶讓 headline 只取職稱）。
   - `project` 併入 `projects` 別名（來源同時有 `Project` 與 `Projects`）。
3. 測試
   - `tests/fixtures/make-pdf-fixtures.py`：新增 `real-world-sidebar.pdf`（A4 595.28×841.89、rail chip 各自起始 x、gutter ~55px、日期在標題下方、單頁）。**內容全部是假資料**，真檔沒有進 repo。
   - `tests/e2e/import-layout.spec.ts`：新增真世界版式的匯入流程（不開 picker、section 齊全、零文字遺失、Skills 在 rail）。
   - `tests/unit/import-layout.spec.ts`：新增 chip rail 幾何的 `detectColumns` 單元測試。

### 第二輪（結構修正）

- `projects` 區塊改用專用的 `parseProjectBlock`：一個 "Projects" 標題一個 section，每個標題帶日期的專案是一個 item，`Tech:` 行與所有換行中的 bullet 併回該 item 的 description（`<p>` + `<ul>`）。
- 多個 `Project` / `Projects` 標題合併成同一個 section；`project` 加入 alias。
- 藏在 projects 區塊裡的下一個職位（職稱 + 公司 + 地點樣式，例如標題行只有職稱與起始月份）拉回 Work Experience，接在最後一筆之後。
- 證照的日期只留在 date 欄，`subtitle` 不再重複；`recoverMissingLines` 不再把已當作 section 標題的行（例如 `Project` 對上 `Projects`）誤判為遺失。
- 合成 fixture 加入「projects 中夾一份工作」「多個 Project/Projects 標題」「Tech + 多行 bullet」與「證照日期」情境，E2E 斷言 item 數、單一 projects section、第二份工作、證照 subtitle。
- `.handoff` 內所有業主真檔的可識別資訊已改寫成中性描述；fixture 全為假資料。

## 真檔驗證（本機，`page.pdf` 不涉及）

- `COLUMNS = {splitX:195.5, pageWidth:595.28, railSide:'left', ratio:0.328}`
- `TEMPLATE = sidebar`，`PICKER = 0`（自動套用，未詢問）
- Sections：`Professional Summary`（315 字元）／`Work Experience` **2 items**（Software Engineer、Programmer 2022-07–present）／`Projects` **1 section、4 items**（No-Code、Real-Time、Wallet、localcvbuilder；Tech 與 bullets 都在 description）／`Education` 2／`Skills` 3 組／`Certifications` 2（subtitle 不含日期）／`Languages` 3，**沒有 `Other information`**（零遺失）
- Summary 有內容（315 字元）；Skills 3 組：Languages（TypeScript / SQL / Python beginner）、Frameworks（React / Vue(2/3) / Tailwind CSS / Zustand / Pinia / Express / Fastify / Redis / SQL(ORM) / Node.js）、Tools & Platforms（Github Copilot Certified / Multi-Agent / Docker / Git）
- 左欄實際渲染：contact、Education、Skills、Certifications、Languages；Skills 不在文件底部
- Personal：姓名、職稱、email、phone、地區、LinkedIn、GitHub 都各自落在正確欄位（業主真檔，本機驗證，未入 repo）。

## 已知限制

- 專案 item 若沒有日期、又不是區塊的第一行，仍可能被視為上一個 item 的 bullet；這份真檔的專案都帶日期或位於標題後第一行，因此不受影響。
- 分頁仍是幾何估算（沿用 v0.3.1 的預算），極端字型或混合模板在頁界可能差 1 頁。
- WebKit 未跑（本機輸入座標環境問題，與產品無關）。

## 驗證指令與結果

- `npx tsc -b` exit 0（= `npm run typecheck`）
- `npm run typecheck:worker` exit 0
- `npm run build` exit 0（8.46s）
- `V03_E2E=1 npx playwright test --project=chromium`：**279 passed / 29 skipped / 0 failed**
- `tests/e2e/import-layout.spec.ts` 3/3、`tests/unit/import-layout.spec.ts` 7/7
- 沒有 `lint` script（repo 一向如此），以 typecheck 代替

## 邊界

- 分支 `fix/import-layout-real-pdf`，base `master d066a68`；未 push、未部署。
- 沒動 `detectColumns` 以外的偵測門檻值；列印／分頁路徑未觸碰。
