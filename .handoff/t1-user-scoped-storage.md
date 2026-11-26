# T1 — 本機資料綁登入者（per-account IndexedDB）

狀態：**實作完成，待開發組長審**（2026-11-26）
分支：`feat/t1-user-scoped-storage`（基底 `a4929a8`，**未 merge master、未 push、未部署**）
依據：`.handoff/plan-multi-cv.md`（Chief 決策 D1–D6）、`.handoff/design-multi-cv.md` §1、`.handoff/copy-multi-cv.md`

## 0. 一句話

同一台瀏覽器、不同帳號登入，各自只看到自己的 CV；登出可選擇一併刪掉這台裝置的副本；
舊的無 namespace 資料第一次載入時搬到 guest，登入時用「帶進帳號／下載 JSON 後清除」二選一處理。

## 1. 改了什麼

### 新檔

| 檔案 | 內容 |
| --- | --- |
| `src/lib/storageScope.ts` | `StorageScope`、`databaseNameForScope`（`cvbuilder.cv.guest` / `cvbuilder.cv.u.<id>`）、`isValidUserId`（`/^[A-Za-z0-9_-]{1,64}$/`）、`resolveBootScope`、schema marker（`cvbuilder.cv.schema` = 2）。純函式，無 React／store／IDB。 |
| `src/lib/storageMigration.ts` | `guestHasClaimableDrafts`、`claimableGuestDrafts`、`adoptScopeIntoUser`（append-only 合併、撞 id 重發、撞名加 ` (2)`、寫入後讀回比對才刪 guest）、`clearScope`。 |
| `src/components/app/LocalDraftsClaim.tsx` | 登入時的 guest 草稿對話框，**只有兩個選項**（Chief D1）：帶進帳號／下載 JSON 後從本機清除。不可 Esc、不可點背景關閉。 |
| `tests/unit/storage-scope.spec.ts` | DB 命名、id 邊界、legacy hint、schema marker。 |
| `tests/e2e/user-storage-isolation.spec.ts` | §1.10 四個情境（A/B 隔離、email-only hint、舊 DB 遷移＋認領、登出移除）。 |

### 既有檔

| 檔案 | 改動 |
| --- | --- |
| `src/lib/storage.ts` | `bootstrapStorage(scope)` 回 `BootResult`；`ReadResult` 分「空」與「打不開」；`getBootScope`、`deleteScopeDatabase`、`scopeHasData`、`readScopeState`/`writeScopeState`；`StoredState.origin`；舊來源順序 unscoped DB → `dossier.cv` → localStorage，寫入＋讀回比對成功才刪來源，失敗以來源開機（backend `legacy`）並下次重試；`persistState` 一律寫 boot 時固定的 DB，並保留 `origin` 標記。 |
| `src/lib/accessGate.ts` | `SessionHint.userId?`（非法 id 視為沒有）、`isOfflineOpenable`、`writeSessionHint`（回傳是否寫入成功）、`removeSessionHint`。 |
| `src/main.tsx` | 開機先由 hint 算 scope → `bootstrapStorage`；`unavailable` 時**不 import Root**，畫阻擋畫面（`storage.unavailable*`，i18n 以動態 import 載入）；只有目標可信（backend ≠ `legacy`）才寫 schema marker。 |
| `src/components/app/EditorAccessGate.tsx` | 帳號不符 → 寫 hint ＋ `location.replace('/app')`（唯一換 namespace 的方式）；guest scope 有草稿 → 先出認領對話框；`isOfflineOpenable` 才准離線開；`storage` 事件／`visibilitychange` 偵測另一 tab 換帳號就 reload；hint 寫不進去或會無限重載 → 阻擋說明（而非 loop）。 |
| `src/pages/LoginPage.tsx` | 登出加「同時從此裝置移除我的履歷」勾選（預設不勾）＋確認對話框，刪整個 `cvbuilder.cv.u.<id>`；刪帳號在伺服器成功後同樣刪本機 DB；失敗會明說，不假裝成功。 |
| `src/store/useResumeStore.ts` | 寫入目標不變式（boot scope 與 hydrate 時不同就拒寫並顯示 error 徽章）；**只有編輯器真的 mount 過才允許存檔與註冊 pagehide 存檔**（見 §3.1）。 |
| `src/lib/backup.ts` | 新增 `exportVersionJson(versionId?)`，`exportActiveResumeJson()` 變成它的包裝（認領對話框要逐份下載）。 |
| i18n ×5 | `guest.*`（10）、`storage.unavailable*`（3）、`gate.storageBlocked*`（2）、`login.signOutRemove*`（6）；D5 兩句改寫；`login.deleteConfirm` 改寫。 |
| `src/pages/LegalPage.tsx`、`docs/legal/{PRIVACY,TERMS}.md` | D5：Privacy §1 兩條 bullet、Terms §3 一句。 |
| `src/index.css` | `.auth-remove-local`、`.guest-claim__*`、`.site-btn--danger`。 |
| `package.json` | 補 `"test": "playwright test"`（原本沒有，CI 直接跑 `npx playwright test`）。 |

## 2. 文案（D5 與 T1），套用前逐句對照過現況

- `login.asideAccountSub` → `E2EE backup · manual restore · no auto-sync`（分享連結不存在、沒有自動同步）。
- `landing.feature.local.body` → 「草稿按在此登入的帳戶分開…加密備份只存密文」（原本說沒有帳戶牆，已不實）。
- Privacy §1：改成「以帳戶分開」＋「需要免費登入才能開編輯器，CV 仍在本機寫入／匯出」。
- Terms §3：「We claim no licence to your CV. If you upload an encrypted backup, we store and transmit it only to return it to you; we cannot read it.」
- `landing.compare.limit.us` **未動**（等 T2）。

## 3. 與設計不同之處（逐條理由）

### 3.1 額外修掉一個 e2e 抓到的 bug：未 mount 也存檔

`useResumeStore` 原本在 module 載入時就註冊 `pagehide`/`beforeunload` 存檔。gate 的 `location.replace` 與登出導頁都會觸發它，
把「剛剛 hydrate 的內容」寫進 boot 時的 DB —— 實測會：
1. 在 guest 尚未認領前把 sample 寫進 guest（認領對話框因此拿到假的 2 份）；
2. 登出刪掉 `cvbuilder.cv.u.<id>` 後立刻在 unload 時重建一份。

現在 `markEditorMounted()`（App 第一次 render 時呼叫）之前**不存檔、也不註冊 unload 存檔**。
`saveSnapshot()` 在未 mount 時直接回 `false`（不設 error 徽章，因為那不是使用者的編輯失敗）。

### 3.2 舊資料遷移不再跳過「未改過的 sample」（設計 §1.3 步驟 4a）

設計想在 user scope 遇到 untouched sample 時跳過搬移。實作時 e2e 證明這個判斷不可靠：
只改 sample 的內容、不改版本名時，`id`／`name`／`sourceFileName` 全都一樣，會被誤判成「只是範例」而把真草稿留在 guest。
因此**任何存在於舊 DB 的文件都搬、都問**。代價：升級後第一次登入會看到一次「2 drafts」的認領對話框（即使是沒動過的範例）；
換來的是不可能默默漏掉真資料。R2 的防護改用 schema marker（≥2 時不再自動搬無 namespace DB），不受此變更影響。

### 3.3 `resolveBootScope` 收已解析的 hint

設計寫 `resolveBootScope(rawHint: string)`。若照做，`storageScope` 要 import `parseSessionHint`，而 `accessGate` 又要 import
`isValidUserId` 就成環。改為 `resolveBootScope(parseSessionHint(raw))`，由 `main.tsx` 串起來；行為與設計相同（email-only → guest）。

### 3.4 認領對話框的 key 少於 `.handoff/copy-multi-cv.md`

Chief D1 砍掉「留在這台裝置」後，`guest.keep*`、`guest.discard*`、`guest.confirmDiscard`、`guest.moved/kept/exported/discarded`
都不會有人看到，**沒有上線**。實際新增 10 個：`guest.title/body/countOne/countOther/bringTitle/bringBody/exportTitle/exportBody/moveFailed/exportFailed`
（後兩個是 copy 文件沒有的失敗訊息，見 §5）。
`login.signOutKept`／`login.signOutRemoved` 同理沒加：登出成功就導頁，那句話看不到；只有失敗的那條（`login.signOutRemoveFailed`）留在畫面上。

### 3.5 寫入目標不一致時「回 false」而不是 throw

設計說 `saveSnapshot()` 遇到 scope 不一致就丟錯。它有多個 fire-and-forget 呼叫端（autosave、pagehide），throw 會變成
unhandled rejection 且仍然沒寫入。改為 `console.warn` ＋ `saveState='error'` ＋ 回 `false`，效果相同且不汙染 console 守門。

### 3.6 其他

- **基底分支**：brief 說 master 在 `a4929a8`，實際 `master` 是 `d596e6b`；`a4929a8`（handoff 文件）只在 `feat/landing-mock-polish` 上。
  本分支從 `a4929a8` 開，避免 `STATUS.md`／`.handoff/` 之後合併衝突；`a4929a8` 內另含兩個 landing commit（`39b3a47`、`cf810d0`），合併前請組長確認要不要一起進。
- **SW cache 沒升版**（設計 R2③ 建議 `cvbuilder-shell-v2`）：資料面的防護已由 schema marker 完成；升版屬部署決策且 `offline-sw.spec` 釘住 `v1`，留給上線清單。
- **法務生效日未改**：只改兩句事實句，日期由業主決定（copy 文件建議 2026-12-XX）。
- **既有測試更新**（不是為了過關而刪）：`storage-failure.spec` 依 D5 改成「阻擋畫面」契約；`import-stress`／`import-validation`
  改讀 `cvbuilder.cv.u.stub-user`；`routes.spec` 離線 hint 加 `userId` 並新增「email-only 不開」案例；`csp.spec` 改用頁內 fetch stub
  （SW 開啟後 Playwright 的 route 攔不到 reload 後的 session）。
- **認領搬家是 2 個 IDB 交易**（整包 `put` → 讀回比對 → 刪來源），不是設計寫的單一 transaction；失敗時 guest 完全不動。

## 4. 驗證證據（2026-11-26，本機）

### 4.1 指令

```
$ npm run typecheck
> tsc -b --pretty
（無錯誤）

$ npm run typecheck:worker
> tsc -p worker/tsconfig.json
（無錯誤）

$ npm run build
✓ built in 6.71s
（只有既有的 chunk > 500 kB 警告；dist/ 在 .gitignore，未 commit）

$ npm test            # = playwright test，chromium + webkit 全量
  3 skipped
  243 passed (2.8m)
```

### 4.2 `.handoff/design-multi-cv.md` §1.10 的四個情境（`tests/e2e/user-storage-isolation.spec.ts`）

```
✓ [chromium] two accounts on one page never share drafts (3.4s)
✓ [chromium] an email-only hint cannot open an account offline (477ms)
✓ [chromium] the old shared database is offered at sign-in, copied, then removed (2.4s)
✓ [chromium] signing out with removal deletes that account and only that account (2.7s)
✓ [webkit]   … 同上四條（3.8s / 776ms / 2.9s / 3.4s）
8 passed (22.4s)
```

每一條實際斷言的東西：

1. **A/B 隔離、A 再回來**：同一 page，A 登入→改 `#personal-name`＝`Account A Candidate`→存檔；把 session 換成 B→reload，
   預覽是 sample（`Elena Marchetti`）且不是 A 的字；hint 的 `userId` 變成 B；換回 A→`Account A Candidate` 原樣；
   `indexedDB.databases()` 同時有 `cvbuilder.cv.u.acct-a` 與 `…acct-b`；console 守門乾淨。
2. **email-only hint ＋ 離線**：先建好 `cvbuilder.cv.u.acct-a`（內含 `Account A Candidate`），只寫舊式 hint（email，無 userId），
   斷言登入牆出現、編輯器不存在、頁面沒有 A 的名字，且**該次頁面開啟過的 DB 清單不含 `cvbuilder.cv.u.acct-a`**（用 `IDBFactory.open` 記錄實測，不是推論）。
3. **舊 DB 遷移＋認領**：把真實存檔複製到無 namespace 的 `cvbuilder.cv`、清掉 hint 與 schema marker（＝升級前的瀏覽器）；
   換 B 登入 reload → guest 自動搬入並出現認領對話框（`2 drafts`）→ 按「Move them into …」→ 編輯器顯示 `Legacy Candidate`；
   `cvbuilder.cv.u.acct-fresh` 存在、`cvbuilder.cv` 已不存在。
4. **登出勾選移除**：編輯器存 `Signed Out Candidate` → `/login?manage=1` 勾「Also remove my CVs from this device」→ 確認
   「Remove and sign out」→ 回到登入牆，輪詢到 `cvbuilder.cv.u.acct-out` 消失；再次登入同一帳號從 sample 開始（不是舊內容）。

### 4.3 其他一起被釘住的行為

- 五語系 key 對齊與 placeholder 一致：`tests/unit/i18n.spec.ts`（在全量套件裡）。
- IndexedDB 被封鎖時不再開編輯器、也不 seed：`tests/e2e/storage-failure.spec.ts`（桌面＋360px 不橫向溢出）。
- CSP 全流程（首頁、/app、八個模板、列印、匯入／匯出、CJK、SW）：`tests/security/csp.spec.ts` 0 violation。

## 5. 已知缺口 / 未驗證

1. **只用 mock session 驗過**。真的兩個 Google 帳號在同一台瀏覽器的驗證沒做（見 §6 NEEDS INPUT）。
2. **Safari 實機**：只跑 WebKit headless；Safari 7 天驅逐、私密模式的實際行為沒驗（R1 本來就無法在程式內解決）。
3. **登出時刪不掉本機 DB**（另一個 tab 開著 → `onblocked`）：會留在 `/login` 顯示 `login.signOutRemoveFailed`，請使用者清除網站資料。
   這是刻意的「不假裝成功」。
4. **刪帳號時本機刪除失敗只寫 console**：伺服器已刪、人已導回 `/`，沒有地方顯示；下一版可考慮先刪本機再導頁。
5. **兩個 tab、兩個帳號**：回到前景前，背景 tab 仍顯示前一個人的畫面（R3 已寫入設計，未假裝解決）。
6. 認領時「下載 JSON 再清除」若瀏覽器擋連續下載，第 2 份可能沒下載；此時不會刪 guest（`clearScope` 在全部下載之後），錯誤訊息會出現。
7. 多語法務頁仍未做（本輪只改英文法務本文，與 copy 文件 §2.4 一致）。

## 6. NEEDS INPUT（給 Chief／@測試上線）

1. **第二個 Google 測試帳號**（Q4）：在正式站或 `wrangler dev` 用 A/B 各登入一次，確認 A 的版本在 B 看不到、回來 A 還在，
   並把結果寫進 `.handoff/t1-verify.md`（時間、Worker 版本、是測試或本人帳號）。
2. **法務生效日**：`EFFECTIVE_DATE` 仍是 25 November 2026；改兩句事實句後要不要換日期由業主定。
3. **@產品上市**：7 條 copy 文件沒有的新句子需要審（`storage.unavailable*` 3、`gate.storageBlocked*` 2、`guest.moveFailed`、
   `guest.exportFailed`），以及 `login.deleteConfirm` 改寫（現在會刪本機草稿，舊句「CV is not touched」已不實）。

## 7. 回滾

### 7.1 程式

`git revert` 這一串 commit 即可（沒有 schema、沒有 Worker 改動）。**但資料面不是無痛**：已寫在 `cvbuilder.cv.u.<id>` 的資料，
舊 build 只讀 `cvbuilder.cv`，會看不到。回滾當天先把資料複製回去：

### 7.2 資料救援：把 `cvbuilder.cv.u.<id>` 複製回 `cvbuilder.cv`（瀏覽器 console）

> 在 **https://localcvbuilder.com** 的分頁（同一個瀏覽器 profile）執行；原 scoped DB **不要刪**。
> 多個帳號要逐個救：先確認 `indexedDB.databases()` 的 id，救一個、換下一個帳號，舊 build 一次只能看到一份。

```js
// === T1 回滾：把一個帳號的草稿複製回舊 build 唯一會讀的資料庫 ===
const source = 'cvbuilder.cv.u.REPLACE_WITH_USER_ID' // 從 indexedDB.databases() 抄
const target = 'cvbuilder.cv'                        // 舊 build 的 DB

const openDb = (name) =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('state')) {
        request.result.createObjectStore('state')
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

const readActive = async (name) => {
  const db = await openDb(name)
  const value = await new Promise((resolve, reject) => {
    const get = db.transaction('state', 'readonly').objectStore('state').get('active')
    get.onsuccess = () => resolve(get.result)
    get.onerror = () => reject(get.error)
  })
  db.close()
  return value
}

const writeActive = async (name, payload) => {
  const db = await openDb(name)
  await new Promise((resolve, reject) => {
    const tx = db.transaction('state', 'readwrite')
    tx.objectStore('state').put(payload, 'active')
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
  db.close()
}

const payload = await readActive(source)
if (!payload) throw new Error('來源是空的，先確認 user id')
await writeActive(target, payload) // 目標若有舊資料會被覆蓋：先自己 export JSON
// 舊 build 沒有 userId 概念；清掉 hint 與 marker，避免它再自動搬一次
localStorage.removeItem('cvbuilder.session-hint.v1')
localStorage.removeItem('cvbuilder.cv.schema')
console.log('已複製', payload.versions.length, '份；重新載入 /app 確認')
```

**回滾演練（合併前建議在 local 做一次）**：`npm run build` 起 preview → 登入建一份 → 在 DevTools 跑上面腳本 →
把 `dist/` 換成舊 build 或 `git stash` 回 master build → 確認舊 build 看得到剛才的草稿。

### 7.3 若只是暫停這個功能（不 revert）

沒有 feature flag；唯一安全的「暫停」是不要部署這個 build。已上線後資料救援只有 §7.2。

## 8. 給審查者的紅線檢查

- [x] 執行中換 store 資料或 `persistState` 目標：**沒有**。所有切換都 `location.replace('/app')`；boot scope 固定。
- [x] 由 email 或使用者輸入拼 DB 名：**沒有**。只有 `session.user.id` 或常數 `guest`，且 id 先過正則。
- [x] 讀不到 DB：**阻擋**（`storage.unavailable*`），不 seed、不 import Root、不寫入。
- [x] 遷移失敗：保留來源、以 `legacy` 開機、不寫 schema marker → 下次重試。
- [x] `dist/`、`.dev.vars`、`wrangler.toml`：未動。
- [x] 沒有新依賴。
- [x] 五語系同一個 commit，`i18n.spec` 綠。
- [ ] T3 的 `previous`、T2 的份數／用量、T4 的 Worker／D1：本輪完全沒碰。

## 9. 審查修正 F1–F8（2026-11-26 第二輪）

依 `.handoff/t1-review.md`。設計未改、T2/T3/T4 未碰、無新依賴、未部署、未跑 D1 migration、`dist/` 未 commit；
五語系與程式在同一批 commit。

| # | 改了什麼 | 證據 |
| --- | --- | --- |
| F1 | 五份 `login.asideList3` 改成「刪除帳號會一併刪掉這台裝置為該帳戶存的草稿；其他帳戶不受影響」（en/ja/ko/zh-TW/zh-CN 同義），與 `LoginPage` 的 `deleteAccount` 及同頁 `deleteConfirm` 一致。 | `tests/unit/i18n.spec.ts` 五語系 key／placeholder 比對通過；`login.deleteConfirm` 未改。 |
| F2 | `LegalPage.tsx` §4 與 `docs/legal/PRIVACY.md` 同步改寫：刪帳號「也刪這台瀏覽器為該帳戶存的草稿，同瀏覽器其他帳戶不受影響」。`LoginPage.deleteAccount`：伺服器刪除成功但本機 DB 刪不掉時，留在 `/login` 顯示 `login.deleteLocalRemoveFailed`（「帳號已刪除，但這台裝置的草稿未能移除，請到瀏覽器設定清除本站資料」），不再只 `console.warn`；成功才靜默轉址。 | 程式路徑人工核對；五語系新 key 由 i18n 測試守住。失敗分支沒有自動測試（見下）。 |
| F3 | `LocalDraftsClaim` 下載改成兩步：先逐份 `exportVersionJson`，進入 `confirmRemove` 階段（「檔案存好了嗎？」＋下載數），按「已存好，從瀏覽器移除」才 `clearScope`。錯誤拆成 `guest.exportFailed`（下載未完成／版本不存在，草稿仍在本機）與 `guest.removeFailed`（下載成功但移除失敗，草稿仍在本機）。`guest.exportBody` 五語系同步說明「確認後才刪」。 | 新增 e2e `guest drafts are removed only after the download is confirmed`：第一次點擊後 guest DB 仍在，確認後才消失；chromium + webkit 皆過。 |
| F4 | `adoptScopeIntoUser`：`readScopeState(to)` 非 `ok` 直接 `throw`，不再當成空目標；guest 整批不寫、來源不動，UI 顯示 `guest.moveFailed`。 | 新增 e2e `an unreadable account workspace refuses the move and keeps both copies`：預先放入 guest 與帳號各一份草稿，block 該帳號 DB 的 `open`，按「移入」後顯示錯誤，guest 與帳號 DB 都還在，且帳號 DB 讀回仍是自己的 `Account Draft`（未被 guest 覆蓋）。 |
| F5 | `LegalPage.tsx` §4 首句與 `PRIVACY.md` 同句：`Signing in is optional.` → `A free account is needed to open the editor. When you sign in, ...`，與 §1「需要免費登入」一致。 | 同 F2 的人工核對；頁面與 md 逐字同步。 |
| F6 | `tests/e2e/storage-failure.spec.ts` 補 `a database that opens but refuses writes shows Not saved`：只把 `IDBObjectStore.prototype.put` 改成 throw（DB 可開可讀），編輯姓名後等 450ms debounce，斷言 `.save-state[data-state="error"]` 可見且文字為 `Could not save`。design §1.4 的寫入失敗面回到覆蓋範圍。 | 該 test 在 chromium + webkit 皆通過。 |
| F7 | `storage.ts` 新增 `databaseExists()`：`readByName` 先用 `indexedDB.databases()` 判斷存在，不存在直接回 `{ok, null}`，不再 `open` 建空 DB；不支援 `databases()` 的瀏覽器才退回 open，讀到 null 時再把剛建的空殼 `deleteDatabase`（best effort）。`bootstrapStorage` 的 unscoped／dossier 讀取都走同一條。 | `user-storage-isolation` 的既有 migration 測試仍過；新 F3 測試順帶斷言首次載入後沒有 `cvbuilder.cv`／`dossier.cv` 空殼。回到 open 的退回路徑在兩個引擎都測不到（都支援 `databases()`），列為未驗證。 |
| F8 | `EditorAccessGate.tsx` 同帳號分支寫 hint 前先過 `isValidUserId`，畸形 id 直接 `blocked`，不再變成 guest 開機＋blocked 畫面。 | 型別與既有 gate 行為測試通過；此為純防呆，沒有獨立測試。 |

### 9.1 本輪驗證（2026-11-26 13:0x HKT）

| 指令 | 結果 |
| --- | --- |
| `npm run typecheck` | 0 error |
| `npm run typecheck:worker` | 0 error |
| `npm run build` | ✓ 11.26s（只有既有 >500 kB chunk 警告） |
| `npm test` | **249 passed / 3 skipped**（5.8m，chromium + webkit） |
| `tests/e2e/storage-failure.spec.ts` | 8 passed（4 情境 × 2 引擎，含 F4、F6 新測試） |
| `tests/e2e/user-storage-isolation.spec.ts` | 10 passed（5 情境 × 2 引擎，含 F3 新測試） |

F7 的改動讓「阻擋 IndexedDB」的既有 e2e 需要一起改：`blockIndexedDb()` 現在同時讓 `databases()` reject
（真實的 private mode／政策封鎖是整個 factory 不可用，不是只有 `open` 拋錯）；否則讀取會短路成「沒有這個 DB」而 seed。

### 9.2 仍然測不到的部分

- F2 的「伺服器已刪帳號、本機刪除失敗」畫面：沒有 e2e 模擬 `deleteDatabase` 失敗（需要 onblocked／刪除拒絕），目前只有程式路徑與字串核對。
- F7 的 `indexedDB.databases()` 不支援時的退回路徑（open 後刪空殼）：chromium／webkit 都支援 `databases()`，只能靠閱讀程式與型別保證。
- F3 的「瀏覽器擋下第二個下載」本身無法從 Playwright 穩定重現；測試證明的是「確認前不刪」這個結構性保證，不是瀏覽器擋下載的行為。
- F8 的畸形 user id 分支：`resolveBootScope` 會先擋，實務上到不了，沒有測試。
