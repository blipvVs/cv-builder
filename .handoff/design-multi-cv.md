# 多份 CV × 帳號綁定：設計、拆解與審查

狀態：完成 2026-11-26 11:38

> 對象：@程式開發（實作）、@測試上線（驗證）、@產品上市（文案 key）。
> 依據：`.handoff/plan-multi-cv.md`（Chief 已查證的現況）。
> 本檔只做設計；**沒有改任何 source**，沒有新依賴、沒有部署、沒有碰正式 D1。
> 實作細節寫回 `.handoff/t<N>-*.md`，聊天只貼路徑。

---

## 0. 決策總表（先看這張）

| # | 題目 | 決策 | 一句理由 |
| --- | --- | --- | --- |
| D1 | T1 開機流程 | **選 (a)**：hint 加 userId，登入／登出／換帳號一律**整頁 reload**；不做執行中換 namespace | store 是 module singleton，執行中換資料等於把 A 的內容寫進 B 的 DB；reload 是唯一可證明的邊界 |
| D2 | namespace 命名 | `cvbuilder.cv.u.<userId>`（每個使用者一個 **IndexedDB database**）／`cvbuilder.cv.guest` | 一個 DB 一次 `deleteDatabase` 就能清乾淨；加 `u.` 前綴避免 userId 恰為 `guest` 撞名 |
| D3 | 舊資料歸屬 | 開機時只有 hint 的 userId 能自動認領；**沒有 userId 一律進 guest**，再由「認領對話框」明確選 | 舊 build 的資料沒有主人，自動塞給「現在登入的人」在共用電腦上就是洩漏 |
| D4 | 舊資料遷移失敗 | 目標 DB 寫入＋**讀回比對**成功才刪來源；失敗保留來源並以來源開機（backend=`legacy`），下次開機重試 | 寧可留兩份，不可刪到只剩半份 |
| D5 | 讀不到自己的 DB | **不 seed、不覆寫**：顯示「無法開啟本機儲存，重試」阻擋畫面 | 空白 seed 一旦被自動存檔，就蓋掉真的資料 |
| D6 | hint 有 email 沒 userId（離線） | 不准進編輯器，顯示登入牆＋「連線一次以記住這台裝置」 | 只有 email 無法對應到任何 namespace，任何「猜」都可能開到別人的 DB |
| D7 | T3 快照位置 | 放在 `ResumeVersion.previous`（**不**另開 map） | 生命週期跟著版本走；刪版本就一起消失；與整包 `put` 同一次寫入，不會半套 |
| D8 | T3 與 zundo | 快照不進 temporal `partialize`；覆蓋／還原後 `clearHistory()` | undo 只活在這個 tab 的記憶體，快照要跨 reload；兩者不能互相穿越 |
| D9 | T4 主鍵 | `PRIMARY KEY (user_id, id)`（**修正**計畫書的 `id` 單欄） | 每家都有一份 `legacy`，單欄 PK 會讓第二個使用者遷移失敗；複合 PK 讓跨帳號在結構上不可能 |
| D10 | T4 舊列刪除 | 遷移成功只寫 `migrated_at`，**這一版不刪 `cv_backups`**（偏離計畫書，見 §4.4） | 讓 Worker rollback 不會讓所有人的備份「消失」；純密文重複一份、無新增暴露 |
| D11 | T4 上限狀態碼 | 份數 10 份 → **409** `document_limit`；單份 1.2M／合計 8M → **413** | 413 是「太大」，10 份不是大小問題；前端只需照 `code` 顯示文案 |
| D12 | T2 用量顯示 | 標明是「這個網站在瀏覽器的用量」，不是 CV 大小；拿不到就整行不顯示 | `storageEstimate()` 是 origin 級（含字型快取），寫成「你的 CV 用了 3 MB」就是不實 |

---

## 1. T1 本機 per-user 分區

### 1.1 為什麼是 (a)，不是 (b)

`src/main.tsx` 目前是 `bootstrapStorage()` → 才 `import('@/Root')`，而 `useResumeStore` 在 module 載入時同步 hydrate。這代表：

1. **開機必然早於「知道登入的是誰」**。要嘛開機前先有一個可信的提示（= hint 放 userId），要嘛先開一個暫存 namespace 再切。
2. (b)「先 guest 再切換」在**離線**時會卡死：session 永遠不會確認，使用者被留在 guest，看不到自己的 CV，也無法切回去。T1 的驗收明文要求「離線重載仍能開自己的」。
3. (b) 在「已登入的老使用者」每次開機都會先短暫載入 guest，`App.tsx` 的 mount `saveSnapshotQuietly()`（`src/App.tsx:56`）會把 guest/seed 寫進 DB，再切換時就得處理「guest 有一份假的 seed」這種噪音。
4. (a) 的代價只有登入後一次 reload；登入本來就是 OAuth 整頁跳轉，使用者無感。登出後 reload 也是預期行為。
5. **執行中換 namespace 一律禁止**：`persistState` 的寫入目標是 module 級變數，還有 450ms debounce 與 `pagehide` 寫入；換目標的瞬間無法保證「舊資料寫舊 DB、新資料寫新 DB」。所有切換都走 `location.replace('/app')`。

### 1.2 新模組與名詞

新增 `src/lib/storageScope.ts`（純函式、無 store、無 React，可單元測試）：

```ts
export const GUEST_NAMESPACE = 'guest'
export const NAMESPACE_SCHEMA_KEY = 'cvbuilder.cv.schema' // localStorage，值 '2'
export const NAMESPACE_SCHEMA_VERSION = 2

export type StorageScope = { kind: 'guest' } | { kind: 'user'; userId: string }

/** better-auth 的 id 是英數；不合法就退回 guest，絕不拼進 DB 名。 */
export function isValidUserId(value: unknown): value is string // /^[A-Za-z0-9_-]{1,64}$/

export function databaseNameForScope(scope: StorageScope): string
// guest → 'cvbuilder.cv.guest'
// user  → `cvbuilder.cv.u.${userId}`

export function resolveBootScope(rawHint: string | null): {
  scope: StorageScope
  hintState: 'none' | 'legacy-email-only' | 'complete'
}

export function readSchemaMarker(): number   // 沒有 = 0
export function markSchemaCurrent(): void    // localStorage.setItem(..., '2')
```

`src/lib/accessGate.ts` 的 `SessionHint` 改為 `{ email: string; userId?: string; confirmedAt: number }`：

- `parseSessionHint`：`userId` 可缺（舊 hint），有值就必須通過 `isValidUserId`，否則視為「只有 email」。
- 新增 `isOfflineOpenable(hint)`：`Boolean(hint?.userId)`。
- 新增 `writeSessionHint(hint): boolean`（寫成功回 true；private mode 回 false）。**呼叫端只有寫成功才准 reload**，否則會無限重載。

`src/lib/storage.ts` 的改動（不新增檔案，維持它是唯一碰 IndexedDB 的地方）：

```ts
export interface StoredState {
  version: 1
  versions: ResumeVersion[]
  activeVersionId: string
  /** 由舊的無 namespace 資料搬過來時標記，供認領流程判斷。 */
  origin?: 'unscoped-migration'
  migratedAt?: number
}

export type BootResult =
  | {
      status: 'ready'
      scope: StorageScope
      backend: 'indexeddb' | 'legacy' | 'seed'
      migratedFrom?: 'unscoped-db' | 'dossier-db' | 'localStorage'
    }
  | { status: 'unavailable'; scope: StorageScope }

export async function bootstrapStorage(scope: StorageScope): Promise<BootResult>
export function getBootScope(): StorageScope
export function deleteScopeDatabase(scope: StorageScope): Promise<void>
export function scopeHasData(scope: StorageScope): Promise<boolean>
```

內部把 `readDatabase` 改成能分辨「空」與「打不開」：

```ts
type ReadResult = { status: 'ok'; state: StoredState | null } | { status: 'unavailable' }
```

`openDatabase` 逾時／`onerror`／`onblocked` → `unavailable`。

### 1.3 開機流程（逐步）

`src/main.tsx`：

```ts
const { scope, hintState } = resolveBootScope(readRawHint())
const boot = await bootstrapStorage(scope)
if (boot.status === 'unavailable') {
  renderStorageUnavailable()   // 不 import('@/Root')，store 不會 hydrate，不會自動存檔
  return
}
const { Root } = await import('@/Root')
```

- `renderStorageUnavailable()` 只有一個按鈕「重試」→ `location.reload()`，加一句「先不要關掉這個分頁；你的資料還在這台裝置」。文案 key：`storage.unavailableTitle` / `storage.unavailableBody` / `storage.unavailableRetry`。
- **guest scope 的 `unavailable` 也一樣阻擋**（不是 fallback 到 seed）：guest 可能正是剛從舊 DB 搬過來、準備認領的那一份，seed 寫下去就毀了。
- 成功時 `markSchemaCurrent()`。

`bootstrapStorage(scope)`：

```
1. 目標 = databaseNameForScope(scope)
2. read(目標)
   - ok + 有資料 → preloaded = 資料，backend = 'indexeddb'，結束（不掃舊來源）
   - unavailable → { status:'unavailable' }
   - ok + 空 → 進 3
3. 若 readSchemaMarker() >= 2 → 不自動搬（見 §7 R6 舊 JS 復活舊 DB），preloaded = null，backend='seed'
4. 依序找來源：DB 'cvbuilder.cv'（無 namespace）→ DB 'dossier.cv' → localStorage 'cvbuilder.cv.v1' / 'dossier.cv.v1'
   找到第一個 isStoredState() 通過的：
     a. 目標 scope 是 user 且 payload 只有 seed（versions 的 id 集合 ⊆ {ver_frontend, ver_fullstack} 且沒有任何 sourceFileName/importedAt）→ 不搬，seed
     b. 寫入目標（單一 transaction）→ 讀回 → JSON.stringify 比對
     c. 相同 → 刪來源（deleteDatabase / removeItem），preloaded = payload，backend='indexeddb'，origin='unscoped-migration'
     d. 寫入或讀回失敗 → 保留來源；preloaded = payload，backend='legacy'（本次仍可讀寫，寫入會重試目標）
5. 沒有來源 → preloaded = null，backend='seed'
```

**刪除來源的順序**：先確認目標寫入成功並讀回相等，才刪來源；刪除本身失敗只記 log，不影響開機（目標已可信）。

**重點**：舊 localStorage 的 JSON 若超過 Safari 配額或壞掉，`readLegacyPayload` 已回 null（現行程式已如此），維持不變。

### 1.4 失敗保留的具體語意

| 情況 | 行為 | 使用者看到 |
| --- | --- | --- |
| 目標 DB 打不開（`onblocked`、private mode、配額） | `unavailable`，不 hydrate、不寫入 | 阻擋畫面＋重試 |
| 目標可讀但寫入失敗（配額滿） | 以來源開機，`backend='legacy'`；`saveSnapshot()` 失敗 → 既有 `saveState='error'` 徽章 | 既有「Not saved」 |
| 寫入成功、讀回不相等 | 視同失敗，保留來源 | 同上 |
| 寫入成功、刪來源失敗 | 正常開機；兩份並存 | 無感 |

### 1.5 guest 草稿認領流程（明確三選一）

**時機**：session 已由伺服器確認是 X，但開機 scope 是 guest，而且 guest 的 preload 有「非 seed」內容（有 `sourceFileName`／`importedAt`，或 `origin === 'unscoped-migration'`）。

**行為**：`EditorAccessGate` 在 `isPending` 結束後**先不 render children**，改 render 新的 `<LocalDraftsClaim />`（`src/components/app/LocalDraftsClaim.tsx`）。

- 對話框**不可** Esc／點背景關閉（`Dialog` 傳 `onOpenChange` 忽略 false），焦點預設在第一個按鈕。
- 三個選項（文案由 @產品上市 給，key 統一 `claim.*`）：
  1. **帶進這個帳號**（預設）：`adoptScopeIntoUser({ from: guest, to: userId })` → 寫 hint → `location.replace('/app')`。
  2. **留在這台裝置**：什麼都不搬，只寫 hint → reload。guest 資料留在 `cvbuilder.cv.guest`，下次再遇到同一個 guest（例如登出）才會再被看到；不刪。
  3. **丟棄**：`deleteScopeDatabase(guest)` → 寫 hint → reload。要二次確認（`confirm` 或對話框第二段），因為不可復原。
- **合併規則**（選 1 且 X 的 namespace 已有資料時）：以版本為單位 append，不覆蓋——
  - `id` 撞號 → 重新產生 `uid('ver')`；
  - `name` 撞名 → 後綴 ` (2)`、` (3)`（重用 T2 的同一個 `uniqueVersionName()`）；
  - `activeVersionId` 以「使用者目前那份」為準，不要指到搬進來的版本；
  - 全程在同一個 IndexedDB transaction 完成，失敗就整批不變（回報「搬不過去，資料還在」）。
- 認領過程中 **App 沒有 mount**，所以不會有 autosave 把 guest 內容再寫一次。
- 實作放在 `src/lib/storageMigration.ts`（新檔）：`adoptScopeIntoUser()`、`guestHasClaimableDrafts()`，IndexedDB 操作集中在此，`storage.ts` 只負責開機。

### 1.6 登入 / 登出 / 換帳號 / 刪帳號

**`EditorAccessGate` 的新判斷順序**（`src/components/app/EditorAccessGate.tsx`）：

```ts
const bootScope = getBootScope()
const bootUserId = bootScope.kind === 'user' ? bootScope.userId : null

if (isPending) return <EditorBootScreen />

if (session?.user) {
  if (session.user.id !== bootUserId) {
    // 帳號不同（剛登入、或另一個 tab 換了帳號）
    const ok = writeSessionHint({ email, userId: session.user.id, confirmedAt: Date.now() })
    if (!ok) return <StorageBlockedNotice />          // 不 reload，避免無限循環
    if (bootScope.kind === 'guest' && guestHasClaimableDrafts) return <LocalDraftsClaim ... />
    guardAgainstReloadLoop(session.user.id)            // sessionStorage，5 秒內同 id 第二次 → 錯誤畫面
    location.replace('/app')
    return <EditorBootScreen />
  }
  return <>{children}</>                              // 唯一會 mount App 的分支
}

// 沒有 session
if (offline && isOfflineOpenable(hint)) return <>{children}</>

if (!isPending && online) {
  removeSessionHint()
  if (bootScope.kind === 'user') {
    // 清掉記憶體裡的前一個人的資料，回 guest scope
    location.replace('/app')
    return <EditorBootScreen />
  }
  return <SignInWall offline={false} />
}

return <SignInWall offline={!online} />               // 離線且 hint 不可用（含只有 email 的舊 hint）
```

- 既有「伺服器說沒 session 就刪 hint」的 effect 保留，但**加上「寫 hint 一定要帶 userId」**。
- `accessState()` 的 `hasHint` 參數改傳 `isOfflineOpenable(hint)`；函式本身不改簽名，既有 `tests/unit/access-gate.spec.ts` 只需加案例。
- 舊 `?next=` 行為不變。

**登入**：`SignInWall` 不改。OAuth 回到 `/app` 時開機 scope 是 guest（登入前沒有 hint），session 一確認就走上面的「帳號不同」分支 → 寫 hint → 一次 reload → 第二次開機就是 X 的 namespace。

**登出**（`src/pages/LoginPage.tsx:122` `signOut`）：

1. `await authClient.signOut()`。
2. 若使用者勾了「同時從這台裝置移除我的 CV」：
   - `await deleteScopeDatabase({ kind: 'user', userId })`
   - 失敗（有其他 tab 開著 → `onblocked`）→ 顯示「已登出。本機副本刪不掉，請關閉其他分頁後再試一次」，**不要**假裝成功；資料保留。
3. `removeSessionHint()`。
4. `location.replace('/app')`。

- 勾選框預設**不勾**；文案要寫清楚「只影響這台裝置的瀏覽器，雲端備份不會被刪」。
- 刪除的是整個 `cvbuilder.cv.u.<id>` DB，T3 的 `previous` 快照也在裡面，一起消失（正確）。
- **不要**動 `cvbuilder.ui.v1`（語言、主題）與 `cvbuilder.session-hint.v1` 以外的 key。

**刪帳號**（`LoginPage.tsx:138` `deleteAccount`）：伺服器成功後同樣 `deleteScopeDatabase`。這是產品行為，列入 §8 待確認（預設：刪）。理由：帳號刪了但本機還留著同一人的完整 CV，和隱私頁的敘述不一致。

**同瀏覽器兩個 tab、兩個帳號**（cookie 是 per-origin 共用）：

- tab 2 登入 B 會蓋掉 cookie，並把 `cvbuilder.session-hint.v1` 寫成 B → tab 1 收到 `storage` 事件。
- 在 gate 加監聽：`storage`（key = hint key）＋ `visibilitychange`（回到前景）時，若 `hint.userId !== bootUserId` → 立刻停止 render children（顯示「帳號已切換，重新載入」）並 reload。
- 殘留缺口：背景 tab 在被切回前景前仍顯示 A 的畫面（記憶體裡的 A 資料）。這是可接受的極小窗口，寫進風險表（R3），不假裝已解決。

### 1.7 `useResumeStore` 要改什麼（很少）

- `hydrate()`（`useResumeStore.ts:111`）：**不改邏輯**。`versions.map((v) => ({...v, ...}))` 已經會保留 `previous` 這種未知欄位；T3 上線後舊 build 的 `hydrate` 也同樣忽略它，所以兩個方向都相容。
- 唯一要加的是「寫入目標不可變」的不變式：`persistState` 的目標在 module 載入時固定；在 `saveSnapshot()` 前比對 `getBootScope()`，不一致就丟錯（開發期防呆，正式站不該發生）。
- `saveSnapshot()`（`:660`）：T3 會在這裡插入 `pruneExpiredSnapshots`（見 §2.4）。
- store 對 namespace 一無所知——這是刻意的，避免有人日後又在執行中換資料。

### 1.8 離線退化（hint 只有 email、沒有 userId）

| 情境 | 結果 |
| --- | --- |
| 離線，hint = `{email}`（升級前寫的） | `resolveBootScope` → guest；`isOfflineOpenable` = false → **登入牆＋離線提示**，不 mount 編輯器 |
| 離線，hint = `{email, userId}` | 開該 userId 的 DB；**絕不**用 email 推導任何 DB 名 |
| 線上，hint 只有 email | session 一確認就覆寫成含 userId 的新 hint → reload → 正確 namespace |
| 線上，沒有 session，hint 只有 email | 刪 hint（既有邏輯）→ 牆 |
| 完全沒有 hint、離線 | 牆（既有行為） |
| `localStorage` 被封鎖（private mode） | 無法寫 hint → 顯示「這個瀏覽器不允許記住登入狀態」；不 reload、不進編輯器。**不可**退化成「開 guest 讓他編輯」，那會製造一份沒人認領的副本 |

**保證**：DB 名只由 `session.user.id`（或常數 `guest`）產生；email 從頭到尾不參與路徑。因此「離線開到別人的資料」在設計上不可能，只剩「開到自己的 guest 區」與「開不到」兩種結果。

### 1.9 T1 檔案清單

| 檔案 | 動作 |
| --- | --- |
| `src/lib/storageScope.ts` | 新增：scope 型別、DB 名、hint→scope、schema marker |
| `src/lib/storageMigration.ts` | 新增：舊資料搬遷、guest→user 認領、刪 scope DB |
| `src/lib/storage.ts` | 改：`bootstrapStorage(scope)`、`ReadResult`、`BootResult`、`StoredState.origin`、`deleteScopeDatabase` |
| `src/lib/accessGate.ts` | 改：`SessionHint.userId?`、`isOfflineOpenable`、`writeSessionHint` |
| `src/main.tsx` | 改：先算 scope、`unavailable` 阻擋畫面、不 import Root |
| `src/components/app/EditorAccessGate.tsx` | 改：帳號不符 → 寫 hint + reload、認領對話框、storage/visibility 監聽、reload 迴圈防護 |
| `src/components/app/LocalDraftsClaim.tsx` | 新增：三選一對話框 |
| `src/pages/LoginPage.tsx` | 改：登出勾選「從此裝置移除」、刪帳號清本機 |
| `src/store/useResumeStore.ts` | 改：寫入目標不變式（不碰 hydrate 語意） |
| `src/i18n/locales/{en,ja,ko,zh-TW,zh-CN}.ts` | 加 key（與 @產品上市 對齊，五份同一個 commit） |
| `tests/unit/storage-scope.spec.ts` | 新增 |
| `tests/unit/access-gate.spec.ts` | 加：legacy hint、`isOfflineOpenable` |
| `tests/e2e/user-storage-isolation.spec.ts` | 新增（見 §6） |

### 1.10 done_when（T1）

1. 同一 page、session 從 A 換成 B（mock `/api/auth/get-session`）→ reload 後看不到 A 任何版本；換回 A → A 的版本原樣、B 的不見。
2. hint 只有 email + `context.setOffline(true)` → 牆，且 `page.evaluate` 列出 IndexedDB 只有 `cvbuilder.cv.guest`（或空的），沒有 A 的 DB 被打開。
3. 事先寫入無 namespace 的 `cvbuilder.cv` → 首次登入 A 後看得到內容、舊 DB 被刪、`cvbuilder.cv.u.<A>` 存在。
4. 登出勾「移除」→ `indexedDB.databases()` 不再有 `cvbuilder.cv.u.<A>`；再登入 A 是空的（但雲端備份仍在，可在 T4 還原）。
5. 五語系無缺 key（`tests/unit/i18n.spec.ts`）；`npm run typecheck`、`npm run build`、`npm run typecheck:worker` 全綠。

### 1.11 回滾（T1）

- 程式回滾：`git revert` 該 merge commit 即可（沒有 schema）。
- **資料面不是無痛**：已經寫在 `cvbuilder.cv.u.<id>` 的資料，舊 build（只讀 `cvbuilder.cv`）看不到。回滾時必須同時執行救援腳本（放 `.handoff/t1-rollback.md`）：在瀏覽器 console 把 `cvbuilder.cv.u.<id>` 的 `state/active` 複製回 `cvbuilder.cv`，並保留原 DB。
- 因此：**上線後優先前向修正，不輕易回滾**；回滾演練在 T1 合併前先在 local 做一次。

---

## 2. T3 覆蓋安全（上一版快照）

### 2.1 資料結構：`ResumeVersion.previous`（不另開 map）

```ts
// src/types/resume.ts
export interface VersionSnapshot {
  data: ResumeData
  theme: ThemeConfig
  name: string
  /** 這份內容最後還是「現行版」的時間（= 被覆蓋前的 updatedAt）。 */
  savedAt: number
  reason: 'import-overwrite' | 'restore'
  sourceFileName?: string
  sourceType?: ImportSource
}

export interface ResumeVersion {
  /* …既有欄位… */
  previous?: VersionSnapshot
}
```

為什麼不另開 map：

- 生命週期：刪版本必須同時刪快照；`deleteVersion` 少寫一行就是孤兒資料。
- 原子性：`saveSnapshot()` 是整包 `put`；放進版本裡＝一次交易寫完，不會出現「新內容寫了、快照沒寫」。
- 匯出不會夾帶：`exportActiveResumeJson()`（`src/lib/backup.ts`）與 `BackupDocument`（`src/lib/backup-client.ts`）都只挑 `data/theme/name`，**不會**把 `previous` 帶出去。T3 實作時要加一條註解與測試釘住這件事（避免日後有人改成 spread 整個 version）。

### 2.2 覆蓋時的寫入（`importResume` 的 `replaceVersionId` 分支）

```ts
const live = replaceId === current.activeVersionId
const liveData = live ? current.data : existing.data       // 關鍵：不能用 versions[] 裡可能過期的副本
const liveTheme = live ? current.theme : existing.theme

const next: ResumeVersion = {
  ...existing,
  updatedAt: now,
  data: structuredClone(data),
  theme: { ...(theme ?? existing.theme) },
  sourceFileName: options?.sourceFileName ?? existing.sourceFileName,
  sourceType: options?.sourceType ?? existing.sourceType ?? 'manual',
  importedAt: now,
  previous: {
    data: structuredClone(liveData),
    theme: { ...liveTheme },
    name: existing.name,
    savedAt: existing.updatedAt,
    reason: 'import-overwrite',
    sourceFileName: existing.sourceFileName,
    sourceType: existing.sourceType,
  },
}
```

- **一定要用 live 的 `state.data`**：使用者可能剛改過還沒 commit 到 `versions[]`，用 `existing.data` 會備份到更舊的內容。這是這個功能最容易寫錯的一行。
- 只有一份 `previous`：再覆蓋一次就蓋掉上一個快照（符合計畫書的「單一份」）。

### 2.3 還原＝交換（`restoreSnapshot(versionId)`）

```ts
const target = versions.find(v => v.id === versionId)
if (!target?.previous) return false
const currentLive = versionId === activeVersionId ? state.data : target.data
const currentTheme = versionId === activeVersionId ? state.theme : target.theme
const restored: ResumeVersion = {
  ...target,
  updatedAt: Date.now(),
  data: structuredClone(target.previous.data),
  theme: { ...target.previous.theme },
  name: target.previous.name,
  sourceFileName: target.previous.sourceFileName,
  sourceType: target.previous.sourceType,
  previous: {
    data: structuredClone(currentLive),
    theme: { ...currentTheme },
    name: target.name,
    savedAt: Date.now(),
    reason: 'restore',
  },
}
```

- 這就是「再按一次可回新」的原因：還原把當前內容寫成新的 `previous`。
- 還原後**立刻 `saveSnapshot()`**（不是只等 debounce），否則 crash 就回到舊狀態。
- 還原要 `clearHistory()`：不能讓 undo 走回「還原前的內容」，那會和快照的語意打架（見 §2.5）。
- `duplicateVersion` **不複製** `previous`（複本是新版本，不該帶著別人的上一版）。
- `deleteVersion` 不需改：快照在版本物件裡，跟著消失。

### 2.4 30 天清理

新增 `src/lib/versionSnapshots.ts`（純函式）：

```ts
export const SNAPSHOT_TTL_MS = 30 * 24 * 60 * 60 * 1000

export function pruneExpiredSnapshots(state: StoredState, now: number): {
  state: StoredState
  pruned: number
}
```

- 條件：`now - previous.savedAt > SNAPSHOT_TTL_MS` → 移除 `previous`（**只**移除這個欄位，版本與現行資料不動）。
- 時機：
  1. `bootstrapStorage()` 讀到資料後（開機就清，畫面直接是乾淨的）；
  2. `saveSnapshot()` 產 payload 前（長時間開著的 tab 也會清）。
- 不跑 timer、不排程：這個站是 local-first，沒有背景工作的理由；UI 只在下次 render 才會發現「還原上一版」不見了。
- `savedAt` 用「內容還是現行版的時間」，不用「快照建立的時間」——兩者在覆蓋時相同，還原時 `savedAt = now`，語意一致。

### 2.5 與 zundo 的關係（明講）

- temporal 的 `partialize` 只有 `data` 與 `theme`（`useResumeStore.ts:636`）。`previous` 在 `versions` 裡，**undo/redo 永遠碰不到它**：不會被 undo 還原、也不會被 undo 清掉。
- 反向也不行：快照不會出現在 undo stack。使用者在覆蓋後按 Cmd+Z 只會走到「覆蓋前的那次編輯」（而且 `importResume` 已經 `clearHistory()`，實際上是空的），唯一的回頭路是「還原上一版」。這是刻意的：undo 是秒級的，快照是 30 天的。
- 還原時 `clearHistory()`，避免 undo 把文件拉回「還沒還原」的狀態、而 `previous` 已經交換過，兩者不一致。
- 測試要釘住：「覆蓋 → 還原 → undo」不會把內容變回覆蓋前的新內容。

### 2.6 UI

`src/components/editor/VersionManagerDialog.tsx`：

- 版本列若有 `previous` 且未過期：多一顆 `<button>`「還原上一版」（`aria-label` 含版本名，`title` 顯示 `savedAt` 的相對時間）；按了先開一個確認對話框（現有 `Dialog` 模式），說明「目前內容會變成新的上一版，仍可再換回來」。
- 過期的不顯示（不顯示「已過期」這種噪音）。
- 載入中不阻塞：`restoreSnapshot` 是同步 state 更新＋非同步存檔；存檔失敗沿用既有 `saveState='error'` 徽章，不要用 toast 假裝成功。

`src/components/editor/ImportDialog.tsx`：

- `performImport(conflict.id)` 成功後，toast 改成「已用 {file} 覆蓋 {name}；上一版保留 30 天，可在 Drafts & resumes 還原」（key：`import.replacedWithSnapshot`）。存檔失敗時仍是 danger 版本。
- 若 `saveSnapshot()` 失敗，快照只存在記憶體 → 文案不能承諾 30 天。所以失敗時用 `import.replacedUnsaved`（既有 `import.importedUnsaved` 的兄弟）。

### 2.7 檔案清單與 done_when（T3）

| 檔案 | 動作 |
| --- | --- |
| `src/types/resume.ts` | `VersionSnapshot`、`ResumeVersion.previous?` |
| `src/lib/versionSnapshots.ts` | 新增：`pruneExpiredSnapshots`、`snapshotFromVersion`（純） |
| `src/store/useResumeStore.ts` | `importResume` 覆蓋分支、`restoreSnapshot`、`duplicateVersion` 不複製、`saveSnapshot` 清理 |
| `src/lib/storage.ts` | 開機時呼叫 prune（或由 `storage` import `versionSnapshots`） |
| `src/components/editor/VersionManagerDialog.tsx` | 還原按鈕＋確認 |
| `src/components/editor/ImportDialog.tsx` | toast 文案與失敗分支 |
| `src/i18n/locales/*.ts` | `versions.restorePrevious*`、`import.replacedWithSnapshot` 等 ×5 |
| `tests/unit/version-snapshots.spec.ts` | 新增（29/30/31 天邊界、active/inactive、swap） |
| `tests/e2e/import-overwrite-snapshot.spec.ts` | 新增 |

done_when：

1. 同名 PDF 覆蓋 → 內容變新、toast 說明 30 天、reload 後「還原上一版」還在。
2. 按還原 → 回到舊內容；再按 → 回到新內容（來回兩次都對）。
3. 把 `savedAt` 改成 31 天前 → reload（或存檔）後按鈕消失、開檔不受影響、版本資料完整。
4. `exportActiveResumeJson()` 與雲端備份的 JSON **不含** `previous`。
5. 覆蓋後 undo 不會出現覆蓋前的內容（`clearHistory` 生效）。

回滾：`git revert` 即可。舊 build 會忽略 `previous`（spread 保留但沒人讀），不會壞；已存的快照留在 DB，下次升版仍可用。

---

## 3. T2 多份 CV 體驗（在 T3 之後，因為同樣改 `ImportDialog`）

### 3.1 軟上限

新增 `src/lib/versionLimits.ts`（純）：

```ts
export const VERSION_WARN_AT = 25
export const VERSION_SOFT_CAP = 30
export type VersionCapacity = 'ok' | 'near' | 'full'
export function versionCapacity(count: number): VersionCapacity
export function canAddVersion(count: number): boolean   // count < 30
export function uniqueVersionName(base: string, taken: string[]): string // Foo → Foo (2) → Foo (3)
```

- 擋的地方：`createVersion`（blank/sample/duplicate 全部）、`duplicateVersion`、`saveImportDraft`、ImportDialog 的「保留兩份」。
- **不擋**：`importResume({ replaceVersionId })`（覆蓋不增加份數）、`renameVersion`、`restoreSnapshot`。
- 實作方式：store 的 `createVersion` / `duplicateVersion` / `saveImportDraft` 改成回傳 `boolean`（既有呼叫端忽略回傳值也不壞），UI 先檢查再呼叫，store 再擋一次當後盾。**不要**在 store 裡靜默 return——呼叫端會以為成功。
- `saveImportDraft` 在上限時要回 `null`，`ImportDialog.handleFile` 就不能進入「已存草稿」狀態，改顯示「已達 30 份，請先刪除或匯出 JSON 再匯入」＋（若同時有衝突）「覆蓋既有版本」仍可按。

### 3.2 用量顯示

- 新增 `formatStorageUsage()`（純，`src/lib/versionLimits.ts` 或 `src/lib/format.ts`），輸入 `storageEstimate()` 結果。
- 顯示位置：`VersionManagerDialog` 標題下方一行；`ImportDialog` 的 recent 區塊可省略（避免兩個地方各寫一次）。
- 文案必須是「This site is using 3.4 MB of browser storage (about 12 GB available)」這種**origin 級**說法，不能寫成 CV 大小。
- `storageEstimate()` 回 null 或 `quota === 0` → 整行不顯示（不是顯示 0）。
- 重新量的時機：對話框開啟時、刪除版本後、匯入成功後。不要每秒輪詢。

### 3.3 同名上傳三選一

- `ImportDialog` 的衝突 footer 從兩顆變三顆：`Discard`（ghost）／`Keep both`（secondary，新）／`Replace {name}`（danger）。
- `Keep both` → `importResume(...)` 不帶 `replaceVersionId`，名稱由 `uniqueVersionName(importedName(), versions.map(v => v.name))` 產生，`sourceFileName` 仍是原檔名（兩份都記得住來源）。
- 到達上限時 `Keep both` disabled，`aria-describedby` 指向說明文字（不要只靠顏色）。
- 第一次上傳（無衝突）自動存草稿的行為不變。

### 3.4 版本列資訊

現有列已經有來源 badge、檔名、sections/entries 數（`VersionManagerDialog.tsx:199-225`）。補：

- 標題列顯示「N 份」與 `near`／`full` 提示（`role="status"`，不要 `alert`）。
- 沒有 `sourceType` 的版本顯示「Created here」（`sourceType` 目前 seed 版本沒有值）。
- **不要**在列表上顯示每份的大小（要逐份序列化才知道，成本高且不準）；只有總用量。

### 3.5 檔案清單與 done_when（T2）

| 檔案 | 動作 |
| --- | --- |
| `src/lib/versionLimits.ts` | 新增：常數、`versionCapacity`、`uniqueVersionName`、`formatStorageUsage` |
| `src/store/useResumeStore.ts` | `createVersion`/`duplicateVersion`/`saveImportDraft` 回傳 boolean、上限擋 |
| `src/components/editor/ImportDialog.tsx` | 三選一、上限 disabled＋說明 |
| `src/components/editor/VersionManagerDialog.tsx` | 份數、用量列、`near`/`full` 提示 |
| `src/i18n/locales/*.ts` | `versions.capacity*`、`versions.storageUsage`、`import.keepBoth` ×5 |
| `tests/unit/version-limits.spec.ts` | 新增 |
| `tests/e2e/multi-cv-ui.spec.ts` | 新增 |

done_when：

1. 同名上傳三選一都可用；`Keep both` 產生 `(2)`、再來 `(3)`。
2. 30 份時「新增／複製／保留兩份」都被擋且有可執行說明；覆蓋仍可用。
3. 25 份出現提示、30 份轉為擋下的文案。
4. 用量列在 `estimate()` 回 null 時完全不出現；Chromium 與 WebKit 都不破版（390px 與 1440px 各看一次）。
5. 五語系無缺 key。

回滾：`git revert`，無資料格式變更。

---

## 4. T4 雲端多份（最後，動 D1）

### 4.1 Schema：`migrations/0002_cv_documents.sql`

```sql
-- 每人多份加密備份。複合主鍵 (user_id, id)：每個帳號都能有自己的 'legacy'，
-- 而且任何查詢都必須帶 user_id，跨帳號在結構上就不可能。
ALTER TABLE cv_backups ADD COLUMN migrated_at INTEGER;

CREATE TABLE IF NOT EXISTS cv_documents (
  user_id    TEXT    NOT NULL,
  id         TEXT    NOT NULL,
  ciphertext TEXT    NOT NULL,
  iv         TEXT    NOT NULL,
  salt       TEXT    NOT NULL,
  name       TEXT,
  version    INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS cv_documents_user_updated
  ON cv_documents (user_id, updated_at DESC);
```

- **修正計畫書的 `id TEXT PRIMARY KEY`**：`legacy` 是全站共用字串，單欄 PK 會讓第二個使用者遷移時撞鍵。複合 PK 同時解掉「A 的 id 被 B 讀到」。
- `ALTER TABLE ADD COLUMN` 在 SQLite 沒有 `IF NOT EXISTS`；wrangler 的 migration 有 `d1_migrations` 追蹤，只會跑一次。
- **不要**在 `ensureAppTables()` 建 `cv_documents`（避免出現第二個建表來源；看板已列過這個風險）。表不存在時，新端點回 503，舊端點照舊（見 §4.3）。
- `migrations/0001` 不動。

### 4.2 API 契約

所有 `/api/cv/*`：`sessionFor(request)` 無使用者 → **401**；`Cache-Control: no-store`（既有 `json()` 已設）；回應一律 `withCors`。
路由順序很重要：先判 `/api/cv/list`，再判 `/api/cv/:id/download`，最後 `/api/cv/:id`；`id` 用 `/^[A-Za-z0-9_-]{1,64}$/` 驗證，不合法 → 404（不要 400 洩漏格式）。
`OPTIONS` 的 `Access-Control-Allow-Methods` 補上 `PUT, DELETE`。

| 方法 | 路徑 | 請求 | 成功 | 錯誤 |
| --- | --- | --- | --- | --- |
| GET | `/api/cv/list` | — | 200 `{documents:[{id,name,version,createdAt,updatedAt,size}], limits:{maxDocuments,maxDocumentCharacters,maxTotalCharacters}, usage:{documents,characters}, legacyMigration:'done'\|'failed'\|'not-needed'}` | 401、503 `storage_not_ready` |
| PUT | `/api/cv/:id` | `{ciphertext, iv, salt, name?}` | 200 `{ok:true, id, name, version, createdAt, updatedAt, usage}` | 400 `invalid_payload`／非法 JSON、401、404 非法 id、409 `document_limit`、413 `document_too_large`／`total_too_large`、503 |
| GET | `/api/cv/:id/download` | — | 200 `{exists:true, id, ciphertext, iv, salt, version, name, updatedAt}` | 401、404、503 |
| DELETE | `/api/cv/:id` | — | 200 `{ok:true}` | 401、404、503 |
| GET | `/api/cv`（舊） | — | 200 舊格式 `{exists,name,version,updatedAt}`（只看 `id='legacy'`；若尚無 doc 但 `cv_backups` 有列 → 直接回舊列） | 401 |
| GET | `/api/cv/download`（舊） | — | 200 舊格式（`id='legacy'`，找不到就回 `cv_backups`） | 401、404 |
| PUT | `/api/cv`（舊） | 舊格式 | 200 舊格式；寫入 `id='legacy'`，`version+1` | 400、401、413 |
| DELETE | `/api/cv`（舊） | — | 200 `{ok:true}`；**只刪 `id='legacy'`** | 401 |

- **舊 DELETE 只刪 legacy 那筆**：舊 build 的 UI 只認識一份；讓它刪掉全部使用者的新文件是資料災難。舊 client 刪完會顯示「未設定」，新文件對它不可見但安全。
- `size` = `length(ciphertext)`（base64 字元），列表**不回密文**。
- `version` 是「這份文件被改過幾次」的樂觀計數，沿用舊語意（`version + 1`）。
- 錯誤 body 一律 `{error: string, code?: string}`，`code` 讓前端選文案，不靠比對英文字串。

### 4.3 上限（每份與合計）

`src/lib/backupLimits.ts`（維持 dependency-free、被 Worker 直接 import）新增：

```ts
export const MAX_DOCUMENTS_PER_USER = 10
export const MAX_TOTAL_CIPHERTEXT_LENGTH = 8_000_000   // 全帳號合計（base64 字元）
export const MAX_BACKUP_CIPHERTEXT_LENGTH = 1_200_000  // 既有，單份
```

- 合計以**密文字元數**計（與單份同一單位），8,000,000 ≈ 8 MB 字元。因為單份上限 1.2M，實務上大約第 6～7 份滿載就會先撞合計上限；這是刻意的（D1 總量與成本）。
- 計數與合計在**同一句 SQL** 裡檢查，避免兩個並行 PUT 都通過：
  - 超過份數 → 409 `document_limit`
  - 超過單份 → 413 `document_too_large`（沿用 `backupTooLargeMessage`）
  - 超過合計 → 413 `total_too_large`（新句子，說明「刪掉一份舊備份或縮小照片」）
- 前端上傳前先量單份（既有）；份數/合計用最近一次 `/api/cv/list` 的 `usage` 預檢，但**伺服器才是權威**，409/413 都要有可讀訊息。

### 4.4 舊資料遷移（原子性）

**不在 SQL migration 裡搬**（無法 per-user 錯誤回報），改為請求時的 lazy 遷移：任何 `/api/cv/*` 進入點先跑 `migrateLegacyBackup(userId)`。

```
1. SELECT ciphertext,iv,salt,version,name,updated_at
   FROM cv_backups WHERE user_id = ? AND migrated_at IS NULL
2. 沒有 → 'not-needed'
3. DB.batch([
     INSERT INTO cv_documents (user_id,id,ciphertext,iv,salt,name,version,created_at,updated_at)
     VALUES (?, 'legacy', ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id,id) DO NOTHING,
     UPDATE cv_backups SET migrated_at = ?
     WHERE user_id = ? AND updated_at = ?      -- 用 updated_at 當樂觀鎖
   ])
4. 讀回 SELECT 1 FROM cv_documents WHERE user_id=? AND id='legacy'
   有 → 'done'；沒有 → 'failed'（並在回應帶 legacyMigration:'failed'）
```

- `DB.batch()` 是一個隱含交易：兩個 statement 要嘛都成功、要嘛都回滾，所以不會出現「複製了但舊列還標記成未遷移」以外的中間態；那也只是下次重試（`DO NOTHING` 保證幂等）。
- **偏離計畫書（D10）：成功後不刪 `cv_backups` 的列**，只寫 `migrated_at`。理由：Worker 一旦 rollback，舊程式只讀 `cv_backups`，刪掉等於所有人「雲端備份消失」。純密文重複一份不增加暴露（同一個帳號、同一把金鑰、刪帳號時兩張表都清）。清理放到下一個 release 的 `0003`，並在 `.handoff/t4-*.md` 記為待辦。
- 舊列仍在時，讀取要 fallback：`GET /api/cv` 與 `/api/cv/download` 找不到 `cv_documents.id='legacy'` 就回 `cv_backups`（`migrated_at` 不論），確保遷移失敗也看得到資料。
- **帳號刪除**（`purgeUserBackups`）：兩張表都刪、兩張都回讀 0 才算成功（fail-closed 不變）；表不存在就跳過該表（既有寫法）。
- `migrations apply` 沒跑（表不存在）→ 新端點 503 `storage_not_ready`，舊端點與登入完全不受影響。

### 4.5 跨帳號隔離怎麼測（真的要兩個帳號）

三層，缺一不可：

1. **純函式（CI，每次）**：`tests/unit/cv-documents.spec.ts`
   - id 驗證（`%2F`、`.`、空字串、65 字元）；
   - 路由優先序（`list` 不能當 id、`/x/download` 先於 `/x`）；
   - 上限數學（9+1、10+1、單份 1,200,001、合計 8,000,001、更新既有文件不計入新增）；
   - 狀態碼／`code` 對照表（前端與 Worker 共用）。
2. **真 SQL、兩個使用者（CI，每次）**：新增 `tests/support/d1-isolation.mjs` + `npm run test:d1`
   - 用 `wrangler d1 execute --local --persist-to .wrangler/test-d1` 建表、塞 A/B 各一列；
   - 逐條跑 `src/lib/cvDocuments.ts` 匯出的 SQL 常數：`SELECT ... WHERE user_id=? AND id=?`（B 查 A 的 id → 0 列）、`DELETE ... WHERE user_id=? AND id=?`（A 的列還在）、`SUM(length(ciphertext)) WHERE user_id=?`（只算自己的）；
   - 再跑一次遷移 batch，斷言 `legacy` 只有一列（幂等）。
   - 這層證明「查詢真的帶 user_id」，不靠人看程式碼。
3. **兩個真帳號（每次 release 手動一次，@測試上線）**：`wrangler dev`（或正式站，需 Chief 核准）＋兩個瀏覽器 profile 各自登入 A/B：
   - A 建文件 id `X`；B `GET /api/cv/X/download` → 404、`DELETE /api/cv/X` → 404、`GET /api/cv/list` 不含 `X`；
   - 回 A 確認 `X` 還在；
   - 結果寫進 `.handoff/t4-verify.md`（含時間、Worker 版本、帳號是測試或本人）。
   - **若只有一個 Google 帳號可用**：這是使用者才能解的（第二個測試帳號），列 `NEEDS INPUT`，不要用「同帳號開兩個 tab」假裝測過。

### 4.6 UI（`src/components/account/EncryptedBackup.tsx`）

- 整段改成「Cloud copies」列表：每列 name、updated、size、`Restore`／`Replace`／`Delete`；頂部 `New cloud copy`（先選本機哪一份，預設現行版）。
- 上方一句必須分清：「這台裝置」＝自動、不用密碼；「雲端」＝手動、每份都加密、沒有自動同步。文案 key `backup.deviceVsCloud`。
- 密碼片語模型不變（每次動作輸入一次；每份自己的 salt/iv）。不需要「記住密碼」。
- `backup-client.ts` 新增：`listBackups()`、`saveBackupDocument(passphrase, { versionId, documentId? })`、`downloadBackupDocument(id)`、`deleteBackupDocument(id)`、`restoreBackupDocument(id, passphrase)`；舊的四個函式保留成 legacy 包裝（內部走 `id='legacy'`），舊 UI 與測試不會一次全紅。
- 還原仍然是「新增成一個本機版本（名稱加 ` (restored)`）」，不覆蓋本機（維持既有承諾）。
- 刪除單份要對話框寫出文件名稱；不要 `window.confirm`（a11y 不一致，既有 `backup.deleteConfirm` 之後可一併改）。
- 401 → 顯示「登入已過期，請重新登入；本機的 CV 沒有動」＋連到 `/login`。**不可**清任何本機資料。

### 4.7 檔案清單與 done_when（T4）

| 檔案 | 動作 |
| --- | --- |
| `migrations/0002_cv_documents.sql` | 新增 |
| `worker/index.ts` | 路由、list/put/get/delete、legacy 相容、lazy 遷移、purge 兩表、503 |
| `src/lib/cvDocuments.ts` | 新增：共用型別、id 驗證、路由解析、SQL 常數、狀態碼對照（無 `cloudflare:workers`） |
| `src/lib/backupLimits.ts` | 新增份數/合計常數與訊息 |
| `src/lib/backup-client.ts` | 多份 API 與 legacy 包裝 |
| `src/components/account/EncryptedBackup.tsx` | 列表 UI、device vs cloud |
| `src/i18n/locales/*.ts` | `backup.docs*`、`backup.deviceVsCloud`、`backup.err*` ×5 |
| `tests/unit/cv-documents.spec.ts` | 新增 |
| `tests/support/d1-isolation.mjs`、`package.json`（`test:d1`） | 新增 |
| `tests/e2e/cloud-documents.spec.ts` | 新增（UI 狀態以 route mock） |

done_when：

1. `wrangler d1 migrations apply cv-builder-auth --local` 跑得過；`--remote` **不跑**（等 Chief）。
2. 舊單份使用者：第一次 `/api/cv/list` 看到 `legacy` 一列（名稱沿用舊 name），舊 `/api/cv/download` 仍回同一份。
3. 存 3 份、覆蓋 1 份、刪 1 份、下載 1 份都正確；列表只回 metadata。
4. 第 11 份 → 409 `document_limit`；單份 1.2M+ → 413；合計 8M+ → 413；前端三種都有可執行動作。
5. 跨帳號：`GET`/`DELETE` 別人的 id → 404；`npm run test:d1` 綠；手動兩帳號紀錄存在。
6. 帳號刪除後 `cv_backups` 與 `cv_documents` 都是 0 列（local 驗）。
7. 表不存在時（本地先不跑 migration）新端點 503、舊端點正常。

回滾：

- 一個 Worker 同時服務前端與 API，`wrangler rollback <上一版 version id>` 會一起退。
- SQL 是**只增不改**：`cv_documents` 留著不會影響舊程式；`cv_backups` 因為 D10 沒被刪，舊程式照常讀到。
- 若真的需要把 `cv_documents` 的內容倒回 `cv_backups`：`.handoff/t4-rollback.md` 提供 SQL（`INSERT ... SELECT ... ON CONFLICT(user_id) DO UPDATE`），並先 `wrangler d1 export` 備份。D1 Time Travel（付費方案 30 天）是最後保險。

---

## 5. 順序、依賴、可平行與必須序列

```
T1 ──► T3 ──► T2 ──► T4
        │      │
        └──────┴─ 都改 ImportDialog.tsx（序列，不可平行）
```

| 任務 | 前置 | 可平行？ |
| --- | --- | --- |
| T1 | 無 | 只跟「文案」平行（i18n 檔案衝突：一次只有一個人改 locales） |
| T3 | T1 合併 | store 與 ImportDialog 都動，不能和 T2 並行 |
| T2 | T3 合併 | 同上 |
| T4 | T2 合併（或至少 T1 合併；技術上與 T2 無關，但 Worker/i18n 會撞） | 可與 T3/T2 的**測試撰寫**平行，不可同時改 `worker/index.ts` |

- 分支：`feat/t1-user-scoped-storage`、`feat/t3-import-snapshot`、`feat/t2-multi-cv-ui`、`feat/t4-cloud-documents`；各自 rebase `master`，一個任務一串 commit。
- `i18n/locales/*.ts` 是最大衝突源：**一次只由一個任務改**；T2/T3 的 key 由 @產品上市 先給清單，實作照填，不要一邊改文案一邊改邏輯。
- `.handoff/` 與 `STATUS.md` 由組長維護，實作 thread 只寫自己的 `t<N>-*.md`。

---

## 6. 測試計畫（全部任務）

| 層 | 檔案 | 內容 |
| --- | --- | --- |
| unit | `tests/unit/storage-scope.spec.ts` | scope/DB 名、legacy hint、非法 id、schema marker |
| unit | `tests/unit/access-gate.spec.ts`（加） | `isOfflineOpenable`、只有 email 的 hint 不放行 |
| unit | `tests/unit/version-snapshots.spec.ts` | 快照建立／交換／30 天邊界／不複製 |
| unit | `tests/unit/version-limits.spec.ts` | 25/30 邊界、命名後綴、用量格式化 |
| unit | `tests/unit/cv-documents.spec.ts` | id、路由、上限、code 對照 |
| unit | `tests/unit/i18n.spec.ts`（既有） | 五語系 key 對齊（每個任務各自跑一次） |
| e2e | `tests/e2e/user-storage-isolation.spec.ts` | A/B 換帳號、無 userId hint 離線、舊 DB 遷移 |
| e2e | `tests/e2e/import-overwrite-snapshot.spec.ts` | 覆蓋→還原→再還原、reload 後仍在 |
| e2e | `tests/e2e/multi-cv-ui.spec.ts` | 三選一、30 份、用量顯示 |
| e2e | `tests/e2e/cloud-documents.spec.ts` | 列表/上限/401 文案（API 以 route mock） |
| db | `npm run test:d1` | 兩個使用者的 SQL 隔離、遷移幂等 |
| manual | `.handoff/t4-verify.md` | 兩個真帳號的跨帳號驗證 |

- E2E 的 session 用既有的 `tests/support/session.ts`（`stubSignedInSession` 預設 `stub-user`；T1 要能傳不同 `userId` 的 session，**新增參數**，不改舊呼叫端）。
- 換帳號測試**必須在同一個 page**（Playwright 的 context 各有獨立 IndexedDB，開兩個 context 測不到「同一台瀏覽器」），流程：`page.unroute` → 換 session stub → 把 hint 改成新 userId（模擬 gate 寫入）→ `page.reload()`。
- 每個任務收尾都跑：`npm run typecheck`、`npm run typecheck:worker`、`npm run build`、`npm test`（Playwright 全量）。CI 亦已包含 `wrangler deploy --dry-run`。

---

## 7. 風險清單

| # | 風險 | 影響 | 對策／現況 |
| --- | --- | --- | --- |
| R1 | **Safari 驅逐 IndexedDB**（7 天未使用且未 persist，整個 origin 一起清） | 某人（或所有人）的本機 CV 消失 | `persist()` 已呼叫但不保證；namespace **不會**降低風險（同 origin）。真正的對策是 T4 雲端備份＋既有匯出提醒；`unavailable` 時不 seed 覆寫。無法在程式中完全解決，文案不可承諾「永久保存」 |
| R2 | **`sw.js` 快取舊 JS**：舊 build 在離線時跑起來，只看得到 `cvbuilder.cv`（已被搬走）→ 顯示 seed，然後把 seed 寫回無 namespace DB | 舊 DB 復活、資料看起來「不見了」 | ① 導覽是 network-first，上線即換新（`public/sw.js` 已如此）；② T1 加 `cvbuilder.cv.schema` marker：marker ≥ 2 時**不自動**把無 namespace DB 搬進任何帳號（避免把舊 JS 寫的 seed 汙染使用者）；③ 同版把 `CACHE` 升到 `cvbuilder-shell-v2`，activate 時刪 v1；④ SW 不快取 `/api/*`（現況正確，T4 不要加） |
| R3 | **同一瀏覽器兩個 tab、兩個帳號** | 背景 tab 還顯示 A 的內容 | hint `storage` 事件＋`visibilitychange` 時比對 `hint.userId` 與 boot scope，不符就停止 render＋reload。殘留：未回到前景的分頁在切回前仍顯示舊畫面（cookie 是共用的，下一次請求就會 401） |
| R4 | **Session 過期**（30 天，`updateAge` 1 天） | 雲端操作 401；使用者以為資料沒了 | 本機寫入完全不依賴 session；401 只顯示「請重新登入，本機 CV 沒有動」，**不清任何本機資料**。hint 讓離線仍可開自己的；伺服器一旦說沒 session，線上就回牆（既有行為） |
| R5 | **D1 單列 2 MB 上限**（官方文件，2026-11-26 查） | 單份超過就寫不進去，回 500 | 維持 1.2M base64 字元（≈1.2 MB），加 id/iv/salt 仍有 ~800 KB 餘裕；**不要**為了好用把上限拉到 1.9M 以上 |
| R6 | **合計 8M 的 SUM 掃描** | 每次 PUT 讀該使用者最多 8 MB 的列 | 目前規模（< 10 份、上傳低頻）可接受；若上傳變多，改成 `cv_document_usage(user_id PRIMARY KEY, characters)` 在同一個 batch 增減。列為後續優化，不擋上線 |
| R7 | **CSP** | 新 API／新 UI 被擋 | 全部同源：`connect-src 'self'` 已涵蓋 `/api/cv/*`；沒有新增 inline script／外部網域；`img-src data:` 已允許照片。不要為了 T4 放寬 CSP。`OPTIONS` 補 `PUT, DELETE` |
| R8 | **舊 client（快取的舊 JS）呼叫新 API** | 行為不一致 | `/api/cv`、`/api/cv/download` 完整保留，只操作 `id='legacy'`；舊 DELETE 只刪 legacy，不會波及其他文件 |
| R9 | **遷移時 `cv_backups` 被刪→rollback 後備份消失** | 使用者恐慌、客服 | D10：這版只標 `migrated_at`，不刪。下一版再清 |
| R10 | **guest 認領誤按** | 把別人的舊草稿帶進自己帳號 | 只在「非 seed」時出現、三個選項都寫出後果、預設焦點在「帶進帳號」但需明確點擊；「丟棄」二次確認。共用電腦的殘留風險寫進文案（由 @產品上市 定稿） |
| R11 | **`pagehide` 寫入與 reload 賽跑** | 換帳號瞬間把舊資料寫進… | 寫入目標在 boot 時固定，reload 只會寫回「原本那個人的 DB」，不可能寫進新帳號；gate 在帳號不符時**不 mount App**，所以根本沒有新編輯 |
| R12 | **`previous` 讓 IndexedDB 用量翻倍** | Safari 配額壓力 | 只有被覆蓋過的版本才有快照，且只留一份、30 天；用量列讓使用者看得到。不做逐份大小統計 |
| R13 | **30 天清理只在開機／存檔發生** | 開著幾週的 tab 還看得到過期快照 | 可接受的語意（過期只是 UI 多一顆按鈕）；按下去前 `restoreSnapshot` 再檢查一次 `savedAt`，過期就拒絕並重繪 |
| R14 | **正式 D1 migration** | 不可逆的 schema 變更 | 只增不改；先 `--local`，`--remote` 等 Chief；部署前 `wrangler d1 export` 備份；記下前一個 Worker version id |

---

## 8. 待決定（都有預設，不阻塞開工）

| # | 問題 | 預設 | 誰決定 |
| --- | --- | --- | --- |
| Q1 | 刪帳號要不要一併刪這台裝置的本機 CV？ | **要**（伺服器成功後 `deleteScopeDatabase`） | 使用者；文案需寫明 |
| Q2 | 登出的「從此裝置移除」放在登出確認框，還是帳號頁獨立按鈕？ | 登出確認框（就地、預設不勾） | 使用者；@產品上市 給文案 |
| Q3 | T4 舊 `cv_backups` 何時真的刪？ | 下一個 release（`0003`），這版只標記 | Chief |
| Q4 | 第二個測試帳號（跨帳號驗證） | 需要一個可登入的測試 Google 帳號；沒有就標 `NEEDS INPUT` | 使用者 |
| Q5 | 雲端「合計 8 MB」是否改成 12 MB（10×1.2M）？ | 維持 8 MB（成本與 D1 掃描） | 使用者／Chief；改一個常數即可 |

---

## 9. 給實作者與審查者的檢查表

實作前：

- [ ] 讀完本檔與 `.handoff/plan-multi-cv.md`；分支名、commit 前綴照 §5。
- [ ] 先寫純函式與單元測試（scope、snapshot、limits、cvDocuments），再接 UI。
- [ ] 不新增依賴；若真的需要，先寫理由與替代方案到 `.handoff/t<N>*.md`。

審查 diff 時逐條問：

- [ ] 有沒有任何路徑會**在執行中**換 store 的資料或 `persistState` 的目標？（T1 唯一紅線）
- [ ] 有沒有任何 DB 名／查詢是由 **email** 或使用者輸入拼出來的？
- [ ] 讀不到 DB 時，是不是「阻擋」而不是 seed？
- [ ] 覆蓋快照用的是 live `state.data` 還是可能過期的 `versions[]`？
- [ ] 還原後有沒有 `clearHistory()` 與立即存檔？
- [ ] `previous` 有沒有混進 JSON 匯出或雲端備份？
- [ ] 每一個 `/api/cv/*` 查詢是否都帶 `user_id = ?`，且路徑 id 有驗證？
- [ ] 上限檢查是否與寫入同一句 SQL（沒有 read-then-write 競態）？
- [ ] 401／413／409 的文案是否可行動，且五語系齊全？
- [ ] 新按鈕有沒有 accessible name、disabled 有說明、focus 會回到原處？
- [ ] `dist/`、`.dev.vars`、`wrangler.toml` 沒有被順手改到？

收尾必跑：

```
npm run typecheck
npm run typecheck:worker
npm run build
npm test            # Playwright 全量（chromium + webkit）
npm run test:d1     # T4 起
```

---

## 10. 交接

- 設計：本檔（組長）。
- 文案 key 清單：`.handoff/copy-multi-cv.md`（@產品上市）。
- 實作：四條 thread，一任務一分支，完成後在該 thread 回報「改了什麼／怎麼驗／怎麼回滾」。
- 看板 `docs/PROJECT-BOARD.md` 與 `STATUS.md` 由組長更新；正式部署與 `--remote` migration 等 Chief 明示核准。
