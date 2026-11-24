# QA 狀態 — cv-builder

> 最後更新：2026-11-24 15:20 · 維護：測試上線
> 這份只回答「測了什麼、過不過、能不能發布」。產品進度看 [PROJECT-BOARD.md](./PROJECT-BOARD.md)，上市範圍看 [launch-plan.md](./launch-plan.md)。

---

## 0. 一眼看

基準：`feat/sprint2-consolidation`，**受測程式碼 `6812d9e`（35 顆 ahead of `master`）**，本文件所在的 commit 只加文件。tag `v0.2.0 → 4714875`，`master f9fdf4f`，工作區乾淨。

| 項目 | 狀態 | 備註 |
| --- | --- | --- |
| 發布建議 | **暫不建議** | 只剩 iOS／Android 實機列印與部署後驗證；CI 已首跑全綠 |
| `npm run typecheck` | **通過** | 含 `tests/`（`64b1800` 起納入） |
| `npm run typecheck:worker` | **通過** | `tsc -p worker/tsconfig.json`（含共用的 `src/lib/backupLimits.ts`） |
| `npm run build` | **通過** | 7–15 秒，dist 17.5 MB（CJK 無襯線 4.07 MB＋襯線 5.56 MB，皆按需下載） |
| `npx playwright test` | **43 passed / 3 skipped / 0 failed** | 46 條：chromium 23 過、webkit 20 過 3 略；略過的三條都要 `page.pdf()` |
| 真向量 PDF（單頁） | **通過** | 文字可抽取、無點陣圖、無隱形文字層、頁數＝畫面 |
| 八模板向量輸出 | **通過** | chromium 逐一套模板比對頁數與文字 |
| **CJK 文字層（中文姓名／職稱）** | **通過（`c5b82cf`）** | 康熙部首 0；改前 3 個；見 §7.1 |
| **JSON 匯入驗證＋schema migration** | **通過（`7db318d`）** | 六類壞檔都回人話、都不寫 store；舊檔升級內容不變；見 §1.1 |
| **雲端備份上限（1.2 MB）** | **通過（`0dce59c`）** | 超限回可行動訊息、伺服器分得出 413／400；見 §1.2 |
| 列印按鈕 wiring（兩引擎） | **通過** | `window.print` 呼叫一次、標題進檔名後還原 |
| `emulateMedia('print')` 收起 App | **通過（chromium + webkit）** | 本輪補了 `body.print-active` 的 class 斷言，才是真的守 wiring |
| 刪帳號清備份 | **已修（`1787e9e`，fail-closed）** | 見 §6；尚未在真 D1 上跑過 |
| `npm audit` / bundle secret scan | **通過（CI run #1）** | 0 vulnerabilities、dist 無 env／憑證樣式字串 |
| GitHub Actions | **已首跑全綠（`cf1f3ff`，2m49s）** | quality 51s、chromium 12 過、webkit 9 過 3 略；as v4 有 Node 20 警告，本輪升 v7 後**未再跑** |
| 404 | **soft 404（200 + 首頁）** | M1 排了前端 NotFound；真 HTTP 404 未做 |
| Safari iOS / Chrome Android 實機 | **未驗證** | 需要實機 |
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
| `tests/e2e/import-validation.spec.ts` | 十種壞檔走真對話框、IndexedDB 前後比對、舊格式升級 | `7db318d` |
| `tests/e2e/pdf-vector.spec.ts` | 向量文字層、八模板、**CJK 文字層**、列印面收起 App、按鈕 wiring、列印設定指引 | `6d611d7`／`2e78924`／`c5b82cf`／`c5a5f38` |
| `tests/unit/schema-migrations.spec.ts` | migration registry、深度上限、JSON Resume 分支（Node，不開頁面） | `7db318d` |
| `tests/unit/backup-limits.spec.ts` | 真 WebCrypto 往返、1.2 MB 邊界、413／400 區分 | `0dce59c` |
| `.github/workflows/ci.yml` | quality（typecheck/build/audit/secret）+ Playwright matrix | `1efcd09`／`9673c82` |

### 1.1 匯入驗證（`7db318d`）

每個 JSON 檔在碰到 store 之前先過一道閘：

1. `File.size > 15 MB` → 在讀檔前就拒絕（不進記憶體）
2. 字元級別掃描括號深度（字串內的括號不算，上限 64 層）→ 在 `JSON.parse` 之前
3. 讀 `schemaVersion`：缺欄位或 `0` 升級到 1；`999`、非數字、負數、非整數都拒絕，訊息點名版本
4. zod 驗形（personal 必須是物件、sections 1–60 條、字串／陣列／照片有上限），第一個問題翻成人話並帶欄位路徑

測試（`import-validation.spec.ts`，真對話框 `#cv-file`）：

| 壞檔 | 使用者看到 |
| --- | --- |
| 截斷 JSON | not valid JSON… looks truncated |
| `personal` 是陣列 | the personal details block is not an object |
| `sections` 是字串 | the sections list is missing or is not a list |
| `schemaVersion: 999` | created by a newer version of cv-builder (format v999) |
| `schemaVersion: "one"` | …not a version cv-builder can read |
| 缺 `sections`／空陣列 | the sections list is missing…／the sections list is empty |
| 純文字／二進位垃圾 | not valid JSON |
| 16 MB | larger than 15 MB（在 `File.size` 就擋） |

每個失敗案例都對照「匯入前的 IndexedDB 紀錄」與「姓名欄位」，證明沒有偷存草稿、沒有動到已開啟的文件。舊格式（無 `schemaVersion`）fixture 匯入後拿到姓名與內文，Node 測試再斷言升級只加版本標記、內容逐欄相等。

### 1.2 雲端備份上限（`0dce59c`）

- 上限與建議句放在 `src/lib/backupLimits.ts`，瀏覽器（上傳前量 ciphertext）與 Worker（同一道 gate）共用，訊息不會分岔。
- 60 KB 照片（480 px 代表值）＋10 段經歷 → 加密後 < 1,200,000 字元，解密回來內容不變。
- 1.6 MB 照片 → 訊息寫出「約幾 KB、超出幾 KB、縮照片或改用本機 JSON 備份」。
- Worker：合法但過大 → **413 `backup_too_large`**；不是加密 payload → **400 `invalid_payload`**。仍 fail-closed。

### 設計原則（實測換來的，不要為了好寫而放寬）

- 測 preview，不測 dev；PDF 只認檔案（>1 KB、`%PDF-`、pdfjs 抽字），不認 toast。
- console 只白名單 `/api/auth/*`（preview 沒有 Worker）。
- 單 worker、不錄影：WebKit 兩 worker 會掉 frame。
- 文字層斷言用碼位範圍（`U+4E00–U+9FFF`／`U+2E80–U+2FDF`），不要用字串相等：同形異碼的字串比對會過，但 ATS 逐字比對會失敗。
- 「壞檔不寫 store」用 IndexedDB 前後比對，不是只看有沒有錯誤訊息。

---

## 2. 怎麼跑

```bash
npx playwright install chromium webkit      # Linux CI 用 --with-deps
npm run build
npx playwright test                          # 46 條：43 過、3 略
npx playwright test --project=chromium
PLAYWRIGHT_BASE_URL=https://cv.example.com npx playwright test
```

3 條略過的是 `page.pdf()` 的（Chromium 專屬）；其餘列印面／按鈕 wiring 兩個引擎都跑。`tests/unit/` 是純 Node 測試，仍會依 matrix 各跑一次（快，且不影響可信度）。

---

## 3. 發布前關卡

### 3.1 每次部署都要

- [ ] `npm run typecheck`、`npm run typecheck:worker`
- [ ] `npm run build`
- [ ] Playwright 43 過、3 略、0 失敗（chromium + webkit）
- [ ] `npm audit --omit=dev --audit-level=high` 無 high/critical
- [ ] bundle 無 `.env`／`.dev.vars`／私鑰樣式字串
- [ ] `npx wrangler deploy --dry-run`
- [ ] 部署後 `PLAYWRIGHT_BASE_URL=... npx playwright test`

### 3.2 首次公開發布（M2/M4）

- [ ] CSP 先 Report-Only 一週再強制
- [ ] `securityheaders.com` ≥ A
- [ ] Safari iOS 實機：編輯、匯入、**列印成 PDF**（含頁首頁尾是否關得掉）
- [ ] Chrome Android 實機：同上
- [ ] **CJK 履歷列印後，PDF 文字層的姓名／職稱可被逐字比對**（已修 `c5b82cf`，實機再確認一次）
- [ ] 雲端備份：上傳 → 下載還原 → 刪除（含 480 px 照片 + 10 段經歷的實際大小）
- [ ] 刪帳號：`user`／`session`／`cv_backups` 都清掉（程式已 fail-closed，需在真 D1 驗一次）
- [ ] 404 決策（現況 200 + 首頁）
- [ ] 回滾演練（Worker + Pages）

---

## 4. 最近一次執行

| 日期 | commit | 環境 | typecheck | build | playwright | 結論 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-11-24 15:10 | `6812d9e` | macOS 26.5 / Node 26 / Playwright 1.65.1 | app（含 tests）+ worker 通過 | 通過，7.4s（增量）／15.3s（冷） | 43 過 / 3 略 / 0 敗（52s） | 可當關卡；發布卡實機 |
| 2026-11-24 14:0x | `cf1f3ff` | **GitHub Actions run #1**（Node 22） | 通過 | 通過 | chromium 12 過、webkit 9 過 3 略 | 首次 CI 真跑全綠，2m49s |
| 2026-11-24 13:00 | `79cd2f4`（`git archive` 快照） | macOS 26.5 / Node 26 | app + worker 通過 | 通過，15.5s | 20 過 / 2 略 / 0 敗 | 可當關卡 |
| 2026-11-24 12:20 | `12a20fd` | 同上 | 通過 | 通過 | 12/12 | M0 收尾 |

### 本輪（M1 ②／④）跑了什麼

- `npm run typecheck`（含 `tests/`）、`npm run typecheck:worker`、`npm run build`
- 完整 Playwright：**43 passed / 3 skipped / 0 failed**
- 匯入壞檔十種（含 16 MB）走真對話框，逐案比對 IndexedDB
- 舊格式 fixture 匯入，Node 端斷言 migration 只加版本標記
- 備份上限：真 WebCrypto 加密／解密往返＋1.2 MB 邊界＋413／400 區分
- `git log`／`git ls-files` 檢查：新增依賴只有 `zod` 與 `@fontsource-variable/noto-serif-tc`

### 本輪沒跑

- CI 升 actions v7 後的實跑（等 push）
- Safari iOS / Chrome Android 實機列印
- 真 D1 上的備份上傳／刪帳號（需要帳號與 `database_id`）
- 襯線中文字型的實際下載量（機制與無襯線相同，未逐檔量測）
- `npm audit`、bundle secret scan（本輪只靠既有 CI job，未重跑）

---

## 5. git hygiene（`6812d9e`）

| 檢查 | 結果 |
| --- | --- |
| `git ls-files` 含 `.env`／`.dev.vars`／`.wrangler/`／`dist/` | 0 筆 |
| 工作區 | 乾淨（`git status` 0） |
| 歷史新增檔案掃描 | 只有 `.dev.vars.example`（範例） |
| `git check-ignore .env .dev.vars .wrangler dist` | 全部命中 |
| tag | `v0.2.0 → 4714875`（annotated） |
| 分支 | `feat/sprint2-consolidation`，`master f9fdf4f` 未動，無 force push |

---

## 6. 已知問題與風險

| 嚴重度 | 問題 | 影響 | 狀態 |
| --- | --- | --- | --- |
| **已修（P1，中文市場）** | **CJK 文字層部分漢字變成 Kangxi Radicals**（`陳⼤⽂`；208 個 CJK 字中 16 個） | 沒有 NFKC 的 ATS 逐字比對會失敗 | **`c5b82cf` 已修**：文件字型堆疊加自帶 Noto Sans TC；改後部首 0、表意字 10、姓名職稱可抽。根因與數據見 §7.1 |
| 低（新增） | 中文走 Type3 子集，無 `BaseFont` 可列 | 文字層正確（有 CharProc＋ToUnicode），但無法用 `pdffonts` 具名驗證 | 抽取已驗；Acrobat／Preview font panel 未驗 |
| 低（新增） | 襯線模板的中文改用 Noto Serif TC | dist +5.56 MB（106 個子集檔） | 只在漢字出現時下載、不進 SW precache；實際下載量未量 |
| 中 | PDF 是 html2canvas 點陣 fallback 仍存在（`Download image PDF`） | 使用者若選 fallback，ATS 讀不到；主路徑已是向量 | 保留為 fallback，文件已標示；不擋上線 |
| 中 | 列印對話框的頁首／頁尾關不掉（瀏覽器控制） | 使用者沒關就會印出日期／網址 | 已在 UI 與匯出選單寫指引（`2e78924`）；實機要確認文案看得懂 |
| 中 | 404 仍是 200 + 首頁 | 垃圾路徑被索引、缺 chunk 回 HTML | M1 排前端 NotFound；真 404 留 M4 |
| 低 | actions v7 尚未實跑 | v5/v7 的 ESM 與 PR 預設只在文件上核對 | push 後看下一輪 |
| 低 | Safari／iOS 列印未驗 | iOS 的列印管線與 macOS WebKit 不同 | 需實機 |
| 低 | preview 沒有 auth Worker | `/login`、`/app` 會有 `/api/auth/*` 500 | 測試已白名單；production 出現就是 Worker 掛了 |

### 已關閉（不是現行風險）

- **刪帳號清備份**（上輪 P1，`1787e9e`）：D1 binding 缺失 → throw；沒有 `cv_backups` 表 → 0 列；刪除後讀回 COUNT，不為 0 就 throw；兩個 hook 都 fail-closed。**真 D1 未驗。**
- **匯入零防線**（本輪）：見 §1.1。
- **備份超過 1.2 MB 被說成格式壞**（本輪）：見 §1.2。
- **列印收起靠 `:has()`**（`1ce11fd`）：`index.css` 已 0 處。
- **CI Node 20 警告**（`9673c82`）：三個 action 升 v7（API 查證 tag 存在、`runs.using: node24`），待實跑確認。

### 刪帳號清備份的驗法（修好後在 staging／本機 D1）

1. 登入、存一份加密備份 → `SELECT COUNT(*) FROM cv_backups WHERE user_id = '<id>'` = 1
2. UI 刪帳號
3. 同一個 query = 0；`user`、`session` 也查不到該 id
4. 反向測試：故意拿掉 `DB` binding 或讓表不可寫 → 刪帳號應回 500，且帳號仍在

---

## 7. 列印邊界實測（`79cd2f4` 快照，chromium headless）

產物：`/Users/genshi/.openmausbot/workspaces/04c06241-00d8-4a14-8d3f-8172b1af15f4/M1-qa-2026-11-24/artifacts/`
`print-cjk.pdf`、`print-multipage-photo.pdf`、`landing-print.pdf`、`landing-print.png`、`app-print.png`

> 這一節保留的是**修好之前**的量測，作為日後回歸的對照組。CJK 那項已在 `c5b82cf` 修正。

### 7.1 CJK：文字層有中文，但 16 個字被映射成 Kangxi Radicals（已修）

做法：匯入中文 JSON（姓名「陳大文」、職稱「資深前端工程師」、兩段中文經歷），等 `.print-root` 出現中文，`page.pdf({printBackground, preferCSSPageSize})`，再用 `pdfjs-dist` 抽文字。

```
printRootHasName: true        pdfHasName: false
printRootHasHeadline: true    pdfHasHeadline: false
cjkCharCount(統一漢字): 192    pages: 1    PDF bytes: 224,970
抽取姓名 raw: "陳⼤⽂資深前端⼯程師…"
Kangxi 字（16）: ⼤ ⽂ ⼯ ⼈ ⼋ ⾯ ⼩ ⾃ ⼯ ⾦ ⼈ ⾸ ⾯ ⼯ ⼦ ⾦
```

- 這是 PDF 檔內的 ToUnicode 映射，不是 pdfjs 的顯示問題（原始 bytes 內可找到 `2F24`）。
- **根因是字型 cmap**：同一串字換字型就換結果——系統 fallback／PingFang TC／Hiragino／Heiti／Songti 都有 5–6 個部首，Arial Unicode MS 是 0。macOS 系統中文字型把「大」「文」「工」「人」同時對到 U+2F24／U+2F42／U+2F2F／U+2F08，Chromium 寫 ToUnicode 時取低位碼。
- **修法**：文件字型堆疊在拉丁字後加自帶的 Noto Sans TC（`@fontsource-variable/noto-sans-tc`，unicode-range 切檔）。改後 5 個模板實測部首 0、表意字 10、姓名職稱可抽，PDF 58,459 → 61,108 bytes。
- 回歸測試在 `tests/e2e/pdf-vector.spec.ts`：用碼位範圍斷言（U+2E80–U+2FDF 為 0），刻意不用字串相等。
- 重現腳本：`M1-qa-2026-11-24/scripts/print-boundaries.mjs`、`cjk-detail.mjs`、`analyze.mjs`。

### 7.2 照片 + 多頁：頁數一致

```
uiLabel: "3 / 1 page"   uiPages: 3   pdfPages: 3   match: true
photoInPreview: true    photoInPrintRoot: 1   imagePaint ops: 1 (page 1)
bytes: 85,616
```

### 7.3 landing 在 print media：不是白頁

```
h1Visible: true   bodyChars: 7,385   bodyHasHeadline: true
pdfPages: 9       pdfTextChars: 7,477   landing-print.pdf: 494,507 B
```

- `1ce11fd` 把 `:has()` 拆掉後沒有回歸。`/app` 在 print media：`appHidden: true`、`rootHidden: true`、`printVisible: true`，不會印兩份。

---

## 8. 未驗證（需要實機／憑證／使用者）

- Safari iOS 實機列印（對話框、頁首頁尾、分頁）
- Chrome Android 實機列印
- CJK 在 Acrobat／Preview 的字型面板（Type3 子集沒有 BaseFont 可具名）
- 襯線中文字型在文件中的實際下載量與視覺（機制同無襯線，未逐檔量測）
- 真 D1：加密備份上傳／還原／刪除、刪帳號清備份
- 升 actions v7 後的 CI 實跑
- Cloudflare Pages／Worker 實際網址（**網域依使用者決定延後到所有 feature／bug 完成後才買**）
- 網域、OAuth 憑證、Resend 網域、金流

---

## 9. 下一步

1. push 這 5 顆，看 CI（v7 + 新的 46 條測試）是否仍全綠
2. M1 ③ CSP：先 Report-Only
3. M1 的 NotFound 落地後，補一條「未知路徑顯示 NotFound」的 smoke
4. 有實機時補 iOS／Android 列印，把輸出貼回 §4
5. 真 D1 上跑一次備份往返與刪帳號，補進 §3.2
