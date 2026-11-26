# T2 審查（開發組長）

狀態：**PASS — 已合併**
分支：`feat/t2-multi-cv-ui`（程式碼 head `1999775`，基底 `master` `03362db`，7 顆 commit；審查檔另以一個 docs commit 收在同一分支）
審查方式：逐項對程式碼與測試，**所有驗證指令自行重跑**，不照抄回報。

## 0. 驗證（我自己重跑）

| 指令 | 結果 |
| --- | --- |
| `npm run typecheck` | 0 error |
| `npm run typecheck:worker` | 0 error |
| `npm run build` | ✓ 8.78s（只有既有 >500 kB chunk 警告） |
| `PLAYWRIGHT_PORT=4299 CSP_PORT=4298 npm test` | **329 passed / 3 skipped / 0 failed**（332 tests，chromium + webkit） |

第一次用預設 4173 跑時，playwright 的 `reuseExistingServer` 吃到另一個 worktree（`.worktrees/landing-templates`）的 `vite preview`，跑到一半對方結束 → 65 條 `ERR_CONNECTION_REFUSED`。那是環境問題，不是本分支的失敗；換 4299／4298 才是可信結果。**這個 repo 同時有多個 worktree 在跑 preview，之後審查一律指定 4299／4298。**

## 1. 八項覆核

| # | 項目 | 結論 |
| --- | --- | --- |
| 1 | 24／25／29／30／31 邊界；四條新增入口都擋；上限時「保留兩份」disabled 且原因可見 | **PASS** |
| 2 | 上限只在前端？能否繞過 | **PASS（T2 範圍；兩條範圍外缺口見 §3）** |
| 3 | 用量列：標明 origin、無 estimate 整行不顯示、單位正確 | **PASS** |
| 4 | 三選一命名不撞名、不重複後綴；`uniqueVersionName` 單一實作 | **PASS（T2 路徑單一；一條範圍外殘留見 §3）** |
| 5 | `origin` 舊資料相容、不誤標、不進匯出／雲端 payload | **PASS** |
| 6 | T3 無回歸：`previous`、`keptAt`、30 天 prune、匯出不外流 | **PASS** |
| 7 | 五語系 key／placeholder 一致；`landing.compare.limit.us` 五份都是 30 | **PASS** |
| 8 | 測試在驗行為，不只驗字串 | **PASS** |

### 1.1 第 1 項 — PASS

- 邊界：`src/lib/versionLimits.ts:18-27` — `count < 25` → `ok`、`25..29` → `near`、`>= 30` → `full`；`canAddVersion` 只有 `count < 30` 為真。unit 逐點釘住 24／25／29／30／31（`tests/unit/version-limits.spec.ts:26-50`），31 也回 `full`（雲端還原超出時的顯示不會誤判）。
- 四條入口：
  - 空白／範例：`src/components/editor/VersionManagerDialog.tsx:87,200-215`（按鈕 disabled＋`title`）、`src/components/editor/ImportDialog.tsx:372-383`（footer）、`:524-538`（landing 卡片）；store 後盾 `src/store/useResumeStore.ts:594`。
  - 複製：`VersionManagerDialog.tsx:428-436` disabled，store 後盾 `useResumeStore.ts:663`；被繞過時回 `false` 並 toast `versions.addBlocked`。
  - 上傳新檔：解析後自動存走 `saveImportDraft`，上限時回 `null`（`useResumeStore.ts:569`、`ImportDialog.tsx:169`），review 畫面顯示說明且主鍵 disabled（`ImportDialog.tsx:359-361,652-668`）；handler 再擋一次 `ImportDialog.tsx:259-262`。
- 不擋覆蓋：`performImport` 只在**沒有** `replaceVersionId` 時檢查（`ImportDialog.tsx:259`）；`importResume({ replaceVersionId })` 分支沒有上限判斷（`useResumeStore.ts:495-534`），覆蓋永遠可用。
- 上限時「保留兩份」：`ImportDialog.tsx:333-337` disabled，`aria-describedby="import-keep-both-hint"` 指向衝突框內的可讀說明（`:686-689`），不是只有 tooltip；`Discard` 仍可按、`Replace` 仍可按。e2e 真的按了 Replace 並斷言份數仍是 30（`tests/e2e/multi-cv-ui.spec.ts:326-341`）。

### 1.2 第 2 項 — PASS（T2 範圍）

- 三個「新增」store action 都有後盾，不是只有 UI：`saveImportDraft`（`useResumeStore.ts:569`）、`createVersion`（`:594`）、`duplicateVersion`（`:663`）。回傳值 `null`／`false` 讓呼叫端能說原因，不是靜默失敗。
- 仍有兩條路徑可以超過 30，都在 T2 變更範圍外，已寫進 §3 交接：雲端還原走 `importResume` 非覆蓋分支（`src/lib/backup-client.ts:109`），訪客草稿併入帳號走 `adoptScopeIntoUser`（`src/lib/storageMigration.ts:81-90`）。
- UI 在超額狀態不會誤導：份數列會顯示實際數字（例如 `31 of 30`），`full` 提示仍說「新增被擋、覆蓋可用」，與實際行為一致。

### 1.3 第 3 項 — PASS

- 標明來源：en `storage this site uses in this browser`、zh-TW `這個網站在這個瀏覽器已用…`（`src/i18n/locales/en.ts:888`、`zh-TW.ts:839`；ja／ko／zh-CN 同步）。是全 origin 用量而非「你的 CV」，文案說得對。
- 拿不到 estimate 時整行不顯示：`src/lib/formatBytes.ts:55-63` 對 `null`、`quota <= 0`、`usage < 0`、`NaN` 都回 `null`；`VersionManagerDialog.tsx:225-229` 只在非 null 時渲染。`storageEstimate()` 本身在沒有 API 或拋錯時回 `null`（`src/lib/storage.ts:454-473`）。
- 單位：`formatBytes` 1024 進位、小於 10 才留一位小數、並避免印出 `1024 KB`（`src/lib/formatBytes.ts:19-27`）。unit 釘住 0／-5／999 B、1 KB、1.5 KB、10 KB、1 MB、3.4 MB、1 GB、1048575 B→1 MB（`tests/unit/version-limits.spec.ts:78-99`）。
- 量測時機：開窗與 `versions.length` 變動時各一次，不輪詢（`VersionManagerDialog.tsx:73-85`）。

### 1.4 第 4 項 — PASS

- 與既有 `(2)` 共存：`uniqueVersionName` 先比對整串（trim＋不分大小寫），再用最小可用號補洞（`src/lib/versionLimits.ts:29-45`）。已有 `X`、`X (3)` 時新增 `X` → `X (2)`，不會變成 `X (2) (2)`。
- 重複後綴：duplicate 的基底是 `${source.name} Copy`，再過同一個 helper（`useResumeStore.ts:672-678`）；`X (2)` 複製兩次 → `X (2) Copy`、`X (2) Copy (2)`，不會兩列同名。
- T2 路徑只有一份實作：store 的 `createVersion`／`duplicateVersion` 與 ImportDialog 的「保留兩份」都呼叫 `uniqueVersionName`（`ImportDialog.tsx:217-220`）；舊的 `while` 迴圈（master `03362db` 的 `useResumeStore.ts:597-603`）已移除。
- 殘留：`src/lib/storageMigration.ts:26-31` 另有一份 `uniqueName`（T1 的訪客→帳號合併），後綴格式相同但比對不分大小寫、不 trim。T2 沒動它，見 §3。

### 1.5 第 5 項 — PASS

- 沒有 `origin` 的版本（T1 之前的舊資料、種子）→ `versions.sourceCreated`（`VersionManagerDialog.tsx:90-97`）。上傳來的舊資料仍有 `sourceType`，顯示 PDF／DOCX／JSON／TXT，不會被標成「在此建立」。
- 新的空白／範例／複製帶 `origin`（`useResumeStore.ts:620`、`:677`），舊 `sourceType: 'manual'` 不再被寫入新版本；`sourceType` 只留給真正的檔案來源。
- 不進匯出：`portableResume` 只挑 `personal`／`sections`／`theme`（`src/lib/backup.ts:27-43`），雲端 payload 也只挑 `name`／`data`／`theme`（`src/lib/backup-client.ts:29-42`）。`origin`、`previous`、檔名 metadata 都不外流；T3 既有的 `version-snapshots` 測試仍綠。
- 未誤標：舊資料的來源標籤從 `Manual` 變成 `Created here`，兩種都只能算近似；對真正的舊上傳檔仍以 `sourceType` 優先，不會錯。

### 1.6 第 6 項 — PASS

- diff 完全沒碰 `src/lib/versionSnapshots.ts`、`src/lib/storage.ts`、`src/lib/backup.ts`（`git diff --stat 03362db..d692dd6`）。
- `previous` 建立、`keptAt` 起算、三處 prune（`storage.ts:270`、`storage.ts:332`、`useResumeStore.ts:816`）、交換式還原（`useResumeStore.ts:726`）都原樣；T3 的 unit 19 條與 e2e 3 條在新程式下全綠，另外覆蓋時仍會寫 `previous`（`useResumeStore.ts:515-528`）。
- 匯出不外流同 §1.5；新增的 30 份上限不會碰 `previous`，覆蓋在 30 份時仍可用（e2e 第 4 步就是在上限時覆蓋）。

### 1.7 第 7 項 — PASS

- key 集合與 placeholder 由既有 unit 驗：`tests/unit/i18n.spec.ts:77-96`（五語系 key 完全一致、placeholder 排序後相同），`Dict = Record<MessageKey, string>` 讓缺 key 直接 typecheck 失敗；typecheck 綠。
- `landing.compare.limit.us` 五份都改成 30：`en.ts:175`、`ja.ts:164`、`ko.ts:164`、`zh-CN.ts:163`、`zh-TW.ts:163`。句子對正常流程為真（§3 的兩條例外屬於還原／合併路徑，已在交接標明）。
- 新增文案的 placeholder 與呼叫端一致：`{count}/{limit}`、`{remaining}`、`{used}/{quota}`、`{name}/{newName}`，ImportDialog 的 `keepBothDone` 兩個都傳（`ImportDialog.tsx:287-289`）。

### 1.8 第 8 項 — PASS

- 30 份擋新增是真的操作 UI：種 30 份到 IndexedDB → 開 `/app` → 開版本視窗，斷言份數列、`limitTitle`、`New blank`／`Sample`／複製 disabled、列數 30（`tests/e2e/multi-cv-ui.spec.ts:237-300`）。
- 覆蓋仍可用：上限時上傳同名檔 → `Keep both` disabled 有說明、`Replace` enabled → 按下後姓名真的換了、份數仍 30（`:326-337`）。這不是只驗字串，是按鈕狀態＋結果內容都驗。
- 保留兩份後兩份都在：按 `Keep both` 後 toast 指名新名、編輯器載入新內容、版本列表同時有 `multi cv` 與 `multi cv (2)`，第三次再產生 `(3)`（`:157-233`）。
- 390px 溢出：`documentElement.scrollWidth - innerWidth <= 1`，在衝突三鍵 footer（`:191-197`）與 30 份版本視窗（`:279-285`）各驗一次，是實際 render 後的量測。
- 命名邊界（補洞、大小寫、空字串）與容量邊界由 unit 釘住；`formatBytes` 的 `1024 KB → 1 MB` 轉位也有專測。

## 2. 合併

- 合併點 **`b52169c`**（`git merge --no-ff`；分支 head 收在 `9ccbaa6` 的 docs commit），`origin/master` 已推。
- 不部署、不跑正式 D1 migration。

## 3. 範圍外缺口（已寫進交接，不阻擋 T2）

1. **雲端還原可超過 30 份**：`src/lib/backup-client.ts:109` 呼叫 `importResume` 非覆蓋分支，該分支沒有上限 guard（`useResumeStore.ts:544-563`）。屬 T4（多份雲端文件會重寫這條路徑）。
2. **訪客草稿併入帳號可超過 30 份**：`src/lib/storageMigration.ts:74-96` 直接把訪客版本 append 到帳號，沒有總量上限。這是 T1 的合併路徑；不能為了上限丟資料，建議 T4 決定「超過時的顯示與收斂」而不是在合併時刪。
3. **命名第二份實作**：`src/lib/storageMigration.ts:26-31` 的 `uniqueName` 與 `uniqueVersionName` 後綴格式相同但比對規則不同（大小寫敏感、不 trim）。合併後可能同時出現 `Foo` 與 `foo`，看似重複；建議 T4 改成 import 同一份 helper。
4. **多分頁**：上限讀的是本分頁的 store；同一 origin 兩個分頁各自新增時，兩邊都看不到對方的草稿（T1 以來就是 last-write-wins，沒有跨分頁同步）。不是 T2 引入，也不該用上限去補；若要處理屬 T4 之後的同步題。
5. **雲端還原的來源標籤**：走 `importResume` 預設 `sourceType: 'manual'`，版本列顯示 `Created here`，對「還原」不精確（T2 前顯示 `Manual`，同樣不精確，不是回歸）。T4 重寫該路徑時一併給來源。

## 4. 審查期間另一份文案 QA（不改變程式判定）

`.handoff/copy-review-t2.md`（2026-11-26 14:29，工作樹內的建議稿，`src/` 未動）在我審查途中出現；我已讀過，並把它列為**上線前**的文案工作，不是 T4：

- **不阻擋合併**：四條 high 全是字串／缺一個狀態專用句，程式行為本身正確（上限擋新增、覆蓋可用、匯出不含快照）。QA 文件自己的結論也是「程式碼審查不因文案被擋」。
- **high 2 條與我的 §3 是同一件事**：H1「31 of 30」就是雲端還原／訪客併入超過 30 的顯示後果；H2／H3 是上限畫面沿用 `versions.limitBody`、沒有說「這次匯入沒存」。
- **一條我漏看、但屬文案不是程式**：M1 — 上限是 **per account**（`storageScope.ts` 每個帳號一個 DB），T2 的新句寫成「這個瀏覽器」。句意低估容量，不會造成資料遺失；與用量列的「這個網站在這個瀏覽器」（origin 統計，正確）是兩件事，不要一起改。
- **一個 a11y 小點**：`ImportDialog.tsx:332` 的 `autoFocus` 在被 disabled 的「保留兩份」上，等於沒有初始焦點；建議與文案同一顆 commit 改成聚焦「取代」。
- 判定：**合併後、部署前**用一顆 i18n commit 收掉（5 份字典一起，含 2 個新 key 的 ImportDialog 條件）。不開在 T4，避免與 T4 的 `ImportDialog.tsx` 撞。

## 5. 備註（不影響判定）

- `.handoff/t2-multi-cv-ui.md` §3 寫「unit 14 條」，實際是 16 條（`tests/unit/version-limits.spec.ts`：容量 5、命名 5、`formatBytes` 3、`formatStorageUsage` 3）。
- 真機 Safari 的 `navigator.storage.estimate()` 仍未實機驗；e2e 用雙向斷言（有 quota 必須顯示、沒有必須消失），所以兩種行為都不會紅，但也沒有實機截圖。
- 25 份「near」畫面只有 unit，沒有 e2e；判定邏輯與 30 份共用同一個 notice，風險低。
