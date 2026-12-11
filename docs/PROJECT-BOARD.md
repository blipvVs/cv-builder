# cv-builder — 執行看板

> 最後更新：2026-12-11 **AdSense 退件修正上線：17 頁靜態預渲染＋About＋10 篇指南**（**已上線**：`master` = `cab121c`，Worker `92816bf7-2145-4e34-a069-49eb07715627`，回滾點 `b3a5fe3e-a7e1-4eae-b585-f6e246f398a7`；正式站 17 條 URL 全 200、h1=1、canonical 自身，sitemap 17、未知路徑 404＋noindex；**AdSense 重審已送件**）。同輪另有 C1 測試衛生（`704a59c`，已合併推上）與 C2「移除 GitHub 連結與開源宣稱」（`fix/hide-github-repo`，本地完成、**未 push／未部署**）。
> 上一版：2026-12-10 v0.4.9 **每次改版一次的「更新說明」卡片＋畫布點擊帶動左側面板**（**已上線**：`master` = `1f7df7d`，Worker `b3a5fe3e`，回滾點 `47b4bbaf`；正式站 `v0.4.9`，卡片只出現一次、關閉後 reload 不再出現，驗證見 `.handoff/feat-whats-new.md`）。
> 上一版：v0.4.8 **AdSense 全站 snippet＋編輯頁 CSP 封鎖**（**已上線**：`master` = `b258aff`，Worker `5a00b5c8`，回滾點 `ddb10a6c`；正式站五條 header 驗收全過，`/app`、`/editor` 零 Google 請求）。
> 上一版：v0.4.6 **預設頁＝示範內容但顯示為灰提示、打字即覆蓋**（**已上線**：`master` = `0671392`，Worker `bae81c1d`，回滾點 `06cc94f0`，入口 `assets/index-B1i3r8UR.js`，正式站無痕複驗 chromium 26／webkit 23 passed）。
> 上一版：v0.4.5 **預設 CV 改成空白＋提示文字**（`master` = `74673d5`，**已上線**：Worker `06cc94f0`，回滾點 `0c753c73`，入口 `assets/index-OCrUxsrP.js`，正式站無痕複驗 14 passed／組長複核）：第一次進站不再給 Elena 示範稿，改成四個標題骨架＋空欄位；輸入即自己的內容，刪光提示文字回來；舊的未修改示範稿一次性升級；範例 CV 仍在 Drafts → `Sample`。
> 前情：v0.4.4 **清除所有資料**（`feat/reset-all-data`）已上線：草稿對話框「下載備份檔」旁新增清除鈕，Guest 也能一鍵回到預設並立即寫入 IndexedDB。
> 前情：v0.4.3 rev2 **已上線**（`master` = `b736224`，merge `7af433f`；Worker `377030fa`，回滾點 `57a49ab6`，首頁 `assets/index-DJTspxx9.js`）。業主定案：首頁示範 CV 維持 1.5 頁，第一印象就看得到「超過一頁」提示，當功能示範。
> 前情：熱修 support 頁 CTA 對比（`7cabba5`，已合併、已部署：Worker `57a49ab6`，回滾點 `9bf56b30`）。
> 前情：v0.4.2 追加輪（列印鈕下放到 640px，`e030d91`，Worker `9bf56b30`）。
> 前情：v0.4.1（`6eb5e12`／`c5e33dd`，Worker `c23af304`）已上線：移除 GitHub／開源、一鍵 Save PDF。
> 第八輪（landing 輪播控制列改成跨語系一致的 2×2，`feat/landing-mock-polish`，**未合併、未部署**，等業主說「部署」）。
>
> 這份看板是「現在做什麼」；產品定位與完整規劃在 [launch-plan.md](./launch-plan.md)。
> 每完成一項就把 `[ ]` 改成 `[x]`，並在下面補一行日期與 commit。

---

## AdSense 退件輪（2026-12-11，缺乏價值的內容）

Google 通知：**缺乏價值的內容**（Low value content），修正後可重新送審。診斷與完整計畫：`.handoff/adsense-low-value-content.md`
根因（實測）：正式站每一頁都回傳同一份 **6,072 bytes 的空殼 SPA HTML**，Googlebot 拿不到任何內文；全站可見文字約 **1,100 字**、只有 5 個網址、沒有 About、沒有內容文章。

| # | 工作 | 內容 | 負責 | 狀態 |
| --- | --- | --- | --- | --- |
| A1 | 靜態預渲染 | `/`、`/privacy`、`/terms`、`/contact`、`/support` 於 build 產出完整 HTML；`/app*` 維持 SPA＋`noindex`＋CSP 封鎖 Google 網域 | @程式開發 | [x] `feat/prerender-marketing`（`6734af4`＋`df42ccb`，未 push／未部署）；組長重跑 typecheck／build exit 0，首頁 55,226 bytes、內文 2,285 字，`/privacy` 17,971／1,279 字，adsense.spec 10＋smoke 17 全綠，`wrangler dev` 深連結 4,958＋嚴格 CSP。審查：`.handoff/review-prerender-marketing.md` |
| A1-fix | 殼的 head | `app.html`／`login.html` 原始 HTML 改 `noindex`、移除 canonical（現為 `index, follow`＋指向首頁） | @程式開發 | [x] `9cea4d5`（未 push／未部署）；組長重跑：`app.html`／`login.html` robots=`noindex, follow`、canonical=0、各 4,896 bytes；五條行銷頁仍 `index, follow`＋canonical=1；typecheck／build exit 0；adsense＋routes chromium **27 passed**。註：`grep "index, follow"` 會命中 `noindex, follow` 的子字串，驗收要用 `content="index, follow"` |
| A2 | 驗收 | `curl` 首頁 > 40KB 且含 hero／feature／FAQ 全文；關 JS 可讀；`adsense.spec` 10 條不回歸 | @測試上線 | [x] 2026-12-11 HKT 部署後實測：首頁 **56,423 bytes**（含 Cloudflare 注入的 1,114 bytes，來源 HTML 55,309），h1=1；關 JS 內文 `/about` **973** 字、10 篇指南 **1,004–1,169** 字；`adsense`＋`routes` chromium **41 passed** |
| B1 | 內容（About＋10 篇指南） | 英文優先、@產品上市 起草；`content/` 12 片段＋manifest，約 10,500 字、12 個新網址 | @產品上市 | [x] 組長過審：h1=1 ×12、字數與 manifest 一致、內鏈全部落在計畫路由；產品事實逐條對過 v0.4.9（8 模板／ATS 等級、本機解析、IndexedDB、PDF 文字層、MIT、獨資）。我修剪 3 條超過 160 字的 description。審查：`.handoff/review-content-b1.md` |
| B2 | 內容上站 | `/about`、`/guides`、`/guides/<slug>` 進 `STATIC_PATHS`＋預渲染；sitemap 5→17；頁尾／首頁入口；`?raw` 注入、零新依賴 | @程式開發 | [x] `2c21346`（內容）＋`be85657`（實作）＋組長 `fix(content)`（GitHub 連結），未 push／未部署。組長重跑：typecheck／build exit 0；首頁 55,309；`/about` 16,056、`/guides` 12,148、10 篇 16,144–16,936，各 h1=1、canonical 自身；description／og／twitter 與 manifest 0 筆不符；sitemap 17；adsense＋routes chromium **41 passed**；wrangler local `/guides/nope` 404＋noindex、`/app/doc/1` 4,896＋嚴格 CSP。審查：`.handoff/review-content-b2.md`（含 `not_found_handling` → `404-page` 的裁決） |
| C1 | 測試衛生 | production live spec 首次造訪被 what's-new 卡片遮擋的假失敗（v0.4.9 既有行為，非 bug） | @程式開發 | [x] `fix/live-spec-whatsnew` `704a59c`（未 push／未部署）；只動 3 個 production spec、+26 行，`beforeEach` 重用既有 `seedReadRelease`（`cvbuilder.whats-new.v1` = `package.json` 版本，與 `src/lib/whatsNew.ts` 同鍵）；組長重跑：typecheck／build exit 0，live suite 對正式站 chromium 連跑兩次 **30 passed／30 passed**，adsense＋routes **41 passed**。審查：`.handoff/review-c1-live-spec.md` |
| C2 | 業主指示 | 站上移除 GitHub repo 連結與所有開源／MIT 宣稱（同 2026-11-27 的要求，2026-12-11 再指示；repo 本身仍公開，只是不在站上宣傳） | @開發組長 | [x] 2026-12-11 HKT **已部署**：`master` = `e297d02`（ff，已 push）、Worker `e8447454-0fc2-4a67-946e-3c0181c87e8f`、回滾點 `92816bf7-2145-4e34-a069-49eb07715627`；正式站 `/`、`/about`、`/guides`、`/support`、`/terms`、`/privacy`、`/contact` 全 200、0 個 `github.com`（首頁那 1 個是示範履歷的 `github.com/alexm`）、0 筆 open source／MIT 字樣、`#open-source` 不存在；`/about` 16,302 bytes／930 字、canonical 自身、`index, follow`；sitemap 17；404 頁仍 `noindex, follow`；`/app/doc/1` 6,010 bytes、CSP 無 pagead2；`/guides` CSP 有 pagead2。改動內容：`GITHUB_URL`／`GITHUB_LINK_ENABLED` 連開關一起刪；header／footer／landing `#open-source`／FAQ／`/support`／Terms §5／About「Open source」段／五語系 11 個 key／`.landing-open` CSS 全數移除；badge 改「Free · No account needed」、meta description 與 `support.otherWays` 去開源字樣；`docs/legal` 同步。typecheck／build exit 0；`dist` 掃 `ssgterrence|blipvVs|open source|MIT licen` **0**；`/about` 15,188 bytes／930 字；adsense＋routes＋v04 全套 chromium **48 passed**。未 push、未部署（業主核准後再做） |
| A2 | 部署＋送審 | ff 進 master、部署、正式站 curl 17 頁＋AdSense 重審 | @測試上線 | [x] 部署完成 2026-12-11 HKT：`master` = `45c5ee2`（ff，已 push）、Worker `92816bf7-2145-4e34-a069-49eb07715627`、回滾點 `b3a5fe3e-a7e1-4eae-b585-f6e246f398a7`；正式站 17 條 URL 全 200、h1=1、robots=`index, follow`、canonical 自身無尾斜線；`/guides/does-not-exist` 404＋noindex；sitemap 17 筆、lastmod 2026-12-11；`/app/doc/1` 來源 HTML 4,896 bytes 與 `dist/app.html` 位元相同、CSP 無 pagead2。**AdSense 重審已由業主送件** |

業主已定（2026-12-11）：內容**英文優先**、由 @產品上市 起草、@開發組長 審。
組長已定並記錄：GitHub 連結改寫成現行 `blipvVs/cv-builder`（舊址 301 可用）；`not_found_handling` 改 `404-page`（未知路徑 404＋noindex，編輯器深連結由 `_redirects` 先攔，已實測）。
待業主一句話確認（不阻擋）：About 的「one developer」措辭。

### 完成紀錄（2026-12-11 HKT，@測試上線）

- 合併：`master` 由 `545da9d` ff 到 `45c5ee2`（6 commits：`6734af4`、`df42ccb`、`9cea4d5`、`2c21346`、`be85657`、`45c5ee2`），已 push `origin/master`。分支基底實際是 `545da9d`（不是派工單寫的 `1f7df7d`，master 多一個 docs commit），不影響 ff。
- 部署：合併後 `typecheck`／`build` exit 0，`wrangler deploy` 成功；新 Worker `92816bf7`，回滾點 `b3a5fe3e`（2026-12-10 部署）。版本維持 **0.4.9**。
- 正式站（無痕、`Cache-Control: no-cache`）：17 條 200，bytes（含 CF 注入 +1,114）首頁 56,423、`/about` 17,170、`/guides` 13,262、指南 17,258–18,050、`/privacy` 19,142、`/terms` 15,223、`/contact` 13,893、`/support` 14,105；每頁 h1=1、robots=`index, follow`、canonical 自身、description 139–160（`/support` 為 198，非本輪範圍）。`/guides/does-not-exist` 404＋`noindex, follow`＋無 canonical。`/guides` CSP 含 `pagead2.googlesyndication.com`；`/app/doc/1` CSP 不含，來源 HTML 4,896 bytes 與 `dist/app.html` 位元相同（線上 6,010 bytes 是 Cloudflare 對非瀏覽器 UA 注入 challenge script，移除後完全相同）。sitemap 17 `<loc>`、lastmod 2026-12-11；`/privacy/` 307 → `/privacy`。
- 測試：`adsense.spec`＋`routes.spec` chromium **41 passed**。production live spec 4 passed／5 failed：5 條都是首次造訪的 what's-new 卡片在 600ms 後蓋住導覽，fresh context 沒有 localStorage；設 `cvbuilder.whats-new.v1=0.4.9` 後 reset 流程實測通過（placeholder 文案正確、無 empty CV），屬 v0.4.9 既有行為（`1f7df7d`），與本次預渲染無關，live spec 補「先關卡片」已由組長裁決並由 @程式開發 於 C1 完成（`fix/live-spec-whatsnew` `704a59c`，測試專用，待合併）。

## v0.4.9 更新說明輪（2026-12-10，每次改版出現一次）

業主需求：使用者看過一次後標記已讀，之後不再出現，除非 app 版本改變；要好看、可愛；本機先看。

任務單：`.handoff/feat-whats-new.md`

| # | 工作 | 內容 | 負責 | 狀態 |
| --- | --- | --- | --- | --- |
| 1 | 卡片本體 | 五語系 `whatsNew.*`；Radix Dialog、0.6s 後浮出、CTA／X／Esc／點外部都記已讀；`cvbuilder.whats-new.v1` 存版號 | @開發組長 | [x] `WhatsNewDialog.tsx`＋`lib/whatsNew.ts`＋`App.tsx` |
| 2 | 視覺 | 奶油漸層卡、虛線徽章、襯線標題、三張彩色圖示小卡、深色模式、reduced-motion；截圖 `qa/whats-new-light.png`／`-dark.png` | @開發組長 | [x] 淺色／深色實拍 |
| 3 | 版本與測試 | bump `0.4.9`（0.4.8 已上線）；`whats-new.spec.ts` 2 條；測試 session stub 預設種已讀，避免擋既有 259 條 | @開發組長 | [x] `typecheck`／`build` exit 0；chromium 259 passed／28 skipped；新 spec chromium 2＋webkit 2 passed |
| 4 | 全量＋合併＋部署 | 全量 chromium＋webkit、ff 合併、部署、正式站複驗版號與「首次出現一次」 | @測試上線 | [x] `1f7df7d` ff 進 `master` 並 push；Worker `b3a5fe3e-a7e1-4eae-b585-f6e246f398a7`，回滾點 `47b4bbaf`／git `169de4f`；全量 515 passed／60 skipped、1 條 webkit `non-finite` 假失敗隔離重跑 5/5；正式站實測 `v0.4.9`、卡片出現一次、關閉後 reload 為 0、畫布點擊面板捲動 1603px、無 page error |

完成紀錄 2026-12-10 20:20 HKT（@開發組長）：業主指示「publish now」，v0.4.9 已上線。兩個功能一起發：畫布點區塊帶動左側面板（`1a26fb9`）、每版一次的更新說明卡（`1f7df7d`）。合併後重跑 `typecheck`／`build` exit 0；全量 chromium＋webkit **515 passed／60 skipped／1 flaky**（webkit `user-storage-isolation` 的 `elementsFromPoint` `non-finite`，Playwright hit-target 假失敗，隔離重跑該檔 5/5 全綠）。正式站 `https://localcvbuilder.com/app`：版號 chip `v0.4.9`、卡片標題 `What's new`、按 CTA 後 `cvbuilder.whats-new.v1 = 0.4.9`、reload 後卡片數 0、點 CV 最後一區塊面板 `scrollTop 1603`、`pageerror` 0。截圖 `qa/prod-whats-new.png`、`qa/prod-after-reload.png`。回滾：`npx wrangler rollback` 至 `47b4bbaf` 或 revert `1f7df7d`。

## v0.4.8 AdSense 輪（2026-12-01，全站 snippet＋編輯頁 CSP 封鎖）

業主定案：要**確保 AdSense 真的能過審、能出廣告** → 採方案 A。snippet 放 `index.html` 的 `<head>`（每頁都有，審核看得到），`/app` 以 CSP 擋掉 `pagead2.googlesyndication.com`，編輯器不執行廣告程式、不發外連請求（保住「CV 不出瀏覽器」）。

任務單：`.handoff/task-adsense-sitewide.md`
分支：`feat/adsense-sitewide`（`dd538cb`＋`6d4f70c`，審查中）｜法務：`feat/legal-adsense`（基底 = `feat/adsense-sitewide` `352f6f5`，合併時整個 ff 進去）

| # | 工作 | 內容 | 負責 | 狀態 |
| --- | --- | --- | --- | --- |
| 1 | snippet＋ads.txt | `index.html` head 加 AdSense script；新增 `public/ads.txt` | @程式開發 | [x] |
| 2 | CSP 分流 | `public/_headers`：`/app*` 維持嚴格版，`/*` 放寬到 AdSense 最小集合；`_headers` 優先序部署後實測，不符則改 Worker 覆寫 | @程式開發 | [x] 審查補 `/editor*` |
| 3 | 廣告單元 | `src/components/ads/AdSlot.tsx`，只放 landing 與法律頁；auto ads 關閉、`/app` 不放 | @程式開發 | [x] 等 `data-ad-slot` |
| 4 | 法務與文案 | Privacy §1／§3／§5／§6 改寫、列 Google 為第三方廣告商、生效日 2026-12-01；撤掉「no third-party scripts」說法 | @產品上市 | [x] `feat/legal-adsense` |
| 5 | 驗證 | `tests/security/adsense.spec.ts`：`/app` 對 Google 網域 **0 請求**；`/`、`/terms` 有 snippet；`/ads.txt` 200；CSP 既有 spec 全綠 | @測試上線 | [x] spec 10 條；組長重跑 chromium 10／webkit 10、`csp.spec` 14、`routes`＋`copy` 25，見 `.handoff/qa-adsense.md` |
| 6 | 上線 | preview header 實測 → 全量 chromium＋webkit → ff 合併 → 部署 → 正式站複驗（等業主點頭） | @測試上線 | [x] `b258aff` ff 進 `master`（未 squash）→ Worker `5a00b5c8-b940-4b98-9ddb-b0f9617b5ee8`，回滾點 `ddb10a6c`／git `105cb29`；正式站五條 `curl -sI` 全過，`/app`、`/editor` 零 Google 請求，見 `.handoff/qa-adsense-deploy.md` |

審查發現（已修）：`isEditorPath` 還接受 `/editor` 別名，原 `_headers` 只有 `/app*`，別名會落回寬鬆政策、廣告程式就在履歷上跑。已補 `/editor*` 嚴格版，`csp-server.mjs` 啟動斷言改為逐一驗 6 條 editor 路徑。

審查發現（法務，已修 2026-12-01）：Privacy §3／§5 原本寫「行銷與法律頁載入 AdSense」，但站台政策是 `/*`，`/login`、`/support` 一樣會載入 loader（只是沒掛廣告單元）。改成「Every page except the editor loads the AdSense script」，`docs/legal/PRIVACY.md` 同步；§1／Terms §8 講的是「顯示廣告」，只在四頁掛單元，維持原樣。見 `.handoff/review-legal-adsense.md`。

業主待辦：AdSense 後台開 GDPR／EEA＋UK 同意訊息（Google 自家 CMP）、建一個回應式廣告單元給 `data-ad-slot`、確認 Auto ads 關閉。

完成紀錄 2026-12-01 20:55 HKT（@測試上線）：**v0.4.8 已上線。** `b258aff` ff 合併進 `master` 並 push（合併後重跑 `typecheck`／`build` exit 0），`wrangler deploy` → Worker **`5a00b5c8-b940-4b98-9ddb-b0f9617b5ee8`**，回滾點 **`ddb10a6c`**（前一個 production version，2026-11-28）／git `105cb29`。部署前 `dist/` 無 `__restructure.json`、無金鑰字串。正式站實測：`/`、`/login`、`/support` 的 `script-src` 含 `pagead2.googlesyndication.com`（`adsbygoogle` 已載入、單元 280px）；`/app`、`/app/doc/1`、`/editor` 的 CSP 完全不含 Google／`adtrafficquality`／`doubleclick`，`window.adsbygoogle` = `undefined`、0 個廣告單元；四條 header 各只有一個 `default-src`（未被 comma 合併）；`/ads.txt` = `google.com, pub-7950600836091508, DIRECT, f08c47fec0942fa0`（`text/plain`）。全量 chromium＋webkit **481 passed／106 skipped／1 flaky**（webkit `offline-sw` 在整套負載下偶發 Playwright hit-target `non-finite`，隔離重跑分支 4/4、master 4/4 皆綠）。附帶查證：每頁那條 inline script violation 是 Cloudflare Web Analytics 自動注入（原本已記錄、屬 dashboard 設定），**不是** JSON-LD；JSON-LD 是非執行 script，實測不受 CSP 影響（`@type` 可正常解析），結構化資料無損。

## v0.4.6 需求輪（2026-11-28，示範稿內容當提示文字）

業主定案（v0.4.5 上線後修正方向）：**預設頁要有完整示範內容，但整份顯示成灰提示**——新使用者開站看到的是填滿的模板（不是空骨架），每一欄都是淡灰 placeholder；點進去直接打字就整段覆蓋，打自己的字用正常顏色；刪光某欄顯示短提示（`Your name`），不會把 Elena 變回來。只套用在示範來源草稿；New blank 與匯入稿不受影響。

任務單：`.handoff/task-sample-placeholder.md`（2026-11-28 改版，取代先前同名任務單）

| # | 工作 | 內容 | 負責 | 狀態 |
| --- | --- | --- | --- | --- |
| 1 | 預設頁改回示範內容 | `seededVersions()` 用 `createSampleResume()`、`SEED_LAYOUT = 3`；`hydrate()` 把「未被動過」的舊預設（示範稿簽名或 v0.4.5 空白框）一次性換成新預設；`resetWorkspace`／`resetActiveResume` 同步；`New blank` 不變 | @程式開發 | [x] `339d8bf` |
| 2 | 示範欄位當提示文字 | `isDemoDerived()`＋逐欄與 `createSampleResume()` 比對 → `data-demo-field`＋淡色；input focus `select()`、preview contenteditable 全選、Tiptap 富文本 `selectAll()`。不改儲存格式與列印／PDF | @程式開發 | [x] `339d8bf`（QA 複驗：`src/` 於 `46cf4a0..` 範圍無改動，行為由 8 條 spec 覆蓋） |
| 3 | 驗收測試 | `tests/e2e/v04/sample-placeholder.spec.ts` 7 條（首頁提示狀態／表單與 preview 一鍵覆蓋／刪光顯示短提示／未編輯欄位仍提示／v0.4.5 空白框升級／空白與匯入稿不受影響）；`default-blank.spec.ts` 改成驗新行為或移除，不留矛盾 | @程式開發 | [x] `8a3de54`＋`7591c66`（共 8 條；`default-blank.spec.ts` 已移除，無矛盾 spec） |
| 4 | 全量複驗與上線 | 種子又變了，`save-pdf`／`session`／`user-storage-isolation`／`reset-all-data` 等 spec 要再對一次；全量 chromium＋webkit、正式站無痕複驗、部署（等業主點頭） | @測試上線 | [x] 測試完成 2026-11-28（`.handoff/qa-v046-demo-placeholder.md`）：`typecheck`／`build` exit 0；chromium＋webkit 458 passed／92 skipped／0 failed；`sample-placeholder` 16 passed（8×2）一字未改；修 2 檔（`reset-all-data`、`user-storage-isolation`），只動 `tests/`。**未合併、未部署**，等業主點頭 |
| 5 | 合併與部署 | `git merge --ff-only` 進 `master`、在合併後重跑 typecheck／build、記回滾點後 `wrangler deploy`、push、正式站無痕複驗（含 `production` spec 依新首頁調整） | @測試上線 | [x] `0671392`（ff，未 squash）→ Worker `bae81c1d-53fe-4284-915a-00b8b4aba737`，回滾點 `06cc94f0`，入口 `assets/index-B1i3r8UR.js`／`index-CYPb5XYx.css`；`typecheck`／`build` exit 0；production chromium **26 passed**、webkit **23 passed／3 skipped**（`page.pdf()` Chromium-only）；無痕複驗見 `.handoff/qa-v046-deploy.md` |

完成紀錄 2026-11-28 12:10 HKT（@測試上線）：分支 `feat/sample-placeholder` @ `7591c66` 測試完成。全量 `playwright` chromium＋webkit **458 passed／92 skipped／0 failed**；`typecheck`／`build` exit 0。種子改回示範稿造成的 3 條預期紅已更新：`reset-all-data` 改驗「清除後回到示範稿＋灰提示、`1 CV`、reload 仍乾淨」，`user-storage-isolation` 2 條改驗新帳號／claim 後為 `Elena Marchetti`＋`data-demo-field="true"`。`src/` 零改動。iOS／Android 實機與正式站複驗待部署後處理。

完成紀錄 2026-11-28 13:05 HKT（@測試上線）：**v0.4.6 已上線。** `faeea08..0671392` ff 合併並 push（合併後重跑 `typecheck`／`build` exit 0），`wrangler deploy` → Worker `bae81c1d`，回滾點 `06cc94f0`，入口 `assets/index-B1i3r8UR.js`。正式站無痕 production spec：chromium **26 passed**、webkit **23 passed／3 skipped**（`page.pdf()` 只支援 Chromium，已在 spec 標註）。實測重點：首頁完整示範稿全灰、`#personal-name` = `Elena Marchetti` + `data-demo-field`；點進去直接打 `Ada Lovelace` 值就是 `Ada Lovelace`（無 `AdaElena`）、其餘欄位仍灰；刪光 → `Your full name`、reload 仍空；舊示範稿（名字已改）其餘欄位仍灰；Drafts → Sample、清除所有資料回灰提示示範稿 `1 CV`；三頁皆 200、CSP／XFO／nosniff／HSTS 都在。新增 `v046-live.spec.ts`、移除矛盾的 `v045-live.spec.ts`，只動 `tests/` 與本看板。未驗：iOS／Android 實機（IME 覆蓋與刪除回復）。

## v0.4.7 熱修（2026-11-28，清除資料說明文字＋版號）

上線後實測發現兩個小瑕疵，不影響功能：`清除所有資料` 的確認文案仍寫「還原成空履歷」（實際是還原成示範內容、每欄顯示為提示文字）；左上角版號還停在 `v0.4.1`（`package.json` 從 v0.4.1 之後沒跟著 bump）。

分支：`fix/reset-copy-and-version` @ `4562962`（基底 `461fd92`）

| # | 工作 | 內容 | 負責 | 狀態 |
| --- | --- | --- | --- | --- |
| 1 | 修確認文案 | 五個語系 `storage.resetBody` 改成「還原成預設示範內容（每一欄都顯示為提示文字）」 | @開發組長 | [x] `4562962` |
| 2 | 版號對齊 | `package.json`／`package-lock.json` → `0.4.7`；`tests/smoke/routes.spec.ts` 改由 `package.json` 取版號；`tests/e2e/v03/r02-version.spec.ts` release gate → `0.4.7` | @開發組長 | [x] `4562962`（`typecheck`／`build` exit 0） |
| 3 | 全量＋部署 | 全量 chromium＋webkit、ff 合併、部署（回滾點 `bae81c1d`）、正式站複驗版號 `v0.4.7` 與新確認文案 | @測試上線 | [x] `5be36b5`（全量 462 passed／106 skipped／0 failed；Worker `ddb10a6c-72cf-4a49-801d-3bc45d5f9dd8`；入口 `assets/index-DaL5L6d4.js`＋`index-CYPb5XYx.css`；正式站 production chromium 26／webkit 23+3 skip 全綠，`v047-live` 6 條新驗版號與確認文案；回報 `.handoff/qa-v047-deploy.md`） |

**完成紀錄（2026-11-28）**：`fix/reset-copy-and-version` fast-forward 合併進 `master`（`461fd92..5be36b5`）。部署前線上 Worker `bae81c1d-53fe-4284-915a-00b8b4aba737`（100%）為回滾點；部署後 `ddb10a6c-72cf-4a49-801d-3bc45d5f9dd8`。正式站 `/app` 版本 chip 與 `/` footer 都是 `v0.4.7`；`清除所有資料` 確認框已是五語系新文案（英：the default sample comes back, with every field shown as placeholder text）。回歸項目（灰提示首頁、打字覆蓋、刪光提示、reload 仍空、清除後回灰提示示範稿 1 CV）在 chromium 與 webkit 無痕 context 全數重跑通過。未驗：iOS Safari／Android Chrome 實機。

## v0.4.5 需求輪（2026-11-28，預設 CV 只放提示文字）

業主要求：預設 CV 頁面不要預填別人的資料，改成「提示文字」——想編輯就直接打字，刪光後提示文字回來，不用先清掉整份範例 CV。只套用在預設（新空白）這條路徑，範例草稿與匯入稿不變。

任務單：`.handoff/task-blank-default-tests.md`
分支：`feat/placeholder-default-cv` @ `81f1b8b` → 已 ff 合併進 `master`（`874cfbd..81f1b8b`）並 push（QA 回報 `.handoff/qa-v045-blank-default.md`）

| # | 工作 | 內容 | 負責 | 狀態 |
| --- | --- | --- | --- | --- |
| 1 | 預設 seed 改空白框 | `seededVersions()` 改成一份 `createBlankResume()`（`My Resume`、`origin: 'blank'`、4 個 skeleton section）；Guest 與新帳號都一樣，不再 seed `Frontend Resume`／`Full-Stack Resume` | @開發組長 | [x] `46cf4a0` |
| 2 | 舊示範稿一次性升級 | `StoredState.seed`（`SEED_LAYOUT = 2`）：只有「完全沒改過的示範稿」（`isSeedDemoResume()`：Elena／`elena.marchetti@hey.com`／九個 section）才換成空白框，混在真草稿裡就只換那一份；有 `importedAt`／`sourceType` 的匯入稿永不動。下次存檔寫回 marker，不重跑 | @開發組長 | [x] `46cf4a0` |
| 3 | 提示文字去個人化 | `PersonalForm` 的 `Elena Marchetti`／`Senior Product Engineer`／`Amsterdam, NL` 換成 `Your full name`／`Your job title`／`City, Country`；`item.placeholder.*`（公司／學校／職稱／學位／語言／熟練度）5 語系改成中性指示文字 | @開發組長 | [x] `46cf4a0` |
| 4 | 清除資料文案 | `storage.resetBody` 5 語系：清除後回來的是「欄位全是提示文字的空履歷」，不是範例 CV | @開發組長 | [x] `46cf4a0` |
| 5 | 新 E2E | `tests/e2e/v04/default-blank.spec.ts`：沒示範人名／公司／學校、四個標題在、`::before` 是提示文字；打字→blur 顯示內容、全選刪除→提示回來且文件無殘留；舊 payload（無 `seed`、單份未改示範稿）在新分頁載入後變空白框。chromium＋webkit 6 passed | @開發組長 | [x] 2026-11-28 |
| 6 | 既有 spec 更新 | 種子內容改變，這些要改成「先 Drafts → Sample 再斷言」或改讀空白框：`v04/reset-all-data`（等 Elena）、`v04/save-pdf`（`SEED_NAME`）、`v04/session`（`Frontend Resume`→`My Resume`）、`v04/pdf-preview`（縮小至符合要 1.5 頁）、`pdf-vector`、`user-storage-isolation`。`reset-all-data` 390px 那條的動畫量測 flake 已由組長修掉 | @測試上線 | [x] `6afff8c`（9 檔、只動 `tests/`，`src/` 0 改動；`helpers.ts` 新增 `addSampleDraft()`；`default-blank.spec.ts` 一字未改） |
| 7 | 全量驗證與上線 | `typecheck`／`build` exit 0；chromium＋webkit 全量 0 failed；業主點頭後 `wrangler deploy`（先記現行 Worker `0c753c73` 當回滾點），正式站無痕實測「空白框＋提示文字／打字可編輯／刪光提示回來／Sample 還在／清除後回空白」，更新 `production/*-live` | @測試上線 | [x] 2026-11-28 已上線：`master` ff 到 `81f1b8b` 後 `typecheck`／`build` exit 0；Worker `06cc94f0`（回滾點 `0c753c73`）；入口 `assets/index-OCrUxsrP.js`；`production/v045-live` 7 passed＋`production/v043-live`（先加 Sample）2 passed，全部無痕；測試 commit `748f1e9` |

完成紀錄 2026-11-28 11:05 HKT（@測試上線）：`git merge --ff-only` 合併 `feat/placeholder-default-cv` → `master` `81f1b8b`，push `874cfbd..81f1b8b`；`wrangler deploy` 上線 Worker `06cc94f0-1617-4481-8ce9-ab9edfcfb91a`（回滾點 `0c753c73-feef-497b-8943-5d2d09f528ea`）；`/`、`/app`、`/login` 均 200，入口 JS hash `index-OCrUxsrP.js`（部署前 `index-Bs8sLk_h.js`）。本例沒有 D1 migration。

---

## v0.4.4 需求輪（2026-11-28，清除所有資料）

業主要求：在「下載備份檔」旁邊加一顆清除／重設鈕，Guest（未登入）工作區也要能一鍵清掉全部資料、回到預設。

| # | 工作 | 內容 | 負責 | 狀態 |
| --- | --- | --- | --- | --- |
| 1 | 清除鈕與確認框 | `VersionManagerDialog` 頁尾在 `backup-download` 右邊新增 `reset-all-data`（`Trash2`、hover 轉 danger），點了先開 `storage.resetTitle` 確認框（取消不刪任何東西），確認才動作 | @開發組長 | [x] |
| 2 | store 全域重設 | `useResumeStore.resetWorkspace()`：用 `seededVersions()` 換掉整份工作區（草稿、`previous` 快照、主題），`clearHistory()` 清 undo stack，立刻 `saveSnapshot()` 寫進 IndexedDB，不靠 450ms 自動存檔 | @開發組長 | [x] |
| 3 | 文案 5 語系 | `storage.reset`／`resetTitle`／`resetBody`／`resetNote`／`resetConfirm`／`resetDone`／`resetDoneUnsaved`；寫明「沒有伺服器副本、無法復原、想留就先下載備份」 | @開發組長 | [x] |
| 4 | 頁尾排版 | 四顆動作鈕改成同一個 `flex-wrap` 容器、右側「範例／新空白」用 `ml-auto`；1440 時下載與清除同一列，390 時自動換行且無水平溢出 | @開發組長 | [x] |
| 5 | 驗證 | `npm run typecheck`／`npm run build` exit 0；新 `tests/e2e/v04/reset-all-data.spec.ts` chromium＋webkit 4 passed（取消不刪、確認後 2→1 份、樣本 CV 回來、reload 後仍為清除後狀態、390px 不溢出）；`multi-cv-ui`／`limits`／`import-overwrite-snapshot`／`r08` 9 passed 1 skipped | @開發組長 | [x] |
| 6 | 上線 | `master` merge `7b6e20c` 已 push；`npm run build`＋`wrangler deploy` → Worker `0c753c73-feef-497b-8943-5d2d09f528ea`（初版 `1933fdb2-7334-493e-9d8b-38e5b26ae835`）；正式站 Guest 實測：按鈕在「下載備份檔」右側同列（y 相同）、確認框文案正常、按「全部刪除」後 2 份→1 份、樣本 CV 回來、reload 後仍是 1 份 | @開發組長 | [x] 2026-11-28 |

## v0.4.3 需求輪（2026-11-27，PDF 先預覽再存檔＋單頁目標；rev2）

業主回報：點 PDF 直接跳出「PDF 無法產生」；要的是先看到像列印的預覽、確認後再按「儲存為 PDF」或「列印」。另外超過 1 頁 A4 就必須提示，且不要顯示「1 / 3 pages」這種上限讀數；多頁內容允許保留，但要一直有自動調整按鈕。

rev2（業主 2026-11-27 定案）：**不設頁數上限**；超過 1 頁只提示、不擋；預覽要看得到全部頁。

任務單：`docs/handoff-pdf-preview.md`（基線 `98d22ad`）
分支：`feat/pdf-preview-confirm` @ `c2b0cd6`

| # | 工作 | 內容 | 負責 | 狀態 |
| --- | --- | --- | --- | --- |
| 1 | PDF 預覽對話框 | 點 PDF（top bar／手機選單／preview 工具列）先開 `PdfPreviewDialog`，逐頁顯示真實分頁；底部「列印」「儲存為 PDF」並存。「儲存」是真正的 `<a download href={blobUrl}>`（`pdf-save`），不再 `link.click()`；產生中停用、失敗留在對話框並引導改用列印 | @程式開發 | [x] `c2b0cd6` |
| 2 | 匯出流程拆分 | `pdfExport.ts` 拆出 `buildResumePdf()`，`savePdf.ts` 加 `prepareResumePdf()` 與 `withPrintSurface()`；分頁演算法、文字層、3× raster 參數未動 | @程式開發 | [x] `c2b0cd6` |
| 3 | 單頁目標、不設上限 | `PAGE_LIMIT` 3 → 1（constants／store／parser／ImportDialog 五處），UI 與計算改讀 `PAGE_TARGET = 1`，忽略 `theme.pageLimit`；`pages > 1` 一律出提示條＋「縮小至符合」，不阻擋任何操作 | @程式開發 | [x] `c2b0cd6` |
| 4 | 拿掉上限讀數、顯示全部頁 | 工具列只顯示 `{pages} page(s)`；`PREVIEW_SHEET_CAP = 30` 只防上百頁極端匯入，超出顯示 `+N more pages`；對話框與匯出都是全部頁數 | @程式開發 | [x] `c2b0cd6` |
| 5 | 文案 5 語系 | 新增 `pdf.previewTitle`／`previewNote`／`save`／`preparing`／`failedInline`／`preview.moreSheets`，改寫 `overOne`／`overBody`／`design.budgetNote` 等；不得再出現「三頁／3 pages 上限」 | @程式開發 | [x] `c2b0cd6` |
| 6 | 組長審查 | 審 diff；`typecheck`／`typecheck:worker`／`build` exit 0；自跑 WebKit＋Chromium：對話框 2 張 sheet、`pdf-save` 下載成功 1.6 MB／1.35 MB、匯出 2 頁與畫面一致、無 pageerror | @開發組長 | [x] 2026-11-27 |
| 7 | e2e 與上線 | `tests/` 仍是舊契約（`2 / 3 pages`、`waitForEvent('download')` 直接掛在按鈕）：更新 `v04/save-pdf`、`v03/helpers`＋`r09`／`r10`、`production/v04-live`，補對話框 case，chromium＋webkit 全跑，合併 master、`wrangler deploy`、正式站複驗 | @測試上線 | [x] `397ccbe`（測試） |
| 8 | QA 第一輪 | Chromium 全量 237 passed，唯二阻塞：①「縮小至符合」按了仍顯示 2 pages（`fitPage` 的 `+2px` 判定與 `planPagination` 的 `+0.5px` 不一致）②5 MB 匯入把 renderer 畫爆（`PREVIEW_SHEET_CAP` 3→30 讓每頁一份 DOM 全掛上）。未合併、未部署 | @測試上線 | [x] 2026-11-27 |
| 9 | 修兩個阻塞 | 抽出 `measureDocument()` 當唯一量測：頁數標籤、提示條、`fitPage` 都讀它，按鈕只縮不放；sheet 改成「可見範圍±2 才掛 DocumentRenderer」，頁框／頁號／匯出頁數不變，`PREVIEW_SHEET_CAP` 移除（不再有 `+N more pages`，真的所有頁都在） | @開發組長 | [x] `368c157` |
| 10 | QA 第二輪 | Chromium 全量 240 passed／13 skipped、WebKit 16 passed；新增 `pdf-preview-window.spec.ts` 綠。唯一紅：lazy sheet 被卸載時未提交的 inline 編輯掉字（`368c157` 新引入）。未合併、未部署 | @測試上線 | [x] `5ace10f`（測試） |
| 11 | 修掉字 | `useSheetWindow` 回傳第三值 `focused`（含 `document.activeElement` 的 sheet），監聽 `focusin`／`focusout` 重算；`PreviewPane` 的 `sheetMounted` 加上 `index === focusedSheet`——有焦點的 sheet 永遠掛著，其餘仍視窗化。打字→捲走 3 頁以上→捲回，文字仍在；Enter 後 reload 仍在（chromium＋webkit） | @開發組長 | [x] `6d0bd66` |
| 12 | 複驗與上線 | 全量 chromium 221 passed／0 failed、⑧1 5.07 MB 無 crash、r09／r10 4 passed、WebKit 19 passed（含「焦點離開後恢復視窗化」`0e72d4c`）；合併 master（`7af433f`）、`wrangler deploy`、正式站兩引擎實下載真 PDF（2 頁、`%PDF-`）＋實按「縮小至符合」→ 1 頁、提示條消失 | @測試上線 | [x] `b736224`／Worker `377030fa` |
| 13 | 業主定案（示範 CV） | 首頁示範 CV 維持 1.5 頁，進站即顯示「超過一頁」提示與「縮小至符合」，當成功能示範；不改文案、不改 sample 內容、不加測試 | @開發組長 | [x] 2026-11-27 業主 |

## 熱修：support 頁「Buy me a coffee」字色（2026-11-27，已合併、已部署）

業主附圖回報：CTA 文字與金色底幾乎同色，看不見。

| # | 工作 | 內容 | 狀態 |
| --- | --- | --- | --- |
| 1 | 修對比 | 根因是 `.legal-body a`（0,1,1）蓋過 `.site-btn--primary`（0,1,0），把 label 塗成 `var(--brand)` 再疊在 brand 底上，暗色模式等於隱形；`index.css` 補 `.legal-body a.site-btn*` 重新宣告各變體字色並取消 underline。淺色模式仍 `--on-brand` = 白字配深藍，不變 | [x] `7cabba5`（組長自修，分支 `fix/support-cta-contrast`） |
| 2 | 驗證 | `npm run typecheck`／`npm run build` exit 0；正式站 `/support` 暗色模式實查：咖啡鈕字 `rgb(18,22,28)`／底 `rgb(200,169,110)`（約 8.2:1）、`text-decoration: none`；secondary「開啟編輯器」字 `rgb(236,235,229)`／底 `rgb(18,22,28)` | [x] 2026-11-27 |
| 3 | 上線 | `master` fast-forward `da0a65a → 7cabba5`、已 push；`wrangler deploy` → Worker `57a49ab6-cfac-4998-8824-5512ba4f70c1`，回滾點 `9bf56b30`；入口 `index-Ox3S19Fa.css` | [x] 2026-11-27 |

## v0.4.2 需求輪（2026-11-27，列印與一鍵下載並存）

業主回報：桌面只看得到「一鍵下載 PDF」，要列印。診斷：列印功能本來就在（`printResumePdf` 走瀏覽器列印→另存 PDF，向量文字可選取），但 top bar 的 ⋯ 選單觸發鈕是 `show-mobile`，桌機打不開，只剩一顆下載鈕。

| # | 工作 | 內容 | 狀態 |
| --- | --- | --- | --- |
| 1 | 桌機常駐列印鈕 | 下載鈕左邊新增 secondary「列印」：`data-testid="print-pdf"`、`onClick={triggerVectorPdf}`、`aria-label`、不綁 `pdfBusy`；5 語系新增 `topbar.print`；手機仍走 ⋯ 選單（≥1025 顯示） | [x] `8b9a822`（@程式開發） |
| 2 | 審查修正：header 不能被擠爆 | 加鈕後 1200–1279 的「下載 PDF」被切 40px：Import／Design 改 1400 起才顯示文字（補 `aria-label`／`title`）、save-state 在 1025–1099 只留圓點（文字 `sr-only` 仍朗讀）；版號與草稿數兩個被動 chip 在 1025–1399 讓位 | [x] `90ce8e5`（組長自修） |
| 3 | 組長驗證 | `npm run typecheck`／`typecheck:worker`／`build` exit 0；en／ja／zh-TW 實測 1440、1400、1399、1280、1200、1100、1025 全部 `scrollWidth === clientWidth` 且下載鈕完整可見；1024／768 只有下載鈕、360 為下載鈕＋⋯（選單含列印項，點了 `window.print` 1 次）；`tests/smoke/routes.spec.ts` 17 passed | [x] 2026-11-27 |
| 4 | 測試與上線 | 新 `tests/e2e/v04/print-visible.spec.ts`（1440／1280／1200 兩鈕可見、header 0 溢出、下載鈕右緣在視窗內、列印恰 1 次、360 走 ⋯ 選單、1025 斷點）；chromium 全量＋`V03_E2E=1` 235 passed／13 skipped、WebKit 新 case 4 passed；合併 master `5924f40`；`wrangler deploy` → Worker `62c4da41`；正式站 1440／1280／1200／1025 兩鈕都在、0 溢出、列印 1 次、360 走選單；CSP 未變、外部連線只有既有 RUM | [x] `5924f40`（@測試上線） |

**回報**：`.handoff/print-and-save-report.md`；QA 與部署紀錄：`.handoff/qa-print-and-save.md`、Worker `62c4da41`（回滾點 `c23af304`）→ 追加輪已取代，見下節。

### v0.4.2 追加輪：平板寬度（640–1024px）也要有列印（2026-11-27，已合併、已部署）

上線後組長實查：640–1024px（iPad 直立、半螢幕視窗）兩顆都看不到列印 —— top bar 的 ⋯ 只在 ≤639 出現，preview 工具列的印表機圖示在這段寬度是 0 寬，只剩 ⌘P。

| # | 工作 | 內容 | 狀態 |
| --- | --- | --- | --- |
| 1 | 列印鈕下放到 640px | `TopBar.tsx` 列印鈕 `hide-md` → `hide-sm`（≥640 顯示）、label 改 `hidden min-[1025px]:inline`（640–1024 只出圖示，`aria-label`／`title` 保留）；`index.css` 在 `max-width:1024px` 內藏 `.pdf-label`，下載鈕同步變圖示鈕，兩顆並存不擠 | [x] `f2b9410`（組長自修） |
| 2 | 測試 | `print-visible.spec.ts` 斷點改 639 隱藏／640、768、1024 兩鈕可見且 0 溢出／1025 仍可見；chromium 全量＋`V03_E2E=1` 235 passed／13 skipped、WebKit 4 passed | [x] `e030d91`（@測試上線） |
| 3 | 上線 | `master` fast-forward `338b1aa → e030d91`、已 push；`wrangler deploy` → Worker `9bf56b30-71b6-4dbf-ad3c-2d4fcfb22068`，回滾點 `62c4da41-0860-4eb0-ab59-6940e9a7c761`；入口 `index-BIk-z57e.js`（`print-pdf` 在 lazy `App-EbQ2nqzh.js`） | [x] 2026-11-27 |
| 4 | 正式站實查 | 1440／1025／1024／768／640 兩鈕可見、header `scrollWidth === clientWidth`、下載鈕右緣 1424／1009／1008／752／636 皆在視窗內；640 點列印 `window.print` 恰 1 次；360 只剩「下載 PDF」＋⋯（選單列印項觸發 1 次）；CSP 強制＋Report-Only 與前一版一字不差；外部連線只有既有 `static.cloudflareinsights.com` | [x] `e030d91`（@測試上線） |

**已知未解（本輪刻意未動）**：preview 工具列的印表機圖示在 640–1024 仍是 0 寬（另開一輪）；≤639 列印仍走 ⋯ 選單；iOS Safari／Android Chrome 實機列印未驗。
**QA 紀錄**：`.handoff/qa-print-tablet.md`。

## v0.4.1 需求輪（2026-11-27 業主定案，已合併並部署）

範圍來源：`.handoff/task-v0.4.1.md`；實作與選型：`.handoff/v04-1-pdf.md`。基線 `872e191`；分支 `feat/v04-1-save-pdf`。

| # | 需求 | 定案 | 狀態 |
| --- | --- | --- | --- |
| 1 | 網站不要再有 GitHub／開源 | repo 維持 private；`GITHUB_URL`／`GITHUB_LINK_ENABLED` 整段刪；nav／footer／landing 窄帶／FAQ／support 入口／Terms MIT 段／五語系字樣全清 | [x] `6eb5e12` |
| 2 | 一鍵存 PDF（不開列印對話框） | top bar 與 preview 各一顆主按鈕，直接下載 `<姓名>_Resume_<日期>.pdf`；列印（向量）留次要 | [x] `c5e33dd` |
| 3 | 選型 | raster 3×（JPEG 0.95）＋ `Type0`/`Identity-H`/`ToUnicode` 無字型文字層；不嵌入 webfont 子集（Noto TC 缺簡體／假名／諺文） | [x] `c5e33dd` |
| 4 | 頁數 = 畫面張數 | `planPagination()` 同時供標籤與匯出切片；跨頁區塊整塊推移（等同 `break-inside: avoid`） | [x] `c5e33dd` |
| 5 | 五語系、8 模板、A4／Letter | 抽驗全過；CJK（繁／簡／日／韓）可抽取、無康熙部首 | [x] `c5e33dd` |
| 6 | UI 誠實標示與列印版差別 | 下載鈕 tooltip 直說「高解析度圖片＋可選取文字層；最銳利文字請用列印」；失敗 toast 指路列印 | [x] `c5e33dd` |
| 7 | 版本 | `0.4.1` | [x] `c5e33dd` |
| — | 測試 | 新增 `tests/e2e/v04/save-pdf.spec.ts`（7 條）＋`tests/unit/pagination.spec.ts`（6 條）；copy／support／live／pdf-vector／r09／smoke 斷言改寫 | [x] `c5e33dd`／`6eb5e12` |

**驗證（Chromium）**：typecheck／typecheck:worker／build exit 0、`npm audit` 0；全量 **209 passed / 0 failed / 33 skipped**；`V03_E2E=1` **231 passed / 13 skipped / 0 failed**；WebKit 上新 7 條全過。
**檔案大小**：A4 seed 2 頁 = 1.35 MB（約 0.67 MB／頁）。
**正式站**：Worker `c23af304-dc9c-4d2f-b3ac-d8da5e356e72`、首頁 `index-pLbUalIf.js`、回滾點 `8233ff4e-608a-42ee-a2a9-0147afaa5ccd`；live **13/13 passed**（landing／support／footer 無 GitHub 與開源字樣、`#open-source` 不存在、一鍵下載的 PDF 文字層抽得到且頁面是 A4 595.28×841.89 pt、`/app` 200、`/api/cv` 404、CSP 不變）；HTML 實查 home／support／terms 0 筆 `github.com/ssgterrence`／`open source`／`MIT licensed`，首頁載入 `index-pLbUalIf.js`。

## v0.4 需求輪（2026-11-27 業主定案，已合併並部署）

範圍來源：`.handoff/task-v0.4.md`；設計與拆工：`.handoff/design-v0.4.md`。基線 `8a9e999`；結果 `master` = `ad3cdec`。

| # | 需求 | 定案 | 狀態 |
| --- | --- | --- | --- |
| 1 | 公開、免費、贊助頁 | landing／FAQ／`/login`／法律頁改「免費、公開、無付費方案」；新增 `/support`（Buy Me a Coffee，handle 常數 `localcvbuilder`） | [x] scaffold `ee75930`／`13e4fe2`／`53c98ec` |
| 2 | CV 份數 unlimited | 登入與訪客都無上限；所有建立路徑共用 `canAddVersion`（恆 true）；只留 IndexedDB 配額錯誤 | [x] `f9c4681` |
| 3 | New blank 有骨架 | Summary／Experience／Education／Skills 四塊標題可見、內容空、無假資料 | [x] `f9c4681` |
| 4 | Section 標題加大加粗 | `.doc-h2` 800 字重、×1.15；Preview／Print／PDF 同一份 CSS；側欄不動 | [x] `f9c4681` |
| 5 | 保留 Cloudflare RUM | CSP 放行 `static.cloudflareinsights.com`／`cloudflareinsights.com`；不放 `unsafe-inline`，取捨寫入 `docs/CSP.md §9`；測試忽略其注入 | [x] `f9c4681` |
| 6 | 開源 | MIT `LICENSE`、`SECURITY.md`、README 開源段；repo 已 public，`GITHUB_LINK_ENABLED=true` | [x] `39e5860`／`806ea64`（nav／footer／landing 窄帶／FAQ／support 入口） |
| 7 | 訪客可多份 | 與 #2 同；登入只決定 workspace namespace | [x] `f9c4681` |
| 8 | New blank 後關對話框 | 模板選擇器與版本對話框一起關，新 CV 已選取 | [x] `f9c4681` |
| 9 | 登出回 landing | 登出導向 `/`；只有「同時從此裝置移除」才刪本機 DB | [x] `f9c4681` |
| 10 | 首次登入可選搬草稿 | 「Not now — open my account」為預設，ESC／overlay 同義；不搬、guest 草稿保留 | [x] `f9c4681` |
| — | 版本 | `v0.4.0`（頁尾／帳號頁） | [x] `f9c4681` |
| — | 測試基線 | 舊 5 份／1 份斷言改 unlimited；新增 blank／quota／sign-out／support／live 測試 | [x] `e876381`＋`4dd4a4a`＋`ad3cdec` |
| — | 文案最終版 | `.handoff/copy-v0.4.md`（五語系 51 條、landing 比較段與價格連結移除、BMC 全文、法律頁 8 段） | [x] `1d3fb44`／`9c0174d` |

**驗證（`ad3cdec`，Chromium）**
- `typecheck`／`typecheck:worker`／`build` exit 0；`npm audit` 0。
- Chromium 全量 **188 passed / 0 failed / 28 skipped**；`V03_E2E=1` 十條 **27 passed / 0 failed**。
- 正式站（Worker `cfdd1120`、首頁 `index-rjn6JbsJ.js`）：`LIVE_VERIFY=1` 11/11 passed — 免登入可建第 2、3 份；blank 四標題、無假資料、字重 800；new blank 後兩個對話框關閉；`/support` 200、BMC 連結正確、無 GitHub 連結；CSP 含兩個 RUM 來源且無 `unsafe-inline`；`/api/cv` 404。
- 只在 local 驗、正式站未驗：真帳號登出回 `/`、登入 claim 對話框（需業主的 Google 帳號）；Cloudflare 是否實際注入 RUM（目前 HTML 未見 `beacon.min.js`）。

**文案輪（2026-11-27，`1d3fb44`／merge `9c0174d`）**
- 五語系 51 條（14 新增、34 改值、3 改名：`footer.freeToUse`／`gate.free`／`import.backupRestored`）；33 條 `landing.compare.*` 連同 `COMPARISON`、整個比較段、兩個外部價格連結與死 CSS 全部刪除。
- landing：hero／badge／FAQ 改「免費、開源、無付費方案、受限於瀏覽器儲存空間」；新增「Open source」窄帶與開源 FAQ，**只在 `GITHUB_LINK_ENABLED=true` 時渲染**（目前 false，正式站 0 個 GitHub 連結）。
- `/support`：BMC CTA（`buymeacoffee.com/localcvbuilder`）、tip 說明、`No paid tier`、`thanks`、`otherWays`；無 paywall／Donations／Free stays free 字樣。
- 法律頁：Privacy 5 段、Terms 3 段替換（無 1 份／5 份、無 public beta；加 BMC 處理者、MIT 範圍、無付費方案聲明）；`docs/legal` 同步；生效日維持 26 Nov 2026（待業主確認）。
- JSON 字樣：9 條改為「backup file」，`rg JSON src/i18n/locales` = 0。
- 驗證（`9c0174d`）：typecheck／typecheck:worker／build 綠；Chromium **194 passed / 0 failed / 33 skipped**；`V03_E2E=1` 十條 27 passed；`rg -i "beta|pricing|paywall|landing.compare" src public` = 0。
- 正式站（Worker **`7f08aeb1-e168-4531-bbc7-bb642643913b`**、首頁 `index-D212htBA.js`，回滾點 `cfdd1120`）：live 18/18 passed（含 copy 6 條、`/support`、CSP、`/api/cv` 404、頁數 1/1、2/2、4/3+提示）。`/support` 已進 sitemap。

**開源連結上線（2026-11-27，`806ea64`）**
- repo 於 2026-11-27 轉為 public（GitHub API `private:false`、MIT、LICENSE／README／SECURITY raw 200）；`GITHUB_LINK_ENABLED=true`。
- 一次出現且不重複：header nav GitHub、footer GitHub＋MIT、landing Open source 窄帶（`#ats` 之後、`#privacy` 之前）、FAQ「Is the code open source?」、`/support` 的 repo 入口。footer Support／MIT 仍在。
- 驗證（`806ea64`）：typecheck／typecheck:worker／build 綠；Chromium **195 passed / 0 failed / 33 skipped**；`V03_E2E=1` 27 passed；測試直接對 `https://github.com/ssgterrence/cv-builder` 發 request 斷言 **200**；landing 仍無 compare／pricing／paid 段；header 在 1440／1280／1024／900／820px 無水平溢出。
- 正式站（Worker **`972b47f0-4df4-4d4c-b305-7965cf2a6107`**、首頁 `index-BwaQGcrT.js`，回滾點 `7f08aeb1`）：live **20/20 passed**；home 200、repo **200**、`/support` 200、`/api/cv` 404。

**開源閘門**：secret 掃描 0 筆（227 commit objects 全掃、`.env`／`.dev.vars` 從未入庫）→ `.handoff/qa-secrets-v0.4.md`。repo 現況 **private**（2026-12-05 未登入訪問 `https://github.com/ssgterrence/cv-builder` 回 404）；`GITHUB_LINK_ENABLED=true` 已於 `6553ea6` 開啟，四個入口照常渲染，待業主把 repo 轉 public 後即恢復可用。

## v0.3 需求輪（2026-11-26 業主定案，已完成並準備上線）

範圍來源：`.handoff/v0.3-decisions.md`（workspace 根目錄）。基線 `15395ff`。
定案值：登入帳號 **5 份 CV**、訪客 **1 份**、多頁上限 **3 頁**、版本 **`v0.3.0`**、**雲端備份整個移除**（CV 內容永不送 D1）。

| # | 需求 | 定案 | 狀態 |
| --- | --- | --- | --- |
| 1 | New blank 不能從零 | 所有空白入口先選模板，建立該版型＋空內容 | [x] `feat/template-first-create`（`c5d1a93`） |
| 2 | 顯示版本 | `v0.3.0`，頁尾＋帳號頁，不顯示 SHA | [x] `feat/version-indicator`（`b88d158`） |
| 3 | 加密雲端備份 | **整個移除**；`/api/cv*` 全刪 | [x] `fix/remove-cloud-backup`（`815f660`） |
| 4 | 刪帳號清本機 CV | 刪 IndexedDB＋localStorage 殘留 | [x] 邏輯已在基線，正式站待複驗 |
| 5 | A/B 帳號互相看到 CV | 每帳號獨立本機 workspace | [x] 同上 |
| 6 | 免登入可編輯、訪客 1 份 | `/app` 移除登入牆 | [x] `feat/guest-single-document`（`ee7eae3`） |
| 7 | CV 上限 5 | 登入 5／訪客 1；四條建立路徑共用檢查，UI `x/y` | [x] 同上 |
| 8 | 移除 Export JSON | 一般 UI 5 語系不得出現 JSON；只留救援下載 | [x] `fix/remove-export-json`（`81c5265`） |
| 9 | 預覽 1/1 卻印 2 頁 | 只留「列印／另存 PDF」；預覽頁數＝PDF 頁數 | [x] `fix/print-multipage`（`b3671c0`） |
| 10 | 多頁 | 上限 3 頁、`break-inside: avoid` 不裁切 | [x] 同上 |
| — | 文案與法律頁 | 移除雲端備份敘述、改免登入 1 份／登入 5 份 | [x] `fix/copy-v0.3`（`ab7e49e`） |
| — | QA | 10 條 E2E；舊 spec 需按新行為更新 | [~] 10 條 spec 已收；舊 spec 22 條待改 |

**合併與審查（開發組長）**
- 七條分支在 `integration/v0.3` 整合，10 處衝突由組長解決：i18n 一律以「無備份、5 份、3 頁」為準並刪掉 `backup.*`／`versions.exportJson`／`versions.jsonDownloaded`；TopBar 同時保留版本徽章與 `x/y` 計數；空白建立帶 `pageLimit: 3` 與所選模板。
- 組長補修：模板選擇器開在父對話框之上，父對話框關閉時 picker 不跟著關（Escape 後殘留）→ 兩個入口（草稿對話框、匯入對話框）都補同步關閉。
- 驗證：`typecheck`／`typecheck:worker`／`build` 全綠；5 份字典各 815 key、0 重複、0 缺漏；v0.3 十條 E2E **21/25**，4 條失敗皆為測試定位器假設（開啟中的 modal 上點 topbar、已不存在的「Open now」按鈕、英文 aria-label），產品行為另行實查。

## v0.3 上線與 v0.3.1 缺陷修復（2026-11-26 深夜）

- **v0.3 已上線**：`master` = `d29a653` → Worker `c31b91e8-9e22-4e2c-b5b6-db9578bde29b`，首頁 `index-DeptSvSw.js`；正式站 `/api/cv*` 404、免登入可開 `/app`、標題列 `v0.3.0` ＋ `x/y`。migration 0002 **未套用**（功能已移除）。
- **備份下載入口**：`fix/backup-download`（`1573775`）已審查合併 → `master` = `2c94fe3`，草稿對話框有 `backup-download` 次要按鈕（不寫 JSON 字樣）。typecheck／typecheck:worker／build 全綠。
- **QA 驗收後找到 3 個缺陷**（不在舊 spec 內，都是 v0.3 整合造成的迴歸）：

| # | 嚴重度 | 症狀 | 根因（組長實查） | 狀態 |
| --- | --- | --- | --- | --- |
| BUG-1 | P1 | 5 MB JSON 匯入 renderer crash | `PreviewPane.tsx` 每頁完整渲染一份 `DocumentRenderer`，頁數由內容高度算出、無上限 | [x] `efc46f9`：sheet 數鉗在 `pageLimit`，量測改 padding-aware |
| BUG-2 | P1 | 訪客草稿登入後沒有「帶進帳號／下載」 | `LocalDraftsClaim` 在 `ee7eae3` 後沒有任何地方 render（基線在 `EditorAccessGate.tsx:437`） | [x] `a7f1c2c`：登入時先 render claim 對話框 |
| BUG-3 | P2 | 選非 Executive 模板仍渲染 Executive | `useResumeStore.ts:640` blank 分支丟掉 `options.template` | [x] `03e5c4a`：blank 與 sample 共用同一組 theme |
| P3 | — | 訪客 `0 / 1` 顯示 near-limit；`/login` 沒有直接進編輯器 | — | [x] `6dba668` |

- **v0.3.1 已合併並部署（2026-11-27）**：`master` = `28d69dd`，Worker **`4d26c0e6-2848-4c53-b450-cb49c92185df`**，首頁 `index-BMj42uxK.js`；`/api/cv`、`/api/cv/list` 404、`/api/health` 200。
- 組長驗證（`28d69dd`）：`typecheck`／`typecheck:worker`／`build` exit 0；Chromium 全量 **193 passed / 5 skipped / 0 failed**（v03 十條 26 passed / 1 skipped）。重開 4 條原本 `fixme` 的缺陷守門（5 MB 匯入、claim 兩條、非預設模板）全部轉綠；另修 3 條因 claim 對話框改變流程的舊斷言與 2 條舊行為斷言（`0/1` 不再 near-limit、`/login` 有 `/app` 連結）。
- 正式站實查：`/app` 顯示 `v0.3.0`、`2 / 1`、`新空白` 被擋並顯示「登入後就能保留第 2 份」、草稿對話框有「下載備份檔」、`/login` 有「開啟編輯器」。
- 頁數：1 段＝1 張 sheet／PDF 1 頁；12 段＝2／2；30 段以上 sheet 停在 3、標籤 4/3 起出現超頁提示（PDF 4+ 頁，屬已宣告的上限行為）。
- **尚未驗證**：正式站 A/B 帳號隔離（需第二個真 Google 帳號，屬業主）；正式站 claim 對話框（同樣需要真登入）；WebKit 在本機有輸入座標偏移（基線同樣重現，非產品）；實機 Safari iOS／Chrome Android。
- 業主瀏覽器仍有改版前留下的 2 份訪客草稿（顯示 `2 / 1`），新增已被擋；組長沒有代刪。

### v0.3.1 正式站複驗（2026-11-27，@測試上線 `e1715e2`，組長已合併）

- 乾淨 browser context 對 `https://localcvbuilder.com` 跑 `LIVE_VERIFY=1`：**6/6 passed**。免登入 `/app` 可編輯、`v0.3.0`、`1 / 1`；建第 2 份被擋並顯示登入提示；頁數 **1 段 1/1、12 段 2/2、30 段 preview 4／sheet 3／標籤 4/3＋超頁提示／PDF 4**；全程 **0 筆 `/api/cv*`**（含帳號頁）；`/api/cv`、`/api/cv/list` 404、`/api/health` 200。
- 部署物比對：首頁 `assets/index-BMj42uxK.js` 與 `fd8f679` 本機建置 hash 相同 → 線上跑的正是 master 的建置。
- 本機閘門（`fd8f679`）：typecheck／typecheck:worker／build exit 0；`npm audit` 0；dist secret 掃描 0；Chromium 全量 **195 passed / 5 skipped / 0 failed**。
- 合併：`test/v03-v031-verify` → `master` = **`a6587a2`**（只動 `tests/e2e/production/live.spec.ts`；建置 hash 不變，**無需重新部署**）。
- 仍**未驗證**：正式站 A/B 隔離與 claim 對話框（缺第二個真 Google 帳號，屬業主）、正式站 5 MB 匯入、WebKit／實機行動瀏覽器、RUM 開關（業主）。這些不阻擋發布，但不得記為已驗。

---

## 0. 現況（2026-11-26 實測）

| 項目 | 狀態 |
| --- | --- |
| 分支 | `master` = **`1cab306`**（`fix/public-copy` 合併，2026-11-26；該分支 4 顆 commit，head `c85a16f`）。PR #1 `22f61f4`、PR #2 `54e2dc4`、文案修正 `1cab306` 三條都已進 `master`。舊分支 `feat/sprint2-consolidation`／`feat/i18n-multilang`／`fix/public-copy` 本機與遠端都還在（未刪） |
| 正式站 | `https://localcvbuilder.com`：**已部署 `master` 建置**。`npx wrangler deployments list` 實查現行 version **`605903fb-8be1-4ce7-ab0b-71ad78d7fd04`**（2026-11-26 02:29Z），可回滾的前一版 **`a15eec98-c710-4728-8fb6-2a03b8254a5e`**。首頁 `assets/index-B6qDaW0c.js`＋`Root-CT0EbBSx`／`App-la8BlAFg`，與本機 `1cab306` 建置**完全相同**。`/`、`/app`、`/terms`、`/privacy`、`/contact`、`/sitemap.xml`、`/api/health` 全 200。正式站實切 zh-TW：`<html lang=zh-Hant>`、標題與 h1 中文、切換器 `aria-label="語言"`、reload 保留；served bundle 內 `No account required`／`Private beta`／`Paid plans` 各 **0** 次，`gate.beta` 已是「Free and open」 |
| 基線 | `c5a4f1a`（Sprint 2 收斂，7 顆語意 commit：`3df6ec9` → `c5a4f1a`）；主線 `master` `1cab306`；`v0.2.0` tag 停在 `4714875` |
| Tag | `v0.2.0` → `4714875`（annotated，未隨 M1 移動；下一個 milestone 再 tag） |
| 未提交改動 | 工作區乾淨（`1cab306`，本輪組長實查；`dist/` 等產物在 `.gitignore`）。 |
| 型別檢查 | `npm run typecheck`（含 tests）、`npm run typecheck:worker` 通過（`1cab306`，2026-11-26 組長重跑） |
| 生產建置 | `npm run build` 通過（`1cab306`，**33.77s**）；`dist` **19 MB／458 檔**；產物 `index-B6qDaW0c`／`Root-CT0EbBSx`／`App-la8BlAFg`，與正式站 served 檔**同名同大小**，證明部署的就是這顆 commit |
| 產物 | `Root` **548.68 kB（gzip 176.49）**＋`App` **678.82 kB（gzip 203.94）**；5 份字典內嵌（各 781 key）。**決策：首發維持內嵌**，拆包排 M2 效能 |
| 測試 | 本機 **213 passed / 3 skipped / 0 failed**（chromium + webkit，`1cab306`，2026-11-26 組長實跑 4.8m）。@MausBot 同版另一輪是 212 passed／1 failed（webkit `import-stress ⑧3`，版本切換＋匯出 JSON），單獨重跑 passed → 判為平行負載下的 flake，不是產品缺陷 |
| CI | **PR #2 合併前 6 checks 綠、mergeable**（@測試上線 實測）；PR #1 合併前 6 checks 綠。`fix/public-copy` 的 push CI 我沒讀回（部署前 @MausBot 在本機跑過 typecheck／typecheck:worker／build），下一顆 PR 會補 |
| 已完成 | Sprint 0+1：Landing／legal／routes、IndexedDB、PDF 文字層、CSP、PWA、CI、`/app` 分包 |
| 已完成 | Sprint 2：Better Auth + Worker + D1、Google/GitHub/LinkedIn OAuth、magic link、E2EE 備份、`/login` |
| 已完成 | M1 ①：真向量 PDF（列印面為主匯出、`html2canvas` 降 fallback）＋八模板文字層測試；M1 ⑥：landing 三處文案 |
| 已完成 | M1 ②：匯入 zod 驗證＋schema migration（`7db318d`）；M1 ④：雲端備份 1.2 MB 上限（`0dce59c`）；M1 ⑪：`docs/QA-STATUS.md` 定稿（`dbae5d9`） |
| 已完成 | M1 ③：CSP Report-Only 收報告（`bc905ae` 聚合端點＋D1 表、`d91bb18` zod `jitless`、`254cae3` SW 註冊時機、`977497c` 真 header 零違規測試、`6d22d91` `docs/CSP.md`） |
| 已完成 | M1 ⑤：11 個 async 呼叫點逐一核過（本來就沒有把 Promise 當 truthy、沒有漏接的 rejection），真正缺的是回報——autosave 與 pagehide 改走 `saveSnapshotQuietly()`、匯入草稿失敗會講「存不進去」（`6b789c8`）；M1 ⑫：未知路徑改渲染 `NotFoundPage`（`e321fee`，HTTP 仍 200，真 404 留 M4）；M1 ⑬：CSP 解析抽到 `src/lib/cspReport.ts`＋18 條單元測試（`509f097`） |
| 已完成 | M1 ⑧：匯入 5.07 MB 7.5s／8.8s、16 MB 在 `File.size` 就擋且 IndexedDB 前後一致、10 版本切換與匯出正確；M1 ⑨：斷網 reload `/app` 796–817ms（WebKit 1.6s）、離線新分頁、復網 200；⑨ 掃出的 P3 缺口（`/theme-init.js`、`/manifest.webmanifest` 離線失敗）已於 `7deacdb` 修掉（install 逐檔 precache＋network-first 快取 fallback）；`docs/QA-STATUS.md` §3.3 補實機清單（`471bda2`／`0e7b079`） |
| 已完成 | 收尾兩支：`07d864e` 手機（<1024px）在 `saveState === 'error'` 時顯示「Not saved」徽章（可點重試、360×640 無橫向捲動），桌機徽章不變 |
| 最大缺口 | ⑦ 實機 Safari「另存為 PDF」**業主已表示暫緩、不擋 M1 收尾**，標「待使用者實機」；**Cloudflare RUM 注入仍在**（實查 `static.cloudflareinsights.com/beacon.min.js` 有載入，每頁 2 條 CSP console error，§4 #11）；法律頁本文仍是英文的「public beta／未來付費方案」敘述（法務要審，不擋公開使用）；magic link plugin 仍在 Worker（UI 已隱藏）；HTTP 404 仍回 200；`/api/csp-report` 無頻率限制；i18n 5 份字典內嵌（landing 首屏 +99.5 kB gzip） |

**結論：M0 收工；M1 原 12 項完成 11（①②③④⑤⑥⑧⑨⑩⑪⑫），只剩 ⑦ 實機目視（業主暫緩，不擋收尾）；後補的 ⑬ 也已完成，全表 12／13。CSP 強制政策一字未改，只多一行 Report-Only；報告端點只存 `directive`＋`scheme://host` 聚合，路徑／query／`data:` 內容／script-sample／IP／UA 全不收，且解析規則現在有 18 條單元測試守著。⑨ 掃出的離線 P3（主題腳本／manifest）與 ⑤ 延伸的手機靜默失敗都已修掉，各有一條紅→綠的測試釘住。下一顆 milestone tag 等 M1 全關再打（`v0.2.0` 停在 `4714875` 不動）。**

**2026-11-25 正式站現況（M4 提前發生，程式碼 HEAD `551d0b1`）：** 業主買下 `localcvbuilder.com` 後直接上線，M4 的「網域／部署」已提前完成，但 M1 ⑦ 實機列印仍未驗。單一 Worker ＋ 靜態資產（`routes` 兩個 custom domain：apex 與 www，www 由 Worker 301／308 轉 apex）；D1 `cv-builder-auth` 已 migrate（`user`／`session`／`account`／`verification`／`cv_backups`／`csp_reports`）。登入只走 OAuth：**magic link 永久關閉（業主不接 Resend）**，Google 憑證已設、`capabilities` 回 `google: true`。**產品決策變更：編輯器改為必須登入**（`551d0b1`，`/app`、`/app/*`、`/editor` 未登入只顯示登入牆，DOM 不載入編輯器；`/login` 的匿名入口已移除）。這推翻 §0 舊列「免登入可編輯／列印／匯出」的敘述，舊審查段落保留為當時紀錄。已知未關：Cloudflare Web Analytics 自動注入 `static.cloudflareinsights.com` 被 CSP 擋（每頁 2 則 console error，production 煙霧測試紅在 console guard，內容斷言全過；需業主在 dashboard 關 RUM），`csp_reports` 現有列即此噪音。

**2026-11-25 OAuth 回呼被 SPA 吃掉（已修，`838dfeb`／`0068461`／`49f63ff`）：** 第一次真人 Google 登入卡在「Page not found」——資產層的 SPA fallback 會在 Worker 之前接走**導覽請求**（帶 `Sec-Fetch-Mode: navigate`），`GET /api/auth/callback/google` 因此拿到 200 `index.html`，SPA 以未知路徑開機就渲染 404，state 從未被交換（`verification` 的 `auth-state:*` 列留著、`user` 表 0 列可證）。`curl` 沒帶 `Sec-Fetch-*` 所以先前驗證漏掉。修法：`assets.run_worker_first = ["/api/*", "/api"]`；另外把 better-auth 的 `/api/auth/error` 轉到 `/login?error=<code>`（畫面給一句可行動的話，不再出現裸錯誤頁）。同時補回離線編輯：session 檢查需要網路，`斷網 reload` 原本會被擋在登入牆；現在只在本機記住「伺服器上次確認過的登入」（`cvbuilder.session-hint.v1`），離線時開編輯器，一連上線且伺服器回 null 就清掉，登出也清。

**2026-11-26 業主決策（公開版定調）：** ① **登入已通**——正式站 D1（remote）實測 `user 1／account 1／session 1`，Google 登入整輪走完，11-25 那個「session 0 筆」的狀態已解除。② **PR #1 已開**（業主同意）：`feat/sprint2-consolidation` → `master`，74 commits／101 檔／+19,289 −3,065，內容＝正式站現況；**組長審查結論：可合併**，疑慮清單見本節下方「PR #1 審查」。③ **公開版不做價格與市場功能**：先把產品開放給大眾使用；價格頁與「首發市場／語言」維持「業主決策、暫不實作」，不要自己猜或補（§4 #5／#8 已改記）。④ **正式站煙霧測試暫停**：業主之後自己重跑；暫停期間的紅色（console guard 抓到 Cloudflare RUM 自動注入）**不算產品 bug**，也不要當成回歸。⑤ **i18n 擴到 5 語系**（English／日本語／한국어／繁體中文／简体中文），分支 `feat/i18n-multilang` 從 `6710005` 開出，驗收見 §2 M3。

**2026-11-26 第二輪（PR #1 合併、PR #2 待審）：** PR #1 由業主合併進 `master`（`22f61f4`，CI 6 checks 綠、無衝突），`master` 從此是主線，新工作一律從它開分支。i18n 5 語系以 `feat/i18n-multilang` 開 **PR #2**（4 顆原始 commit／48 檔／+5,994 −1,065）。審查結論：**技術上可合併**——typecheck／typecheck:worker／build／`wrangler deploy --dry-run`／本機 Playwright（207 passed）全綠，5 份字典 781 鍵完全對齊、`{變數}` placeholder 零不一致、沒有新增外部主機、字典沒有被帶進 Worker bundle；但**不能就這樣公開上線**：landing 與 gate 的文案和現在的產品相反（詳見下方「PR #2 審查」的「必須先修」）。

**2026-11-26 第三輪（PR #2 合併、登入牆定案、文案修正中）：** PR #2 已合併進 `master`（`54e2dc4`，merge commit 第二個父是 `10cf940`；CI 6 checks 綠、mergeable——GitHub 的 PR 狀態我沒有登入可讀，但 `master` 已含 PR head 且 `refs/pull/2/merge` 已消失，與 PR #1 合併後的情況一致，因此判定為 **merged**）。**產品定案（業主）**：公開對外、全免費、**編輯器需 Google 登入才能開**；不開 allowlist／邀請制，不做價格與市場功能——§4 #12 結案。**文案修正 `fix/public-copy`**（從 `54e2dc4` 開，@程式開發）修 landing「不用帳號」與 gate「受邀 beta」共 13 個 key × 5 語系、`landing.faq.cost.a` 去掉付費方案承諾，並收 PR #2 審查的建議 3–8（aria-current、`useLayoutEffect`、登入錯誤重翻、月份 `Intl`、移除 runtime fallback、刪死碼）＋ placeholder parity 測試。**部署狀態：`master` 尚未部署**，正式站仍是 `index-BbZKXljH.js` 的舊建置（無 i18n）；文案修好、分支合併後由 @MausBot 部署。

**2026-11-26 第四輪（文案修正合併＋正式站部署 i18n）：** `fix/public-copy`（4 顆、head `c85a16f`）已合併進 `master`（merge commit **`1cab306`**）並部署：Worker version **`605903fb-8be1-4ce7-ab0b-71ad78d7fd04`**，可回滾點 **`a15eec98-c710-4728-8fb6-2a03b8254a5e`**；首頁從 `index-BbZKXljH.js` 換成 **`index-B6qDaW0c.js`**。文案共改 **22 個 key × 5 語系**（landing 8、gate 6、login 7、footer 1），把「不用帳號／受邀 beta／未來付費方案」全部改成事實句：**免費、用 Google 登入即可開編輯器、履歷內容仍只留在瀏覽器**。同批收掉 PR #2 的 7 條建議：`aria-current`＋`✓` 加 `aria-hidden`、`useLayoutEffect` 設 `<html lang>`、登入錯誤改存 key 再翻、月份改 `Intl.DateTimeFormat`、移除 `dict[key] ?? en[key]` 靜默 fallback（缺 key 只在 dev `console.warn`、回 key 本身，不回英文）、刪 `DEFAULT_SIGN_IN_ERROR`、補 placeholder parity 單元測試。**本輪組長在 `1cab306` 重跑**：typecheck／typecheck:worker／build 全綠（33.77s）、Playwright **213 passed／3 skipped／0 failed**（4.8m）、5 份字典各 **781 key** 且 key 集合與 placeholder 集合完全相同、正式站實切 zh-TW 正常且舊文案在 served bundle 中 0 次。**法律頁本文（`/terms`、`/privacy`）仍是英文的 public beta／付費敘述**，屬法務文字，未翻也未改，列為公開後的文案待辦。

**2026-11-26 第五輪（landing hero 範例履歷重做）：** 業主反映 hero 的範例履歷「看起來斜斜的、不夠專業」且下半頁空白。`feat/landing-mock-polish`（從 `d596e6b` 開）改 2 檔：`src/pages/LandingPage.tsx` 把 mock 重排成置中版型（姓名／職稱／聯絡列、Summary、3 段經歷＋項目符號、Skills、Education、Languages），`src/index.css` 移除 `rotate(1.1deg)` 與 `perspective`（斜斜的來源就是那一行），紙張改用 `container-type: inline-size` ＋ em 等比縮放，任何寬度都不會跑版；`Sample` 標籤從絕對定位移進頂部列，不再壓到年份；「Stored on this device」徽章改錨在紙張下緣內側（**這句在窄寬是錯的，見第六輪**）。驗證：`npm run typecheck`／`npm run build` 綠；Playwright 截 1440／820／390 三種寬度，內文底部留白 55／54／41px、全部水平、無裁切。未動任何 i18n key、未新增網路請求、未部署。**站內 `/app` 預覽本來就沒有旋轉**（全 repo 只有 hero 這一行有 `rotate`），第二張截圖的斜是拍照角度，不是程式。

**2026-11-26 第六輪（landing 徽章在手機壓字修正）：** @測試上線 逐寬度量出第五輪的漏洞：`.landing-paper__badge` 是固定 px（高 30、寬 150.8）卻絕對定位在紙張左下，窄寬時蓋住最後一行 Languages——320px 壓 14.1px、360 9.3、390 5.1、414 2.0，600 以上 0。修法只有 CSS：在 `.landing-paper-wrap` 的容器查詢 `@container (max-width: 400px)`（＝紙寬 ≤400px）內把徽章改成 `position: static`，掉到紙張下方 12px、左對齊紙張邊（`margin: 12px 0 0 2px`），不再與紙面重疊；門檻刻意收在 400 而不是 430，因為 480–820 的紙寬是 412–420、本來就 0 重疊，820 的外觀要維持不變（容器查詢只看紙寬，420 的 820 與 600 分不出來，用 400 才不會誤傷）。驗證（本機 dev，Chromium）：320–700 每 10px 一格＋768／820／1024／1280／1440 共 44 寬，徽章與紙內任何文字 0 交集（0.5px 容差）、`scrollWidth == innerWidth`、紙張 `scrollHeight == clientHeight`、徽章與 caption 間距 14–30px；1440／820／1024 徽章幾何與修改前完全相同（`left:-14px; bottom:10px`）。`npm run typecheck`／`npm run build` 綠。只動 `src/index.css`（＋看板），未動 dist、未合併、未部署。

**2026-11-26 第七輪（landing 範例履歷加厚＋四版型 7 秒輪播）：** 業主要求「sample 內容多一點、格式好看」＋「每隔一段時間換不同 template 讓訪客看到會輪播」。新增 `src/components/marketing/ResumeShowcase.tsx`（一份 `SAMPLE` 資料、四個版型 Executive／Modern Tech／Split Sidebar／Career Timeline、輪播控制），`LandingPage.tsx` 刪掉 `ResumeMock` 改掛 `<ResumeShowcase />`，`index.css` 新增 `.rs-*` 與 `.landing-paper--{executive|modern|sidebar|timeline}`（保留既有 `.landing-paper*` 與 400px 徽章容器查詢），五語系各 +3 鍵（`landing.mock.tabs|pause|play`），未新增 dependency、無網路請求、零 `rotate`。內容加厚成 4 段經歷（Nimbus Labs 單行／timeline 全列）、每段 1–3 條量化 bullet、Summary 兩句、四個指標（−38% p95／80k writers／12 teams／WCAG AA）、Skills 分 Core／Craft／Tools（sidebar 另有 5 點等級）、Education＋Certifications（CPACC）、三種語言程度、Selected work。輪播 7000ms、500ms opacity＋8px 位移交叉淡入（無 scale／rotate），pointerenter／focus-within／`document.hidden` 停錶，`prefers-reduced-motion` 完全不自動輪播（`matchMedia` 並監聽變化）、tablist roving tabindex＋`←`／`→`／`Home`／`End`、播放鈕 `aria-pressed`、四張紙絕對定位在同一個 `aspect-ratio: 210/297` 舞台（零 CLS）。驗證（`npm run build` 後 preview，Chromium）：320／360／390／414／480／600／820／1024／1440 × 四版型共 **36 組** `scrollHeight-clientHeight = 0`、`scrollWidth-clientWidth = 0`、徽章與紙內文字交集 0、`scrollWidth == innerWidth`、紙內最後一行距紙底最小 **37.6px**（320 的 sidebar）；輪播 7.4s +1、hover 8s 不動、離開後恢復、點 tab 重置計時、reduced-motion 15s 不動且 tab 仍可切、四寬 console 全空；全站載入只有同源請求（外部 0）。`Root` chunk gzip **175,829 → 178,176（+2,347，+1.3%）**、CSS **148,962 → 150,593**。只動上述 8 檔＋看板，未動 `dist/`、未合併、未部署。

**2026-11-26 第七輪審查（@開發組長）：** 我自己重跑 `npm run typecheck`／`npm run build`（7.4s）綠、逐行審過 `ResumeShowcase.tsx`，只發現一個 ARIA 瑕疵：tablist 的 `aria-controls` 指向的舞台沒有任何角色。修法是在舞台加 `role="tabpanel"` 與 `aria-labelledby` 指向當前 tab（`feat(landing)` 之後的 `fix(landing)` 一顆），畫面與行為不變。我在 build 後的 preview（Chromium）實測 390／1440：徽章與紙內文字交集 0、紙張 `scrollHeight-clientHeight = 0`／`scrollWidth-clientWidth = 0`、頁面無水平溢出、console 全空、載入後約 6.4s 自動進到第 2 張；`reducedMotion: reduce` 下 10s 不動、不渲染播放鈕、點 tab 可切。無外部請求、無新 dependency。
**2026-11-26 第八輪（@開發組長，輪播控制列跨語系排版）：** QA 第 7 輪只把它列為非阻擋觀察，但我實測五語系後認為不能帶著上線——`.rs-tabs` 原本是 `flex-wrap` + `nowrap` 標籤，控制列寬度綁紙寬 440px，英文（4 個標籤自然寬合計 390＋間距＋播放鈕 ≈ 446）與日文（`キャリアタイムライン` 單個 139.6，四者合計 ≈ 479）會折成 **3＋1 兩行**，中文／韓文卻是一行，1024／1280／1440 都一樣。改成固定 `grid-template-columns: repeat(2, minmax(0,1fr))` 的 2×2 等寬分段控制（`border-radius` 999→8、`text-align: center`、`white-space: normal` 讓窄舞台時長標籤在格內換行而不是撐寬），五語系在 320–1440 全部同一個形狀。驗證（`npm run build` 後 preview，Chromium）：**9 寬 × 5 語系 = 45 組**筆筆 `rows=2`、標籤 `scrollWidth-clientWidth = 0`、標籤不超出控制列、頁面水平溢出 0、紙張直向溢出 0；320／360 的日文因格寬 110.5–128.9 而標籤在格內換成兩行（控制列 75.4px，其餘語系 61.6px），不重疊、不裁切。`npm run typecheck` 綠、`npm run build`（7.6s）綠、`tests/smoke` 16/16 綠。只改 `src/index.css` 兩條規則＋看板，未動 `ResumeShowcase.tsx`、未動 a11y 結構（仍是 roving tabindex 的 tablist）、未動 `dist/`、未合併、未部署。
**2026-11-26 第八輪之二（@開發組長，滑鼠點過 tab 後輪播不再永遠停住）：** QA 的另一條非阻擋觀察（點過 tab 焦點留在按鈕 → `focus-within` 讓輪播一直停著）其實違背業主「讓它自己輪播」的目的。`ResumeShowcase.tsx` 的 `onFocus` 改看瀏覽器的 `:focus-visible`：滑鼠點擊不算「需要凍結」（指標還在紙上時本来就有 hover 暫停），只有鍵盤 Tab／方向鍵聚焦才停錶。實測（build 後 preview，Chromium 1440）：滑鼠點第 3 張 → 移開指標 → **7.1s 後自動進到下一張**；鍵盤聚焦＋`→` 切換後 9s 不動（仍是 1）。`npm run typecheck` 綠、`npm run build` 綠、`tests/smoke` 16/16、`tests/unit`＋`tests/security` 68/68 綠。
**2026-11-26 第九輪（@測試上線，landing 四版型上線）：** `feat/landing-mock-polish`（8 顆：`39b3a47` → `8668012`）先併 `origin/master`（解 `STATUS.md` add/add 衝突，其餘 5 檔自動併）並在全樹重跑綠，再 `--no-ff` 併入 `master`、推 `origin/master`，然後部署：Worker version **`ffc272ee-73e5-4d9a-80f4-671e05ea5541`**，回滾點 **`605903fb-8be1-4ce7-ab0b-71ad78d7fd04`**，首頁 `assets/index-BAeKqZZ0.js`（`Root`／`App`／CSS 三檔同步換名）。**部署的建置是 `8668012` 的樹，刻意不含尚未核准的 T1–T4**：`master` 上那 52 顆（multi-CV、雲端多份、SW v2、`0002_cv_documents.sql`）仍待各自的部署核准，正式站行為等於「原 i18n 建置＋landing 新首頁」。下次從 `master` 部署前**必須先** `wrangler d1 export --remote` → `wrangler d1 migrations apply --remote`（`0002` 尚未套用，remote 查詢只列得出 `0001`）→ `wrangler deploy`。上線後對正式站實測（chromium＋webkit × 390／820／1440，共 6 輪）：`/`、`/app`、`/login`、`/terms`、`/privacy`、`/manifest.webmanifest`、`/theme-init.js`、`/sw.js`、`/favicon.ico` 全 200，無 4xx／失敗請求；四版型各自 `scrollHeight-clientHeight = 0`、`scrollWidth-clientWidth = 0`、徽章與紙內文字交集 0、頁面水平溢出 0、`aria-labelledby` 隨選取同步（`_r_2_-timeline` 等）；自動輪播 **6.80–6.99s**（Chromium 6.85–6.99、WebKit 6.80–6.88）；紙寬 329.36／420／440 與本機一致；console 只剩 Cloudflare RUM 注入被 CSP 擋（`beacon.min.js`＋其 inline 片段，§4 #11），不是產品錯誤。`/api/cv/list` 仍是 404、`/api/cv` 仍是 401——即 T4 未上線，與預期一致。

**發布紀錄（@開發組長 2026-11-26 17:20 補記）：** PR [#3](https://github.com/ssgterrence/cv-builder/pull/3)、分支 head `1b76ab3`、合併 commit **`85ce2e6`**（GitHub merge commit，非 squash）；`master` == `origin/master` == `85ce2e6`，`feat/landing-mock-polish` worktree 停在 `1b76ab3`。我獨立驗過「正式站就是 `8668012` 的建置」：在 detached worktree 從 `8668012` 重新 `npm run build`，產出 `index-BAeKqZZ0.js`／`Root-CI3D9Sg-.js`／`index-D-otNZ9F.css` 三檔與正式站抓下來的内容 **SHA-256 逐位元相同**（檔名也相同），所以線上沒有混到未核准的 T1–T4。待決：Cloudflare RUM（`beacon.min.js`）被 CSP 擋一份 console 錯誤，要嘛關 RUM、要嘛把它的 script hash 加進 CSP。

**CSP 一週報告窗口（2026-11-24 起算）：** 強制政策現在已生效，Report-Only 這條只是把「被擋掉的東西」聚合成列。看板 §3 那條「Report-Only 一週無異常」要等到 12/01 再判；判準是 `csp_reports` 只有已知噪音（目前預期：0 列）或全部落在可解釋的 directive，且沒有 `script-src` 的 `blocked_origin` 是我們不認得的網域。

**匯入版本口徑（2026-11-24 拍板）：** `schemaVersion` 缺失或 `0` 一律視為已知舊版、自動升到 1（舊檔升級是硬需求，與「未知版本要擋」不衝突）；只有 `999`／非數字／負數／非整數才報錯。

**基線驗證備註：** 逐腳本重建結果——`3df6ec9`（storage）與 `7e5bd2d`（PDF）兩顆單獨 checkout 時 typecheck/build 失敗（`saveSnapshot` 改 async 後呼叫端未同步、`@/lib/backup` 尚未建立），`c01b4c8` 之後的 5 顆全綠，`c5a4f1a`／`v0.2.0` 全綠。也就是說**基線綠燈、但中間兩顆不可單獨建置**；不影響上線，但 bisect 時要注意。

---

## 1. 里程碑

| ID | 名稱 | 建議期間 | 完成定義 |
| --- | --- | --- | --- |
| **M0** | 基線整理 | 11/24–11/25 | Sprint 2 全部進 git、有 tag、README 與實作一致 |
| **M1** | 上線阻礙（P0） | 11/26–12/05 | 真向量 PDF、匯入防護、schema 驗證、CSP 正式啟用 |
| **M2** | 公開發布準備 | 12/06–12/15 | Playwright + CI、landing/legal/OG 定稿、監控上線 |
| **M3** | 差異化（Sprint 3） | 12/16–12/26（**i18n 5 語系 2026-11-26 已上線**） | 分享連結、ATS 檢查、LinkedIn 匯入、DOCX、i18n |
| **M4** | 正式上線 | 原 12/27–12/31（**2026-11-25 已提前上線**） | 網域、production 部署、D1 migration 已完成；剩實機驗證、上線演練、回滾方案 |
| **M5** | 成長 | 2027-01 起 | 付費、SEO 內容、推薦 |

日期是建議值，可以整體平移；順序不建議改，尤其 M0 不能跳。

---

## 2. 任務清單

### M0 基線整理（11/24–11/25）

- [x] 把 22 個修改 + 27 個新檔拆成 4–6 個語意 commit（auth / backup / storage / pwa / landing / docs），不要一個 giant commit — **程式開發**（2026-11-24 完成：7 顆，`3df6ec9` → `c5a4f1a`）
- [x] 確認 `.env`、`.dev.vars`、`.wrangler/`、`dist/` 都沒進版控 — **測試上線**（2026-11-24 完成：`git ls-files` 只含 `.dev.vars.example`；`.gitignore` 已涵蓋 `.dev.vars`／`.wrangler/`／`dist/`）
- [x] 建 `v0.2.0` annotated tag；之後每個 milestone 一個 tag — **開發組長**（2026-11-24 完成：`v0.2.0` → `4714875`）
- [x] `package.json` 版本對齊看板基線 0.2.0（原為 1.1.0）— **開發組長**（2026-11-24 完成：`4714875`）
- [x] 審查 Sprint 2 全部 diff（型別／隱私／local-first／夾帶改動）— **開發組長**（2026-11-24 完成：結論見下方「M0 審查結論」）
- [x] README 修正：PDF 現況（點陣 + 文字層）、pageLimit 行為、Better Auth 架構圖 — **產品上市**（2026-11-24 完成：六處不一致已改，`e9201f1`；pageLimit 確認實作一致，需求單取消）
- [x] Landing 分享卡與範例履歷標示：`og:image` 改 1200×630 PNG 規格、`twitter:card=summary_large_image`、hero 假履歷加 `Sample` 標籤（「80k monthly writers」原文保留）— **產品上市 → 程式開發**（`7d7c77c`）
- [x] 隱私文案對齊已上線的加密備份（meta、hero lead、`0 bytes` 證明、privacy 段、Privacy 頁、TopBar tooltip、FAQ 時態）— **產品上市 → 程式開發**（`f65833e`）
- [x] Playwright：5 條 route smoke + 匯入→編輯→匯出 PDF E2E、console 守門、`docs/QA-STATUS.md` — **測試上線 → 程式開發**（`72ca247`）
- [x] CI 觸發分支改 `master`／`main`／PR／`feat/*`…，拆 quality + Playwright matrix job，secret 掃描與 audit 入 CI — **測試上線 → 程式開發**（`1efcd09`）
- [x] 補 `docs/deploy.md`：Cloudflare Pages + Worker + D1 的完整部署步驟（含手動 `POST /api/migrate`，不含任何 secret） — **測試上線 → 程式開發**（2026-11-24 完成：`79cd2f4`；開頭已寫「網域與 `database_id` 於上線前統一替換」）
- [x] `npm run preview` 手動走一遍：`/`、`/app`、`/login`、`/privacy`、`/terms`、亂打路徑 — **測試上線**（2026-11-24 完成：五條已知路由全 200 且 `/app` hard refresh 進得去；亂打路徑回 **200 + 首頁**，console 0 error。修法見 M1 第 12 項）
- [x] CI 在 GitHub 實跑一輪 — **測試上線 → MausBot 代跑**（2026-11-24 完成：repo 轉私有後推 `feat/sprint2-consolidation`；run #1 `cf1f3ff` 2m49s 全綠——quality 51s、chromium 12 過、webkit 9 過 3 略、5 個 artifact）

**M0 第二批審查結論（2026-11-24，開發組長，`2de3fe3` → `1efcd09`）**

| Commit | 內容 | 結論 |
| --- | --- | --- |
| `7d7c77c` | `og:image` 換 1200×630 PNG 規格＋hero `Sample` 標籤與紙下說明 | 過；標籤為 `aria-hidden`、說明文字在紙外可被讀到，文案原句保留 |
| `e9201f1` | README 六處與實作對齊 | 過；僅文件。註記一處小瑕疵：文中寫「`NODE_VERSION=22`」，實際 CI 用 `node-version: 22`，沒有這個變數名 |
| `f65833e` | 隱私文案對齊加密備份現況 | 過；「No server can read your CV」與 E2EE 實作相符，未把備份寫成預設上雲，`0 bytes` 改為「by default」 |
| `72ca247` | Playwright 設定、5 smoke + 1 E2E、console 守門、QA-STATUS | 過；無絕對路徑、無硬編時間等待，選 preview 而非 dev、單 worker 與關錄影都有理由。註記：`tests/` 與 `playwright.config.ts` **不在任何 tsconfig 內**，型別錯誤只會在執行時炸 |
| `1efcd09` | CI 觸發與 job 拆分 | 過；權限收在 `contents: read`、artifact 有留存、`needs: quality` 順序正確。註記：`wrangler deploy --dry-run` 尚未在 CI 真跑過 |

隱私與 local-first 複核（本批）：新增測試只用假資料且全程本機；無新增外部請求、無 CDN script、無 secret；免登入編輯與匯出未受影響，`/login` 在無 Worker 時仍降級不炸。

**本批留下的三條待辦（不擋上線）**
1. `src/pages/LandingPage.tsx:286` 寫「two are marked for review」，實際只有 `sidebar` 一個（`src/lib/constants.ts:28`）；M1 文案一起改。
2. `/og/cv-builder-og.png` 不存在，meta 已指向它 → 預覽空白。需真圖（見 §4 第 10 項）。
3. `wrangler.toml` 仍是舊帳：`https://cv-builder.app`（含 www）、`database_id` 寫死、`routes` 註解。上線前必改，不擋開發。

**M0 審查結論（2026-11-24，開發組長）**

| Commit | 內容 | 結論 |
| --- | --- | --- |
| `3df6ec9` | IndexedDB 儲存 + 舊資料 migration + 儲存提示 | 過（單獨 checkout 建置失敗，屬呼叫端問題，`c01b4c8` 修好） |
| `7e5bd2d` | PDF 文字層 + 向量列印、`dossier:*` → `cvbuilder:*` | 過（同上，依賴前一顆的 async 改動） |
| `c01b4c8` | 選用登入 + E2EE 備份 UI + `/login` | 過 |
| `7835395` | Worker（Better Auth + D1 + 備份端點） | 過；`worker/index.ts` 單檔混 auth 與 backup **不是部署問題**（同一個 Worker 就是一個部署單位），真正的問題是路由與環境變數，見 M4 |
| `bfacc87` | Tiptap 卸載防護 + 照片白名單 | 過 |
| `83a63e9` | Landing／legal／路由／PWA／CSP／`_headers` | 過 |
| `c5a4f1a` | 文件、看板、設計系統、CI | 過 |

隱私與 local-first 複核：bundle 內無 secret（只出現 `RESEND_API_KEY` 這個**變數名**的 UI 文案）；前端外送只有 `/api/auth/*` 與 `/api/cv*`，備份內容在瀏覽器內以 PBKDF2+AES-GCM 加密後才上傳；無 CDN script、字型自帶；免登入可編輯、匯出 JSON/PDF。

### M1 上線阻礙 P0（11/26–12/05）

依序做，前一項綠燈才開下一項。每項的驗收條件都要能一行判斷。

1. [x] **真向量 PDF**：列印面（`PrintDocument` + `@media print`）當主匯出，`html2canvas` 只留 fallback — **程式開發**
   驗收：8 個模板各匯出一份，PDF 每字都是真向量（0 個影像繪製指令、0 個隱形文字層）、姓名與職稱抽得出來、頁數與畫面一致；E2E 加文字層斷言。
   狀態（2026-11-24）：`871d334` 主匯出、`339e800` 八模板測試、`1ce11fd` 拆 `:has`、`6d611d7` 補按鈕 wiring 與 webkit 覆蓋、`2e78924` 列印指引。
   **尚未關閉的兩條（不擋 M1 ②，屬實機驗收）**：真機 Safari（macOS／iOS）「Save as PDF」一次；landing 頁列印不變白頁目前只有人工實測（`1ce11fd` 拆 `:has` 後由 @測試上線 驗過 landing／`/app` print 皆非白頁），尚無自動斷言。
   CJK／zh-TW 列印字型已於 `c5b82cf` 修掉（root cause 見下方 M1 ②④ 批次審查）。
2. [x] **匯入 zod 驗證 + schema migration**：`schemaVersion` 正式化，舊檔 migration runner；15 MB 上限、深度上限、惡意 JSON 不凍結 — **程式開發**
   驗收：6 種壞檔（截斷 JSON、錯型別、超大、未知 schemaVersion、缺 sections、非 JSON）都回可讀錯誤且不寫入 store；舊版 fixture 可升級。
   狀態（2026-11-24）：`7db318d`。`readResumeDocumentJson()` 依序做「長度 → 括號深度（忽略字串內）→ `JSON.parse` → 版本 → zod → migration」，全部在 `normalizeResumeData` 之前；15 MB 在 `File.size` 先擋、`MAX_JSON_CHARS` 再擋一次；`MIGRATIONS[0]` 只補 `schemaVersion` 與 `app` 標記、內容不動。實測十種輸入（截斷、`personal: []`、`sections: "nope"`、999、`"one"`、缺 sections、空 sections、純文字、二進位、16 MB）皆回人話，且比對 IndexedDB 紀錄與姓名欄證明沒寫入 store。測試：`tests/e2e/import-validation.spec.ts`、`tests/unit/schema-migrations.spec.ts`、`tests/unit/backup-limits.spec.ts`。
3. [x] **CSP Report-Only**：先以 `Content-Security-Policy-Report-Only` 上線收報告，一週無違規後轉強制；`securityheaders.com` 達 A — **測試上線**
   驗收：Report-Only 期間 console 無 blocked 資源；`/`、`/app`、`/login`、`/privacy`、PDF 匯出皆正常。
   狀態（2026-11-24）：**強制政策一字未改**（`public/_headers` 的 `Content-Security-Policy` 與上一版逐字相同），只多一行 `Content-Security-Policy-Report-Only: … report-uri /api/csp-report`；兩條的 directive 完全相同，所以「被擋」與「被回報」是同一個集合，不需要另做一份政策。實測：`tests/security/csp.spec.ts` 用真實 response header（`tests/support/csp-server.mjs` 從 `_headers` 讀那一行，沒有手抄第二份）跑 8 條情境——首頁與主題切換、`/app`＋八模板、列印面＋CJK、JSON 匯入/匯出、加密備份加解密、大量 CJK 字型子集、SW 註冊——**chromium 本輪組長實跑 8/8 過 0 違規；webkit 由 CI run #3 綠**。收集器有效性有自檢（故意注入 inline script 必抓到 `script-src` 違規），這條同時是「測試不是空轉」的證明。
   **測試真的抓到兩個問題，且都以改程式解決、沒有放寬 `script-src`**：① `zod` 的 `new Function` JIT 探針會在嚴格 CSP 下產生 `script-src blockedURI=eval` 噪音 → `src/lib/zod-config.ts` 用 `z.config({ jitless: true })` 關掉探針（`d91bb18`）；② 快速載入時 `load` 事件已過、SW 永不註冊 → `src/main.tsx` 先判 `document.readyState`（`254cae3`）。兩者都是「把政策守住、把程式改成合規」而不是反過來。
   端點（`bc905ae`）：`/api/csp-report` **一律回 204**（含非 POST、壞 JSON、缺 `env.DB`、表不存在——`recordCspReport` 只 `console.warn` 錯誤名，不外洩 5xx）；body 上限 **8 KB**，超過直接丟棄不讀完；只寫 `directive`（正規化為 `^[a-z][a-z0-9-]{0,63}$`，否則 `unknown`）與 `blocked_origin`（`scheme://host`，`data:`／`blob:` 只留 scheme），主鍵 `(directive, blocked_origin)` `ON CONFLICT` 累加；document-uri／referrer／source-file／line／script-sample／IP／UA **一律不讀不存**。
   **窗口未關閉**：§3「一週無異常後轉強制」預定 12/01 判讀（強制政策其實已在跑，這週收的是「被擋清單」是否只剩已知噪音）。
4. [x] **備份 1.2 MB 上限**：含照片的 CV 可能超過 `base64LooksValid(body.ciphertext, 1_200_000)` — **程式開發**
   驗收：一張 480px 照片 + 10 段經歷的備份可成功上傳／還原；超過上限回可行動的錯誤訊息而不是 `Invalid encrypted payload`。
   狀態（2026-11-24）：`0dce59c`。上限、訊息與閘門抽到 `src/lib/backupLimits.ts`，前端與 Worker 共用同一句；Worker 分 **413 `backup_too_large`**／**400 `invalid_payload`**（fail-closed 保留）。實測 60 KB 照片＋10 段經歷加密後 < 1,200,000 字元、解密內容與照片原樣；1.6 MB 照片回「約 1600 KB、超出約 400 KB、縮照片或改用本機 JSON 備份」。`wrangler dry-run` 過（bundle 1802.5 → 1803.9 KiB）。
5. [x] **storage async 註記**：`saveSnapshot` 改 async 後呼叫端仍以同步方式判斷（`3df6ec9` 起）— **程式開發**
   驗收：呼叫端全部 `await`／處理 rejected promise；`3df6ec9` 與 `7e5bd2d` 單獨 checkout 可 build（可選，主要為 bisect 可用）。
   狀態（2026-11-24）：`6b789c8`。十一個呼叫點逐一核過（`App.tsx` 兩處、`TopBar` 三處、`VersionManagerDialog`、`ImportDialog` 三處、store 的 autosave 與 pagehide／beforeunload）：**沒有任何一處把 Promise 當 truthy，也沒有漏接的 rejection**——`saveSnapshot()` 自己把 IndexedDB 失敗收成 `return false` 並設 `saveState: 'error'`。真正缺的是回報：autosave 與 pagehide 兩條改走 `saveSnapshotQuietly()`（連 `try` 外的例外也不會變成 unhandled rejection），「開啟匯入的草稿」原本無條件 toast 成功，現在失敗會說「已開啟，但這份草稿存不進去」。`tests/e2e/storage-failure.spec.ts` 把 `IDBFactory.prototype.open` 改成拋錯（等於私密視窗／配額封鎖），斷言徽章 `data-state="error"` 且顯示 `Could not save`、編輯與預覽照常、JSON 匯出仍拿得到改過的姓名、明示存檔會說原因、`pagehide` 後 window 沒有 unhandled rejection；另有一條自檢證明守門員真的抓得到洩漏的 rejection（chromium＋webkit 各 3 條）。bisect 那條沒動歷史，維持原狀。
   **延伸缺口（`07d864e` 補掉）**：徽章原本是 `.save-state.hide-md`，手機（<1024px）完全看不到存檔失敗——桌機測得到、手機使用者靜默丟草稿。現在 <1024px 只在 `error` 時多一顆紅框「Not saved」徽章（點一下重試並跳 toast），成功／儲存中仍精簡；360×640 的 E2E 斷言文字 `toBeVisible`、`data-state=error`、桌機徽章 `toBeHidden`、`document.scrollWidth <= innerWidth + 1`。
6. [x] **Landing 文案三處**：`two are marked for review` 改成實際數量、補 ATS 區塊、競品比較表改具名可查證 — **產品上市 → 程式開發**
   驗收：頁面不再出現與 `constants.ts` 不符的數量；ATS 段含「不保證任何特定 ATS 讀得完整」；比較表每列有來源與查閱日期。
   狀態（2026-11-24）：`3296a06`（改成「Split Sidebar 是唯一 Review layout」）、`4707312`（`#ats` 區塊＋限制段，指向既有 `#faq`）、`df2136b`（Novoresume Basic／Canva Free 六列＋2026-11-24 讀取日期）。Novoresume 四項條款已對 `novoresume.com/pricing` 原文覆核；Canva 頁面阻擋自動抓取，維持 @產品上市 的實讀紀錄，上線前一週重查。
7. [ ] PDF 輸出一致性：八個模板逐一比對畫面與 PDF（斷行、字型、頁數） — **測試上線**
   狀態（2026-11-24）：**自動化部分已完成**（`339e800` 八模板文字層＋頁數一致、`6d611d7` 按鈕 wiring 與 webkit 覆蓋、`c5b82cf` CJK 字型、`c5a5f38` `print-active` 斷言）；CJK 另在 5 個模板抽驗。剩下的只有**實機 Safari「另存為 PDF」與目視**——業主已表示暫緩，**不擋 M1 收尾**，因此標「待使用者實機」而不是未處理；WebKit 自動化產不出 PDF，這是全專案唯一的測試盲區。判準與清單在 `docs/QA-STATUS.md` §3.3。**2026-11-26 更新：正式站煙霧測試暫停、實機 Safari 另存 PDF 暫緩（業主之後自己重跑）；暫停期間不記為 bug、不算回歸。**
8. [x] 匯入防護壓力測試：5 MB JSON、含照片、10 個版本、Safari 私密瀏覽 — **測試上線**
   狀態（2026-11-24 完成）：`471bda2`。真對話框 `#cv-file`、fixture 執行時產生（repo 不含大檔）。5.07 MB（480px 照片 157 KB）匯入 **7.5s／8.8s**、26 段內容全渲染、版本 +1，匯入後 frame 27ms／26ms（閒置 5／24ms）；16 MB 在 `File.size` 就擋（3.4s／3.2s），訊息含檔案大小，IndexedDB 版本數／ids／active id 與匯入前**完全相同**；10 份不同文件來回切換、TopBar 同步、匯出 JSON 內容正確（`schemaVersion: 1`、備份不含 `versions` 清單，設計如此）。Safari 私密瀏覽無法自動化，列在 QA-STATUS §3.3 手動項。
9. [x] 大資料與離線：`/app` 斷網重載 service worker 撐得住（Playwright 目前封鎖 SW，需另開一條） — **測試上線**
   狀態（2026-11-24 完成）：`471bda2`。另開 `tests/e2e/offline-sw.spec.ts`（不動既有 spec 的 SW 設定）：暖機後快取 14 筆（WebKit 8），斷網 reload `/app` **796–817ms／1.6s**、履歷內容還在且可編輯、離線新分頁導覽 fallback 到 `index.html`、復網 reload 200。**掃出一個真缺口（P3）**：SW 只快取導覽／`/assets/`／`/fonts/`，離線時 `/theme-init.js` 與 `/manifest.webmanifest` 各失敗一次 → 已由 `7deacdb` 修（install 逐檔 precache＋network-first 快取 fallback，導覽與 `/assets/`、`/fonts/` 策略未動），測試從「已知缺口」改成硬斷言：兩個路徑離線皆 200、theme 腳本含 `cvbuilder.ui.v1`、manifest 可 `JSON.parse`、深色主題有套上、console **必須完全為空**。紅→綠已實測（換回舊 `sw.js` 立刻紅）。
10. [x] 把 `tests/` 與 `playwright.config.ts` 納入 typecheck — **程式開發**（`64b1800`：新增 `tsconfig.test.json` 並掛進 `tsconfig.json` references）
    驗收：故意在測試檔加一行型別錯誤，`npm run typecheck` 會紅。**實測通過**（加錯即紅、移除即綠）。
11. [x] `docs/QA-STATUS.md` 更新：§4 還寫 HEAD `c5a4f1a`、§5 寫 8 顆 commit、§6 兩列說 Playwright 未進 repo — **測試上線**
    驗收：文件內不再出現 `c5a4f1a` 當現況、commit 數與 `package.json` 一致。
    狀態（2026-11-24）：`dbae5d9`。以 repo 內版（`c5a5f38` 版）為底更新，未搬舊草稿；改 31→37 顆、受測 `6812d9e`、Playwright 43 過 3 略、build dist 17.5 MB、CI 首跑寫進 §4、CJK P1 關閉並保留根因與重現指令、新增匯入驗證與備份上限兩列、actions v7 記為「待實跑」（run #2 已全綠，見 §0）、未驗清單補三項。
12. [x] 前端 NotFound：亂打路徑目前回 **200 + 首頁**，不是 404 — **程式開發**
    驗收：亂路徑顯示可見的 NotFound 頁、`/app` hard refresh 仍進得去；真 HTTP 404（Pages Function catch-all）留 M4，不在這項。
    狀態（2026-11-24）：`e321fee`。`src/Root.tsx` 不再以 `<LandingPage />` 收尾，未知路徑渲染 `src/pages/NotFoundPage.tsx`（h1 `Page not found`、`404` 眉標、回首頁與開編輯器兩張卡、`document.title` 為 `Page not found — cv-builder`）；`/`、`/app`、`/editor`、`/privacy`、`/terms`、`/contact`、`/login` 與尾斜線行為不變。`tests/e2e/not-found.spec.ts` 四條（chromium＋webkit）：未知路徑顯示 NotFound 且 landing hero 不在、按「Open the editor」進得去 `/app`、`/no-such-section/` 同樣 404 頁、`/app` reload 與 `/privacy/` 照舊。**紅→綠已實測**：把 `Root.tsx` 換回 `HEAD` 版重建後第一條即紅（等不到 `[data-testid=not-found]`）。HTTP 狀態仍是 200，留 M4。
13. [x] **CSP 報告解析抽成可測模組**：`normalizeDirective`／`normalizeBlockedOrigin`／`parseCspReport` 目前住在 `worker/index.ts`，而該檔在頂層 import `cloudflare:workers`，測試無法 import，「路徑與 payload 永遠不進 D1」這個隱私承諾只能靠人工驗證 — **程式開發**
    驗收：抽到一個無框架依賴的模組（照 `src/lib/backupLimits.ts` 的先例），測資至少包含：帶 path／query 的 `blocked-uri` 只留 origin、`data:image/jpeg;base64,…` 只留 `data:`、`script-sample` 即使存在也不影響輸出、Reporting API 陣列與舊 `csp-report` 包裝兩種格式都能解析、超長 directive 歸 `unknown`。不擋 M1 收尾（端點 fail-open、隱私規則本身已正確），列為 M1 收尾或 M2 第一項。
    狀態（2026-11-24）：`509f097`。三個函式與 8 KB 上限搬到 `src/lib/cspReport.ts`（無框架依賴，Worker 相對路徑 import，`worker/tsconfig.json` 的 `include` 補上），`worker/index.ts` 只留需要 `Request` 的 stream 讀取。`tests/unit/csp-report.spec.ts` 9 條（chromium＋webkit 共 18）：path／query／fragment 只留 origin 且序列化後掃不到 `uid`／`SECRET`／姓名、`data:` 只留 scheme（base64 掃不到）、`blob:` 去 uuid、兩種格式同結果、`script-sample` 不影響輸出、超長／含分號／含標籤的 directive 歸 `unknown`、垃圾輸入與只有 `document-uri` 都不產生列、上限常數為 8192。端點實跑（`wrangler dev --local`）複驗：有效報告兩次皆 204、D1 只有 `(img-src, https://tracker.example)` 且 path/query 已丟、非 JSON／`data:` URI／20 KB body 全 204、洩漏掃描 0 列。

**M1 ①⑥ 批次審查結論（2026-11-24，開發組長，`3610dce` → `79cd2f4`，8 顆）**

| Commit | 內容 | 結論 |
| --- | --- | --- |
| `3296a06` | review 數量改成事實 | 過；與 `constants.ts:28`（只有 `sidebar` 是 `Review layout`）一致 |
| `4707312` | `#ats` 區塊與限制段 | 過；兩條下載路徑的描述與實作相符（直下＝可選取文字層、列印＝全向量），`#ats` 錨點可達、`#faq` 存在、`Check` 圖示為 `aria-hidden` |
| `df2136b` | 比較表改具名 Novoresume／Canva | 過；四條 Novoresume 條款對官網原文覆核一致，Canva 未標註可查證的項目寫 `Not listed`／`Not verified`，無貶損語、無假數字 |
| `1ce11fd` | 不再靠 `:has()` 收起 App | 過；`body.print-active` 由 `PrintDocument` effect 掛上、卸載移除，`:has(` 在 `index.css` 已 **0 處**；頁面幾何依賴 `#cvbuilder-page-style` 已補註解 |
| `6d611d7` | 按鈕 wiring＋webkit 覆蓋 | 過（附註記）；webkit 實跑 `emulateMedia('print')` 那條通過，wiring 斷言呼叫一次／列印當下標題為檔名／之後還原／無 pageerror。**註記：把 `print-active` 移除後該測試仍綠**（`.app-shell` 無條件收起使 `#root` 變成零高度），所以那條守的是 CSS，不是 class wiring；要真的守住 wiring 需再加一行 `expect(body).toHaveClass(/print-active/)` |
| `2e78924` | 匯出列印指引 | 過；選單標籤與 toast 都寫明紙張／邊界／頁首頁尾，無數字承諾。小 nit：選單內放純文字 `div` 而非 `menuitem`，讀屏在 menu 模式下的朗讀順序未實測 |
| `64b1800` | `tests/` 納入 typecheck | 過；實測塞入一行型別錯 → `npm run typecheck` 立即紅，移除後恢復綠 |
| `79cd2f4` | `docs/deploy.md` | 過；全文掃描無 secret 值，`/api/health`、`/api/auth/capabilities`、`/api/cv`、`/api/cv/download`、`/api/migrate`（403 文案、`created`/`added` 回應）與 `worker/index.ts` 一致，開頭與 §10 都寫明網域／`database_id` 上線前統一替換、不要照著改一半 |

隱私與 local-first 複核（本批）：landing 只新增 `href`（Novoresume／Canva 條款連結，`rel="noopener noreferrer"`），無新增執行期外送、無 CDN script；列印面只讀本機 DOM；`public/og/cv-builder-og.png` 不在 SW precache；免登入可編輯、可列印、可匯出 JSON／PDF 未變。

### M1 ① 收尾＋②④ 批次審查結論（2026-11-24，開發組長，`79cd2f4` → `d56dec3`，9 顆）

| Commit | 內容 | 結論 |
| --- | --- | --- |
| `c5b82cf` | 列印文件中文字型改用自帶 Noto Sans TC | 過。根因可重現：同一串中文換字型就換結果（macOS PingFang／Hiragino／Heiti／Songti → 5–6 個部首；Arial Unicode MS → 0），所以是字型 cmap 而非列印管線。每個文件字型堆疊在拉丁字型**之後**才列 CJK，拉丁字不變；實測 5 個模板由「部首 3／姓名抽不到」變「部首 0／姓名職稱可抽」，頁數不變；新增的 E2E 在舊堆疊上會紅（會列出部首碼位） |
| `c5a5f38` | 補 `body` 的 `print-active` 斷言 | 過。紅→綠自驗成立（拿掉 effect 的 `classList.add` 即紅：`Expected pattern: /\bprint-active\b/`、`Received string: ""`）；原本那條守的是 `@media print` 版面，不是 wiring，這顆補上了真缺口 |
| `cf1f3ff` | `docs/QA-STATUS.md` 反映 CJK 修法 | 過（後被 `dbae5d9` 再更新，屬正常演進） |
| `7db318d` | 匯入 zod 驗證＋schema migration | 過。順序正確（長度→深度→parse→版本→zod→normalize），深度掃描會忽略字串內括號且跑在 `JSON.parse` 之前；`looseObject` 保留未知欄位（向前相容）、sections 1–60、items ≤300、HTML ≤200 KB、photo ≤8 MB；`MIGRATIONS[0]` 只補版本標記與 `app`，內容不動。十種輸入實測皆回人話，且以 IndexedDB 紀錄＋姓名欄前後比對證明**沒寫入 store** |
| `0dce59c` | 備份超限改回可行動訊息 | 過。`backupLimits.ts` 無框架依賴、Worker 以相對路徑 import（bundle +1.4 KiB，dry-run 過）；閘門先判超長（413 `backup_too_large`）再判格式（400 `invalid_payload`），fail-closed 未被放寬；前端在加密後、`fetch` 前量同一個數字，訊息與 Worker 同一句 |
| `9673c82` | CI actions 升 v7 | 過（已由實跑佐證）。三個 action 皆確認存在 v7 tag、`action.yml` 為 `node24`；run #2 的 quality job 在真 runner 綠 1m04s、Node 20 警告消失。run #2（`d56dec3`）兩個 E2E matrix 皆綠：chromium 23 passed 26.5s、webkit 20 passed／3 skipped 1.4m |
| `6812d9e` | 襯線模板配 Noto Serif TC | 過。與無襯線同機制（`unicode-range` 切檔、不進 precache）；dist 11.98 → 17.54 MB（+5.56 MB／106 檔）在 +6 MB 門檻內。註記：實際下載量未逐檔量 |
| `dbae5d9` | QA-STATUS 更新到 37 顆 | 過。以 repo 內版為底（未搬舊草稿），顆數／HEAD／測試數／CI／CJK 根因／未驗清單一併更新；`actions v7 待實跑` 現已被 run #2 推翻（五個 job 全綠 7m50s，含 chromium／webkit 兩個 matrix） |
| `d56dec3` | 過大訊息不再假設是 PDF | 過。JSON／PDF／DOCX 三條入口共用同一句，與 `backupLimits` 的句子不衝突 |

隱私與 local-first 複核（本批）：新增依賴（`zod`、`@fontsource-variable/noto-sans-tc`、`@fontsource-variable/noto-serif-tc`）全部在 build 時打包，**無執行期外部請求、無 CDN script**；Worker 只多 import 一個純函式，binding 未變（仍只有 `env.DB` 與四個非敏感變數）；沒有新增上傳路徑（備份仍走同一支 `/api/cv`、加密後才送）；免登入可編輯／列印／匯出 JSON／PDF 未變；SW precache 仍只有 `/` 與 `/index.html`。

**三條註記（不擋）**
1. 15 MB 內的合法 JSON 仍在主執行緒 `JSON.parse`；深度與長度有上限，判斷可接受（搬 Worker 的成本大於收益）。
2. 中文在 PDF 內是 Type3 子集（無 `BaseFont` 可具名、CharProc 是向量指令但有 ToUnicode），文字層成立；尚未在 Acrobat／Preview 目視。
3. 編輯器 UI 的中文仍用系統字型，只改文件字型堆疊——刻意，避免動 UI 版面。

### M1 ③ 批次審查結論（2026-11-24，開發組長，`94efa6a` → `6d22d91`，**6 顆**）

> 口徑校正：這個區間實際是 **6 顆**（`git rev-list --count 94efa6a..6d22d91` = 5，含頭尾 6），不是外傳的 7 顆。

| Commit | 內容 | 結論 |
| --- | --- | --- |
| `94efa6a` | 看板補 run #2 結果 | 過；只動看板，數字與 run #2 的實跑一致（純文件） |
| `bc905ae` | CSP 違規聚合端點＋D1 表＋`_headers` 一行 Report-Only | **過（附兩條註記）**。隱私規則逐條核對成立：`directive` 白名單正則、`blocked-uri` 只留 `scheme://host`、`data:`／`blob:` 只留 scheme、`document-uri`／`referrer`／`source-file`／`script-sample`／IP／UA 完全不讀；`/api/csp-report` 排在 `env.DB` 守衛**之前**、一律 204，telemetry 不該把錯誤丟給使用者，fail-open 是對的。註記①**無頻率限制**：任何人可 POST 灌列數與 `count`（只污染報告窗口，不影響使用者資料、不影響 D1 的其他表）。註記②`csp_reports` 有**兩個建表來源**（`migrations/0001_csp_reports.sql` 與 `ensureAppTables()`），兩者 idempotent 不會衝突，但 prod 要走哪條要一次講定，見 M4 |
| `d91bb18` | zod `jitless` 關掉 eval 探針 | 過；方向正確——改程式讓它合規，不是放寬 `script-src`。`zod-config` 以 side-effect import 排在 `schemaMigrations` 最前，註解明說「唯一 Zod 消費者是這裡」；這假設會隨新檔案失效（有人直接 `import { z } from 'zod'` 就繞過）。目前由 CSP 測試間接守著（漏掉就會出 `blockedURI=eval`），可接受 |
| `254cae3` | SW 註冊改判 `readyState` | 過；是真的 bug 不是防禦性程式碼——`start()` 先 await IndexedDB 再動態 import，`load` 早就過了，SW 在快網路上永遠不註冊。`once: true` 與 `complete` 兩條路徑都對 |
| `977497c` | CSP 零違規測試＋測試專用 server | 過；關鍵在 `tests/support/csp-server.mjs` **直接讀 `public/_headers`** 當真實 response header，沒有第二份手抄政策，政策改了測試自動跟上。伺服器刻意只送強制政策、不送 Report-Only，違規才確實來自 enforced。`PLAYWRIGHT_BASE_URL` 有值時自動 skip，避免拿本機 dist 去測別人的部署。註記：第 5 條（加密備份）是 `page.route` 模擬 Worker 回應、跑真的 `backup-client` 與 Web Crypto，驗的是「request body 只有密文、沒有姓名與密語」，不是真的往返 D1——這點要在 QA 文件寫明 |
| `6d22d91` | `docs/CSP.md` | 過；逐指令寫「為什麼」，並明寫 launch-plan §6.2 的「CSP 衝突」已解決——正是這次要補的文件落差。文中「拿掉 `jitless` 測試會紅」與實作相符 |

隱私與 local-first 複核（本批）：新增的執行期外送只有 **`/api/csp-report`**，body 由瀏覽器自動組、只含 directive 與 origin，**不含任何 CV 內容或頁面文字**（`script-sample` 有被讀取風險的欄位一律不讀）；`connect-src` 仍 `'self'`，沒有新增網域、無 CDN script、無 secret；強制 CSP 一字未改，只有多一行 Report-Only；免登入可編輯／列印／匯出未受影響。

### M1 收尾批次審查結論（2026-11-24，開發組長，`81c0743` → `8626cc7`，**6 顆**）

> 口徑：`git rev-list --count 81c0743..8626cc7` = 6，含頭尾正好 6 顆。

| Commit | 內容 | 結論 |
| --- | --- | --- |
| `471bda2` | 匯入壓力＋離線 SW 測試＋fixture | 過（附註記）。只新增測試與 fixture，未動產品碼；fixture 執行時產生、repo 不含大檔。16 MB 那條以 IndexedDB 版本數／ids／active id 前後比對證明**沒寫入 store**，比只看 toast 可靠；離線那條把 P3 缺口標成「已知缺口」而不是放寬成全部忽略是對的（缺口已由 `7deacdb` 補、測試改硬斷言）。註記：暖機筆數兩引擎不同（chromium 14／WebKit 8）是引擎抓取差異，測試用「至少包含」而非等值，正確 |
| `0e7b079` | `docs/QA-STATUS.md` 記實測結果＋§3.3 實機清單 | 過（純文件）。§3.3 六列（Safari macOS／iOS、Chrome Android、Firefox、Safari 一般／私密）都有步驟與判準，狀態明寫「待使用者實機」，沒有假裝測過 Safari 私密瀏覽 |
| `6b789c8` | async 存檔的失敗分支 | 過（附一條 P3）。核心結論正確：本來就沒有 Promise-as-truthy、也沒有漏接的 rejection，補的是**回報**。`saveSnapshotQuietly()` 讓 pagehide 不會冒出 unhandled rejection，`ImportDialog` 的草稿切換失敗會講出原因。**P3 註記**：`saveSnapshot()` 只把 `persistState` 包在 `try` 裡，payload 組裝若在 `try` 外拋錯，`saveSnapshotQuietly` 接得住，但另外 6 處 `.then(ok => …)`（`App.tsx:120`、`TopBar` ×3、`VersionManagerDialog`、`ImportDialog:207`）沒有 reject 分支；現況不會發生（組裝只做 map／複製），要更硬的話把整個函式包進 `try`，不必在每個呼叫端重複 |
| `e321fee` | 前端 NotFound | 過（附註記）。`Root.tsx` 現在 `/` 明寫回 landing、其餘未知路徑回 `NotFoundPage`；六條已知路由與尾斜線行為不變，`document.title` 可辨識。四條 E2E 兩引擎，且紅→綠是真的（換回舊 `Root.tsx` 第一條即紅）。註記：HTTP 狀態仍 200，這是刻意留給 M4 的 Pages Function catch-all，文件與 commit 都寫明，不會被誤當已修 |
| `509f097` | CSP 解析抽成 `src/lib/cspReport.ts` | 過。等價搬移（正則、`data:`／`blob:` 只留 scheme、8 KB 常數都沒改語意），`worker/index.ts` 只留需要 `Request` 的 stream 讀取；`worker/tsconfig.json` 的 `include` 有補，`typecheck:worker` 過。9 條單元測試（18 次執行）直接打隱私承諾：序列化後掃不到 `uid`／`SECRET`／姓名，`data:` 的 base64 進不了輸出 |
| `8626cc7` | 看板打勾 ⑤⑫⑬ | 過（純文件）；接在 `0e7b079` 之後，未 amend |

隱私與 local-first 複核（本批）：新增的外送只有既有的 `/api/csp-report`；進口壓力測試全部在本機跑、不連網；`saveSnapshotQuietly` 只多一句 `console.warn`，不含 CV 內容；NotFound 頁只讀本機、不送任何請求。免登入可編輯／列印／匯出 JSON／PDF 未變。

### M1 收尾後兩支修正審查結論（2026-11-24，開發組長，`8626cc7` → `07d864e`，**2 顆**）

| Commit | 內容 | 結論 |
| --- | --- | --- |
| `7deacdb` | 離線時 `/theme-init.js`、`/manifest.webmanifest` 可用 | 過。`PUBLIC_FILES` 走 **network-first＋cache fallback**（線上永遠拿網路版、順手寫回快取，部署後下一次連線就更新，不會卡舊版），install 時逐檔 `cache.add` 並各自 `.catch`，一個檔失敗不會拖垮整個 precache；fallback 用 `Response.error()` 而不是拿 `/index.html` 當 JS 回，判斷正確。navigate、`/assets/`、`/fonts/` 策略未動；`activate` 仍只保留當前 `CACHE`。測試由「已知缺口」改硬斷言（快取含兩檔、離線 fetch 200、manifest 可解析、深色主題套上、console 完全為空），紅→綠已實測 |
| `07d864e` | 手機顯示存檔失敗 | 過。桌機徽章原封不動，<1024px 只在 `error` 時多一顆 `save-state--mobile`（紅框＋「Not saved」，`aria-live`、可點重試），成功／儲存中不佔版面；`aria-label` 與 `title` 都寫了原因與動作。360×640 E2E 斷言 `toBeVisible`、`data-state`、桌機徽章 `toBeHidden`、無橫向溢出，沒有只驗 DOM 存在 |

隱私與 local-first 複核（本批）：兩顆都只動前端與 SW 快取，沒有新增請求網域、沒有上傳任何內容；`console` 在離線測試裡要求完全乾淨，順手證明沒有新的錯誤噪音。

### PR #1 審查（2026-11-26，開發組長，`master..6710005`，**74 顆／101 檔**）

**結論：可合併。** 沒有金鑰、沒有 `.env`／`.dev.vars`、沒有 `dist/`、`playwright-report/`、`test-results/`、`node_modules/`、`*.tsbuildinfo` 進版控（`.gitignore` 涵蓋，`git ls-tree` 實查）。型別檢查（app＋worker）、build、本機 Playwright 在 `6710005` 全部重跑：**typecheck／typecheck:worker／build 綠、183 passed／3 skipped／0 failed**。

| 檢查 | 結果 |
| --- | --- |
| 憑證／env | 無。`.dev.vars.example` 只有空值與註解；`dist` 的 secret 掃描 CI 每次跑 |
| 建置產物／測試報告 | 未進版控（`dist/`、`playwright-report/`、`test-results/`、`*.tsbuildinfo` 都在 `.gitignore`） |
| 執行期外送 | 只有同源 `/api/auth/*`、`/api/cv*`、`/api/csp-report`；`connect-src 'self'`；無 CDN script、無第三方字型 |
| 使用者內容 | 編輯器內容不進任何請求；備份在瀏覽器內 PBKDF2＋AES-GCM 後才上傳；CSP 報告只存 `(directive, scheme://host)` |
| 注入 | `dangerouslySetInnerHTML` 兩處都先過 `sanitizeHtml()`（DOMPurify 白名單 tag／attr＋URI 正則）；照片只收 `data:image/(jpeg|png|webp)` |
| Auth 邊界 | cookie `httpOnly`＋`secure`（https 時）＋`sameSite=lax`；`trustedOrigins` 白名單；`/api/cv*` 一律先驗 session 且只讀寫自己的 `user_id`；`/api/migrate` 需 `x-migration-secret`，未設即 403；刪帳號 fail-closed（先清 `cv_backups` 回讀 0 列） |
| 路由／SEO | `index.html` canonical／OG／sitemap／robots 全指向 `localcvbuilder.com`，與 `src/lib/site.ts` 一致（smoke 測試釘住） |

**疑慮（都不擋合併，公開上線前要看）**

1. **`wrangler.toml` 帶 production `database_id` 與正式網域**（`b7558097-…`）。不是 secret（沒有帳號權限也連不上），但 repo 若轉 public 等於公開帳號內部識別；建議維持 private 或改 CI 注入。**現在不必改。**
2. **magic link plugin 仍註冊在 Worker**（`plugins: [magicLink(...)]`），只是 UI 由 `/api/auth/capabilities` 的 `magicLink` 開關隱藏。看板寫「永久關閉（業主不接 Resend）」——沒設 `RESEND_API_KEY` 就打不開，但「關閉」目前是設定層不是程式層：之後誰加了 Resend key，登入頁會自己長出 email 表單。要真關需拔 plugin（小改，可排 i18n 後）。
3. **`App` chunk 766.53 kB（gzip 235.9 kB）**，建置已出現 >500 kB 警告；i18n 字典會再長。M2 的「App chunk 拆分」因此是 i18n 的**前置條件**（至少把 `/login`、備份 UI、語系字典拆出去）。
4. **HTTP 404 仍是 200**（前端已渲染 NotFound 頁）；SEO 那一半本來就排 M4。
5. **每頁 2 條 CSP console error** 來自 Cloudflare Web Analytics RUM 自動注入，屬 dashboard 設定，需業主關閉；與程式無關。

**i18n PR 進來時要特別複審的點**

1. **不得新增任何對外請求**：字典與格式一律打包進 bundle，不能打翻譯 API／CDN；`connect-src 'self'` 與 CSP 測試必須維持綠。
2. **`<html lang>` 要跟著 locale 換**：`document.documentElement.lang` 影響螢幕閱讀器與 CJK 字型選字；首次載入前要有預設 `en`，避免 FOUC。
3. **locale 判斷順序要固定且可測**：URL／localStorage／`navigator.languages` 的優先序寫成純函式＋單元測試（照 `accessGate.ts` 的前例），不要散在 component。
4. **持久化鍵要版本化**（如 `cvbuilder.locale.v1`），與 `cvbuilder.ui.v1`／`session-hint.v1` 互不干擾；切換後 reload 仍是同一語言（E2E 斷言）。
5. **日期／數字走 `Intl`**：不要硬寫 `zh-TW` 的 `YYYY/MM` 給英文使用者；CV 的「Present」也要有各語系字。
6. **不要翻譯使用者內容**：模板預設文案可翻，匯入或既存 CV 一字不動；備份 JSON 的 `schemaVersion` 不得因語系改變。
7. **法律頁本文不翻**（本次範圍外），但 `/privacy`、`/terms` 的導覽與 footer 語言切換要能回英文版，不能 404。
8. **PDF 與列印面**：`PrintDocument` 與八模板文字層測試要在每個語系至少抽一個模板跑（CJK 兩個語系必抽），確認頁數與文字可抽取不變。
9. **SW／字型**：語系字典若切 chunk，不要一次 precache 全部語系（CJK 字型已 9.6 MB）；英文介面仍須 0 個 CJK 字型請求。
10. **a11y**：語言切換鈕要有可讀名稱（不能只有旗幟 emoji），用 `aria-current` 標目前語言。

### PR #2 審查：i18n 5 語系（2026-11-26，開發組長，`master..28c3084`，**4 顆／48 檔**）

**結論：已合併（`54e2dc4`，2026-11-26）。** 技術上 0 個 merge blocker；公開上線前的兩條文案問題與建議 3–8 已轉 `fix/public-copy` 修正。審查時在 `28c3084` 重跑：typecheck／typecheck:worker／build／`wrangler deploy --dry-run` 全綠，本機 Playwright **207 passed / 3 skipped / 0 failed**（4.0m）。PR 已把 `master` 併回（`99715f8`），CI 6 checks 綠、mergeable（@測試上線 讀回）。

| 檢查 | 結果 |
| --- | --- |
| 字典對齊 | 5 份各 **781 鍵**，鍵集合完全相同（`diff` 實查）；無空字串（單元測試）；`{count}` 等 placeholder 5 語系**零不一致**（本輪額外掃描，建議補成一條單元測試） |
| 型別 | `Dict = Record<MessageKey, string>`，少一個鍵就 typecheck 紅——比 runtime fallback 可靠 |
| 外部請求 | 對 `dist/assets/*.js` 掃 `https://` 主機：與 `master` 建置**完全相同**（w3.org、jspdf 內建註解等，皆非執行期請求）；無 CDN script、無新字型檔、無新依賴（`package.json` 未動） |
| Worker | 字典**沒有**進 bundle（1810.91 KiB／gzip 331.12）；把 `loginErrorPath` 抽成獨立檔是對的 |
| 持久化 | `cvbuilder.locale.v1` 有版本化，且只有「手動選過」才寫入；偵測到的語言不落地，之後改瀏覽器語言仍會生效 |
| 同 URL 換語言 | canonical 固定 `https://localcvbuilder.com/`、無 hreflang——符合「同一 URL、client 端切換」的決定；`document.title` 與 meta description 跟 locale，`og:title`／`og:description` 仍英文（日／韓／中分享卡會是英文，可接受但要知道） |
| 法律頁 | 本文不翻；`/privacy`、`/terms` 標題與導覽跟 locale，切回英文同一 URL、不 404 |
| 內容不動 | 模板／區塊／技能標籤都由 `src/i18n/content.ts` 在 render 時翻，不動 store 與備份 JSON；`schemaVersion` 不變 |

**必須先修（擋公開上線；2026-11-26 已轉 `fix/public-copy` 追蹤）**

1. **landing 說「不用帳號」，但 `/app` 是登入牆。** 五語系都有，英文原文位置：`src/i18n/locales/en.ts:72` `landing.badge`「Public beta · No account required」、`:199-201` `landing.faq.account.a`「…never a gate on editing or downloading.」、`:148` `landing.privacy.bullet1`、`:169-170` `landing.compare.account.us = 'No'`、`:62` `footer.noAccount`、`:122` `landing.steps.title`、`:220` `landing.final.body`。這是 master 上的舊文案，i18n 把它複製成 5 份；公開前一次改 5 個字典最省。
2. **gate／login 說「受邀 beta」，但 Worker 沒有任何 allowlist**（`worker/index.ts` 無 invite／allowlist 判斷），任何 Google 帳號都能登入。位置：`en.ts:331` `gate.lead`、`:352` `gate.asideBody`、`:272` `login.comingSoonBody`。
   → 兩條是同一件事：**公開版要不要維持登入牆**，見 §4 #12。

**建議修（小，不擋）**

3. `src/components/i18n/LanguageSwitcher.tsx:43-53`：選單項只有 `✓` 字元，沒有 `aria-current`／`aria-checked`，讀屏會唸「勾號」。建議 `aria-current="true"`（`menuitem` 用 `aria-checked` 不合法），`✓` 加 `aria-hidden`。
4. `src/i18n/core.ts:117` `dict[key] ?? en[key] ?? key`：型別已保證每份字典有全部鍵，這段是死碼，真出錯時還會靜默顯示 key。改成 `dict[key]`，或只在 dev 警告。
5. `src/i18n/index.tsx:44-52`：`document.documentElement.lang` 在 `useEffect` 才設，第一幀內容已是 CJK 但 `lang` 還是 `en`。改 `useLayoutEffect`。
6. `src/lib/authError.ts:27` `DEFAULT_SIGN_IN_ERROR`：import 時就固定語言，而且全專案只有定義、沒有使用。刪掉（`signInErrorMessage()` 已是呼叫時才翻）。
7. `src/pages/LoginPage.tsx:34-41`：錯誤訊息在 `useState` 初始化時算一次，之後切語言不會重翻。改成 render 時用 `t` 依 `?error=` 取值。
8. 月份仍是英文：`src/lib/utils.ts:20-32` 的 `MONTHS`＋`:100-103`，ja／ko／zh 的「MMM YYYY」會印 `Mar 2021`，但「Present」已翻（`:113`）→ 同一行中英混。用 `Intl.DateTimeFormat(HTML_LANG…)` 或補月份字典。
9. 匯入的預設區塊標題 `'Imported Content'`（`src/utils/resumeParser.ts:605`）會寫進文件，永遠英文。屬使用者資料，不自動翻，文件註明即可。

> 2026-11-26 更新：3–8 已納入 `fix/public-copy`（含 placeholder parity 測試）；第 9 條維持文件註記，不改程式。

**Bundle：內嵌 vs 拆包 → 建議「首發維持內嵌，上線後再拆」**

- 現況：5 份字典全部內嵌；landing 首屏 gzip 76.7 → **176.2 kB（+99.5）**，編輯器首載 311.9 → **379.8 kB（+67.9）**。字典本身 gzip 只有 60.7 kB，其餘來自翻譯後的程式碼與 switcher。
- 維持內嵌：切語言零延遲、沒有「先英文再跳語言」的閃動、SW／CSP 完全不用改、離線行為不變；landing 176 kB 仍在 launch-plan §4.1 的 250 kB gzip 目標內。
- 下一步（M2 效能，不擋）：只把 `ja`／`ko`／`zh-TW`／`zh-CN` 改成 `import()` chunk、`en` 常駐，idle 時預載；切換時沿用現有 locale state 顯示 loading。預期 landing 回到 ~90–100 kB gzip。要一起處理：首次切換的非同步閃動、SW 不快取字典、E2E 補「第一次切到日文」。
- 不建議：為 5 語系做 5 個 HTML entry（部署、SEO、SW 成本都更大，且同 URL 換語言是已定決策）。

### M2 公開發布準備（12/06–12/15）

- [x] Playwright smoke：首頁、`/app` 編輯、匯入 JSON、匯出 PDF、`/login`（提前於 M0 完成：`72ca247`）
- [x] CI 加入 smoke，PR 必須綠燈（提前於 M0 完成：`1efcd09`；2026-11-24 首次 GitHub 實跑：run #1 `cf1f3ff` 2m49s 全綠，run #2 `d56dec3` 五個 job 全綠 7m50s）
- [x] 離線載入 smoke（SW 啟用情境）— **測試上線**（提前於 M1 ⑨ 完成：`471bda2` `tests/e2e/offline-sw.spec.ts`，斷網 reload `/app`、離線新分頁、復網；`7deacdb` 後 console 必須完全乾淨）
- [ ] Landing 內容定稿：hero、隱私四證明、模板畫廊、三步驟、ATS、FAQ、CTA — **產品上市**
- [ ] OG image、favicon 組、`sitemap.xml`、`robots.txt`、結構化資料 — **產品上市**
- [ ] Privacy／Terms／Cookie 最終版（列出 subprocessor：Cloudflare、Resend、Sentry）＋ `security.txt` — **產品上市**
- [ ] Onboarding 首次進入（模板／匯入／空白）與各區塊空狀態 — **產品上市 → 程式開發**
- [ ] Sentry（關閉 PII、遮罩 email）＋ uptime 監控 — **測試上線**（Cloudflare Web Analytics 的 RUM 注入**先關掉**，見 §4 #11；要監控就用手動 snippet 或純 Worker 端指標，不要讓 dashboard 自動注入 script）
- [ ] 效能：App chunk 拆分——**i18n 已把 bundle 拆成 `Root`＋lazy `App`**，但 5 份字典全部內嵌，landing 首屏 gzip 176.2 kB（+99.5）、編輯器 379.8（+67.9）；下一步把 `ja`／`ko`／`zh-TW`／`zh-CN` 改 `import()` chunk、`en` 常駐（細節見「PR #2 審查」）。另確認 pdfjs／mammoth 只在需要時載入；字型子集化（CJK 已 `unicode-range` 切檔、按需下載，9.6 MB／211 檔）— **程式開發**
- [ ] **`docs/launch-plan.md` 兩處已過時，需更新**（2026-11-24 開發組長標記；本輪只准動看板，故未改）：§6.2「現有程式碼的具體發現」仍寫「⚠️ 沒有 `_headers`／CSP／HSTS」「⚠️ CSP 衝突：inline theme script」——兩者都已解決（`public/_headers` 有完整 CSP／HSTS，主題腳本已外置成 `/theme-init.js`，見 `docs/CSP.md` §2）；§6.3 的 `_headers` 範例仍含 `https://*.clerk.accounts.dev`、`https://challenges.cloudflare.com`、`https://api.clerk.com` 與 `'sha256-<theme-script-hash>'`——現況是 Better Auth 自建、無第三方 script、無需 hash，實際政策以 `public/_headers` 為單一來源。同段 §3.2／§4 的 Clerk 建議保留為「當初的選項比較」即可，但要標明已選 Better Auth — **產品上市**

### M3 差異化 Sprint 3（12/16–12/26）

- [ ] 唯讀分享連結：E2EE、到期、撤銷、`noindex`、key 放 fragment — **程式開發**
- [ ] 本地 ATS 檢查器：貼 JD、關鍵字比對、密度與缺漏，全程瀏覽器 — **程式開發**
- [ ] LinkedIn PDF 匯入（最強獲客點）— **程式開發**
- [ ] DOCX 匯出 — **程式開發**
- [x] **i18n：5 語系（en／ja／ko／zh-TW／zh-CN）已上線**，字串集中、日期格式依 locale — **程式開發**（2026-11-26：PR #2 `54e2dc4` 合併、文案修正 `1cab306` 合併、Worker `605903fb` 部署）
  分支 `feat/i18n-multilang`（`6710005` 開）→ PR #2 → `master` `54e2dc4`；文案修正 `fix/public-copy` → `1cab306`。預設英文，locale 由使用者切換並持久化（`cvbuilder.locale.v1`），首次造訪依 `navigator.languages`。
  驗收：`npm run typecheck`／`typecheck:worker`／`build` 通過（213 passed／3 skipped，`1cab306`）；locale 判斷有單元測試；切換後 reload 仍同一語言的 E2E；**無新增對外請求、無 CDN script**；法律頁本文不翻、切回英文不 404——以上全部成立，且已在正式站實測 zh-TW。
  狀態（2026-11-26）：**已上線**。5 份字典各 781 key、key 集合與 placeholder 集合完全相同；22 個文案 key 改成事實句（免費、Google 登入即可用）；a11y／`useLayoutEffect`／月份 `Intl`／移除英文 fallback 都已收。**範圍外：不要做價格頁、不要做「首發市場」決策**（業主 2026-11-26 指示）。
- [ ] 新增 2–4 個模板，標 ATS 分級與縮圖 — **程式開發 + 產品上市**

### M4 正式上線（12/27–12/31）

- [x] 網域購買與 DNS（Cloudflare Registrar 或 Porkbun）— **需要使用者**（2026-11-25 完成：`localcvbuilder.com`，apex＋www 由 Worker 的 `custom_domain` 建 DNS／憑證，`workers_dev = false`）
- [x] Cloudflare Pages production：`npm run build` / `dist` / `NODE_VERSION=22` / `_redirects` / `_headers` — **測試上線**（2026-11-25 改走**單一 Worker ＋ Workers static assets**：`assets = { directory = "./dist", … run_worker_first = ["/api/*"] }`，不再用 Pages 專案；`_redirects` 不需要，SPA fallback 由 `not_found_handling` 做）
- [x] Worker `/api/*` 綁自訂網域、D1 production migration、R2（若啟用）— **測試上線**（2026-11-25 完成：D1 `cv-builder-auth` 已 migrate，四張 auth 表＋`cv_backups`／`csp_reports` 都在；R2 未啟用；`838dfeb` 補 `run_worker_first` 修掉 OAuth callback 被 SPA 吃掉）
- [x] **D1 建表順序**：`csp_reports` 有兩個建表來源——`migrations/0001_csp_reports.sql`（wrangler）與 `ensureAppTables()`（`POST /api/migrate`），兩者 `CREATE TABLE IF NOT EXISTS` 不會撞。**2026-11-25 production 已 migrate**（`wrangler d1 migrations apply --remote`）；規則維持：以後新增表只走 migration、不再往 `ensureAppTables()` 塞。Better Auth 自己的表靠 `POST /api/migrate`＋`MIGRATION_SECRET`，順序：migrations → `/api/migrate` → 驗 `/api/health` — **測試上線**
- [x] **`wrangler.toml` 換正式帳**（2026-11-25 完成）：`BETTER_AUTH_URL`／`APP_URL`／`TRUSTED_ORIGINS` = `https://localcvbuilder.com`（含 www）、production `database_id`、`routes` 兩個 custom domain 已啟用、`assets.run_worker_first = ["/api/*", "/api"]`；`workers_dev = false` — **測試上線**
- [x] 清掉 `cv_backups.ciphertext` 的 1.2 MB 上限風險：含照片的備份可能超過，會回「Invalid encrypted payload」— **程式開發**（`0dce59c` 已處理：前端上傳前先量、Worker 分 413／400 並給可行動訊息；真 D1 上的往返仍由上線演練驗）
- [ ] OAuth redirect URI 換正式網域；Resend 網域驗證 SPF/DKIM/DMARC — **需要使用者 + 測試上線**
  狀態（2026-11-26）：**Google 已完成並實測登入**；GitHub／LinkedIn 憑證未設（登入頁自動隱藏，不擋公開）。**Resend 不採用**（業主不接 Resend，magic link 永久關閉），SPF/DKIM 那半條取消；`hello@localcvbuilder.com`／`security@localcvbuilder.com` 的收信仍要確認。
- [ ] 實機：Safari iOS、Chrome Android、Firefox、Safari 桌面（含「另存為 PDF」的列印對話框、頁首頁尾與分頁——WebKit 自動化產不出 PDF，是唯一盲區）— **測試上線**（判準與勾選清單已寫在 `docs/QA-STATUS.md` §3.3；**2026-11-26 業主指示暫緩，等他自己重跑**）
- [ ] 上線演練：備份 → 還原、刪帳號 → 確認 D1/R2 無殘留、撤銷 session — **測試上線**
- [ ] 24 小時監控與回滾方案（Workers 版本：`wrangler deployments list` → `wrangler rollback`；靜態資產與 Worker 同一版）— **開發組長**
  狀態（2026-11-26）：現行 version **`605903fb-8be1-4ce7-ab0b-71ad78d7fd04`**（2026-11-26 02:29Z 部署，＝`master` `1cab306`），回滾點 **`a15eec98-c710-4728-8fb6-2a03b8254a5e`**。`wrangler rollback` 尚未真的演練過；部署前記 version id 的習慣已建立。

### M5 成長（2027-01 起）

- [ ] 付費（Paddle／Lemon Squeezy 作為 Merchant of Record，處理 VAT）— **暫不實作**（2026-11-26 業主：公開版先全免費、不做價格頁；要做時另開任務）
- [ ] SEO 內容與比較頁（**暫緩**：公開版先求可用，不代表要做市場內容）
- [ ] 推薦／聯盟
- [ ] 履歷健康分數、版本裁剪比較

---

## 3. 上線前安全關卡（每次 release 必跑）

- [ ] `npm audit` 無 high/critical
- [ ] `npm run typecheck`、`npm run build`、Playwright smoke 全綠
- [ ] 正式站煙霧測試（**2026-11-26 起暫停**：業主之後自己重跑；console guard 紅是 Cloudflare RUM 注入，不算 bug，等 dashboard 關掉再判）
- [x] **i18n 部署前後**（2026-11-26 完成，Worker `605903fb`）：`npm run build` 首頁 hash 已由 `BbZKXljH` 換成 **`B6qDaW0c`**，`dist` 與正式站同名同大小；部署後正式站有語言切換器、`<html lang>` 隨語系變（實測 zh-TW→`zh-Hant`、zh-CN→`zh-Hans`）、reload 保留、landing 與 gate 文案已是事實句（舊字串 0 次）、`/api/health` 200、Google 登入正常
- [ ] bundle 內搜不到 secret（`grep -r "sk-\|secret\|password" dist/assets`）
- [ ] CSP Report-Only 一週無異常，正式 CSP 生效（強制政策**已生效**；這一條現在等的是 2026-12-01 判讀 `csp_reports` 是否只剩已知噪音，判準見 §0）
- [ ] 匯入 15 MB／惡意 JSON／惡意 PDF 不會凍結
- [ ] 照片外部 URL 被拒
- [ ] 分享連結過期與撤銷有效（M3 後）
- [ ] 刪帳號會刪 D1/R2 所有資料（`1787e9e` 已實作 fail-closed 並在本機 D1 實測；部署後仍要真的按一次）
- [ ] Sentry 無 PII
- [ ] 備份還原演練一次

---

## 4. 需要你（業主）處理的事

前 4 項原會直接阻塞上線，**2026-11-26 起前三項已處理、第 4 項取消**，第 12 項也已定案並上線。現在真正等你的是第 11 項（Cloudflare dashboard 關 RUM——部署後複查 `beacon.min.js` 仍在）與之後自己重跑正式站煙霧測試。**價格與市場決策已定調：公開版不做**，不再列入待決。

| # | 項目 | 為什麼要你 | 卡住什麼 | 我的預設／建議 |
| --- | --- | --- | --- | --- |
| 1 | **網域** | — | **已完成** | `localcvbuilder.com`（2026-11-25）；apex＋www 由 Worker `custom_domain` 自動建 DNS／憑證；`index.html`／sitemap／robots／OG 已全換正式網域 |
| 2 | **OAuth app 憑證** | — | **Google 已完成** | Google 已設並**實測登入成功**（D1 remote `user 1／account 1／session 1`）。GitHub／LinkedIn 未設、登入頁自動隱藏；要開再給憑證，不擋公開 |
| 3 | **Cloudflare 登入狀態** | — | **已完成** | 部署與 D1 remote migration 都已跑過 |
| 4 | **Resend 帳號＋寄信網域** | — | **不採用（已取消）** | 業主不接 Resend，magic link 永久關閉；只保留 `hello@`／`security@` 收信 |
| 5 | 首發市場／語言 | — | **已定調（2026-11-26）：不做市場決策** | 直接公開；介面開 5 語系（en／ja／ko／zh-TW／zh-CN），預設英文。不要做價格頁或市場定位文案 |
| 6 | 是否開源客戶端 | 授權與品牌策略 | README、信任文案 | 建議先不開源，隱私靠技術說明而非開源 |
| 7 | 品牌最終名稱／商標 | 法務與 SEO | logo、網域、社群帳號 | 先用 cv-builder，M4 前做一次商標檢索 |
| 8 | 免費版界線 | — | **已定調：先全免費** | 2026-11-26：公開版全免費、不定價；30 天後再用數據談 |
| 9 | Sentry 帳號 | 需註冊 | 錯誤監控 | 或用 Cloudflare 內建先頂著 |
| 10 | **OG 分享圖**（`/og/cv-builder-og.png` 1200×630） | ~~品牌視覺~~ **已解決（placeholder）** | 分享卡預覽 | 2026-11-24 由 @產品上市 用純文字 HTML 排 1200×630（68,329 bytes，文案全部取自 landing 現有句子，無人名／數字／星等），`3610dce` 已進 `public/og/`。正式品牌視覺出來時同檔名覆蓋，meta 不用動 |
| 11 | **Cloudflare Web Analytics 自動注入** | 只有你能在 dashboard 關 | 每頁 2 條 CSP console error；正式站煙霧測試紅在 console guard | **2026-11-26 部署後再查：仍開著**——內建瀏覽器實查頁面載入 `static.cloudflareinsights.com/beacon.min.js`，`/cdn-cgi/challenge-platform/…` 的 inline script 也會出現在非瀏覽器 UA（curl／監控類客戶端）。Dashboard → Web Analytics → 關掉 RUM 自動注入；Bot Fight／JS Detections 若不需要也一併關，否則換成另一條 inline script 被 CSP 擋。不要改 CSP 去放行這些網域 |
| 12 | ~~公開版的登入牆與文案~~ **已完成（2026-11-26）** | 業主決策已完成 | — | **維持登入牆**：公開、全免費、**Google 登入才能開編輯器**；不開 allowlist／邀請制。文案已由 `fix/public-copy` 統一改成事實句並部署（`1cab306`／Worker `605903fb`）：landing 不再寫「不用帳號」、gate 不再寫「受邀」、FAQ 不再提付費方案。**剩法律頁本文的 public beta／付費敘述待法務審** |

---

## 5. 工作流程

1. 任務從這份看板挑，一次一個；開始前在頻道說一句你要做哪一項。
2. `feat/<name>`、`fix/<name>` 開分支；conventional commits。
3. 完成定義：typecheck + build 通過、看板打勾、回報驗證指令與結果。
4. 「程式開發」的 diff 由「開發組長」審；「測試上線」只改測試／CI／部署設定。
5. 不合併、不發布的改動要明確說「停在分支」。
6. 只有使用者能決定的事（網域、憑證、市場、付費）→ 寫進第 4 節，不要自己猜。

---

## 6. 風險登記

| 風險 | 影響 | 對策 | 狀態 |
| --- | --- | --- | --- |
| Sprint 2 工作未 commit，硬碟壞就全沒 | 極高 | M0 完成 27 顆 commit + `v0.2.0`；已推**私有** repo `ssgterrence/cv-builder`，`origin/feat/sprint2-consolidation` = `6710005`（PR #1），遠端備援成立 | 已處理 |
| 點陣 PDF 被 ATS 讀不到 | 產品核心承諾失效 | M1 ① 已完成：主匯出走瀏覽器列印管線，8 模板皆為真向量（0 影像指令、0 隱形文字層） | 已處理（實機 Safari 待驗） |
| 中文 PDF 文字層被映射成康熙部首（ATS 逐字比對掉字） | 中文市場的核心承諾失效 | `c5b82cf` 已修：文件中文字型改自帶 Noto Sans TC（cmap 無部首別名），部首數 3 → 0、姓名職稱可抽；襯線模板由 `6812d9e` 配 Noto Serif TC | 已處理（Acrobat／Preview 目視未驗、實機 Safari 未驗） |
| 沒有自動化測試，動 auth/storage 易回歸 | 高 | Playwright **213 passed／3 skipped／0 failed**（`1cab306`，組長 2026-11-26 實跑 4.8m）；CI 多次實跑全綠 | 已處理 |
| OAuth／Resend 沒在正式網域測過 | 上線首日登入壞 | M4 前用正式網域完整走一次 | 未處理 |
| IndexedDB 被瀏覽器清除 | 使用者失去 CV | 已有 persist + 備份提醒；補 E2E 驗證 | 部分 |
| `html2canvas` 已停止維護的風險 | 長期 | M1 ① 已降為 fallback（選單內）；主路徑不再依賴它 | 部分（依賴仍在） |
| 列印對話框的「頁首頁尾」（網址＋日期）只能靠使用者關 | 使用者可能交出一張帶網址日期的 CV | `2e78924` 在選單標籤與 toast 寫明「Margins None · Headers off」；瀏覽器無法用 CSS 強制 | 部分（已知使用風險） |
| 刪帳號沒清雲端備份 | 隱私承諾失效 | `1787e9e` 已修：`beforeDelete` 先清 `cv_backups`、回讀 0 列才刪帳號（fail-closed），本機 D1 實測 500/200 兩條路徑 | 已處理（部署後需再驗一次） |
| `:has()` 在不支援的引擎會整條規則失效 → 印出兩份 CV | 匯出被毀 | `1ce11fd` 已拆成獨立規則並改用 `body.print-active`；`index.css` 已無 `:has(` | 已處理 |
| 亂打路徑回 200 + 首頁（不是 404） | SEO 收錄垃圾頁、使用者以為網站壞了 | M1 ⑫ 已修前端：未知路徑渲染 `NotFoundPage`（`e321fee`），六條已知路由與尾斜線不變。**HTTP 狀態仍是 200**，真 404（Pages Function catch-all）留 M4 | 部分（SEO 那一半要 M4） |
| 手機（<1024px）看不到存檔失敗，使用者靜默丟草稿 | 資料遺失且無從得知 | `07d864e` 只在 `error` 時顯示「Not saved」徽章（可點重試、`aria-live`），360×640 E2E 斷言可見且無橫向捲動 | 已處理 |
| 離線時 `/theme-init.js`、`/manifest.webmanifest` 失敗（主題閃一下、manifest 失效） | 觀感與 PWA 安裝體驗 | `7deacdb`：install 逐檔 precache＋network-first 快取 fallback（線上不卡舊版、離線有最後一份），測試從「已知缺口」改硬斷言、console 必須為空 | 已處理 |
| 中文版面用無襯線但 UI 是系統字型，視覺可能不一致 | 觀感 | 只影響文件字型堆疊，編輯器 UI 刻意不動；`6812d9e` 已補襯線字 | 已知（設計取捨） |
| dist 隨 CJK 字型長到 17.5 MB（211 個子集檔） | 首次載入／部署體積 | `unicode-range` 切檔、按需下載、不進 SW precache；實測英文介面 0 檔、中文姓名職稱多抓約 297 KB。實際下載量未逐檔量 | 部分 |
| 15 MB 內合法 JSON 在主執行緒 `JSON.parse` | 極端檔可能頓一下 | 長度與深度上限先擋；實測 15 MB 約百毫秒級，判斷可接受 | 已接受 |
| 列印面每次預覽多渲染一份 DOM | 效能 | 既有行為，未改成按需掛載；目前不影響互動 | 已知 |
| `/api/csp-report` 無頻率限制，任何人可 POST 灌 `count` 與列數 | 報告窗口的數字不可信；極端情況灌爆 D1 儲存 | 端點 fail-open、8 KB 上限、只存 `(directive, scheme://host)` 聚合，最壞情況是列數與計數膨脹，不含任何使用者資料。一週窗口後可加 `rateLimit` 或改走 Cloudflare WAF 規則；正式站啟用前決定 | 未處理（僅影響報告窗口） |
| `csp_reports` 的建表來源有兩處（migration 與 `ensureAppTables`） | prod 忘了跑 migrations 時表不存在，報告靜默 204、窗口空白一整週 | M4 已列明確步驟：`wrangler d1 migrations apply --remote` 先跑，之後新表只走 migration | 上線步驟（M4） |
| CSP 報告的隱私規則（路徑／payload 永不入庫）沒有單元測試 | 有人改壞 `normalizeBlockedOrigin` 不會被發現 | M1 ⑬ 已完成：解析搬到 `src/lib/cspReport.ts`（無 `cloudflare:workers` 依賴），`tests/unit/csp-report.spec.ts` 9 條×2 引擎直接守隱私承諾（`uid`／`SECRET`／姓名／base64 掃不到） | 已處理 |
| Cloudflare Web Analytics 自動注入被 CSP 擋，每頁 2 條 console error | 使用者 console 有噪音；正式站煙霧測試紅在 console guard，看起來像產品壞了 | **2026-11-26 部署後實查仍未關**（`beacon.min.js` 有載入）；等業主在 dashboard 關 RUM（§4 #11）。關掉前煙霧測試的 console 斷言不算有效證據，也不記成 bug | 待業主 |
| magic link 仍註冊在 Worker，只是 UI 隱藏 | 之後有人加 `RESEND_API_KEY`，登入頁會自動出現 email 表單，與「永久關閉」的決策不一致 | 現況無 key＝打不開；要真關需拔 `magicLink()` plugin（小改，排 i18n 後） | 已知（不擋） |
| 公開版沒有商業驗證（不做價格／市場） | 不知道誰在用、為何回來 | 業主決策：先公開使用；用既有 `/api/health`＋D1 的帳號數與備份使用率當第一手數據，30 天後再談 | 已接受（業主決策） |
| landing 寫「不用帳號」、gate 寫「受邀 beta」，但實際是「登入牆、任何人都能登入」 | 公開上線第一句就說錯話 | **2026-11-26 已修並上線**（`fix/public-copy` → `1cab306`）：22 個 key × 5 語系改成事實句（免費、Google 登入即可用），拿掉付費方案承諾；正式站 served bundle 舊字串 0 次 | 已處理 |
| `master`（`1cab306`）已合併未部署，正式站落後一份建置 | 使用者看不到語言切換；文件與線上不一致 | **2026-11-26 已部署**：Worker `605903fb-8be1-4ce7-ab0b-71ad78d7fd04`，首頁 `index-B6qDaW0c.js`，與本機建置同名同大小；回滾點 `a15eec98-c710-4728-8fb6-2a03b8254a5e`（`wrangler rollback`）。每次部署前記下前一版 version id | 已處理 |
| `master` 已合併未部署（T1／T2／T3／T4、SW v2），正式站是 `8668012` 的建置 | 之後有人直接從 `master` 部署會連帶上線未核准的雲端功能，且 `cv_documents` 表不存在 → 帳號頁與舊備份流程出錯 | 第九輪刻意只部署 landing：正式站＝原 i18n 建置＋新首頁。T1–T4 要上線時照 `.handoff/t4-review.md` §5 順序：`wrangler d1 export --remote` → 記現行 version → `wrangler d1 migrations apply --remote` → `wrangler deploy` → 兩個真帳號 A/B。回滾 `wrangler rollback 605903fb`（landing 前的版本） | 待核准（部署前必讀） |
| 法律頁（`/terms`、`/privacy`）本文仍寫「public beta」與「if paid features are introduced」 | 公開後法務敘述與產品現況不一致（實際免費、已公開） | 屬法務文字，本輪刻意不翻不改；公開上線不擋，但要排給 @產品上市 走一次法務確認，改英文原文後 5 語系的導覽與標題不用動 | 待法務（不擋使用） |
| ja／ko／zh 的「MMM YYYY」月份仍是英文（`formatDateValue`） | 同一行出現 `Mar 2021 — 現在` 的中英混排 | **2026-11-26 已修**（`ee371b6`）：改 `Intl.DateTimeFormat`，ja `2021年3月`／ko `2021년 3월`／zh `2021年3月`，`Present` 走字典；store 與備份 `schemaVersion` 未動 | 已處理 |
| i18n 讓 landing 首屏 JS +99.5 kB gzip、編輯器 +67.9 kB | 首屏變慢；英文使用者付其他語言的體積 | 首發維持內嵌（無閃動、SW／CSP 不動）；M2 再把 4 份非英文字典拆成 `import()`，預期回到 ~90–100 kB | 已接受（有後續任務） |
