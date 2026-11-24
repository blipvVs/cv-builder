# QA 狀態 — cv-builder

> 最後更新：2026-11-24 14:10 · 維護：測試上線
> 這份只回答「測了什麼、過不過、能不能發布」。產品進度看 [PROJECT-BOARD.md](./PROJECT-BOARD.md)，上市範圍看 [launch-plan.md](./launch-plan.md)。

---

## 0. 一眼看

基準：`feat/sprint2-consolidation`，**受測程式碼 `c5a5f38`（31 顆 ahead of `master`）**，本文件所在的 commit 只加文件。tag `v0.2.0 → 4714875`，`master f9fdf4f`，工作區乾淨。

| 項目 | 狀態 | 備註 |
| --- | --- | --- |
| 發布建議 | **暫不建議** | CI 未實跑、iOS 列印未驗；中文文字層已修好，剩實機與部署後驗證 |
| `npm run typecheck` | **通過** | 含 `tests/`（`64b1800` 起納入） |
| `npm run typecheck:worker` | **通過** | `tsc -p worker/tsconfig.json` |
| `npm run build` | **通過** | 12 秒，dist 11.9 MB（其中 4.07 MB 是 CJK 字型子集，105 檔） |
| `npx playwright test` | **21 passed / 3 skipped / 0 failed** | chromium 12 過、webkit 9 過 3 略；略過的三條都要 `page.pdf()` |
| 真向量 PDF（單頁） | **通過** | 文字可抽取、無點陣圖、無隱形文字層、頁數＝畫面 |
| 八模板向量輸出 | **通過** | chromium 逐一套模板比對頁數與文字 |
| **CJK 文字層（中文姓名／職稱）** | **通過（`c5b82cf`）** | 康熙部首 0；改前 3 個；見 §7.1 |
| 列印按鈕 wiring（兩引擎） | **通過** | `window.print` 呼叫一次、標題進檔名後還原 |
| `emulateMedia('print')` 收起 App | **通過（chromium + webkit）** | 本輪補了 `body.print-active` 的 class 斷言，才是真的守 wiring |
| 刪帳號清備份 | **已修（`1787e9e`，fail-closed）** | 見 §6；尚未在真 D1 上跑過 |
| `npm audit` / bundle secret scan | 上一輪 0 vulnerabilities／無 secret | **本輪未重跑** |
| 404 | **soft 404（200 + 首頁）** | M1 排了前端 NotFound；真 HTTP 404 未做 |
| Safari iOS / Chrome Android 實機 | **未驗證** | 需要實機 |
| GitHub Actions | **未在 GitHub 實跑** | 尚未 push／開 PR |
| 部署後網址驗證 | **未驗證** | 網域延後購買，使用者已決定 |

---

## 1. 自動化資產（全部已進 repo）

| 檔案 | 用途 | commit |
| --- | --- | --- |
| `playwright.config.ts` | preview、chromium + webkit、單 worker、trace／截圖 | `72ca247` |
| `tests/support/console-guard.ts` | console.error／pageerror／unhandledrejection | `72ca247` |
| `tests/support/pdf-text.ts` | 用 `pdfjs-dist` 抽文字、數頁、數 image／invisible text operator | `6d611d7` |
| `tests/smoke/routes.spec.ts` | `/`、`/app`、`/login`、`/privacy`、`/terms` | `72ca247` |
| `tests/e2e/import-edit-export.spec.ts` | 匯入 JSON → 改姓名 → PDF 下載 > 1 KB、`%PDF-` | `72ca247` |
| `tests/e2e/pdf-vector.spec.ts` | 向量文字層、八模板、**CJK 文字層**、列印面收起 App、按鈕 wiring、列印設定指引 | `6d611d7`／`2e78924`／`c5b82cf`／`c5a5f38` |
| `.github/workflows/ci.yml` | quality（typecheck/build/audit/secret）+ Playwright matrix | `1efcd09` |

### 這輪新增的覆蓋

- **CJK 文字層（chromium）**：把姓名與職稱換成中文，`page.pdf()` 後用 pdfjs 抽字，斷言 U+2E80–U+2FDF（康熙部首）為 0、表意字 > 0、姓名與職稱都在。刻意用碼位範圍而不是字串比對，才抓得到「同形異碼」。實測紅→綠：把文件字型堆疊還原成系統字型 → 紅（列出 `⼤=U+2F24 ⽂=U+2F42 ⼯=U+2F2F`）→ 修好 → 綠。
- **`print-active` 的 wiring 斷言**：`expect(body).toHaveClass(/print-active/)`。沒有這一行時，把 `PrintDocument` 的 effect 拿掉測試仍然綠——`.app-shell` 在 `@media print` 本來就無條件收起，`#root` 塌成零高度，`toBeHidden()` 照樣通過。實測：拿掉 effect → 紅（`Received string: ""`）→ 還原 → 綠。
- **列印按鈕 wiring（chromium + webkit）**：stub `window.print`，斷言呼叫一次、`document.title` 在列印當下是 `Elena_Marchetti_Resume_YYYY-MM-DD`、列印後標題還原。
- **`emulateMedia({media:'print'})` 不再 skip**：`.print-root` 可見、`.app-shell` 與 `#root` 隱藏、切回 screen 復原。
- **匯出指引斷言**：「Print settings: A4 · Margins None · Headers off」與 fallback 選單存在。

### 設計原則（實測換來的，不要為了好寫而放寬）

- 測 preview，不測 dev；PDF 只認檔案（>1 KB、`%PDF-`、pdfjs 抽字），不認 toast。
- console 只白名單 `/api/auth/*`（preview 沒有 Worker）。
- 單 worker、不錄影：WebKit 兩 worker 會掉 frame。
- 文字層斷言用碼位範圍（`U+4E00–U+9FFF`／`U+2E80–U+2FDF`），不要用字串相等：同形異碼的字串比對會過，但 ATS 逐字比對會失敗。

---

## 2. 怎麼跑

```bash
npx playwright install chromium webkit      # Linux CI 用 --with-deps
npm run build
npx playwright test                          # 24 條：21 過、3 略
npx playwright test --project=chromium
PLAYWRIGHT_BASE_URL=https://cv.example.com npx playwright test
```

3 條略過的是 `page.pdf()` 的（Chromium 專屬：向量 PDF、八模板、CJK）；其餘列印面／按鈕 wiring／列印指引兩個引擎都跑。

---

## 3. 發布前關卡

### 3.1 每次部署都要

- [ ] `npm run typecheck`、`npm run typecheck:worker`
- [ ] `npm run build`
- [ ] Playwright 21 過、3 略、0 失敗（chromium + webkit）
- [ ] `npm audit --omit=dev --audit-level=high` 無 high/critical
- [ ] bundle 無 `.env`／`.dev.vars`／私鑰樣式字串
- [ ] `npx wrangler deploy --dry-run`
- [ ] 部署後 `PLAYWRIGHT_BASE_URL=... npx playwright test`

### 3.2 首次公開發布（M2/M4）

- [ ] CSP 先 Report-Only 一週再強制
- [ ] `securityheaders.com` ≥ A
- [ ] Safari iOS 實機：編輯、匯入、**列印成 PDF**（含頁首頁尾是否關得掉）
- [ ] Chrome Android 實機：同上
- [ ] **CJK 履歷在實機列印後，PDF 文字層的姓名／職稱可被逐字比對**（headless 已驗，`c5b82cf`；實機管線未驗）
- [ ] 雲端備份：上傳 → 下載還原 → 刪除
- [ ] 刪帳號：`user`／`session`／`cv_backups` 都清掉（程式已 fail-closed，需在真 D1 驗一次）
- [ ] 404 決策（現況 200 + 首頁）
- [ ] 回滾演練（Worker + Pages）

---

## 4. 最近一次執行

| 日期 | commit | 環境 | typecheck | build | playwright | 結論 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-11-24 14:00 | `c5a5f38` | macOS 26.5 / Node 26 / Playwright 1.65.1 | app（含 tests）+ worker 通過 | 通過，12s | **21 過 / 3 略 / 0 敗（36.5s）** | CJK 文字層已解；發布仍卡實機與 CI |
| 2026-11-24 13:00 | `79cd2f4`（`git archive` 快照） | 同上 | app + worker 通過 | 通過，15.5s | 20 過 / 2 略 / 0 敗（1.7m） | M1 收尾當下的關卡 |
| 2026-11-24 12:20 | `12a20fd` | 同上 | 通過 | 通過 | 12/12 | M0 收尾 |
| 2026-11-24 12:05 | `c5a4f1a` | 同上 | 通過 | 通過 | 10/10 | 測試落地前 |

### 本輪（CJK 修正）跑了什麼

- `npm run typecheck`（含 `tests/`）、`npm run typecheck:worker`、`npm run build`
- 完整 Playwright：**21 passed / 3 skipped / 0 failed**（chromium 12、webkit 9 過 3 略）
- **CJK 前後對照**：同一組中文姓名／職稱，五個「模板 + 字型」組合各跑一次 `page.pdf()` + pdfjs 抽字（見 §7.1）
- 兩條「會紅」驗證：字型堆疊還原 → CJK 測試紅；`print-active` effect 拿掉 → 列印面測試紅。兩者都還原後綠
- 字型載入實測：英文介面 0 個 CJK 字型檔；輸入中文姓名＋職稱後多抓 5 個 subset、297 KB

### 本輪沒跑

- `npm audit`、bundle secret scan（上一輪 0／無）
- GitHub Actions 真實執行（未 push）
- Safari iOS / Chrome Android 實機列印
- 真 D1 上的刪帳號驗證（只有程式碼審查 + 程式開發本機 wrangler 實測）
- CJK 在 Acrobat／Preview 的目視結果與 font panel（見 §7.1 的嵌入說明）
- 404 修正

---

## 5. git hygiene（`c5a5f38`）

| 檢查 | 結果 |
| --- | --- |
| `git ls-files` 含 `.env`／`.dev.vars`／`.wrangler/`／`dist/` | 0 筆 |
| 工作區 | 乾淨（`git status` 0） |
| 歷史新增檔案掃描 | 只有 `.dev.vars.example`（範例） |
| `git check-ignore .env .dev.vars .wrangler dist` | 全部命中 |
| tag | `v0.2.0 → 4714875`（annotated） |
| `master` | 仍是 `f9fdf4f`，未 push |

---

## 6. 已知問題與風險

| 嚴重度 | 問題 | 影響 | 狀態 |
| --- | --- | --- | --- |
| ~~P1（中文市場）~~ | ~~CJK 文字層部分漢字變成康熙部首~~ | — | **已修（`c5b82cf`）**，headless 實測部首 0；實機未驗，見 §7.1 |
| 中 | 文件字型新增自帶 Noto Sans TC（4.07 MB／105 個 subset） | dist 由 8.1 MB 增到 11.9 MB；使用者只下載用到的 subset（中文姓名＋職稱 = 5 檔／297 KB） | 換來 CJK 文字層正確；不進 service worker precache |
| 中 | 中文在襯線模板（Merriweather／Lora）用無襯線 CJK 字 | 視覺不一致，文字層不受影響 | 未解；要一致得再加 Noto Serif TC（另一份 4.5 MB），成本待決定 |
| 中 | PDF 是 html2canvas 點陣 fallback 仍存在（`Download image PDF`） | 使用者若選 fallback，ATS 讀不到；主路徑已是向量 | 保留為 fallback，文件已標示；不擋上線 |
| 中 | 列印對話框的頁首／頁尾關不掉（瀏覽器控制） | 使用者沒關就會印出日期／網址 | 已在 UI 與匯出選單寫指引（`2e78924`）；實機要確認文案看得懂 |
| 中 | 404 仍是 200 + 首頁 | 垃圾路徑被索引、缺 chunk 回 HTML | M1 排前端 NotFound；真 404 留 M4 |
| 中 | CI 未在 GitHub 實跑 | matrix／artifact／dry-run 都未經真實 runner | push 後看第一輪 |
| 低 | Safari／iOS 列印未驗 | iOS 的列印管線與 macOS WebKit 不同 | 需實機 |
| 低 | CJK 字型在 PDF 裡是 Type3 子集 | 文字可抽、有 ToUnicode、charproc 是向量繪圖；但某些 PDF 檢視器的 font panel 只顯示 Type3 | 不影響抽取；未做目視驗證 |
| 低 | preview 沒有 auth Worker | `/login`、`/app` 會有 `/api/auth/*` 500 | 測試已白名單；production 出現就是 Worker 掛了 |

### 刪帳號清備份（上輪 P1）— 已修，`1787e9e`

- `worker/index.ts` 新增 `purgeUserBackups()`：D1 binding 缺失 → throw；沒有 `cv_backups` 表 → 視為 0 列；刪除後**讀回 COUNT**，不為 0 就 throw。
- 兩處掛勾：`user.deleteUser.beforeDelete` 與 `databaseHooks.user.delete.before`，都走 fail-closed wrapper；purge 失敗會回 500 `BACKUP_PURGE_FAILED`，帳號不會被刪，可重試。
- **怎麼驗**（修好後在 staging／本機 D1）：
  1. 登入、存一份加密備份 → `SELECT COUNT(*) FROM cv_backups WHERE user_id = '<id>'` = 1
  2. UI 刪帳號
  3. 同一個 query = 0；`user`、`session` 也查不到該 id
  4. 反向測試：故意拿掉 `DB` binding 或讓表不可寫 → 刪帳號應回 500，且帳號仍在
- 程式開發已在本機 `wrangler dev --local` 跑過 1–4（含故意讓 DELETE 失敗的 500），**真 D1 仍未驗**。

---

## 7. 列印邊界實測

### 7.1 CJK：已修（`c5b82cf`）

**根因**：Chromium 產 PDF 的 ToUnicode 映射取自嵌入字型的 cmap。macOS 系統中文字型（PingFang／Hiragino／Heiti／Songti）同時把「大」「文」「工」「人」對到康熙部首 U+2F24／U+2F42／U+2F2F／U+2F08，Chromium 取較低碼位 → 文字層變成「陳⼤⽂」。用同一串字換字型即可分辨：`Arial Unicode MS` 部首 0，系統四款都中。

**修法**：文件字型堆疊在拉丁字型之後加入自帶的 Noto Sans TC（`@fontsource-variable/noto-sans-tc`，unicode-range 切檔，按需下載）。拉丁字仍用原本的字型，只有漢字落到 Noto。

**前後對照**（同一串中文姓名「陳大文」＋職稱「資深前端工程師」，chromium headless，`page.pdf()` + pdfjs）：

| 模板／字型 | 改前 表意字／部首 | 改後 表意字／部首 | 頁數（PDF／畫面） | 姓名可抽 |
| --- | --- | --- | --- | --- |
| Executive / Inter | 7 / **3** | 10 / **0** | 2 / 2（改前後一致） | 改前 ✗ → 改後 ✓ |
| Split Sidebar / Inter | 7 / **3** | 10 / **0** | 2 / 2 | 改前 ✗ → 改後 ✓ |
| Editorial / Lora | 7 / **3** | 10 / **0** | 2 / 2 | 改前 ✗ → 改後 ✓ |
| Compact ATS / Roboto | 7 / **3** | 10 / **0** | 2 / 2 | 改前 ✗ → 改後 ✓ |
| Career Timeline / JetBrains Mono | 7 / **3** | 10 / **0** | 2 / 2 | 改前 ✗ → 改後 ✓ |

改前的部首固定是 `⼤=U+2F24 ⽂=U+2F42 ⼯=U+2F2F`；改後抽出文字為 `陳大文資深前端工程師…`（U+4E00–U+9FFF）。

**字型嵌入**：PDF 內拉丁字是 2 個 `CIDFontType2` 子集（`Inter-Regular`、`Inter-Bold`，有 FontFile）；中文走 6 個 Type3 子集字型，每個字組一個（`陳`、`大文`、`資前工程`…）。Type3 的 CharProc 就是向量繪圖指令，且有 ToUnicode，所以文字層成立、也不是點陣——同一份 PDF 的 image operator 數是 0。沒有 `pdffonts` 可列完整字型表，目視未驗。

**重現**：`node cjk-probe/app-cjk-templates.mjs <label>`（需 `npm run preview` 在 :4173）；改前用 `git stash` 還原字型堆疊即可重跑同一支。

### 7.2 照片 + 多頁：頁數一致（`79cd2f4`）

```
uiLabel: "3 / 1 page"   uiPages: 3   pdfPages: 3   match: true
photoInPreview: true    photoInPrintRoot: 1   imagePaint ops: 1 (page 1)
bytes: 85,616
```

- 14 段經歷 + 照片 → 畫面 3 頁、PDF 3 頁；照片確實畫進 PDF（1 個 image operator，在第 1 頁）。

### 7.3 landing 在 print media：不是白頁（`79cd2f4`）

```
h1Visible: true   bodyChars: 7,385   bodyHasHeadline: true
pdfPages: 9       pdfHasHeadline: true   pdfHasCvBuilder: true   pdfTextChars: 7,477
landing-print.pdf: 494,507 B
```

- `1ce11fd` 把 `:has()` 拆掉後沒有回歸：landing 列印仍輸出完整內容。
- `/app` 在 print media：`appHidden: true`、`rootHidden: true`、`printVisible: true`，不會印兩份。

---

## 8. 未驗證（需要實機／憑證／使用者）

- Safari iOS 實機列印（對話框、頁首頁尾、分頁）
- Chrome Android 實機列印
- CJK 在實機列印管線的結果，以及 Acrobat／Preview 的目視與 font panel
- 真 D1 的刪帳號流程
- GitHub Actions 首次實跑
- Cloudflare Pages／Worker 實際網址（**網域依使用者決定延後到所有 feature／bug 完成後才買**）
- 網域、OAuth 憑證、Resend 網域、金流

---

## 9. 下一步（測試上線）

1. push／開 PR，看 CI 第一輪（quality + chromium + webkit）
2. 實機補 iOS／Android 列印與中文履歷列印，把輸出貼回 §4
3. M1 的 NotFound 落地後，補一條「未知路徑顯示 NotFound」的 smoke
4. 襯線模板的中文字型（Noto Serif TC）要不要加，等市場語言與 bundle 預算決定
5. 部署後跑 §3.1 整輪，並用真實帳號驗 §3.2 的刪帳號與備份
