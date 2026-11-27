# v0.4 設計與拆工（開發組長，2026-11-27）

需求正本：`.handoff/task-v0.4.md`（10 項）。基線 `master` = `8a9e999`。

## 分支

| 分支 | 範圍 | 負責 | 基底 |
|---|---|---|---|
| `feat/v04-strings-scaffold` | 五語系 key 對齊（unlimited／support／storage full／guest later）＋ `src/lib/site.ts` 常數（`GITHUB_URL`、`GITHUB_LINK_ENABLED`、`BUYMEACOFFEE_*`） | 組長 | `master` |
| `feat/v04-open-source-support` | H 站內 `/support` 頁、nav/footer 入口、I `LICENSE`／`README` 開源段／`SECURITY.md`、GitHub 連結（旗標關閉） | 程式開發 | scaffold |
| `feat/v04-core-unlimited` | A unlimited、B new blank 骨架、C `.doc-h2` 放大、D 對話框關閉、E 登出回 landing、F 登入可選搬草稿、G CSP/RUM、J v0.4.0 | 組長 | scaffold |
| `test/v04-verify` | 更新舊上限測試、新增 A/B/D/E/F/H E2E、全量 Chromium＋`V03_E2E`、live 複驗 | 測試上線 | 合併後 master |

## 定案

**A 份數 unlimited**
- `versionLimits`：`GUEST_DOCUMENT_LIMIT`／`ACCOUNT_DOCUMENT_LIMIT` 改為 `Number.POSITIVE_INFINITY`；`canAddVersion` 永遠 true、`versionCapacity` 永遠 `ok`、`wouldExceedVersionCap` 永遠 false。保留函式簽名，所有建立路徑（new／sample／import／duplicate／restore／guest claim）不必各自改。
- store 的 `documentLimit` 保留欄位但值為 `Infinity`，UI 不再印 `x / y`；TopBar 顯示 `{count} CVs`。
- 移除 near-limit／limit／addBlocked 的 UI 與 i18n key（五語系同步刪）。
- 配額不足：`saveSnapshot` 分辨 `QuotaExceededError`（`err.name === 'QuotaExceededError'` 或 `code 22`），`useUiStore.saveError = 'quota'`；新增可關閉的 banner，含「先下載全部備份／開啟草稿／再存一次」三個動作。非配額錯誤維持原本 topbar 錯誤。

**B new blank 骨架**
- `ResumeSection.skeleton?: true`，只有 `createVersion('blank')` 產生；`sectionHasContent` 對 skeleton 區塊回 true（visible 時），所以 Profile 的 name/headline 佔位、Summary/Experience/Education/Skills 標題都會出現。
- 內容一律空（不印 lorem／假資料）；entry 區塊保留一個空 item 作為可點擊框架。
- 骨架旗標跟著文件走，列印時空的區塊標題仍會出現（使用者要求「起碼有個框架」）；有內容的區塊照常渲染。

**C 標題放大加粗**
- `.doc-h2`：`font-weight: 800`，字級基準 `0.8em → 0.92em`，各模板覆寫同步乘 `--doc-h2-boost`（1.15），確保密排版面不爆走；`PreviewPane`、`PrintDocument`、向量 PDF（吃 computed style）同一份 CSS。側欄 `.section-title` 不動。

**D 對話框關閉**：`VersionManagerDialog.createBlank()` 成功後 `onOpenChange(false)`（`TemplatePickerDialog` 已在前面關）。

**E 登出**：`performSignOut` 成功後 `window.location.replace('/')`；只有勾「同時從此裝置移除」才 `deleteScopeDatabase`。

**F 首次登入可選**：`LocalDraftsClaim` 保留「搬進帳號／下載後移除」，新增「暫時不要」（預設 focus、ESC／overlay 關閉同義）＝寫 session hint 後進帳號 workspace，不動 guest 資料；不擋登入。

**G CSP/RUM**
- `public/_headers` 兩條政策同步：`script-src 'self' https://static.cloudflareinsights.com`、`connect-src 'self' https://cloudflareinsights.com`。
- `challenge-platform` 的 inline bootstrap 不放行 `'unsafe-inline'`：它只影響 challenge 的統計 beacon，改由外部 `/cdn-cgi/challenge-platform/...js`（同源）載入；取捨與證據寫進 `docs/CSP.md` §9。
- `tests/support/console-guard.ts` 與 CSP 測試忽略 Cloudflare 注入的資源／console error（只白名單 `static.cloudflareinsights.com`、`cloudflareinsights.com`、`/cdn-cgi/challenge-platform/`）。

**H /support**：`SupportPage`（五語系字串已在 scaffold）、`SiteHeader`/`SiteFooter` 入口；按鈕 `BUYMEACOFFEE_URL`（預設 `localcvbuilder`）。不做金流、不嵌 iframe、不送任何 CV 資料。

**I 開源**：`LICENSE`（MIT）、`README` 開源段、`SECURITY.md`（通報管道＋全 history 掃描步驟）。GitHub 連結由 `GITHUB_LINK_ENABLED` 控制，**repo 轉 public 前維持 false**，正式站不出現連結。

**J** `package.json` `0.4.0`；頁尾與帳號頁吃 `APP_VERSION_LABEL`，不需另改。

## 驗收
`npm run typecheck`、`npm run typecheck:worker`、`npm run build` exit 0；Chromium 全量 0 failed；`V03_E2E=1` v0.3 十條不回歸（r06/r07 改為 unlimited 語意）；正式站 live 複驗：免登入可建 ≥2 份、new blank 有骨架、section 標題粗大、new blank 後對話框關閉、登出回 landing、登入草稿對話框可選不搬、`/support` 可開。
