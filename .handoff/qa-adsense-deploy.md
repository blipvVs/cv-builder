# QA — v0.4.8 AdSense 上線驗證（正式站）

日期：2026-12-01 20:36–21:00 HKT
負責：@測試上線
分支：`feat/legal-adsense` @ `b258aff`（已 ff 進 `master`，未 squash）

## 部署紀錄

| 項目 | 值 |
| --- | --- |
| master | `b258aff`（push 後 `105cb29..b258aff`） |
| Worker | `cv-builder-auth` |
| 新 version | `5a00b5c8-b940-4b98-9ddb-b0f9617b5ee8` |
| 回滾點（上一個 production version） | `ddb10a6c-72cf-4a49-801d-3bc45d5f9dd8`（2026-11-28T04:21Z） |
| 回滾 git 點 | `105cb29` |
| 部署時間 | 2026-12-01 20:48 HKT |
| Upload | 9 assets（448 已存在），gzip 329 KiB，startup 41 ms |
| bindings | `DB` D1 `cv-builder-auth`、`ASSETS`、4 個 vars（未印出 secret） |

部署環境問題（已排除，非程式問題）：`node_modules/@cloudflare/workerd-darwin-arm64/bin/workerd` 被跨環境安裝清成空目錄，`wrangler` 一啟動就拋 platform mismatch。以 `npm pack @cloudflare/workerd-darwin-arm64@1.20261119.1` 取回正確 darwin-arm64 二進位補回，未改任何專案設定或 `package.json`。

## 前置檢查（本機，master `b258aff`）

- `npm run typecheck` → 0
- `npm run build` → 0
- `dist/` 無 `__restructure.json`（業主 CV 匯出檔未回流）
- `dist/` 金鑰字串掃描（`sk_live`／`AIza…`／`BEGIN PRIVATE KEY`／`BETTER_AUTH_SECRET`／`RESEND_API_KEY`／`client_secret`）→ 0 命中
- 全量 `playwright` chromium＋webkit：**481 passed／106 skipped／1 failed**
  - 唯一紅：webkit `tests/e2e/offline-sw.spec.ts:89`，`pageerror: TypeError: The provided value is non-finite at elementsFromPoint`（Playwright 內建 hit-target 腳本，非產品程式）。**flaky**：同分支隔離 `--repeat-each=4` 4/4 綠；`master`（`105cb29` worktree）同指令 4/4 綠。判定與本輪無關，不阻擋。

## 正式站驗收（curl）

| 路徑 | 卡片要求 | 實測 |
| --- | --- | --- |
| `/` | `script-src` 含 `pagead2.googlesyndication.com` | ✅ 含；`default-src` 只出現 1 次 |
| `/login` | 同上 | ✅ 含；`default-src` 1 次 |
| `/app` | CSP 完全不含 `google`／`adtrafficquality`／`doubleclick` | ✅ 0 命中；`default-src` 1 次 |
| `/editor` | 同上 | ✅ 0 命中；`default-src` 1 次 |
| `/ads.txt` | `google.com, pub-7950600836091508, DIRECT, f08c47fec0942fa0` | ✅ 逐字相同，`content-type: text/plain`＋`nosniff` |

補充：`/support` 也是站台政策（含 pagead2），與法務文案「every page except the editor」一致。`/__restructure.json` 回 `200 text/html`（SPA fallback 的 index.html），沒有個資外洩。

## 正式站瀏覽器複驗（真實網路、無 stub）

腳本：真實 launch chromium 159＋webkit 26，`https://localcvbuilder.com` 直連，記錄所有對 `googlesyndication`／`adtrafficquality`／`doubleclick`／`googletagservices`／`adservice.google.com`／`google.com` 的請求。

| 路徑 | chromium | webkit | `window.adsbygoogle` | 廣告單元 |
| --- | --- | --- | --- | --- |
| `/` | 13 筆請求、0 被擋 | 17 筆、0 被擋 | `object` | 1 個 970×280 ＋ 1 個 0×0 佔位 |
| `/login` | 12 筆、0 被擋 | 12 筆、0 被擋 | `object` | 只有 0×0 未填佔位（無可見廣告） |
| `/support` | 同 `/login` | 同 `/login` | `object` | 只有 0×0 未填佔位 |
| `/terms`、`/privacy` | 有請求 | — | `object` | 1 個 780×280 ＋ 0×0 佔位 |
| `/app` | 1 筆 **被 CSP 擋掉** | **0 筆（連請求都沒發出）** | `undefined` | 0 |
| `/app/doc/1` | 1 筆 **被 CSP 擋掉** | **0 筆** | `undefined` | 0 |
| `/editor` | 1 筆 **被 CSP 擋掉** | **0 筆** | `undefined` | 0 |

- chromium 那 1 筆是 `pagead2…/adsbygoogle.js`，`requestfailed` 原因字串為 `csp`：被政策在送出前擋下，沒有連到 Google；webkit 連 request 事件都不產生。三條編輯器路徑的廣告單元數皆 0、`adsbygoogle` 未定義。
- 廣告目前 `data-ad-slot="0000000000"` → `data-ad-status="unfilled"`，版面保留 280px 空框；**要真的出廣告**必須等業主建好回應式單元、給真 slot、且帳號通過審核。
- Auto ads：`/login`、`/support` 上只出現 0×0 未填的 loader 佔位，沒有任何可見廣告；但 Google 確實收到頁面層請求（隱私文案已寫「每頁除編輯器都會載入 loader」，說法成立）。**Autoads 是否關閉仍需業主在後台確認**（我看不到帳號設定）。

## 未驗證／需業主

1. **登入後在正式站開一份真 CV**（`/app`）——需要業主帳號，我沒有憑證。已用兩條替代證據：正式站 CSP 為路徑層級（webkit 0 請求），以及本機注入登入態的 `adsense.spec`（chromium 10／webkit 10）在編輯器內 0 請求。CSP 不因登入與否改變。
2. **AdSense 帳號層**：GDPR／EEA＋UK 同意訊息、回應式廣告單元 `data-ad-slot`、Auto ads 關閉。
3. **實機**：Safari iOS／Chrome Android 尚未跑（本輪只到桌面 WebKit）。

## 附帶查證（不是問題）

每頁 console 都有一條 `Executing inline script violates … script-src` 的 violation。追下去是 Cloudflare Web Analytics 自動注入的 inline bootstrap（1097 字元，每頁 hash 不同），被 `script-src`（無 `'unsafe-inline'`）擋掉——既有狀況、看板已記錄，屬 Cloudflare dashboard 設定。

一度懷疑 `index.html` 的 JSON-LD 也被擋：**實測不成立**。用本機 `dist/index.html` 加自訂 CSP 測試，有無該 hash 都不產生 violation，`application/ld+json` 可被 `JSON.parse`（`@type` = `SoftwareApplication`）——非執行型 script 不受 `script-src` 約束，結構化資料無損。

## 新發現（非本輪造成，不阻擋）

無新增阻擋項。
