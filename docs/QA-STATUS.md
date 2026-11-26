# QA 狀態 — cv-builder

> 最後更新：2026-11-24 17:58 · 維護：測試上線
> 這份只回答「測了什麼、過不過、能不能發布」。產品進度看 [PROJECT-BOARD.md](./PROJECT-BOARD.md)，上市範圍看 [launch-plan.md](./launch-plan.md)。

---

## 0. 一眼看

基準：`feat/sprint2-consolidation`，**受測程式碼 `81c0743`（45 顆 ahead of `master`）**，另加本輪三個測試檔（`import-stress`、`offline-sw`、`fixtures`）後在 `git archive` 乾淨快照實跑。tag `v0.2.0 → 4714875`，`master f9fdf4f`。CI run #3（`6d22d91` 世代）4m31s 全綠。

| 項目 | 狀態 | 備註 |
| --- | --- | --- |
| 發布建議 | **暫不建議** | 只剩 iOS／Android 實機驗收與部署後網址；自動化全綠 |
| `npm run typecheck` | **通過** | 含 `tests/` |
| `npm run typecheck:worker` | **通過** | `tsc -p worker/tsconfig.json` |
| `npm run build` | **通過** | 冷建置 2m02s（快照、無快取），dist 量級同前 |
| `npx playwright test` | **67 passed / 3 skipped / 0 failed** | 70 條；3 略過是 WebKit 的 `page.pdf()` |
| 匯入壓力（5 MB／>15 MB／10 版本） | **通過（本輪新增）** | 5.07 MB 匯入 7.5s（chromium）／8.8s（WebKit），主執行緒仍回應；見 §1.3 |
| 離線 service worker | **通過（本輪新增）** | 斷網 reload 0.8s、第二分頁可開、復網正常；已知缺口見 §1.4 |
| 真向量 PDF（單頁） | **通過** | 文字可抽取、無點陣圖、無隱形文字層、頁數＝畫面 |
| 八模板向量輸出 | **通過** | chromium 逐一套模板比對頁數與文字 |
| **CJK 文字層（中文姓名／職稱）** | **通過（`c5b82cf`）** | 康熙部首 0；改前 3 個；見 §7.1 |
| **JSON 匯入驗證＋schema migration** | **通過（`7db318d`）** | 六類壞檔都回人話、都不寫 store；舊檔升級內容不變；見 §1.1 |
| **雲端備份上限（1.2 MB）** | **通過（`0dce59c`）** | 超限回可行動訊息、伺服器分得出 413／400；見 §1.2 |
| 列印按鈕 wiring（兩引擎） | **通過** | `window.print` 呼叫一次、標題進檔名後還原 |
| `emulateMedia('print')` 收起 App | **通過（chromium + webkit）** | `body.print-active` 的 class 斷言 |
| 刪帳號清備份 | **已修（`1787e9e`，fail-closed）** | 見 §6；尚未在真 D1 上跑過 |
| `npm audit` / bundle secret scan | **通過（CI run #1）** | 0 vulnerabilities、dist 無 env／憑證樣式字串 |
| GitHub Actions | **run #3 全綠 4m31s** | 本輪新增測試尚未 push，未在 runner 跑過 |
| 404 | **soft 404（200 + 首頁）** | M1 排了前端 NotFound；真 HTTP 404 未做 |
| Safari iOS / Chrome Android 實機 | **待使用者實機** | 清單見 §3.3 |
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
| `tests/e2e/import-stress.spec.ts` | 5 MB 匯入、>15 MB 拒絕、10 版本切換＋匯出 JSON | 本輪（尚未 commit） |
| `tests/e2e/offline-sw.spec.ts` | 唯一開啟 SW 的 spec：離線導覽、第二分頁、復網 | 本輪（尚未 commit） |
| `tests/support/fixtures.ts` | 執行時產生 480 px PNG、5 MB 合法 JSON、16 MB 超限檔 | 本輪（尚未 commit） |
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

### 1.3 匯入壓力（本輪新增，`tests/e2e/import-stress.spec.ts` + `tests/support/fixtures.ts`）

fixture 在 Node 執行時產生，repo 不存大檔：真 480 px PNG data URL（157 KB）、26 段 §content 各 198,000 字元的合法文件、以及一個 16 MB 檔。

| 案例 | chromium | WebKit | 證據 |
| --- | --- | --- | --- |
| 5.07 MB 合法 JSON 匯入 | 通過，7.5s | 通過，8.8s | 姓名、26 段內容都渲染；IndexedDB 版本 +1 |
| 匯入後主執行緒 | frame 27 ms | frame 26 ms | 匯入前 idle 5／24 ms；改名後預覽 2.9s／1.9s 內更新 |
| 16 MB 檔 | 通過，3.4s 拒絕 | 通過，3.2s 拒絕 | 在 `File.size` 就回 `larger than 15 MB`＋檔案大小；版本數／active id 與匯入前完全相同（2 版本） |
| 10 個版本來回切換 | 通過 | 通過 | 10 份不同文件經真對話框匯入；每次切換姓名、TopBar 版本名同步；IndexedDB active id ＝ `version 10` |
| 匯出 JSON | 通過 | 通過 | `Version_10_version-10.json` 1.2 KB，`schemaVersion: 1`、姓名／內文正確、檔內沒有 `versions` 清單（備份刻意只存單一文件） |

實測輸出（chromium）：

```
[stress] payload 5.07 MB, photo data URL 157 KB
[stress] import 7514 ms · frame idle 5 ms · frame after 27 ms · rename round-trip 2951 ms
[stress] 16 MB refused in 3428 ms, store unchanged (2 versions)
[stress] 10 versions, active=version 10, export Version_10_version-10.json (1.2 KB)
```

時長只記錄、不寫死門檻；斷言是「內容正確、版本數正確、store 未被動到、UI 仍能輸入」。

### 1.4 離線 service worker（本輪新增，`tests/e2e/offline-sw.spec.ts`）

這條 spec 用 `test.use({ serviceWorkers: 'allow' })` 打開 SW，其他 spec 的 `serviceWorkers: 'block'` 完全沒動。

| 步驟 | chromium | WebKit |
| --- | --- | --- |
| 連網載入 `/app`、第二次載入讓 SW 接管並快取 `/assets/` | 12 筆（10 assets、index.html） | 6 筆（4 assets、index.html） |
| `setOffline(true)` → reload `/app` | 通過，796–817 ms | 通過，1,578 ms |
| 離線時履歷內容（IndexedDB）與可編輯性 | 通過 | 通過 |
| 離線新開分頁到 `/app` | 通過（導覽 fallback 到快取 index.html） | 通過 |
| 復網後 reload | 通過，HTTP 200 | 通過，HTTP 200 |

**已知缺口（P3，未修；`public/sw.js` 不是我的檔案）**：SW 只快取導覽、`/assets/`、`/fonts/`。未雜湊的公開檔 `/theme-init.js` 與 `/manifest.webmanifest` 不在前綴內，離線載入時各失敗一次：

```
[sw] known gap (uncached public file): Failed to load resource: net::ERR_INTERNET_DISCONNECTED  @ http://127.0.0.1:4173/theme-init.js
[sw] known gap: WebKit encountered an internal error @ .../manifest.webmanifest | .../theme-init.js
```

影響僅限「離線時主題預先套用」與 manifest，App 仍啟動、資料仍在、可編輯。要修的話：在 `public/sw.js` 的 install 清單加入這兩個路徑，或 install 時快取 `/` 輸出的所有非資產 URL。本輪不改，交程式開發排。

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
npx playwright test                          # 70 條：67 過、3 略
npx playwright test --project=chromium
PLAYWRIGHT_BASE_URL=https://cv.example.com npx playwright test
# 同一台電腦有別的 preview 佔用 4173 時（例如另一位工程師在跑），換埠避免接到別人的 dist：
PLAYWRIGHT_PORT=4273 CSP_PORT=4274 npx playwright test
```

3 條略過的是 `page.pdf()` 的（Chromium 專屬）；其餘列印面／按鈕 wiring 兩個引擎都跑。`tests/unit/` 是純 Node 測試，仍會依 matrix 各跑一次（快，且不影響可信度）。`offline-sw.spec.ts` 是全套唯一開啟 service worker 的檔案，其餘 spec 仍 `serviceWorkers: 'block'`，避免舊快取讓斷言失真。

---

## 3. 發布前關卡

### 3.1 每次部署都要

- [ ] `npm run typecheck`、`npm run typecheck:worker`
- [ ] `npm run build`
- [ ] Playwright 67 過、3 略、0 失敗（chromium + webkit）
- [ ] 匯入壓力：5 MB 成功、>15 MB 在 `File.size` 拒絕、10 版本切換＋匯出 JSON（§1.3）
- [ ] 離線 SW：斷網 reload、第二分頁、復網（§1.4；已知缺口見該節）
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

### 3.3 實機驗收（待使用者）

狀態：**待使用者實機**。headless Chromium／WebKit 不能代替實機列印管線；以下每一項跑完後把「裝置／系統版本／結果」貼回 §4。

| 裝置 | 必做 | 判準 |
| --- | --- | --- |
| **Safari macOS** | `/app` 編輯 → 列印 → 「另存為 PDF」；英文模板與中文（Noto Serif TC）各一次 | 列印對話框正常開啟；預覽頁數與畫面頁數標籤一致；**頁首／頁尾可關**（Safari 預設會開，關掉後不應印出日期與網址）；中文不是豆腐字、字重正常；存出的 PDF 可搜尋姓名（文字層在） |
| **Safari iOS（iPhone／iPad）** | 同上，經「分享 → 列印 → 儲存到檔案」 | 分頁不把條目標題切兩半；照片不變形；長按 PDF 內文可選字；列印對話框不會卡住 |
| **Chrome Android** | `/app` 編輯、匯入 JSON、列印 | 可捲動、軟鍵盤不遮住欄位；列印預覽正常；下載 PDF 後可開啟 |
| **Firefox 桌面** | 一般瀏覽 `/`、`/app`、`/login`；按一次 PDF | 版面不破；PDF 走 Firefox 列印對話框，不出現白頁 |
| **Safari 桌面（一般瀏覽）** | `/app` 編輯、匯入 JSON、匯出 JSON、重開分頁 | IndexedDB 重開後資料仍在；匯出的 JSON 可再匯入 |
| **Safari 私密瀏覽** | 開 `/app`、編輯一次 | 不崩；清楚說明資料只存在這個視窗；關閉後資料不在（預期行為）。**自動化做不到**，只能手動 |

---

## 4. 最近一次執行

| 日期 | commit | 環境 | typecheck | build | playwright | 結論 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-11-24 17:50 | `81c0743`＋本輪 3 檔（`git archive` 快照） | macOS 26.5 / Node 26 / Playwright 1.65.1 | app（含 tests）+ worker 通過 | 通過，2m02s（冷） | **67 過 / 3 略 / 0 敗（3.9m）** | 自動化可當關卡；發布卡實機與部署 |
| 2026-11-24 15:10 | `6812d9e` | 同上 | app（含 tests）+ worker 通過 | 通過，7.4s（增量）／15.3s（冷） | 43 過 / 3 略 / 0 敗（52s） | 可當關卡；發布卡實機 |
| 2026-11-24 14:0x | `cf1f3ff` | **GitHub Actions run #1**（Node 22） | 通過 | 通過 | chromium 12 過、webkit 9 過 3 略 | 首次 CI 真跑全綠，2m49s |
| 2026-11-24 13:00 | `79cd2f4`（`git archive` 快照） | macOS 26.5 / Node 26 | app + worker 通過 | 通過，15.5s | 20 過 / 2 略 / 0 敗 | 可當關卡 |
| 2026-11-24 12:20 | `12a20fd` | 同上 | 通過 | 通過 | 12/12 | M0 收尾 |

### 本輪（M1 ⑧／⑨／⑦）跑了什麼

- `npm run typecheck`（含 `tests/`）、`npm run typecheck:worker`、`npm run build`（乾淨快照，無快取）
- 完整 Playwright：**67 passed / 3 skipped / 0 failed**（chromium 35、WebKit 32；3 略為 WebKit `page.pdf()`）
- 新建 4 條測試 × 2 引擎：5 MB 匯入與 UI 回應、16 MB 在 `File.size` 拒絕且 store 不變、10 版本切換＋JSON 匯出、離線 SW 四步（首載、斷網 reload、第二分頁、復網）
- fixture 全部執行時產生（`tests/support/fixtures.ts`），repo 沒有多存大檔
- 全綠前先遇到 8 條 WebKit 導覽逾時，單獨重跑 WebKit 全過；改以獨立埠重跑兩引擎後全綠 —— 判定為同機併發負載，不是產品缺陷

### 本輪沒跑

- push 後 CI 的第一次真跑（新測試還在本機 commit 內）
- Safari iOS / Chrome Android / Safari macOS 實機列印（清單在 §3.3，待使用者）
- Safari 私密瀏覽（無法自動化）
- 真 D1 的備份上傳／刪帳號
- `npm audit`、bundle secret scan、`wrangler deploy --dry-run`（本輪只跑測試面）

---

## 5. git hygiene（`81c0743` 檢查時）

| 檢查 | 結果 |
| --- | --- |
| `git ls-files` 含 `.env`／`.dev.vars`／`.wrangler/`／`dist/` | 0 筆 |
| 工作區 | **本輪期間非空**：程式開發同時在改 `src/`、`worker/`；我只 commit 自己的 3 個測試檔與本文件，沒有 stage 他們的變更 |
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
| **低（本輪新增）** | **離線時 `/theme-init.js`、`/manifest.webmanifest` 不在 SW 快取內** | 斷網載入各失敗一次；主題預先套用失效、manifest 不載入，但 App 啟動、資料可編輯 | 已記錄並有測試守住；`public/sw.js` 不在本輪範圍，交程式開發排 |
| 低（本輪新增） | 5 MB 文件改名觸發預覽重繪 1.9–2.9s | 大文件編輯有可感知延遲 | 未凍結（frame 26–27 ms）；15 MB 本來就擋，不另修 |
| 低 | Safari／iOS 列印未驗 | iOS 的列印管線與 macOS WebKit 不同 | 需實機，清單在 §3.3 |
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
- Safari 桌面一般瀏覽與 **Safari 私密瀏覽**（無法自動化；私密瀏覽的儲存行為手動確認）
- CJK 在 Acrobat／Preview 的字型面板（Type3 子集沒有 BaseFont 可具名）
- 襯線中文字型在文件中的實際下載量與視覺（機制同無襯線，未逐檔量測）
- 真 D1：加密備份上傳／還原／刪除、刪帳號清備份
- 升 actions v7 後的 CI 實跑
- Cloudflare Pages／Worker 實際網址（**網域依使用者決定延後到所有 feature／bug 完成後才買**）
- 網域、OAuth 憑證、Resend 網域、金流

---

## 9. 下一步

1. push 本輪 commit，看 CI 是否在真實 runner 跑過新增的 4 條測試（70 條）
2. 使用者實機驗收 §3.3，把結果貼回 §4
3. M1 NotFound 落地後，補一條「未知路徑顯示 NotFound」的 smoke
4. 真 D1 上跑一次備份往返與刪帳號，補進 §3.2
5. 網域決定後：部署 Pages + Worker，跑 `PLAYWRIGHT_BASE_URL=... npx playwright test`
