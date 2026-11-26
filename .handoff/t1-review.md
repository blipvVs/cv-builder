# T1 審查（開發組長）

狀態：**REQUEST CHANGES** — 2026-11-26 12:58
分支：`feat/t1-user-scoped-storage`（`master` 3d2c14e ＋ 6 支 e7e874a…7427d52）
本輪未 merge、未 push、未改 source、未動 STATUS.md。`master` 仍停在 `3d2c14e`（該 docs commit 也還沒 push）。

## 0. 驗證（我自己重跑）

| 指令 | 結果 |
| --- | --- |
| `npm run typecheck` | 0 error |
| `npm run typecheck:worker` | 0 error |
| `npm run build` | ✓ 6.74s（只有既有 >500 kB chunk 警告） |
| `npm test` | 243 passed / 3 skipped（2.9m，chromium + webkit） |
| `git status` | clean；`master..feat/t1` 正好 6 支；`git branch --merged master` 不含本分支 |

## 1. 逐項結論

### 1.1 DB 名只由 user id 或 `guest` 產生 — PASS

- `src/lib/storageScope.ts:35` 唯一組名的地方：`guest` 或 `cvbuilder.cv.u.${userId}`。
- `src/lib/storageScope.ts:59` 只接受 `isValidUserId` 過的 hint；`src/lib/storageScope.ts:28` 正則 `^[A-Za-z0-9_-]{1,64}$`。
- `EditorAccessGate.tsx:363` 寫 hint 用 `session.user.id`，寫入前有 `isValidUserId` 檢查（`:358`）。
- 舊 hint 退化：`storageScope.ts:59-63` email-only → guest；`accessGate.ts:85-87` `isOfflineOpenable` 只認 userId；e2e 用 `IDBFactory.open` 實測沒開 `cvbuilder.cv.u.acct-a`（`tests/e2e/user-storage-isolation.spec.ts:150-155`）。
- 小問題（Low）：`EditorAccessGate.tsx:330` 的「同帳號」分支寫 hint 前沒過 `isValidUserId`。沒有注入風險（`resolveBootScope` 會再擋），但畸形 id 會變成 guest 開機＋blocked 畫面。可加同一道檢查。

### 1.2 舊資料遷移不丟資料 — PASS

`src/lib/storage.ts:238-263`：`writeByName(target)` → `readByName(target)`（:239）→ `JSON.stringify` 比對（:243）→ 才刪來源（:255 localStorage / :258 deleteDatabase）。失敗時 `preloaded = state`、`backend = 'legacy'`、來源不動（:249-251），`src/main.tsx:118` 也刻意不寫 schema marker，下次重試。

### 1.3 pagehide 修法 — PASS（但有前提）

- `useResumeStore.ts:675` 未 mount 一律不存；`:733-743` 只有 mount 後才註冊 pagehide/beforeunload；`:677` 另有 boot scope 不變式。
- 不會復活：刪除只發生在 `/login` 這份文件；`/login` 一律是全頁載入（`TopBar.tsx:253` 是 `<a href="/login?manage=1">`），新文件 `editorMounted=false`，`signOut` 後的 `location.replace('/app')` 觸發的 pagehide 會被 `:675` 擋掉。
- 不會漏存最後一次編輯：pagehide 在 `App.tsx:23` 的 render 就註冊，早於 `App.tsx:55` 的 mount 存檔；debounce 450ms 內的最後一筆仍會在 pagehide 進 `persistState`（IndexedDB 非同步能不能寫完是既有上限，不是這次改壞）。
- 前提：`editorMounted` 是 module 級、unmount 不重設。現在安全是因為**沒有 client-side 路由**能從 `/app` 走到 `/login`；日後加 router 就會破。建議在 `markEditorMounted` 的註解寫明這個前提，或改成 `App` 的 mount/unmount 成對。

### 1.4 D5 四句 — 句子本身 PASS，但這支分支把另外兩句弄假 → 整體 FAIL

四句逐句核對（皆為真）：

| 句子 | 位置 | 核對 |
| --- | --- | --- |
| `login.asideAccountSub` = E2EE backup · manual restore · no auto-sync | `en.ts:306` | `src/lib/crypto.ts:4-54` PBKDF2 310k + AES-GCM 256、passphrase 不離開分頁；`EncryptedBackup.tsx:83-94` 有手動 restore；沒有同步程式碼 |
| `landing.feature.local.body` | `en.ts:99-101` | 分區、預設不上傳、備份只存密文，皆與現況相符 |
| Privacy §1 兩條 | `LegalPage.tsx:37-45` | 分區敘述正確；「要登入才能開編輯器」與 gate 一致 |
| Terms §3 | `LegalPage.tsx:196-201` | worker 只存 `ciphertext/iv/salt`（`worker/index.ts:258-262, 470-487`），伺服器讀不到明文 |

**FAIL 的原因**：這支分支讓「刪帳號會刪本機草稿」成真（`LoginPage.tsx:179-191`），但同一頁與法務頁還寫相反的話：

1. `src/i18n/locales/en.ts:309`、`ja.ts:293`、`ko.ts:293`、`zh-TW.ts:288`、`zh-CN.ts:288`
   `login.asideList3` =「Deleting the account never deletes the local CV.」
   顯示在 `LoginPage.tsx:488`。同一頁的 `login.deleteConfirm`（`en.ts:291-293`）卻說會刪掉 drafts——同一畫面自相矛盾。
2. `src/pages/LegalPage.tsx:85-88` 與 `docs/legal/PRIVACY.md:36`
   「Deleting your account … It does not delete the local CV in your browser」
   與 `LoginPage.tsx:189` 直接相反。
3. `src/pages/LegalPage.tsx:77` / `docs/legal/PRIVACY.md:34`「Signing in is optional.」與同頁 §1 新句「A free sign-in is needed to open the editor」矛盾。

嚴重度 **High**：這是隱私／法務頁對「刪除」的陳述，不是文案風格問題；plan 約束 2 明文要求文案不能變假。修法只有文案＋必要時一個失敗提示，不動架構。

**附帶的行為洞**（同屬這一項）：刪帳號時本機刪除失敗只寫 console（`LoginPage.tsx:185-190`，handoff §5.4 自承）。若法務頁要寫「會刪」，就必須在有失敗時告訴使用者（例如留在 `/login` 顯示「帳號已刪，但這台裝置的副本刪不掉，請清除網站資料」），否則句子在該情況下仍不實。

### 1.5 guest 認領 — 選項 PASS；下載失敗保護 FAIL

- 只有兩個選項、不可 Esc／點背景關閉：`LocalDraftsClaim.tsx:78`（`onOpenChange={() => undefined}`）＋ footer 兩顆按鈕（`:100-126`）。PASS。
- **FAIL**：`LocalDraftsClaim.tsx:65-66`
  ```ts
  for (const version of versions) exportVersionJson(version.id)
  await clearScope({ kind: 'guest' })
  ```
  下載是 fire-and-forget 的 anchor 點擊；瀏覽器擋掉第二個下載（Chrome 的「允許下載多個檔案？」被拒）**不會 throw**，程式照樣刪 guest → 使用者兩份都沒了。這種情況正是 Chief 問的「下載失敗時不會先刪」。
  另外 `:68` 的 `guest.exportFailed` 把任何失敗都說成「下載沒完成」（實際 throw 的可能是版本不存在或 IDB delete 失敗）。
  最小修法：下載後多一個「我已保存這些檔案，移除」的確認步驟，才 `clearScope`；錯誤訊息拆成「下載被擋」與「移除失敗」兩條。

### 1.6 五語系 — PASS

`tests/unit/i18n.spec.ts:69-93` 比對 key 集合與每條 placeholder，通過；我另外人工核對 `{email}`／`{count}` 五份一致。`guest.countOne/countOther` 在 CJK 同字是合理的。

## 2. Findings 與待改清單（可直接派工）

| # | 嚴重度 | 檔案:行 | 要改什麼 | 為什麼 |
| --- | --- | --- | --- | --- |
| F1 | High | `src/i18n/locales/{en,ja,ko,zh-TW,zh-CN}.ts` `login.asideList3`（en:309） | 改成「刪除帳號會一併刪掉這台裝置為該帳號存的草稿；其他帳號不受影響」，或整句移除 | 與 `LoginPage.tsx:189` 相反 |
| F2 | High | `src/pages/LegalPage.tsx:85-88`、`docs/legal/PRIVACY.md:36` | 改寫成刪帳號也會刪本機該帳號的草稿；並在刪除失敗時顯示提示（`LoginPage.tsx:185-190`） | 法務頁與程式相反 |
| F3 | Medium | `src/components/app/LocalDraftsClaim.tsx:65-66`、`:68` | 下載後加確認步驟才 `clearScope`；錯誤訊息拆開 | 瀏覽器擋下載時會無聲刪資料 |
| F4 | Medium | `src/lib/storageMigration.ts:68-93` | `target.status !== 'ok'` 時 `throw`，不要當成空目標 | 讀不到帳號 DB 時會把 guest 整包寫上去，蓋掉該帳號既有草稿 |
| F5 | Low | `src/pages/LegalPage.tsx:77`、`docs/legal/PRIVACY.md:34` | 「Signing in is optional」改成與 §1 一致 | 同頁矛盾 |
| F6 | Low | `tests/e2e/storage-failure.spec.ts` | 補一條「IDB 可開但 put 失敗 → `saveState='error'`／Not saved 徽章」 | 改寫後 design §1.4 的寫入失敗面沒有測試了（不是為了過關而刪，但覆蓋掉了） |
| F7 | Low | `src/lib/storage.ts:100-136, 310-321` | 先以 `indexedDB.databases()` 判斷存在再 open | `readByName` 的 open 會**建立**空的 `cvbuilder.cv`／`dossier.cv`，首次開機留下兩個空 DB |
| F8 | Low | `src/components/app/EditorAccessGate.tsx:330` | 寫 hint 前也過 `isValidUserId` | 畸形 id 會變成 guest 開機＋blocked，純防呆 |

不擋合併、但記著的既有問題：Privacy §2「This data is not transmitted to us」與加密備份的密文上傳有張力（T1 前就存在，屬法務整輪）；D2「備份名稱不送版本名」尚未做（`worker/index.ts:454,470` 仍讀 `name`），屬 T4。

## 3. 下一輪要看什麼

只審 F1–F4 的 diff（＋F5 可順手），其餘不重審；`npm test` 只需跑 `tests/e2e/user-storage-isolation.spec.ts`、`tests/unit/i18n.spec.ts`、新增的寫入失敗測試，再跑 typecheck/build。

## 4. T3 開工前要注意的一件事

`saveSnapshot()` 現在有兩道前置：`!editorMounted` 直接 return（`useResumeStore.ts:675`）、boot scope 不一致拒寫（`:677`）。T3 的 `previous` 快照與 `pruneExpiredSnapshots` 必須放在這兩道**之後**，否則 gate／認領對話框期間（App 未 mount）會寫入或清掉不該動的資料；T3 也不要為了方便把 `editorMounted` 或 `hydratedScope` 拿掉。

## 5. 覆核結果（2026-11-26 13:20，第二輪）

只覆核 F1–F8 是否改對（不重審設計），加上 Chief 複查發現的 F9。分支 `feat/t1-user-scoped-storage` 第二輪 commit：`5fcd018`、`df1a739`、`912924d`（F9＋本檔）。

| # | 結論 | 證據（file:line） | 備註 |
| --- | --- | --- | --- |
| F1 | PASS | `src/i18n/locales/en.ts:309-310`、`ja.ts:293-294`、`ko.ts:293-294`、`zh-TW.ts:288-289`、`zh-CN.ts:288-289`；顯示於 `src/pages/LoginPage.tsx`（aside 清單） | 五語系都改成「刪除帳號會一併刪掉這台裝置為該帳戶存的草稿；其他帳戶不受影響」，與 `LoginPage.tsx:186-198` 的 `deleteAccount` 一致 |
| F2 | PASS | `src/pages/LegalPage.tsx:86-90`、`docs/legal/PRIVACY.md:36`；失敗提示 `src/pages/LoginPage.tsx:188-196`、字串 `en.ts` `login.deleteLocalRemoveFailed` | 句子與程式同義；本機刪除失敗時留在 `/login` 顯示訊息、不轉址。onblocked 畫面本身無自動測試，接受（照 Chief 指示不為可測性改設計） |
| F3 | PASS | `src/components/app/LocalDraftsClaim.tsx:64-92`（下載→`stage='confirmRemove'`→才 `clearScope`）、錯誤拆成 `guest.exportFailed`／`guest.removeFailed`；e2e `tests/e2e/user-storage-isolation.spec.ts`（guest 移除需確認） | 瀏覽器檔第二個下載本身無法穩定重現，接受；結構上「確認前不刪」已由 e2e 守住 |
| F4 | PASS | `src/lib/storageMigration.ts:68-77`（`target.status !== 'ok'` → `throw`） | 另有 e2e `an unreadable account workspace refuses the move and keeps both copies`，斷言兩份都還在、帳號未被覆蓋 |
| F5 | PASS | `src/pages/LegalPage.tsx:77-82`、`docs/legal/PRIVACY.md:34` | 「Signing in is optional」已改成「A free account is needed to open the editor」，與 §1 一致 |
| F6 | PASS | `tests/e2e/storage-failure.spec.ts:151-169`（只讓 `IDBObjectStore.put` throw） | 斷言 `.save-state[data-state="error"]` 與 `Could not save|Not saved`，chromium＋webkit |
| F7 | PASS | `src/lib/storage.ts:132-144`（`databaseExists` 先問 `indexedDB.databases()`）、`:146-178`（不存在直接回 `{ok, null}`；不支援時 open 後刪空殼） | `databases()` 不支援的退回路徑兩個引擎都走不到，接受為閱讀＋型別保證 |
| F8 | PASS | `src/components/app/EditorAccessGate.tsx:329-333`（同帳號分支先 `isValidUserId`，畸形即 `blocked`） | 純防呆，無獨立測試，接受 |
| F9 | PASS | `src/i18n/locales/en.ts:307-308`、`ja.ts:291-292`、`ko.ts:291-292`、`zh-TW.ts:286`、`zh-CN.ts:286` | `login.asideList1` 五語系一致改成「只留在這台裝置；開啟加密備份時伺服器只存讀不到的密文」；`npx playwright test tests/unit/i18n.spec.ts` 22 passed |

**驗證（本輪我自己跑）**：`npm run typecheck` 0 error；`npx playwright test tests/unit/i18n.spec.ts` 22 passed；`npm run build` ✓ 6.90s（僅既有 >500 kB chunk 警告）。未重跑整套，依 Chief 指示。

**合併**：`git merge --no-ff feat/t1-user-scoped-storage` → master `ce6eeb7`（分支 `912924d`）。未部署、未跑 D1 migration。

**未驗證（照實留下）**：F2 的 `onblocked` 刪除畫面、F7 的 `databases()` 退回路徑、F3 瀏覽器實際擋下載、F8 畸形 id 分支——四項都只有程式路徑與型別保證。
