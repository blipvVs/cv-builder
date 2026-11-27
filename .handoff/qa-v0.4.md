# v0.4 測試基線報告（test/v04-verify）

- 日期：2026-11-27
- 執行者：測試上線（QA 與發布）
- 基準 commit：`e50bc20`（integration/v0.4，`test(v0.4): cover the blank frame, unlimited drafts, sign-out and /support`）
- 測試 commit：`e876381`（分支 `test/v04-verify`，只動 `tests/**` 與 `.handoff/qa-secrets-v0.4.md`）
- 工作位置：`CV-editor/.worktrees/v04-verify`（worktree，`node_modules` 以 symlink 指向主目錄，未改主工作目錄、未改 `src/`、未 deploy／未 push／未 merge）
- 跑法：`npm run build` → `PLAYWRIGHT_PORT=4301 npx playwright test --project=chromium`；另跑 `V03_E2E=1 PLAYWRIGHT_PORT=4301 npx playwright test tests/e2e/v03 --project=chromium`

## 結果

| 關卡 | 結果 |
| --- | --- |
| `npm run typecheck` | 通過（0 error） |
| `npm run build` | 通過（vite build，僅 chunk > 500 kB 警告） |
| Chromium 全量（216 tests） | **188 passed / 0 failed / 28 skipped**（2.5 min） |
| `V03_E2E=1` 十條需求（27 tests） | **27 passed / 0 failed / 0 skipped**（1.1 min） |
| `npm audit --audit-level=high` | 0 vulnerabilities |

28 skipped = 22 條 v03 在未設 `V03_E2E=1` 時由 `pendingV03()` 跳過 + 6 條 `production/live.spec.ts`（`LIVE_VERIFY=1` 才跑）。

## 逐檔改了什麼

| 檔案 | 變更 |
| --- | --- |
| `tests/e2e/v03/helpers.ts` | `DRAFT_CAP`/`GUEST_CAP` 改 `Number.POSITIVE_INFINITY`；`draftCount()` 從 `x / y` 改解析 `N CVs`，`limit` 一律回 `Infinity`；刪 `limitHint()`（`draft-limit-hint` 已不存在） |
| `tests/e2e/v03/r06-guest-single-cv.spec.ts` | 訪客可連建 2、3 份（duplicate）；不再驗被擋；保留登入後 claim 對話框與多份切換；移除 `limitHint` 斷言 |
| `tests/e2e/v03/r07-five-cv-limit.spec.ts` | 由「五份上限」改「無上限」：counter 無分母；duplicate 到 7、New blank 到 7、Sample +1、import 第 6 份成功；檔名保留以對應十條需求第 7 條 |
| `tests/e2e/multi-cv-ui.spec.ts` | 刪「5 of 5 / blocked / Keep both disabled」整段，改成「已有 5 份仍可 New blank 到 6、duplicate 到 7」；保留同名上傳三選一、列表、390px 不溢出、storage 行 |
| `tests/e2e/import-stress.spec.ts` | ⑧3 由「填到 5 份上限再驗第 6 份被擋」改「再匯入 3 份都成功，第 4 份也成功」，版本切換數改 `add` |
| `tests/smoke/routes.spec.ts` | `/app` 版本 `v0.4.0`、draft-count `N CVs` 且不含 `/`；`/login` 文案改「no limit on how many CVs」；guest chip 改 `/^Guest$/`；登出改等 `pathname === '/'` 並驗 landing h1、`.stage` 為 0 |
| `tests/e2e/storage-failure.spec.ts` | 原本 `test.fixme` 的「unreadable account workspace refuses the move」改成真跑（v0.4 `LocalDraftsClaim` 已掛載，實測通過） |
| `tests/e2e/user-storage-isolation.spec.ts` | 登出＋移除：改先落 landing 再開 `/app` 走 claim；「download 後移除」改成 v0.4 語意「Save a copy 只下載、Not now 保留 guest 草稿」，並驗 `Not now` 預設 focus |
| `tests/e2e/v03/r02-version.spec.ts` | release gate `0.3.0` → `0.4.0` |
| `tests/e2e/production/live.spec.ts` | 正式站驗證改 v0.4：`v0.4.0`、`N CVs`、第二份 guest CV 會建立；import 說明同步 |
| `tests/security/csp.spec.ts` | 建 blank 後兩個對話框都會關閉，改成重開 drafts 再驗 `Untitled Resume`，並多驗「關閉後 `[role=dialog]` 為 0」 |
| `tests/e2e/v04/session.spec.ts` | 新增：未勾「同時從此裝置移除」時登出，account DB `cvbuilder.cv.u.v04-keep-user` 仍在、再登入仍看到原草稿 `Keep Me` |
| `tests/e2e/v04/limits.spec.ts`（新） | ① 無上限下連匯入第 2、3 份成功（3 rows、無上限字樣）② `IDBObjectStore.prototype.put` 拋 `QuotaExceededError` → `[data-testid=storage-full]` 出現，下載／Open drafts／retry 三個動作可用，retry 會再寫（attempt 計數增加）且 banner 可關閉 |

## V03_E2E=1 十條逐條

| # | 檔案 | 結果 |
| --- | --- | --- |
| 1 | r01-template-first（4） | passed |
| 2 | r02-version（2） | passed（版本＝0.4.0） |
| 3 | r03-no-cloud-backup（3） | passed |
| 4 | r04-delete-account-clears-local（1） | passed |
| 5 | r05-account-isolation（2） | passed |
| 6 | r06-guest-single-cv（3） | passed（訪客無上限、claim 三選一） |
| 7 | r07-five-cv-limit（5） | passed（無上限，所有建立路徑） |
| 8 | r08-no-json-export（3） | passed |
| 9 | r09-print-page-parity（2） | passed（1 頁） |
| 10 | r10-multipage（2） | passed（2 頁，limit 3） |

## 產品 bug 清單（只讀，未修）

| 嚴重度 | 位置 | 問題 |
| --- | --- | --- |
| P1（開放公開前必改，法律頁） | `src/pages/LegalPage.tsx:42` | 仍寫「opens without an account for one CV … room for five」 |
| P1（同上） | `src/pages/LegalPage.tsx:76-78` | 「Without one, you can write and export one CV … room for up to five CVs」 |
| P1（同上） | `src/pages/LegalPage.tsx:178` | 「One CV can be written without an account; signing in allows up to five.」 |
| P3（英文單複數） | `src/i18n/locales/en.ts:396` | `topbar.draftCount = '{count} CVs'` → 顯示「1 CVs」；需要 plural 或 `{count} CV` |
| P3（文案誤導） | `src/i18n/locales/en.ts:891` + `src/components/app/LocalDraftsClaim.tsx:69-84` | 按鈕叫「Save a copy, then remove them」，但 v0.4 只下載、什麼都不移除 |
| P3（殘留字串） | `src/i18n/locales/en.ts:323,326` | `gate.docTitle`「Sign in to keep more than one CV」／`gate.lead` 已無元件引用，屬死字串 |
| P4（語氣） | `src/i18n/locales/en.ts:206` | landing FAQ「a single CV needs no account」暗示只有一份免費，與 unlimited 不一致 |

以上皆不影響功能測試（全部 passed），但 P1 是對外公開時的法律敘述錯誤。

## 未把握／易碎的斷言（改產品時要一起看）

1. `tests/smoke/routes.spec.ts` 與 `r07` 用 `` `${count} CVs` `` 比對：一旦修好「1 CVs」的單複數，這兩處會失敗，需同步改成正則。
2. 「Duplicate 後對話框會關閉」是這版行為；`r07`、`multi-cv-ui` 因此都先重開 drafts 才數 `.version-row`。若之後改成留在對話框，這幾處要拿掉重開。
3. 匯入後的草稿名稱取自檔名（`second.json`、`qa-v03-fixture`），不是 `personal.fullName`；斷言依此假設。
4. 配額測試是「所有 put 都拋 QuotaExceededError」的全阻斷，沒有驗「實際接近 quota 時的 partial write」；下載只驗 toast 文案，沒有驗檔案內容。
5. `storage-full` 的 retry 只驗「有再寫一次」與失敗 toast，沒有驗寫成功後 banner 自動消失。
6. 空白履歷骨架驗 4 個 `.doc-h2` 與無假資料（`Elena/Northwind/Delft/TypeScript`），是比對模板預設字串；換模板或改 sample 文案會需要更新。
7. `tests/security/csp.spec.ts` 已忽略 Cloudflare RUM 注入（沿用 `console-guard`），我沒有另做 CSP header 與 RUM beacon 的對照。

## 未驗證

- Safari iOS／Chrome Android 實機（需要實機，未做）。
- 正式站部署後行為（`LIVE_VERIFY=1` 需要已部署的 v0.4；目前正式站仍是 v0.3.x，未部署）。
- Cloudflare RUM 是否真的被 CSP 放行（本機 preview 沒有注入 RUM）。
- webkit 專案（本次依指示只跑 chromium）。
