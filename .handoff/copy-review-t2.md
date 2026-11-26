# T2 多份 CV 介面 — 文案 QA（純字串審查）

- 分支／head：`feat/t2-multi-cv-ui` `1999775`（基底 `03362db`，T3 已在 master `c4b07c3`）
- 審查狀態（我開始後才出現）：開發組長 `.handoff/t2-review.md` 判定 **PASS**；但 `git log master` 仍是 `03362db`，此分支還不是 master 的 ancestor。以下以工作樹實際字串為準。
- 讀過的來源：`src/i18n/locales/{en,ja,ko,zh-TW,zh-CN}.ts`、`src/components/editor/ImportDialog.tsx`、`src/components/editor/VersionManagerDialog.tsx`、`src/components/app/{LocalDraftsClaim,StorageNotice}.tsx`、`src/lib/{versionLimits,versionSnapshots,formatBytes,storageScope,storageMigration,backup-client}.ts`、`src/store/useResumeStore.ts`、`worker/index.ts`
- **`src/` 未修改、分支未動、未合併、未部署。** 本文件是建議稿，不是已生效的文案，也不具法律效力。
- 沒有跑 typecheck／測試；字串是我把 5 份字典載入後逐 key 對照（placeholder 一致）。

## 0. 摘要

**結論：程式碼審查不因文案被擋（組長已 PASS）；但這版若先上線，§1 的 4 條是對使用者的錯誤承諾。4 條全是字串＋4 個新 key，建議與 §2 的 7 條收在同一顆 i18n commit（5 份字典一起），不用等 T4。**

| 級別 | 數量 | 內容 |
| --- | --- | --- |
| high | 4 | 30 份被合法路徑突破後份數列自相矛盾；被擋下的新匯入與「保留兩份」在 30 份時給錯出路；覆蓋存檔失敗沒說 reload 會還原 |
| medium | 7 | 「這個瀏覽器」其實是「這個帳戶」；匯出不會騰出位置；交換式還原的「較新內容」講反；30 天沒說從何時起算；25 份提示不在上傳視窗；landing 的「Free-tier」；韓文新句的機器翻譯味 |
| low | 7 | 過期 toast 兼指 missing；undo 重置時機漏了取代／還原；用量列範圍；`versions.description` 沒照先前稿加帳戶；版本／草稿混用；`(s)`；韓文 Sample 不一致 |

覆核上一輪 8 個 key：**7 個 PASS、1 個要改**（`guest.moveFailed`）。

---

## 1. high：句子與行為不符

### H1 · `versions.count` — 超過 30 份時會印出「31 of 30」

**行為依據：** `versionLimits.ts:13-14`（30 是新增上限）→ `useResumeStore.ts:491-585`：`importResume` 的**非覆蓋**分支沒有任何上限檢查；`backup-client.ts:109` 與 `storageMigration.ts:104` 都走這條路／直接 append。`ImportDialog` 的 `performImport` 只在 UI 層先擋，store 沒擋。

**現況**
```
en     {count} of {limit} drafts
ja     {count} / {limit} 件の下書き
ko     {count}/{limit}개 초안
zh-TW  {count}／{limit} 份草稿
zh-CN  {count}/{limit} 份草稿
```

**為什麼不對：** 30 份時還原一份雲端備份，或把登出前的草稿搬進已有 30 份的帳戶，就會出現 31／32 份，份數列直接寫「31 of 30」。`t2-multi-cv-ui.md` §5 已把「雲端還原可超過 30」列為刻意延後到 T4，但 T2 會先上線，這行字會先說謊。

**建議：** 新增 `versions.countOver`，`count > limit` 時改用它（`count <= limit` 維持原句）。

```
new versions.countOver
en     {count} drafts — new ones stop at {limit}
ja     下書き {count} 件 — 新規は {limit} 件まで
ko     초안 {count}개 — 새 초안은 {limit}개까지
zh-TW  已有 {count} 份草稿 — 新增上限為 {limit} 份
zh-CN  已有 {count} 份草稿 — 新增上限为 {limit} 份
```

> 正解還是讓 store 擋下來（或合併時截斷）；在那之前，這句是唯一不會自相矛盾的寫法。開發組長 `t2-review.md` §3.1／§3.2 已把「雲端還原」「訪客併入」列為 T4 收斂點，且明說合併時不能丟資料——那份決定的是**行為**；本條只補「行為還沒收斂前，份數列不能印 31 of 30」的字。

### H2 · `ImportDialog` 30 份時上傳新檔：說明指向一個這裡不存在的操作，也沒說「這份沒存」

**行為依據：** `ImportDialog.tsx:100-107`（`blockedDraft`）、`658-666`（提示用 `versions.limitBody`）、`32-49`（`findExistingDraft` 只認同名／同檔名）。沒有同名衝突時，`saveImportDraft` 回 `null`（`useResumeStore.ts:563`），結果只留在畫面上，關窗即消失。

**現況**（`versions.limitBody`，被這裡借用）
```
en     Delete a draft or export it as JSON before adding another. Importing over an existing draft is still allowed.
ja     追加する前に下書きを削除するか JSON で書き出してください。既存の下書きへの読み込みは可能です。
ko     추가하기 전에 초안을 삭제하거나 JSON으로 내보내세요. 기존 초안에 덮어쓰는 가져오기는 가능합니다.
zh-TW  新增前請先刪除一份草稿或匯出成 JSON。覆蓋既有草稿的匯入仍然可用。
zh-CN  新建前请先删除一份草稿或导出成 JSON。覆盖现有草稿的导入仍然可用。
```

**為什麼不對：**
1. 這個狀態的前提就是「沒有同名草稿」，所以「覆蓋既有草稿仍可用」在此處是**做不到的選項**（畫面上沒有選誰的介面）。
2. 沒有說「這次匯入沒有存下來」——使用者會以為內容已進 Drafts & resumes。
3. 「刪除一份」在這個對話框裡做不到，必須關窗（解析結果就沒了）再去別處刪。

**建議：** 新增 `import.blockedNewImport`，只給 `blockedDraft` 這個 notice 用（`aria-describedby="import-limit-hint"` 保留）。

```
new import.blockedNewImport
en     This import is open here but was not saved: the account signed in here already holds {limit} drafts. Delete one in Drafts & resumes (export it first if you want a copy), then upload this file again.
ja     この読み込みは開いていますが、保存されていません。ここでログイン中のアカウントにはすでに下書きが {limit} 件あります。「下書きと履歴書」で 1 件削除し（控えが要るなら先に書き出します）、このファイルをもう一度読み込んでください。
ko     이 가져오기는 열려 있지만 저장되지 않았습니다. 여기서 로그인한 계정에는 이미 초안이 {limit}개 있습니다. “초안 및 이력서”에서 하나를 삭제하고(사본이 필요하면 먼저 내보내세요) 이 파일을 다시 가져오세요.
zh-TW  這次匯入已在這裡開啟，但沒有存下來：在此登入的帳戶已有 {limit} 份草稿。請到「草稿與履歷」刪掉一份（想留副本就先匯出），再重新匯入這個檔案。
zh-CN  这次导入已在这里打开，但没有保存：在此登录的账户已有 {limit} 份草稿。请到“草稿与简历”删除一份（想留副本就先导出），再重新导入这个文件。
```

### H3 · 30 份 + 同名上傳：「保留兩份」被 disabled，但選項句仍列它，說明也不可行

**行為依據：** `ImportDialog.tsx:333-336`（`disabled={atCap}`）、`670-690`（`conflictChoice` 照列三選一、`import-keep-both-hint` 用 `versions.limitBody`）。此時 `savedDraftId` 為 null，**這份匯入沒有存**；關窗就沒了。

**現況**
```
import.conflictChoice
en     Replace it, keep both, or discard the new import.
ja     置き換える、両方残す、新しい読み込みを破棄、から選んでください。
ko     교체, 둘 다 유지, 새 가져오기 버리기 중에서 선택하세요.
zh-TW  選「取代」、「保留兩份」，或「放棄這次匯入」。
zh-CN  选“替换”、“保留两份”，或“放弃这次导入”。
```
（下方說明借用 `versions.limitBody`，見 H2 現況。）

**為什麼不對：** 第一句列出一個按不下去的選項；第二句叫使用者去刪草稿，但在這個視窗裡做不到，而且沒有說「關窗後這份解析結果就沒了、要重新上傳」。旁邊其實就有可用的「取代」。

**建議：** 新增兩條，`atCap && conflict` 時替換 `conflictChoice` 與 hint。

```
new import.conflictChoiceAtCap
en     Replace it, or discard the new import. Keeping both needs a free slot.
ja     置き換えるか、新しい読み込みを破棄してください。両方残すには空きが必要です。
ko     교체하거나 새 가져오기를 버리세요. 둘 다 유지하려면 빈자리가 필요합니다.
zh-TW  選「取代」或「放棄這次匯入」；要保留兩份，得先空出一份。
zh-CN  选“替换”或“放弃这次导入”；要保留两份，得先空出一份。

new import.keepBothBlocked
en     This import was not saved. To keep both, close this window, delete a draft in Drafts & resumes, then upload the file again — or replace “{name}” now.
ja     この読み込みは保存されていません。両方残すには、この画面を閉じて「下書きと履歴書」で 1 件削除し、もう一度ファイルを読み込んでください。今すぐ「{name}」を置き換えることもできます。
ko     이 가져오기는 저장되지 않았습니다. 둘 다 유지하려면 이 창을 닫고 “초안 및 이력서”에서 초안 하나를 삭제한 뒤 파일을 다시 가져오세요. 지금 “{name}” 초안을 교체할 수도 있습니다.
zh-TW  這次匯入沒有存下來。要保留兩份，請關閉這個視窗，到「草稿與履歷」刪掉一份，再重新匯入這個檔案；或現在直接取代「{name}」。
zh-CN  这次导入没有保存。要保留两份，请关闭这个窗口，到“草稿与简历”删除一份，再重新导入这个文件；或现在直接替换“{name}”。
```

> 順帶（不是文案）：`autoFocus` 現在在被 disabled 的「保留兩份」上（`ImportDialog.tsx:332`），焦點應改到「取代」。

### H4 · `import.replacedUnsaved` 沒說 reload 會把舊內容帶回來

**行為依據：** `ImportDialog.tsx:275-286`（只有存檔成功那條才承諾 30 天）；失敗時 `previous` 只存在記憶體，`saveSnapshot` 回 false。對照 `versions.previousRestoredUnsaved`（T3）就有寫這件事。

**現況**
```
en     Replaced “{name}” with {file}, but the draft could not be saved — browser storage may be full.
ja     {file} で「{name}」を置き換えましたが、下書きを保存できませんでした。ブラウザーの空き容量が不足している可能性があります。
ko     {file}(으)로 ‘{name}’을(를) 교체했지만 초안을 저장하지 못했습니다. 브라우저 저장 공간이 가득 찼을 수 있습니다.
zh-TW  已用 {file} 取代「{name}」，但無法儲存草稿 — 瀏覽器儲存空間可能已滿。
zh-CN  已用 {file} 替换“{name}”，但无法保存草稿 — 浏览器存储空间可能已满。
```

**為什麼不對：** 使用者會以為新內容已落地，關掉分頁；reload 後舊 CV 回來，他可能拿錯版本去投。同一件事，T3 的還原訊息有警告，這裡沒有。

**建議：** 加一句 reload 會回去，並把日文容量說法統一成其他句子的「保存領域が満杯かもしれません」。

```
import.replacedUnsaved
en     Replaced “{name}” with {file}, but the draft could not be saved — browser storage may be full. Reloading the page brings the previous content back.
ja     {file} で「{name}」を置き換えましたが、下書きを保存できませんでした。ブラウザーの保存領域が満杯かもしれません。ページを再読み込みすると、置き換え前の内容に戻ります。
ko     “{name}” 초안을 {file} 파일로 교체했지만 저장하지 못했습니다. 브라우저 저장 공간이 가득 찼을 수 있습니다. 페이지를 새로 고치면 교체 전 내용으로 돌아갑니다.
zh-TW  已用 {file} 取代「{name}」，但無法儲存草稿 — 瀏覽器儲存空間可能已滿。重新載入頁面會回到取代前的內容。
zh-CN  已用 {file} 替换“{name}”，但无法保存草稿 — 浏览器存储空间可能已满。重新加载页面会回到替换前的内容。
```

---

## 2. medium：會誤導或講不清楚

### M1 · `versions.limitTitle` / `versions.addBlocked` — 寫「這個瀏覽器」，實際是「這個帳戶」

**行為依據：** `storageScope.ts:34-36`：每個帳號一個 DB（`cvbuilder.cv.u.<id>`），guest 再一個。份數來自目前 scope 的 `versions.length`。同一瀏覽器的 A 有 30 份、B 有 0 份時，B 會看到「這個瀏覽器已有 30 份」。

**現況**
```
versions.limitTitle
en     {limit} drafts is the limit for this browser
ja     このブラウザーの上限は下書き {limit} 件です
ko     이 브라우저의 초안 한도는 {limit}개입니다
zh-TW  這個瀏覽器的上限是 {limit} 份草稿
zh-CN  这个浏览器的上限是 {limit} 份草稿

versions.addBlocked
en     Not added: this browser already holds {limit} drafts.
ja     追加しませんでした。このブラウザーにはすでに {limit} 件の下書きがあります。
ko     추가하지 않았습니다. 이 브라우저에 이미 초안이 {limit}개 있습니다.
zh-TW  未新增：這個瀏覽器已有 {limit} 份草稿。
zh-CN  未添加：这个浏览器已有 {limit} 份草稿。
```

**為什麼不對：** `guest.bringBody` 已經明講「同一瀏覽器的其他帳戶不會看到」，這裡卻把上限說成整個瀏覽器共用，兩句互相矛盾。順便把「上限」講成「新增的上限」，才和 H1 的超額狀態並存。

**建議**
```
versions.limitTitle
en     New drafts stop at {limit} for the account signed in here.
ja     ここでログイン中のアカウントでは、新規の下書きは {limit} 件までです。
ko     여기서 로그인한 계정에서는 새 초안을 {limit}개까지 만들 수 있습니다.
zh-TW  在此登入的帳戶，新增草稿到 {limit} 份為止。
zh-CN  在此登录的账户，新建草稿到 {limit} 份为止。

versions.addBlocked
en     Not added: this account has reached its {limit}-draft limit.
ja     追加しませんでした。ここでログイン中のアカウントは下書き {limit} 件の上限に達しています。
ko     추가하지 않았습니다. 여기서 로그인한 계정이 초안 {limit}개 한도에 도달했습니다.
zh-TW  未新增：在此登入的帳戶已達 {limit} 份草稿上限。
zh-CN  未添加：在此登录的账户已达 {limit} 份草稿上限。
```

### M2 · `versions.nearLimitBody` / `versions.limitBody` — 匯出不會騰出位置；「覆蓋」沒說要同名

**行為依據：** 匯出只下載（`VersionManagerDialog.tsx:159-162`），份數不變；覆蓋只發生在 `findExistingDraft` 命中同名／同檔名時。

**現況**
```
versions.nearLimitBody
en     Export a draft as JSON or delete one. At {limit} drafts, new drafts and duplicates are blocked; importing over an existing draft still works.
ja     下書きを JSON で書き出すか、1 件削除してください。{limit} 件に達すると新規作成と複製はできなくなりますが、既存の下書きへの読み込みは引き続き可能です。
ko     초안을 JSON으로 내보내거나 하나를 삭제하세요. {limit}개에 도달하면 새 초안과 복제는 막히지만, 기존 초안에 덮어쓰는 가져오기는 계속 됩니다.
zh-TW  請把草稿匯出成 JSON，或刪除一份。到 {limit} 份時，新增與複製會被擋下；覆蓋既有草稿的匯入仍可使用。
zh-CN  请把草稿导出成 JSON，或删除一份。到 {limit} 份时，新建与复制会被阻止；覆盖现有草稿的导入仍可使用。

versions.limitBody
en     Delete a draft or export it as JSON before adding another. Importing over an existing draft is still allowed.
ja     追加する前に下書きを削除するか JSON で書き出してください。既存の下書きへの読み込みは可能です。
ko     추가하기 전에 초안을 삭제하거나 JSON으로 내보내세요. 기존 초안에 덮어쓰는 가져오기는 가능합니다.
zh-TW  新增前請先刪除一份草稿或匯出成 JSON。覆蓋既有草稿的匯入仍然可用。
zh-CN  新建前请先删除一份草稿或导出成 JSON。覆盖现有草稿的导入仍然可用。
```

**為什麼不對：** 「匯出**或**刪除」讀起來是二選一都能騰位；匯出完仍然被擋，使用者會覺得壞了。另外「覆蓋既有草稿」沒說條件是**同名檔案**，也沒說沒有同名時不會出現這個選項（H2）。

**建議**
```
versions.nearLimitBody
en     Export a draft to keep a copy, then delete it. At {limit} drafts, new drafts and duplicates stop; a file with the same name as an existing draft can still replace it.
ja     控えを残すなら下書きを書き出してから削除してください。{limit} 件に達すると新規作成と複製は止まりますが、既存の下書きと同じ名前のファイルなら置き換えられます。
ko     사본을 남기려면 초안을 내보낸 뒤 삭제하세요. {limit}개에 도달하면 새 초안과 복제는 멈추지만, 기존 초안과 같은 이름의 파일은 그 초안을 교체할 수 있습니다.
zh-TW  想留副本就先匯出，再刪掉一份。到 {limit} 份時，新增與複製會停止；與既有草稿同名的檔案仍可取代它。
zh-CN  想留副本就先导出，再删除一份。到 {limit} 份时，新建与复制会停止；与现有草稿同名的文件仍可替换它。

versions.limitBody
en     Delete a draft to make room — export it first if you want a copy. A file with the same name as an existing draft can still replace that draft.
ja     空きを作るには下書きを削除してください（控えが要るなら先に書き出します）。既存の下書きと同じ名前のファイルなら、その下書きを置き換えられます。
ko     자리를 만들려면 초안을 삭제하세요(사본이 필요하면 먼저 내보내세요). 기존 초안과 같은 이름의 파일은 그 초안을 교체할 수 있습니다.
zh-TW  要空出位置請刪掉一份草稿（想留副本就先匯出）。與既有草稿同名的檔案，仍可取代那份草稿。
zh-CN  要腾出位置请删除一份草稿（想留副本就先导出）。与现有草稿同名的文件，仍可替换那份草稿。
```

### M3 · `versions.previousRestored` — 按第二次（交換回去）時「較新的內容」講反了

**行為依據：** `t3-import-snapshot.md` §2.3：還原是**交換**，按第二次會換回剛才那份。第二次的 toast 會把「你剛還原的舊版」稱作「較新的內容」。

**現況**
```
en     Restored the version from {date}. The newer content is kept as the previous version.
ja     {date} のバージョンに戻しました。新しい内容は前のバージョンとして保持されています。
ko     {date} 버전으로 복원했습니다. 더 새로운 내용은 이전 버전으로 보관됩니다.
zh-TW  已還原 {date} 的版本。較新的內容已存成上一版。
zh-CN  已还原 {date} 的版本。较新的内容已存为上一版。
```

**為什麼不對：** 交換是雙向的，「較新」只在第一次成立。改成描述位置，兩個方向都對，也不必解釋交換。

**建議**
```
versions.previousRestored
en     Restored the version from {date}. What was on the page is now the previous version.
ja     {date} のバージョンに戻しました。直前に表示していた内容は、前のバージョンとして保持されています。
ko     {date} 버전으로 복원했습니다. 직전까지 화면에 있던 내용은 이전 버전으로 보관됩니다.
zh-TW  已還原 {date} 的版本。原本在頁面上的內容已存成上一版。
zh-CN  已还原 {date} 的版本。原本在页面上的内容已存为上一版。
```

### M4 · `versions.previousNote` — 30 天從哪一天起算

**行為依據：** `versionSnapshots.ts:13-16`：TTL 用 `keptAt`（建立副本那一刻）；版本列與確認框的 `{date}` 用的是 `savedAt`（內容最後存檔時間）。兩者可以差很多天。

**現況**
```
en     One previous version per draft, kept for 30 days.
ja     前のバージョンは下書きごとに 1 件、30 日間保持します。
ko     이전 버전은 초안마다 하나씩 30일 동안 보관합니다.
zh-TW  每份草稿保留一個上一版，為期 30 天。
zh-CN  每份草稿保留一个上一版，为期 30 天。
```

**為什麼不對：** 使用者看到「上一版 · 10月1日」，會以為 10月31日到期；實際是「取代／還原當天 + 30 天」。不是錯，是沒說清楚，而這是使用者會拿來安排備份的資訊。

**建議**
```
versions.previousNote
en     One previous version per draft, kept for 30 days from the replace or restore.
ja     前のバージョンは下書きごとに 1 件、置き換えまたは復元から 30 日間保持します。
ko     이전 버전은 초안마다 하나씩, 교체하거나 복원한 때부터 30일 동안 보관합니다.
zh-TW  每份草稿保留一個上一版，從取代或還原起算 30 天。
zh-CN  每份草稿保留一个上一版，从替换或还原起算 30 天。
```

### M5 · 25 份提示只存在於版本視窗，上傳視窗完全沒有

**行為依據：** `VersionManagerDialog.tsx:240-247` 有 `near` 分支；`ImportDialog.tsx` 只判斷 `atCap`，25–29 份時沒有任何提示。多數人是從上傳視窗加草稿。

**建議：** 不改字，`ImportDialog` 在 `25 <= count < 30` 的 idle 與 review 狀態顯示**單行** `versions.nearLimitTitle`（`role="status"`）。只放標題、不放 body：body 的「去刪一份」在這裡做不到（同 H2），標題的「還剩 N 份」就是這個視窗該給的資訊。

### M6 · `landing.compare.limit.label`「Free-tier document limit」＋具體 30 份，暗示有付費層可以解除

**行為依據：** 站上沒有付費／升級路徑（`LandingPage.tsx` 只連到競品定價頁）；`LegalPage.tsx` §8 說「若日後推出付費功能…」，`docs/legal/TERMS.md` 也還沒寫「技術上限不是付費牆」。

**現況**
```
en     Free-tier document limit   /  Up to 30 local drafts
ja     無料枠の書類数制限          /  ローカル下書きは最大 30 件
ko     무료 플랜 문서 제한         /  로컬 초안 최대 30개
zh-TW  免費方案文件上限            /  本機草稿最多 30 份
zh-CN  免费方案文件上限            /  本地草稿最多 30 份
```

**為什麼不對：** 欄位標題本來是空的承諾（我們「不限」），現在填了 30，就變成「免費層上限 30」——下一個問題一定是「付多少可以更多」。欄頭已經寫了 `Novoresume (Basic)`／`Canva (Free)`，免費層的語境不需要再靠 label 撐。

**建議：** 只改 label，值不動。
```
landing.compare.limit.label
en     Draft limit
ja     下書きの上限
ko     초안 한도
zh-TW  草稿上限
zh-CN  草稿上限
```
> Terms §8 補「技術上限不是付費牆」是另一件事（法務稿在 `copy-multi-cv.md` §2.2），本輪不急著做。

### M7 · 韓文新句的機器翻譯味：`(으)로`／`을(를)`／`은(는)` 與引號不一致

**行為依據：** 全份 `ko.ts` 只有這 6 條用單引號 `‘ ’`，其餘（含 `versions.restored`、`import.opened`）用 `“ ”`；`(으)로` 這種兩型並列只在這一輪的新句出現。

**現況**
```
import.conflictBody    ‘{name}’은(는) {time}에 마지막으로 편집되었습니다. … ‘이전 버전’으로 …
import.keepBothNamed   둘 다 유지 — ‘{name}’ 이름으로 저장
import.keepBothDone    둘 다 유지했습니다. ‘{newName}’을(를) 추가했고 ‘{name}’은(는) 그대로입니다.
import.replaced        {file}(으)로 ‘{name}’을(를) 교체했습니다. …
import.replacedUnsaved {file}(으)로 ‘{name}’을(를) 교체했지만 …
versions.restorePreviousNamed  ‘{name}’의 이전 버전으로 복원
```

**為什麼不對：** 韓文 UI 不會把兩種助詞並列給使用者讀；把名字後面接一個固定名詞（초안），助詞就唯一，句子也自然。引號改成與全份一致的 `“ ”`。

**建議**
```
import.conflictBody
“{name}” 초안은 {time}에 마지막으로 편집되었습니다. 교체하면 현재 내용이 “이전 버전”으로 30일 동안 보관되며 다른 초안은 그대로입니다.

import.keepBothNamed
둘 다 유지 — “{name}” 이름으로 저장

import.keepBothDone
둘 다 유지했습니다. “{newName}” 초안을 추가했고 “{name}” 초안은 그대로입니다.

import.replaced
“{name}” 초안을 {file} 파일로 교체했습니다. 이전 버전은 30일 동안 보관됩니다.

import.replacedUnsaved
（見 H4）

versions.restorePreviousNamed
“{name}”의 이전 버전으로 복원
```

---

## 3. low：同一批順手改，不值得單獨開一輪

| # | key | 為什麼 | 建議（只列有變的語系） |
| --- | --- | --- | --- |
| L1 | `versions.previousExpired` | 同一個 toast 同時接 `expired` 與 `missing`（`VersionManagerDialog.tsx:135,144`），但句子只解釋「30 天」；`missing` 不是過期 | en `That previous version is no longer available.`／ja `その前のバージョンはもう利用できません。`／ko `그 이전 버전은 더 이상 사용할 수 없습니다.`／zh-TW `該上一版已無法還原。`／zh-CN `该上一版已无法还原。` |
| L2 | `versions.footer` | 只說「切換時重設」，但 T3 讓取代、還原也 `clearHistory()`（`useResumeStore.ts:539,631,651`）。使用者會以為 Cmd+Z 能救回被覆蓋的內容 | en `Undo history is per draft and clears when you switch, replace or restore. Export a JSON backup before clearing site data — cv-builder does not sync to a server.`／ja `取り消し履歴は下書きごとに別で、切り替え・置き換え・復元のときに消えます。サイトデータを消す前に JSON バックアップを書き出してください。cv-builder はサーバーに同期しません。`／ko `실행 취소 기록은 초안마다 따로 있으며, 전환·교체·복원할 때 지워집니다. 사이트 데이터를 지우기 전에 JSON 백업을 내보내세요. cv-builder는 서버에 동기화하지 않습니다.`／zh-TW `復原記錄按草稿分開，切換、取代或還原時會重設。清除網站資料前請先匯出 JSON 備份 — cv-builder 不會同步到伺服器。`／zh-CN `撤销记录按草稿分开，切换、替换或还原时会重置。清除网站数据前请先导出 JSON 备份 — cv-builder 不会同步到服务器。` |
| L3 | `versions.spaceUsed` | 「this site uses」是 origin 級（含其他帳戶、service worker），現在卻和份數並排，容易被讀成「我的 CV 佔多少」。en 的破折號補語也容易被略過 | en `All data this site keeps in this browser: {used} of about {quota}`／ja `このブラウザーにこのサイトが保存しているデータ: {used}（上限 約 {quota}）`／ko `이 브라우저에 이 사이트가 저장한 데이터: {used}(최대 약 {quota})`／zh-TW `這個網站在這個瀏覽器保存的全部資料：已用 {used}，上限約 {quota}`／zh-CN `这个网站在这个浏览器保存的全部数据：已用 {used}，上限约 {quota}` |
| L4 | `versions.description` | 上一稿指定「for the account signed in here」沒落地；且「Restore a draft from your last upload」語意怪（是接續，不是還原） | en `Continue a draft from your last upload, or switch between tailored resumes. Drafts are kept in this browser for the account signed in here.`／ja `最近読み込んだ下書きの続きから始めるか、用途別の履歴書を切り替えます。下書きはこのブラウザーに、ここでログイン中のアカウント用として保存されます。`／ko `최근 가져온 초안을 이어서 작업하거나 용도별 이력서를 전환하세요. 초안은 이 브라우저에, 여기서 로그인한 계정용으로 저장됩니다.`／zh-TW `接續最近匯入的草稿，或在不同用途的履歷之間切換。草稿儲存在這個瀏覽器，屬於在此登入的帳戶。`／zh-CN `继续最近导入的草稿，或在不同用途的简历之间切换。草稿存储在这个浏览器，属于在此登录的账户。` |
| L5 | `versions.deleted` / `versions.duplicated` | T3 之後「版本」在這個清單專指「上一版」，但刪除／複製的 toast 還說「版本」，指同一份草稿 | （5 語系都改）deleted：`Draft deleted.`／`下書きを削除しました。`／`초안을 삭제했습니다.`／`已刪除草稿。`／`已删除草稿。`；duplicated：`Draft duplicated.`／`下書きを複製しました。`／`초안을 복제했습니다.`／`已複製草稿。`／`已复制草稿。` |
| L6 | `guest.exportConfirmBody` | `{count} download(s)` 是自己在 `copy-multi-cv.md` §0 禁掉的寫法；改成「已開始 N 個」就不需要複數 key | en `Downloads started: {count}. Nothing is removed until you confirm below.`／ja `ダウンロードを開始しました: {count} 件。下で確認するまで、何も削除されません。`／ko `내려받기를 시작했습니다: {count}개. 아래에서 확인하기 전에는 아무것도 삭제되지 않습니다.`／zh-TW `已開始下載 {count} 個檔案。按下下方確認前，不會移除任何草稿。`／zh-CN `已开始下载 {count} 个文件。按下确认前，不会删除任何草稿。` |
| L7 | `versions.sourceSample`（ko） | 同一個清單裡按鈕叫「예시」，badge 叫「샘플」 | `샘플` → `예시` |

---

## 4. 覆核上一輪的 8 個 key（7 PASS／1 要改）

| key | 判定 | 依據 |
| --- | --- | --- |
| `storage.unavailableTitle/Body/Retry` | **PASS** | 與 `storage.ts:316` 的 unavailable 分支相符：資料仍在、可 reload、私密模式是最常見原因；五語系語氣一致，沒有機器味 |
| `gate.storageBlockedTitle/Body` | **PASS（title 可選微調）** | body 精確（記不住的是「這個帳戶」不是登入 cookie）。title「will not remember your sign-in」略寬，但 body 立即修正，不改也可 |
| `guest.moveFailed` | **要改（medium）** | 見下 |
| `guest.exportFailed` | **PASS** | `LocalDraftsClaim.tsx:65-75` 是同步丟錯才顯示，草稿確實沒被動 |
| `login.deleteConfirm` | **PASS** | `worker/index.ts:40-94` 的 delete hook 會先清 `cv_backups`，清不掉就中止刪帳號；本機 DB 在伺服器成功後才刪（`LoginPage.tsx:172-196`），句子成立 |
| `versions.previousRestoredUnsaved` | **PASS** | 與「存檔失敗＝只在記憶體」相符，且是全批最誠實的模板（H4 照它寫） |
| `versions.restorePreviousNamed` | **PASS** | 內容正確、含草稿名；只有 ko 引號（已併入 M7） |

### `guest.moveFailed` 為什麼要改

`storageMigration.ts:104-111` 是「先寫入、讀回比對、最後才刪來源」。**刪來源失敗**時會 throw → 你看到「nothing changed」；但此時帳戶裡已經有一份了，重試會再多一份（`uniqueVersionName` 會命名成 `(2)`，不會壞，但會重複）。「nothing changed」只在寫入／比對失敗時成立。

```
guest.moveFailed
en     The drafts were not fully moved. They are still in this browser — try again, or download a copy instead. Retrying can add a second copy of a draft that already made it into the account.
ja     下書きの移動は完了していません。このブラウザーには残っています。もう一度試すか、コピーをダウンロードしてください。すでにアカウントへ移った下書きは、再試行すると 2 件になることがあります。
ko     초안이 모두 옮겨지지 않았습니다. 초안은 이 브라우저에 그대로 있습니다. 다시 시도하거나 사본을 내려받으세요. 이미 계정으로 옮겨진 초안은 다시 시도하면 두 개가 될 수 있습니다.
zh-TW  草稿沒有完全搬過去，仍留在這個瀏覽器。請再試一次，或改為下載一份。已經搬進帳戶的草稿，再試一次可能會變成兩份。
zh-CN  草稿没有完全搬过去，仍留在这个浏览器。请再试一次，或改为下载一份。已经搬进账户的草稿，再试一次可能会变成两份。
```

---

## 5. 我確認過、不用改的（避免為了改而改）

- **30 天與 `keptAt` 一致**：`snapshotFromVersion(..., keptAt=now)`，TTL `now - keptAt > 30 天`；`import.replaced` 只在存檔成功時出現，沒有提前承諾。唯一缺的是「從何時起算」→ M4。
- **`import.conflictBody` 的「other drafts are untouched」**：覆蓋只動一筆，成立。
- **`import.keepBothNamed` 的名稱預覽**：`uniqueVersionName(importedName(), 現有 names)`，按下前顯示的 `(2)`／`(3)` 就是實際存的名字，成立。
- **`import.keepBothDone` 的「舊的不變」**：`performImport({saveAs})` 不帶 `replaceVersionId`，成立。
- **三選一的順序**：`conflictChoice`、footer 按鈕、`import.discard` 三者順序一致。
- **disabled 的「保留兩份」有 `aria-describedby` 目標**：`import-keep-both-hint` 只在 `atCap` 時渲染，成立（內容錯是 H3，不是結構）。
- **25／30 門檻**：`VERSION_WARN_AT=25`、`VERSION_SOFT_CAP=30`，與 `nearLimit`／`limit` 文案及 landing 的 30 一致。
- **`previousLabel` 用 `savedAt`**：它回答「這是哪一份內容」，不是「何時到期」；到期時間交給 M4 的 note 補，不必改 label。
- **`import.conflictBody` 沒提「舊的上一版會被蓋掉」**：單層是設計決定，`previousNote` 已說「一個」，不在警告框加長句子。
- **`versions.previousExpired` 的 30 天說明**：只有在 `expired` 是常態時才值得拆兩條 key；現況是 rare race，L1 的短句就夠。
- **`import.keepBoth`（無 `Named`）沒人用**：留著無害，不值得為刪一個 key 動 5 份字典。

---

## 6. 給開發組長的落地清單

**新增 4 個 key × 5 語系**（同一顆 i18n commit）：

| key | 用在哪 |
| --- | --- |
| `versions.countOver` | `VersionManagerDialog` 份數列，`count > VERSION_SOFT_CAP` |
| `import.blockedNewImport` | `ImportDialog` 的 `blockedDraft` notice body（保留 `id="import-limit-hint"`） |
| `import.conflictChoiceAtCap` | 同名衝突 notice 的選項句，`atCap` 時取代 `conflictChoice` |
| `import.keepBothBlocked` | 同名衝突 notice 的說明，`atCap` 時取代 `versions.limitBody`（保留 `id="import-keep-both-hint"`） |

**改寫 16 個 key**：`versions.limitTitle`、`versions.addBlocked`、`versions.nearLimitBody`、`versions.limitBody`、`versions.previousRestored`、`versions.previousNote`、`import.replacedUnsaved`、`landing.compare.limit.label`（以上 medium／high）；`versions.previousExpired`、`versions.footer`、`versions.spaceUsed`、`versions.description`、`versions.deleted`、`versions.duplicated`、`guest.moveFailed`、`guest.exportConfirmBody`（low）；另 ko 專屬 `import.conflictBody`、`import.keepBothNamed`、`import.keepBothDone`、`import.replaced`、`versions.restorePreviousNamed`、`versions.sourceSample`。

**UI 位置（不是字）**
1. `ImportDialog` 25–29 份：顯示單行 `versions.nearLimitTitle`（idle＋review）。
2. 30 份同名衝突：`autoFocus` 從 disabled 的「保留兩份」移到「取代」。

**順手發現、但屬行為不是文案（請組長排，我不改）**
1. **`importResume` 非覆蓋分支沒有上限**（`useResumeStore.ts:491-585`）：雲端還原（`backup-client.ts:109`）與 guest 合併（`storageMigration.ts:104`）都能讓份數超過 30 → H1 的「31 of 30」。組長已在 `t2-review.md` §3.1／§3.2 交給 T4；T4 之前的文案用 `versions.countOver` 撐住。
2. **`adoptScopeIntoUser` 在來源讀不到時靜默 return**（`storageMigration.ts:67`）：呼叫端照樣 `finish()` reload，使用者看到「已搬過去」但其實沒搬。這會直接違反 `guest.moveFailed` 與「不會自動合併」的承諾。
3. `restoreSnapshot` 的 `missing`／`expired` 共用一個 toast（L1）。

---

## 7. 未驗證 / 待審

- 沒跑 `npm run typecheck`、`npm test`、placeholder parity（字串是載入 5 份字典人工對照；`{count}`、`{limit}`、`{used}`、`{quota}`、`{name}`、`{file}`、`{date}` 五語系一致）。
- H1 需要產品／組長決定「超過 30 是否允許」；本文件只提供不矛盾的文案，不代為決定行為。
- M6 只改 label；Terms §8「技術上限不是付費牆」與 landing 的補充句仍照 `copy-multi-cv.md` §2.2 待業主／法律審閱。
- 沒有在真機 Safari 看過用量列的數字量級；L3 的改寫不依賴數字大小。
- 品牌名（`cv-builder`）未動。
