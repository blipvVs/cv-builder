# QA 狀態 — cv-builder

> 最後更新：2026-11-24 · 維護：測試上線
> 這份只回答「測了什麼、過不過、能不能發布」。產品進度看 [PROJECT-BOARD.md](./PROJECT-BOARD.md)，上市範圍看 [launch-plan.md](./launch-plan.md)。

---

## 0. 一眼看

| 項目 | 狀態 | 備註 |
| --- | --- | --- |
| 發布建議 | **暫不建議** | 測試已進 repo 並在 HEAD 實跑 12/12；實機與部署後驗證都還沒做 |
| `npm run typecheck`（含在 build 內） | **通過** | HEAD `c5a4f1a` 乾淨快照重建成功 |
| `npm run build` | **通過** | 30 秒，dist ≈ 8.1 MB，App chunk 674 kB（gzip 210 kB） |
| Route smoke（5 條 × chromium + webkit） | **12/12 通過** | 對進 repo 後的 HEAD 實跑，整輪 13 秒 |
| 核心 E2E（匯入→編輯→PDF） | **通過（兩種瀏覽器）** | PDF 134,289 B / 179,081 B，檔頭 `%PDF-` |
| `npm audit --omit=dev --audit-level=high` | **0 vulnerabilities** | 全部依賴也是 0 |
| Bundle 無 secret | **通過** | 無 env 檔、無憑證樣式字串 |
| Safari iOS / Chrome Android 實機 | **未驗證** | 需要實機，見 §7 |
| 部署後網址驗證 | **未驗證** | 尚未部署 |

---

## 1. 自動化資產

| 檔案 | 用途 | 狀態 |
| --- | --- | --- |
| `playwright.config.ts` | 起 `npm run preview`（port 4173）、chromium + webkit、trace 留存 | 已進 repo |
| `tests/support/console-guard.ts` | console.error／pageerror／unhandledrejection 守門 | 已進 repo |
| `tests/smoke/routes.spec.ts` | `/`、`/app`、`/login`、`/privacy`、`/terms` | 已進 repo |
| `tests/e2e/import-edit-export.spec.ts` | 匯入 JSON → 改姓名 → 下載 PDF（>1 KB、`%PDF-` 檔頭） | 已進 repo |
| `.github/workflows/ci.yml` | 觸發加 master/main/PR；quality + audit + secret scan + Playwright matrix | 已進 repo |

### 設計原則

- **測 preview，不測 dev**：`npm run dev` 會寫 `node_modules/.vite`，且 HMR 讓 console 斷言不穩。
- **PDF 只認 download 事件**：不接受「toast 顯示成功」當證據；檔案要存在、> 1 KB、檔頭 `%PDF-`。
- **console 白名單只有一個**：preview／靜態站沒有 auth Worker，`/api/auth/*` 的網路錯誤不列入失敗。正式站有 Worker，這個例外不該被用到；若 production 也出現，代表 Worker 掛了。
- **Service worker 在測試中封鎖**：避免舊的 `dist` 被快取，造成「明明是新版卻測到舊版」。
- **單 worker 執行**：實測 WebKit 同時開 2 個會掉 frame（`Protocol error: Cannot find web frame`）並誤報失敗；單 worker 後 12 條 36–50 秒跑完，穩定優先。也關掉錄影（WebKit 錄影本身會讓重字型頁面掉 frame），保留 trace 與失敗截圖。

---

## 2. 怎麼跑

```bash
# 一次性
npm i -D @playwright/test
npx playwright install chromium webkit      # Linux CI 用 npx playwright install --with-deps chromium webkit

# 每次
npm run build
npx playwright test                          # 5 smoke + 1 E2E，chromium + webkit
npx playwright test --project=chromium        # 只跑一個瀏覽器
npx playwright test --ui                      # 本機除錯
npx playwright show-report

# 已部署的站台（不起本機 preview）
PLAYWRIGHT_BASE_URL=https://cv.example.com npx playwright test
```

---

## 3. 發布前關卡

### 3.1 每次部署都要

- [ ] `npm run typecheck`
- [ ] `npm run typecheck:worker`
- [ ] `npm run build`
- [ ] Playwright smoke × chromium + webkit 全綠
- [ ] Playwright E2E：匯入 JSON → 改欄位 → PDF 下載 > 1 KB
- [ ] `npm audit --omit=dev --audit-level=high` 無 high/critical
- [ ] bundle 無 `.env`／`.dev.vars`／私鑰樣式字串
- [ ] `npx wrangler deploy --dry-run` 成功（Worker 設定與 binding 可解析）
- [ ] 部署後用實際網址再跑一次 `PLAYWRIGHT_BASE_URL=... npx playwright test`

### 3.2 首次公開發布（M2/M4）

- [ ] CSP 先以 **Report-Only** 上線，收斂 1 週違規報告後再強制
- [ ] `securityheaders.com` 掃描 ≥ A（HSTS、X-Content-Type-Options、Referrer-Policy、Permissions-Policy）
- [ ] **Safari iOS 實機**：首頁、`/app` 編輯、匯入 JSON、PDF 下載、重新開啟後草稿還在
- [ ] **Chrome Android 實機**：同上，加旋轉螢幕與返回鍵
- [ ] **備份還原演練**：匯出 JSON → 清站台資料 → 匯入 → 內容與主題一致
- [ ] **刪帳號真的刪資料**：D1（user/session/backup metadata）與 R2（密文 blob）都清掉，重新登入拿不回
- [ ] 回滾演練：前一版 deployment 可一鍵切回

---

## 4. 最近一次執行

| 日期 | commit | 環境 | typecheck | build | smoke | E2E | audit | 結論 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-11-24 12:05 | `c5a4f1a`（`feat/sprint2-consolidation` 的 HEAD，`git archive` 乾淨快照） | 本機 macOS 26.5 / Node 26 / Playwright 1.65.1 | 通過（build 內含 `tsc -b`） | 通過，30.0s，dist 8.1 MB | 10/10 通過（5 路由 × chromium + webkit） | 通過 ×2（PDF 134 KB / 176 KB，`%PDF-`） | 0 vulnerabilities（prod 與全部依賴） | **測試可作為關卡；仍不可發布（未實機、未部署）** |
| 2026-11-24 11:56 | 工作區既有 `dist`（10:13 建置） | 本機 macOS 26.5 / Node 26 | 未重跑 | 未重跑 | 10/10 | 通過 ×2（134 KB / 176 KB） | 未跑 | 草稿驗證用，確認選擇器正確 |
| 2026-11-24 | 基線（未 commit，`master` 工作區） | 本機 macOS / Node 26 | 通過（程式開發 10:13 回報） | 通過（dist 8.1 MB） | 未執行 | 未執行 | 未執行 | 不可發布 |

> 之後每次發布把新的一列加在最上面；失敗要寫「哪一條、錯誤訊息、重現步驟、嚴重度」。

---

## 5. M0：git hygiene 複查

**複查完成（2026-11-24 11:58，commit 拆分後）**

| 檢查 | 指令 | 結果 |
| --- | --- | --- |
| 版控中沒有 env／dist／wrangler | `git ls-files \| grep -E '(^\|/)(\.env$\|\.dev\.vars$\|\.wrangler/\|dist/)'` | 無（0 筆） |
| 工作區乾淨 | `git status --porcelain \| wc -l` | 0 |
| 歷史中沒出現過 env／secret | `git log --all --pretty=format: --name-only --diff-filter=A \| sort -u \| grep -E ...` | 只有 `.dev.vars.example`（範例檔，安全） |
| ignore 規則正確 | `git check-ignore -v .env .dev.vars .wrangler dist` | 全部命中 `.gitignore` |
| 測試產物已 ignore | `git check-ignore -v test-results/x playwright-report/y` | 命中 `.gitignore:17-18`（已存在，不需再加） |

狀態：分支 `feat/sprint2-consolidation`，HEAD `c5a4f1a`，8 個 commit（`f9fdf4f` 之後依序 storage / pdf / account / worker / editor guard / landing / docs）。
**尚未建立任何 tag**（M0 的 `v0.2.0` 由開發組長負責）。

---

## 6. 已知問題與風險

| 嚴重度 | 問題 | 影響 | 處理 |
| --- | --- | --- | --- |
| 中 | PDF 仍是 html2canvas 點陣圖 + 不可見文字層（不是真向量） | ATS 可讀性有限、CJK 可能只剩圖 | 已列入 M1；QA 會加「PDF 文字可選取」檢查 |
| 低 | preview 沒有 auth Worker，`/api/auth/*` 會失敗 | `/login` 顯示「auth server is not running」 | 測試白名單已隔離；production 不算通過 |
| 低 | Playwright 尚未進 `package.json` | CI e2e job 會找不到 `@playwright/test` | 落地時一起 `npm i -D @playwright/test` |
| 低 | 測試已進 repo，但 CI 尚未在 GitHub 實跑 | 首次 push／PR 才會驗證 | 開 PR 後看第一輪結果 |

---

## 7. 未驗證（需要實機／憑證／使用者）

- Safari iOS 實機（含「7 天未訪被清 storage」的行為）
- Chrome Android 實機
- Cloudflare Pages / Worker 實際網址
- D1 + R2 的刪帳號流程
- 網域、OAuth 憑證、金流（不猜，等決策）
