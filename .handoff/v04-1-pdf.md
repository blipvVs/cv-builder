# v0.4.1：移除 GitHub／開源，加入「一鍵存 PDF」

來源：業主 2026-11-27 11:33（Chief 對話）。基線 `master` = `872e191`，正式站 Worker `8233ff4e`。
分支：`feat/v04-1-save-pdf`。版本：`0.4.1`。

## 1. GitHub／開源全部移除（不是隱藏，是刪除）

業主定案：repo 維持 private、網站不再出現 GitHub 或任何「開源／MIT」字樣。

| 位置 | 處理 |
| --- | --- |
| `src/lib/site.ts` | 刪 `GITHUB_URL`、`GITHUB_LINK_ENABLED`（含註解） |
| `SiteShell.tsx` | 刪 header nav 的 GitHub 連結、footer 的 GitHub 與「Open source · MIT licensed」 |
| `LandingPage.tsx` | 刪 `#open-source` 窄帶整段、FAQ `openSource` 條目 |
| `SupportPage.tsx` | 刪 repo 入口與「star the repository」 |
| `LegalPage.tsx` | Terms §5 刪「source code is published under the MIT licence」段 |
| `docs/legal/TERMS.md`／`PRIVACY.md` | 同步刪 MIT 段、更新狀態行 |
| i18n ×5 | 刪 10 個 key（`site.github`、`site.githubTitle`、`footer.github`、`footer.license`、`landing.faq.openSource.*`、`landing.open.*`）、死 key `gate.free`／`topbar.pdf`／`topbar.pdfOptions`；改寫 `landing.badge`（去掉 Open source）、`landing.meta.description`、`support.otherWays` |
| `src/index.css` | 刪 `.landing-open` 樣式群 |

驗收：`rg -i "open source|ssgterrence|MIT licensed" src public docs/legal` = **0**
（`src/lib/sampleData.ts`、`ResumeShowcase` 的使用者履歷 sample 內 `github.com/alexm`／`github.com/elenamarchetti` 不計，站方沒有連結到它們）。

保留：`LICENSE` 檔仍在 private repo，網站不再聲稱開源或 MIT。

## 2. 一鍵 Save PDF：選型與實作

### 選型：raster + 無字型文字層（不是向量）

- **為什麼不是向量**：8 個模板的背景／側欄色塊／banner 底色／skill pill／timeline 圓點都是 CSS 繪製，DOM 幾何只能取到文字與矩形位置，重畫等於把 8 個模板用 PDF 指令重寫一遍；任何一點色塊或圓角偏差都會被業主當成走版。列印路徑已經是向量（瀏覽器自己的分頁器），保留給要最銳利文字的人。
- **為什麼不用「嵌入 webfont 子集」的隱形文字層**（第一版做法）：文件用 Noto Sans TC，它**沒有簡體、假名、諺文**；那些字是作業系統字型畫的，程式讀不到字型檔，於是 `陈大文` 被抽成 ` 大文`（實測）。補 Noto SC／JP／KR 會讓 `dist` 從 18 MB 漲到 30 MB 以上，超過 Cloudflare Worker 靜態資產上限。
- **定案**：頁面用 3× 點陣（≈288 dpi，JPEG 0.95），文字層用 **`Type0` + `Identity-H` + `ToUnicode`、不嵌入字型的 CID font**（掃描件 OCR 文字層的標準形狀）。檢視器顯示時替代字型被 `3 Tr` 隱形，抽取器一律讀 `ToUnicode`，所以**任何文字系統**（繁中、簡中、日文假名、諺文、拉丁、西里爾）都抽得出來，且檔案不因字型變大。
- UI 誠實標示：兩顆下載按鈕的 `title` 直說「高解析度圖片＋可選取文字層；要最銳利的向量文字請用 Print → Save as PDF」，成功 toast 帶檔名，失敗 toast 帶「改用列印」的出路。

### 分頁：與畫面 sheet 同一套算法

`src/lib/pagination.ts`
- 新增 `planPagination(blocks, contentHeight, pageHeight, budget)` → `{ pages, slices }`，把「`break-inside: avoid` 的區塊整塊推到下一頁」算成實際的切片範圍；`paginationBudget()` 統一 preview 的預算算法。
- `PreviewPane` 的頁數標籤改讀 `planPagination().pages`，**匯出器畫的就是同一份 `slices`**，所以「PDF 頁數 = 畫面張數」是同一份計算，而不是兩個估計碰巧相等。
- 第一頁跨頁的區塊會整塊移到下一頁，前一頁底部留白——與瀏覽器列印一致（實測 seed 履歷：第 1 頁收在 SKILLS、第 2 頁從 SELECTED PROJECTS 開始）。

### 檔案

| 檔案 | 角色 |
| --- | --- |
| `src/lib/pdfExport.ts` | `downloadResumePdf(surface, pageSize, filename)`：量測 → `planPagination` → html2canvas 3× → 逐頁切 JPEG 0.95 → pdf-lib 建頁 → 文字層（`GlyphTable` + `addTextFont`）；`printResumePdf` 不變 |
| `src/lib/savePdf.ts` | 把 `.print-root .page-sheet` **clone** 到離屏可見容器（與列印同一份 DOM，免 React 二次渲染時序），跑匯出；`runSaveResumePdf(t)` 管 busy flag 與 toast |
| `src/store/useUiStore.ts` | `pdfBusy` / `setPdfBusy`（不持久化） |
| `src/components/layout/TopBar.tsx` | 主按鈕改「Download PDF」（spinner＋disabled），下拉菜單加一個下載項，列印保留 |
| `src/components/preview/PreviewPane.tsx` | 工具列加主色下載鈕（`data-testid="download-pdf-preview"`），列印鈕保留 |
| `src/index.css` | `.pdf-export-surface`（`position: fixed; left: -30000px`，可量測但看不到）、`.icon-btn--pdf`、spinner |

關鍵修法（第一版踩到的坑，留在程式註解裡）：
1. **html2canvas 只等 `fonts.ready`，不等 `<link rel=stylesheet>`**。正式建置是單一 500 KB CSS，clone 到 iframe 時樣式還沒到，第一版 PDF 變成瀏覽器預設樣式（30px 標題、單欄）。修法：`onclone` 時把所有 `cssRules` 內聯成 `<style>` 再等 `fonts.ready`。
2. 文字層若用嵌入子集，缺字就靜默消失（見上）。

## 3. 驗證

- `typecheck`／`typecheck:worker`／`build` exit 0；`npm audit` 0。
- Chromium 全量（`npx playwright test --project=chromium`）：**203 passed / 0 failed / 33 skipped**；`V03_E2E=1`：**225 passed / 11 skipped**。
- 新 `tests/e2e/v04/save-pdf.spec.ts`（7 條）：1 頁／多頁頁數＝標籤、Letter、8 模板、五語系（zh-TW／zh-CN／ja／ko 的姓名職稱可抽取且無康熙部首）、產生中 disabled＋進度、toolbar 入口。WebKit 同樣 7 條全過。
- 新 `tests/unit/pagination.spec.ts`（6 條）：分頁算術（整塊推移、預算、尾頁）。
- 列印向量路徑不回歸：`tests/e2e/pdf-vector.spec.ts` 全過（`page.pdf()` 仍是 0 張點陣圖、0 個隱形文字、頁數＝標籤）。
- 檔案大小（A4 seed，2 頁）：1.35 MB（每頁 ≈0.67 MB）；單頁 ≤1.5 MB、整份 ≤4 MB 由測試守住。

## 4. 正式站（2026-11-27）

- 部署：`npm run worker:deploy`（從 `master` `d741dc9` 建置）。
- Worker **`c23af304-dc9c-4d2f-b3ac-d8da5e356e72`**，首頁 `index-pLbUalIf.js`，回滾點 `8233ff4e-608a-42ee-a2a9-0147afaa5ccd`（v0.4.0）。
- `LIVE_VERIFY=1` 正式站 **13/13 passed**：landing／support／footer 0 筆 `github.com/ssgterrence`／`open source`／`MIT licensed`、`#open-source` 不存在、`/support` 只有 BMC、CSP 不變、`/api/cv` 404、**按下 Download PDF 真的下載得到檔案且文字層抽得出來（A4 595.28 × 841.89 pt）**。
- 手動實查：home 200（`index-pLbUalIf.js`）、`/app` 200、`/support` 200、`/terms` 無 MIT／open source、`/api/cv` 404。
