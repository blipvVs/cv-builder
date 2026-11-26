# 多 CV × 帳號綁定：文案與法務一致性（T1／T2／T3／T4）

狀態：**待 @開發組長 審、@程式開發 實作**。本文件只寫文案與法務一致性，**沒有動 `src/`**。
依據：`.handoff/plan-multi-cv.md`（Chief 2026-11-26）、`docs/legal/PRIVACY.md`、`docs/legal/TERMS.md`、`docs/legal/DRAFT-cookie-and-subprocessors.md`、`src/i18n/locales/*.ts`（5 份 × 781 key）、`src/pages/LegalPage.tsx`、`src/components/editor/{ImportDialog,VersionManagerDialog}.tsx`、`src/components/account/EncryptedBackup.tsx`、`src/components/app/{EditorAccessGate,StorageNotice}.tsx`、`src/pages/LoginPage.tsx`、`src/lib/{backup-client,backupLimits,storage}.ts`。
寫入日期：2026-11-26。法務句不具法律效力，交業主／專業人士審閱後才生效。

---

## 0. 給實作者的四條規則

1. **key 直接照抄**，不要另創同義詞；`{佔位符}` 名稱不要改（CI 有 placeholder parity 測試）。
2. 複數用現有慣例 `*One` / `*Other`（見 `item.skillCountOne/Other`），不要用 `{count} draft(s)`。
3. `{used}`、`{quota}`、`{total}` 是**已格式化的字串**，不是數字；需要新增 `formatBytes(bytes, locale)`（本專案目前沒有），1 MB = 1,000,000 還是 1,048,576 由實作者決定但**前後端要一致**。日期用 `Intl.DateTimeFormat`。
4. 份數上限（25 提示／30 擋）**不要寫進文案**，用 `{limit}`、`{remaining}` 傳值；雲端 10 份／1.2 MB／8 MB 則寫進句子（見 §1.5），因為那是使用者要判斷「該刪誰」的依據。

本輪規模：**新增 64 key、改寫 22 key、刪除 9 key**（全部 × 5 語系，同一個 commit；逐條清單見 §5）。

---

## 1. 五語系對照

### 1.1 登入時，guest 草稿三選一（`guest.*`）

觸發：T1 把舊的無 namespace 資料或「登出狀態工作區」的內容帶到登入之後，**只問一次**，不默默合併。

| key | 說明 |
| --- | --- |
| `guest.title` | 對話框標題 |
| `guest.body` | 說明，不帶數字（數字交給 `guest.count*`） |
| `guest.countOne` / `guest.countOther` | 份數標籤 |
| `guest.bringTitle` / `guest.bringBody` | 選項 1：帶進帳號 |
| `guest.keepTitle` / `guest.keepBody` | 選項 2：留在這台裝置（**有前置條件，見下方 D1**） |
| `guest.exportTitle` / `guest.exportBody` | 選項 2 的建議替代：先下載 JSON 再刪 |
| `guest.discardTitle` / `guest.discardBody` | 選項 3：丟棄 |
| `guest.confirmDiscard` | 丟棄前的確認句 |
| `guest.moved` / `guest.kept` / `guest.exported` / `guest.discarded` | 選完後的 toast |

**`guest.title`**
- en: `Drafts from before you signed in`
- ja: `ログイン前に作成した下書き`
- ko: `로그인 전에 만든 초안`
- zh-TW: `登入前建立的草稿`
- zh-CN: `登录前创建的草稿`

**`guest.body`**
- en: `This browser still holds drafts from the signed-out workspace. Choose what happens to them — nothing is merged automatically.`
- ja: `このブラウザーには、ログアウト状態のワークスペースの下書きが残っています。どうするかを選んでください。自動で統合されることはありません。`
- ko: `이 브라우저에는 로그아웃 상태 작업 공간의 초안이 남아 있습니다. 어떻게 할지 선택하세요. 자동으로 합쳐지지 않습니다.`
- zh-TW: `這個瀏覽器還留著登出狀態工作區的草稿。請選擇怎麼處理，不會自動合併。`
- zh-CN: `这个浏览器还留着登出状态工作区的草稿。请选择怎么处理，不会自动合并。`

**`guest.countOne` / `guest.countOther`**
- en: `{count} draft` / `{count} drafts`
- ja: `{count} 件の下書き` / `{count} 件の下書き`
- ko: `{count}개의 초안` / `{count}개의 초안`
- zh-TW: `{count} 份草稿` / `{count} 份草稿`
- zh-CN: `{count} 份草稿` / `{count} 份草稿`

**`guest.bringTitle`**（`{email}`）
- en: `Move them into {email}`
- ja: `{email} に移す`
- ko: `{email} 계정으로 옮기기`
- zh-TW: `移進 {email}`
- zh-CN: `移入 {email}`

**`guest.bringBody`**
- en: `They open in your account on this browser and are removed from the signed-out workspace. Other accounts on this browser never see them.`
- ja: `このブラウザーのアカウントで開き、ログアウト状態のワークスペースからは削除します。このブラウザーの別のアカウントには表示されません。`
- ko: `이 브라우저의 계정에서 열리고 로그아웃 상태 작업 공간에서는 삭제됩니다. 이 브라우저의 다른 계정에는 보이지 않습니다.`
- zh-TW: `草稿會在你的帳戶中開啟，並從登出狀態的工作區移除。同一瀏覽器的其他帳戶不會看到。`
- zh-CN: `草稿会在你的账户中打开，并从登出状态的工作区移除。同一浏览器的其他账户不会看到。`

**`guest.keepTitle`**
- en: `Leave them on this device`
- ja: `この端末に残す`
- ko: `이 기기에 남기기`
- zh-TW: `留在這台裝置`
- zh-CN: `留在这台设备`

**`guest.keepBody`**
- en: `They stay in the signed-out workspace in this browser. Anyone who opens the editor without signing in on this browser profile can still read them.`
- ja: `このブラウザーのログアウト状態のワークスペースに残ります。このブラウザープロファイルでサインインせずにエディターを開いた人は、その内容を読めます。`
- ko: `이 브라우저의 로그아웃 상태 작업 공간에 남습니다. 이 브라우저 프로필에서 로그인하지 않고 편집기를 연 사람은 내용을 읽을 수 있습니다.`
- zh-TW: `草稿會留在這個瀏覽器的登出狀態工作區。任何人在這個瀏覽器設定檔不登入就開啟編輯器，仍然讀得到。`
- zh-CN: `草稿会留在这个浏览器的登出状态工作区。任何人在这个浏览器配置文件里不登录就打开编辑器，仍然读得到。`

**`guest.exportTitle`**
- en: `Save a copy, then remove them`
- ja: `コピーを保存してから削除`
- ko: `사본을 저장한 뒤 삭제`
- zh-TW: `先存一份，再移除`
- zh-CN: `先存一份，再移除`

**`guest.exportBody`**
- en: `Downloads each draft as a JSON file, then deletes it from this browser. Import the file again from any account.`
- ja: `各下書きを JSON ファイルとしてダウンロードし、このブラウザーから削除します。ファイルはどのアカウントからでも読み込めます。`
- ko: `각 초안을 JSON 파일로 내려받은 뒤 이 브라우저에서 삭제합니다. 파일은 어느 계정에서든 다시 가져올 수 있습니다.`
- zh-TW: `把每份草稿下載成 JSON 檔，再從這個瀏覽器刪除。之後在任何帳戶都能重新匯入。`
- zh-CN: `把每份草稿下载成 JSON 文件，再从这个浏览器删除。之后在任何账户都能重新导入。`

**`guest.discardTitle`**
- en: `Delete them`
- ja: `削除する`
- ko: `삭제`
- zh-TW: `刪除`
- zh-CN: `删除`

**`guest.discardBody`**
- en: `The drafts are removed from this browser. This cannot be undone.`
- ja: `下書きはこのブラウザーから削除されます。元に戻せません。`
- ko: `초안은 이 브라우저에서 삭제됩니다. 되돌릴 수 없습니다.`
- zh-TW: `草稿會從這個瀏覽器移除，無法復原。`
- zh-CN: `草稿会从这个浏览器移除，无法恢复。`

**`guest.confirmDiscard`**
- en: `Delete these drafts?`
- ja: `これらの下書きを削除しますか？`
- ko: `이 초안을 삭제할까요?`
- zh-TW: `要刪除這些草稿嗎？`
- zh-CN: `要删除这些草稿吗？`

**`guest.moved`**（`{count}`、`{email}`）
- en: `Moved {count} drafts into {email}.`
- ja: `{count} 件の下書きを {email} に移しました。`
- ko: `{count}개의 초안을 {email} 계정으로 옮겼습니다.`
- zh-TW: `已把 {count} 份草稿移進 {email}。`
- zh-CN: `已把 {count} 份草稿移入 {email}。`

**`guest.kept`**（`{count}`）
- en: `Left {count} drafts in the signed-out workspace.`
- ja: `{count} 件の下書きをログアウト状態のワークスペースに残しました。`
- ko: `{count}개의 초안을 로그아웃 상태 작업 공간에 남겼습니다.`
- zh-TW: `已把 {count} 份草稿留在登出狀態的工作區。`
- zh-CN: `已把 {count} 份草稿留在登出状态的工作区。`

**`guest.exported`**（`{count}`）
- en: `Downloaded {count} drafts as JSON and removed them from this browser.`
- ja: `{count} 件の下書きを JSON でダウンロードし、このブラウザーから削除しました。`
- ko: `{count}개의 초안을 JSON으로 내려받고 이 브라우저에서 삭제했습니다.`
- zh-TW: `已把 {count} 份草稿下載成 JSON，並從這個瀏覽器移除。`
- zh-CN: `已把 {count} 份草稿下载成 JSON，并从这个浏览器移除。`

**`guest.discarded`**（`{count}`）
- en: `Deleted {count} drafts from this browser.`
- ja: `このブラウザーから {count} 件の下書きを削除しました。`
- ko: `이 브라우저에서 초안 {count}개를 삭제했습니다.`
- zh-TW: `已從這個瀏覽器刪除 {count} 份草稿。`
- zh-CN: `已从这个浏览器删除 {count} 份草稿。`

> **D1（擋文案的設計問題，需 @開發組長 回答）**：現在 `/app` 必須登入才開得起來（`EditorAccessGate`），所以「留在這台裝置」的草稿在登出後**沒有任何入口讀得到**。若 T1 不打算恢復「未登入也能開編輯器」（我不建議恢復，會推翻已定案的登入牆），選項 2 必須是 `guest.exportTitle/Body`（下載 JSON 後移除），`guest.keep*` 兩個 key 就不要上線。**不要**上線一句使用者點不到結果的承諾。

### 1.2 登出與「從此裝置移除我的 CV」（`login.*`）

`LoginPage.tsx` 的 `signOut()` 目前只清 `SESSION_HINT_KEY`。新增一個**預設不勾**的勾選框，勾了才刪該 userId 的 DB；確認句要說清楚「雲端備份不受影響」。

**`login.signOutRemove`**
- en: `Also remove my CVs from this device`
- ja: `この端末から履歴書も削除する`
- ko: `이 기기에서 내 이력서도 삭제`
- zh-TW: `同時從此裝置移除我的履歷`
- zh-CN: `同时从这台设备移除我的简历`

**`login.signOutRemoveHint`**（`{email}`）
- en: `Deletes the drafts this browser stores for {email}. Encrypted cloud backups and other accounts are not affected.`
- ja: `このブラウザーが {email} 用に保存している下書きを削除します。暗号化されたクラウドバックアップと他のアカウントには影響しません。`
- ko: `이 브라우저가 {email} 계정에 저장한 초안을 삭제합니다. 암호화된 클라우드 백업과 다른 계정에는 영향을 주지 않습니다.`
- zh-TW: `會刪除這個瀏覽器為 {email} 儲存的草稿。加密雲端備份與其他帳戶不受影響。`
- zh-CN: `会删除这个浏览器为 {email} 保存的草稿。加密云端备份与其他账户不受影响。`

**`login.signOutRemoveConfirmTitle`**
- en: `Remove your CVs from this device?`
- ja: `この端末から履歴書を削除しますか？`
- ko: `이 기기에서 이력서를 삭제할까요?`
- zh-TW: `要從此裝置移除你的履歷嗎？`
- zh-CN: `要从这台设备移除你的简历吗？`

**`login.signOutRemoveConfirmBody`**（`{email}`）
- en: `The drafts stored in this browser for {email} will be deleted. This cannot be undone, and we cannot restore them — the server never had a copy. Encrypted cloud backups stay on the server.`
- ja: `このブラウザーに {email} 用として保存された下書きを削除します。元に戻せず、こちらでも復元できません（サーバーにはコピーがありません）。暗号化されたクラウドバックアップはサーバーに残ります。`
- ko: `이 브라우저에 {email} 계정으로 저장된 초안을 삭제합니다. 되돌릴 수 없고 저희도 복원할 수 없습니다(서버에 사본이 없습니다). 암호화된 클라우드 백업은 서버에 남습니다.`
- zh-TW: `這個瀏覽器為 {email} 儲存的草稿會被刪除。無法復原，我們也無法還原 — 伺服器從來沒有副本。加密雲端備份仍留在伺服器。`
- zh-CN: `这个浏览器为 {email} 保存的草稿会被删除。无法恢复，我们也无法还原 — 服务器从来没有副本。加密云端备份仍留在服务器。`

**`login.signOutRemoveConfirm`**
- en: `Remove and sign out`
- ja: `削除してログアウト`
- ko: `삭제하고 로그아웃`
- zh-TW: `移除並登出`
- zh-CN: `移除并退出登录`

**`login.signOutRemoved`**
- en: `Signed out. Your drafts were removed from this device.`
- ja: `ログアウトしました。下書きはこの端末から削除されました。`
- ko: `로그아웃했습니다. 초안은 이 기기에서 삭제되었습니다.`
- zh-TW: `已登出。草稿已從此裝置移除。`
- zh-CN: `已退出登录。草稿已从这台设备移除。`

**`login.signOutRemoveFailed`**
- en: `You are signed out, but the drafts could not be removed. Clear this site's data in your browser settings to remove them.`
- ja: `ログアウトしましたが、下書きを削除できませんでした。ブラウザーの設定でこのサイトのデータを消去してください。`
- ko: `로그아웃했지만 초안을 삭제하지 못했습니다. 브라우저 설정에서 이 사이트의 데이터를 지우세요.`
- zh-TW: `已登出，但無法移除草稿。請在瀏覽器設定中清除這個網站的資料。`
- zh-CN: `已退出登录，但无法移除草稿。请在浏览器设置中清除这个网站的数据。`

**`login.signOutKept`**（未勾選時）
- en: `Signed out. Your drafts stay in this browser for the next time you sign in here.`
- ja: `ログアウトしました。下書きはこのブラウザーに残り、次にここでログインしたときに使えます。`
- ko: `로그아웃했습니다. 초안은 이 브라우저에 남아 있으며 다음에 여기서 로그인하면 이어서 사용할 수 있습니다.`
- zh-TW: `已登出。草稿會留在這個瀏覽器，下次在此登入時可繼續使用。`
- zh-CN: `已退出登录。草稿会留在这个浏览器，下次在这里登录时可继续使用。`

> 不要寫「登出後資料會被清除」——預設**不會**清除。這是 T1 的隱私賣點，句子必須一致。

### 1.3 草稿視窗：份數、用量、軟上限、上一版（`versions.*`）

**改寫 `versions.description`**
- en: `Restore a draft from your last upload, or switch between tailored resumes. Drafts are stored in this browser for the account signed in here.`
- ja: `最近読み込んだ下書きを復元するか、用途別の履歴書を切り替えます。下書きはこのブラウザーに、ここでログイン中のアカウント用として保存されます。`
- ko: `최근 가져온 초안을 복원하거나 용도별 이력서를 전환하세요. 초안은 이 브라우저에, 여기서 로그인한 계정용으로 저장됩니다.`
- zh-TW: `還原最近匯入的草稿，或在不同用途的履歷之間切換。草稿只儲存在這個瀏覽器，並屬於在此登入的帳戶。`
- zh-CN: `还原最近导入的草稿，或在不同用途的简历之间切换。草稿只存储在这个浏览器，并属于在此登录的账户。`

**`versions.count`**（`{count}`、`{limit}`）
- en: `{count} of {limit} drafts`
- ja: `{count} / {limit} 件の下書き`
- ko: `{count}/{limit}개 초안`
- zh-TW: `{count}／{limit} 份草稿`
- zh-CN: `{count}/{limit} 份草稿`

**`versions.spaceUsed`**（`{used}`、`{quota}`，皆已格式化）
- en: `{used} of about {quota} used by this site`
- ja: `このサイトの使用量 {used}（上限 約 {quota}）`
- ko: `이 사이트 사용량 {used}(최대 약 {quota})`
- zh-TW: `這個網站已用 {used}，可用上限約 {quota}`
- zh-CN: `这个网站已用 {used}，可用上限约 {quota}`

> 用「this site」不是「your CVs」：`navigator.storage.estimate()` 算的是整個 origin。拿不到 estimate 就整行不顯示（不要顯示 0）。

**`versions.nearLimitTitle`**（`{count}`、`{remaining}`）
- en: `{count} drafts — {remaining} more before the limit`
- ja: `下書き {count} 件 — 上限まであと {remaining} 件`
- ko: `초안 {count}개 — 한도까지 {remaining}개 남음`
- zh-TW: `已有 {count} 份草稿 — 距離上限還有 {remaining} 份`
- zh-CN: `已有 {count} 份草稿 — 距上限还有 {remaining} 份`

**`versions.nearLimitBody`**（`{limit}`）
- en: `Export a draft as JSON or delete one. At {limit} drafts, new drafts and duplicates are blocked; importing over an existing draft still works.`
- ja: `下書きを JSON で書き出すか、1 件削除してください。{limit} 件に達すると新規作成と複製はできなくなりますが、既存の下書きへの読み込みは引き続き可能です。`
- ko: `초안을 JSON으로 내보내거나 하나를 삭제하세요. {limit}개에 도달하면 새 초안과 복제는 막히지만, 기존 초안에 덮어쓰는 가져오기는 계속 됩니다.`
- zh-TW: `請把草稿匯出成 JSON，或刪除一份。到 {limit} 份時，新增與複製會被擋下；覆蓋既有草稿的匯入仍可使用。`
- zh-CN: `请把草稿导出成 JSON，或删除一份。到 {limit} 份时，新建与复制会被阻止；覆盖现有草稿的导入仍可使用。`

**`versions.limitTitle`**（`{limit}`）
- en: `{limit} drafts is the limit for this browser`
- ja: `このブラウザーの上限は下書き {limit} 件です`
- ko: `이 브라우저의 초안 한도는 {limit}개입니다`
- zh-TW: `這個瀏覽器的上限是 {limit} 份草稿`
- zh-CN: `这个浏览器的上限是 {limit} 份草稿`

**`versions.limitBody`**
- en: `Delete a draft or export it as JSON before adding another. Importing over an existing draft is still allowed.`
- ja: `追加する前に下書きを削除するか JSON で書き出してください。既存の下書きへの読み込みは可能です。`
- ko: `추가하기 전에 초안을 삭제하거나 JSON으로 내보내세요. 기존 초안에 덮어쓰는 가져오기는 가능합니다.`
- zh-TW: `新增前請先刪除一份草稿或匯出成 JSON。覆蓋既有草稿的匯入仍然可用。`
- zh-CN: `新建前请先删除一份草稿或导出成 JSON。覆盖现有草稿的导入仍然可用。`

**`versions.addBlocked`**（`{limit}`，toast）
- en: `Not added: this browser already holds {limit} drafts.`
- ja: `追加しませんでした。このブラウザーにはすでに {limit} 件の下書きがあります。`
- ko: `추가하지 않았습니다. 이 브라우저에 이미 초안이 {limit}개 있습니다.`
- zh-TW: `未新增：這個瀏覽器已有 {limit} 份草稿。`
- zh-CN: `未添加：这个浏览器已有 {limit} 份草稿。`

**`versions.previousLabel`**（`{date}`，版本列上的標籤）
- en: `Previous version · {date}`
- ja: `前のバージョン · {date}`
- ko: `이전 버전 · {date}`
- zh-TW: `上一版 · {date}`
- zh-CN: `上一版 · {date}`

**`versions.previousNote`**
- en: `One previous version per draft, kept for 30 days.`
- ja: `前のバージョンは下書きごとに 1 件、30 日間保持します。`
- ko: `이전 버전은 초안마다 하나씩 30일 동안 보관합니다.`
- zh-TW: `每份草稿保留一個上一版，為期 30 天。`
- zh-CN: `每份草稿保留一个上一版，为期 30 天。`

**`versions.restorePrevious`**
- en: `Restore previous version`
- ja: `前のバージョンに戻す`
- ko: `이전 버전으로 복원`
- zh-TW: `還原上一版`
- zh-CN: `还原上一版`

**`versions.restorePreviousConfirm`**（`{date}`）
- en: `Replace what is on the page with the version from {date}? The current content is kept as the previous version.`
- ja: `ページの内容を {date} のバージョンに置き換えますか？現在の内容は前のバージョンとして保持されます。`
- ko: `페이지 내용을 {date} 버전으로 바꿀까요? 현재 내용은 이전 버전으로 보관됩니다.`
- zh-TW: `要用 {date} 的版本取代目前內容嗎？現有內容會存成上一版。`
- zh-CN: `要用 {date} 的版本替换当前内容吗？现有内容会存为上一版。`

**`versions.previousRestored`**（`{date}`）
- en: `Restored the version from {date}. The newer content is kept as the previous version.`
- ja: `{date} のバージョンに戻しました。新しい内容は前のバージョンとして保持されています。`
- ko: `{date} 버전으로 복원했습니다. 더 새로운 내용은 이전 버전으로 보관됩니다.`
- zh-TW: `已還原 {date} 的版本。較新的內容已存成上一版。`
- zh-CN: `已还原 {date} 的版本。较新的内容已存为上一版。`

**`versions.previousExpired`**
- en: `That previous version is no longer available — copies are kept for 30 days.`
- ja: `その前のバージョンは利用できません。保持期間は 30 日です。`
- ko: `그 이전 버전은 더 이상 없습니다. 보관 기간은 30일입니다.`
- zh-TW: `該上一版已不再保留 — 副本只存 30 天。`
- zh-CN: `该上一版已不再保留 — 副本只存 30 天。`

**改寫 `versions.footer`**
- en: `Undo history is per draft and resets when you switch. Drafts belong to the account signed in on this browser; cloud backups are manual and never sync on their own.`
- ja: `取り消し履歴は下書きごとで、切り替えるとリセットされます。下書きはこのブラウザーでログイン中のアカウントのもので、クラウドバックアップは手動で、自動同期はしません。`
- ko: `실행 취소 기록은 초안별이며 전환하면 초기화됩니다. 초안은 이 브라우저에서 로그인한 계정의 것이고, 클라우드 백업은 수동이며 자동으로 동기화되지 않습니다.`
- zh-TW: `復原記錄按草稿分開，切換時會重設。草稿屬於這個瀏覽器上登入的帳戶；雲端備份要手動操作，不會自動同步。`
- zh-CN: `撤销记录按草稿分开，切换时会重置。草稿属于这个浏览器上登录的账户；云端备份需手动操作，不会自动同步。`

> **Safari 用詞**：不要寫「Safari 一定會刪」。寫「may delete site data after seven days without a visit」（見 `storage.body`）。`requestPersistentStorage()` 在 Chrome 有效、Safari 多半忽略——文案不能承諾「已永久保留」。

### 1.4 上傳衝突三選一與覆蓋後提示（`import.*`）

現況只有「取代／丟棄」兩個選項，且 `performImport` 覆蓋後 `clearHistory()`。T3 加了 `previous` 之後，句子必須說出「上一版留 30 天」。

**改寫 `import.conflictBody`**（`{name}`、`{time}`）
- en: `“{name}” was last edited {time}. Replacing it keeps the current version as “previous” for 30 days; other drafts are untouched.`
- ja: `「{name}」は {time} に最後に編集されました。置き換えると現在の内容は「前のバージョン」として 30 日間保持され、他の下書きには影響しません。`
- ko: `‘{name}’은(는) {time}에 마지막으로 편집되었습니다. 교체하면 현재 내용이 ‘이전 버전’으로 30일 동안 보관되며 다른 초안은 그대로입니다.`
- zh-TW: `「{name}」最後編輯於 {time}。取代會把現有內容存成上一版，保留 30 天；其他草稿不受影響。`
- zh-CN: `“{name}”最后编辑于 {time}。替换会把现有内容存为上一版，保留 30 天；其他草稿不受影响。`

**改寫 `import.conflictChoice`**
- en: `Replace it, keep both, or discard the new import.`
- ja: `置き換える、両方残す、新しい読み込みを破棄、から選んでください。`
- ko: `교체, 둘 다 유지, 새 가져오기 버리기 중에서 선택하세요.`
- zh-TW: `選「取代」、「保留兩份」，或「放棄這次匯入」。`
- zh-CN: `选“替换”、“保留两份”，或“放弃这次导入”。`

**`import.keepBoth`**
- en: `Keep both`
- ja: `両方残す`
- ko: `둘 다 유지`
- zh-TW: `保留兩份`
- zh-CN: `保留两份`

**`import.keepBothNamed`**（`{name}`，footer 按鈕；`{name}` 是自動產生的 `… (2)`）
- en: `Keep both — save as “{name}”`
- ja: `両方残す — 「{name}」として保存`
- ko: `둘 다 유지 — ‘{name}’ 이름으로 저장`
- zh-TW: `保留兩份 — 存成「{name}」`
- zh-CN: `保留两份 — 存为“{name}”`

**`import.keepBothDone`**（`{name}` 舊、`{newName}` 新）
- en: `Kept both: “{newName}” added, “{name}” unchanged.`
- ja: `両方残しました。「{newName}」を追加し、「{name}」はそのままです。`
- ko: `둘 다 유지했습니다. ‘{newName}’을(를) 추가했고 ‘{name}’은(는) 그대로입니다.`
- zh-TW: `已保留兩份：新增「{newName}」，「{name}」不變。`
- zh-CN: `已保留两份：新增“{newName}”，“{name}”不变。`

**改寫 `import.replaced`**（`{name}`、`{file}`）
- en: `Replaced “{name}” with {file}. The previous version is kept for 30 days.`
- ja: `{file} で「{name}」を置き換えました。前のバージョンは 30 日間保持されます。`
- ko: `{file}(으)로 ‘{name}’을(를) 교체했습니다. 이전 버전은 30일 동안 보관됩니다.`
- zh-TW: `已用 {file} 取代「{name}」。上一版會保留 30 天。`
- zh-CN: `已用 {file} 替换“{name}”。上一版会保留 30 天。`

**`import.replacedUnsaved`**（`{name}`、`{file}`；修掉現在覆蓋失敗卻顯示「已匯入 N 個章節」的錯句）
- en: `Replaced “{name}” with {file}, but the draft could not be saved — browser storage may be full.`
- ja: `{file} で「{name}」を置き換えましたが、下書きを保存できませんでした。ブラウザーの空き容量が不足している可能性があります。`
- ko: `{file}(으)로 ‘{name}’을(를) 교체했지만 초안을 저장하지 못했습니다. 브라우저 저장 공간이 가득 찼을 수 있습니다.`
- zh-TW: `已用 {file} 取代「{name}」，但無法儲存草稿 — 瀏覽器儲存空間可能已滿。`
- zh-CN: `已用 {file} 替换“{name}”，但无法保存草稿 — 浏览器存储空间可能已满。`

> 三個選項的**按鈕順序**建議：`保留兩份`（安全、預設焦點）→ `取代`（danger）→ `放棄這次匯入`（ghost）。現在 footer 把 danger 放右邊，維持即可，但「保留兩份」必須是 primary，不要讓「一蓋就沒」成為最容易按的那顆。

### 1.5 雲端備份列表（`backup.*`）

`EncryptedBackup.tsx` 從「單份面板」改成「列表」。以下 key 取代舊的單份字串。

**改寫 `backup.title`**
- en: `Encrypted cloud backups`
- ja: `暗号化クラウドバックアップ`
- ko: `암호화 클라우드 백업`
- zh-TW: `加密雲端備份`
- zh-CN: `加密云端备份`

**改寫 `backup.description`**（`{email}`）
- en: `Optional. Each copy is encrypted in this tab with your passphrase before it leaves the browser, so the server stores ciphertext it cannot read. Signed in as {email}.`
- ja: `任意。各コピーはブラウザーを離れる前に、このタブでパスフレーズにより暗号化されます。サーバーには読めない暗号文だけが保存されます。ログイン中：{email}。`
- ko: `선택 사항. 각 사본은 브라우저를 떠나기 전에 이 탭에서 암호로 암호화되며, 서버에는 읽을 수 없는 암호문만 저장됩니다. 로그인: {email}.`
- zh-TW: `選填。每份副本離開瀏覽器前，都會在這個分頁用你的密語加密，伺服器只存它讀不到的密文。登入身分：{email}。`
- zh-CN: `选填。每份副本离开浏览器前，都会在这个标签页用你的口令加密，服务器只存它读不到的密文。登录身份：{email}。`

**`backup.upload`**（`{name}`＝目前草稿名）
- en: `Upload “{name}”`
- ja: `「{name}」をアップロード`
- ko: `‘{name}’ 업로드`
- zh-TW: `上傳「{name}」`
- zh-CN: `上传“{name}”`

**`backup.uploadHint`**
- en: `Encrypts the draft you are editing now and adds a copy to the cloud.`
- ja: `いま編集中の下書きを暗号化して、クラウドにコピーを追加します。`
- ko: `지금 편집 중인 초안을 암호화해 클라우드에 사본을 추가합니다.`
- zh-TW: `把目前編輯中的草稿加密後，在雲端加一份副本。`
- zh-CN: `把当前编辑中的草稿加密后，在云端加一份副本。`

**`backup.download`**
- en: `Download`
- ja: `ダウンロード`
- ko: `내려받기`
- zh-TW: `下載`
- zh-CN: `下载`

**改寫 `backup.deleteAria`**（`{name}`）
- en: `Delete cloud backup {name}`
- ja: `クラウドバックアップ {name} を削除`
- ko: `클라우드 백업 {name} 삭제`
- zh-TW: `刪除雲端備份 {name}`
- zh-CN: `删除云端备份 {name}`

**`backup.replaceDoc`**（`{name}`，只用在「同一份再上傳」）
- en: `Replace “{name}”`
- ja: `「{name}」を置き換える`
- ko: `‘{name}’ 교체`
- zh-TW: `取代「{name}」`
- zh-CN: `替换“{name}”`

**`backup.emptyTitle`**
- en: `No cloud backups yet`
- ja: `クラウドバックアップはまだありません`
- ko: `아직 클라우드 백업이 없습니다`
- zh-TW: `還沒有雲端備份`
- zh-CN: `还没有云端备份`

**`backup.emptyBody`**
- en: `Upload the draft you are editing to keep an encrypted copy on the server. Restoring it needs the passphrase — nobody here can reset it.`
- ja: `編集中の下書きをアップロードすると、サーバーに暗号化コピーを保管できます。復元にはパスフレーズが必要で、こちらで再設定はできません。`
- ko: `편집 중인 초안을 업로드하면 서버에 암호화 사본을 보관할 수 있습니다. 복원에는 암호가 필요하며, 저희가 재설정할 수 없습니다.`
- zh-TW: `把編輯中的草稿上傳，就能在伺服器留一份加密副本。還原需要那組密語，我們無法代為重設。`
- zh-CN: `把编辑中的草稿上传，就能在服务器留一份加密副本。还原需要那组口令，我们无法代为重置。`

**`backup.count`**（`{count}`、`{limit}`、`{used}`、`{total}` 已格式化）
- en: `{count} of {limit} backups · {used} of {total} used`
- ja: `バックアップ {count} / {limit} 件 · 使用量 {used} / {total}`
- ko: `백업 {count}/{limit}개 · 사용량 {used}/{total}`
- zh-TW: `備份 {count}／{limit} 份 · 已用 {used}／{total}`
- zh-CN: `备份 {count}/{limit} 份 · 已用 {used}/{total}`

**`backup.limitTitle`**
- en: `Cloud backup limit reached`
- ja: `クラウドバックアップの上限に達しました`
- ko: `클라우드 백업 한도에 도달했습니다`
- zh-TW: `已達雲端備份上限`
- zh-CN: `已达云端备份上限`

**`backup.limitBody`**
- en: `Delete a backup to free space. Each backup can be up to 1.2 MB encrypted, and an account can store 8 MB in total.`
- ja: `容量を空けるにはバックアップを削除してください。1 件あたり暗号文で最大 1.2 MB、アカウント全体で 8 MB までです。`
- ko: `공간을 확보하려면 백업을 삭제하세요. 백업 하나는 암호문 기준 최대 1.2MB, 계정 전체는 8MB까지입니다.`
- zh-TW: `刪除一份備份以騰出空間。每份加密後上限 1.2 MB，每個帳戶合計 8 MB。`
- zh-CN: `删除一份备份以腾出空间。每份加密后上限 1.2 MB，每个账户合计 8 MB。`

**`backup.perDocLimit`**
- en: `This draft is too large to encrypt into one backup. Shrink the photo (480 px is enough) and try again, or export a local JSON backup instead.`
- ja: `この下書きは 1 件のバックアップに収まらない大きさです。写真を縮小する（480 px で十分）か、ローカルの JSON バックアップを書き出してください。`
- ko: `이 초안은 백업 하나에 담기에는 너무 큽니다. 사진을 줄이거나(480px면 충분합니다) 로컬 JSON 백업으로 내보내세요.`
- zh-TW: `這份草稿太大，無法存成一份備份。請縮小照片（480 px 已足夠）再試，或改為匯出本機 JSON 備份。`
- zh-CN: `这份草稿太大，无法存成一份备份。请缩小照片（480 px 已足够）再试，或改为导出本地 JSON 备份。`

> `backupTooLargeMessage()` 現在是硬編碼英文、且被 Worker 共用。**Worker 沒有人翻譯**，所以：client 端改為依 `ciphertext.length` 判斷並顯示 `backup.perDocLimit`（可帶 `{sizeKb}`、`{overKb}`，需要的話加 key），Worker 回應繼續用英文＋`413`；前端不要把 Worker 的英文 `error` 字串直接印給使用者（見 §5 的 `backupTooLargeMessage` 需求）。

**`backup.migrated`**（`{name}`）
- en: `Your earlier backup was moved here as “{name}”. Nothing else changed.`
- ja: `以前のバックアップを「{name}」としてここに移しました。ほかの変更はありません。`
- ko: `이전 백업을 ‘{name}’(으)로 이곳에 옮겼습니다. 다른 변경은 없습니다.`
- zh-TW: `你之前的備份已移到这里，名為「{name}」。其他內容沒有變動。`
- zh-CN: `你之前的备份已移到这里，名为“{name}”。其他内容没有变动。`

**`backup.migrateFailed`**
- en: `Your earlier backup could not be moved yet. It is still stored on the server; reload this page to try again.`
- ja: `以前のバックアップはまだ移せませんでした。サーバーには残っています。このページを再読み込みして再試行してください。`
- ko: `이전 백업을 아직 옮기지 못했습니다. 서버에는 그대로 있습니다. 이 페이지를 새로 고쳐 다시 시도하세요.`
- zh-TW: `之前的備份尚未移過來，仍留在伺服器。請重新載入此頁再試。`
- zh-CN: `之前的备份尚未移过来，仍留在服务器。请重新加载此页再试。`

**`backup.legacyName`**（遷移列的預設名稱，`legacy` 列的 `name` 為空時）
- en: `Migrated backup`
- ja: `移行したバックアップ`
- ko: `이전된 백업`
- zh-TW: `移轉過來的備份`
- zh-CN: `迁移过来的备份`

**`backup.deleteOneConfirm`**（`{name}`）
- en: `Delete the cloud backup “{name}”? This cannot be undone. The draft in this browser is not affected.`
- ja: `クラウドバックアップ「{name}」を削除しますか？元に戻せません。このブラウザーの下書きには影響しません。`
- ko: `클라우드 백업 ‘{name}’을(를) 삭제할까요? 되돌릴 수 없습니다. 이 브라우저의 초안에는 영향이 없습니다.`
- zh-TW: `要刪除雲端備份「{name}」嗎？無法復原。這個瀏覽器內的草稿不受影響。`
- zh-CN: `要删除云端备份“{name}”吗？无法恢复。这个浏览器内的草稿不受影响。`

**`backup.deletedOne`**（`{name}`）
- en: `Cloud backup “{name}” deleted.`
- ja: `クラウドバックアップ「{name}」を削除しました。`
- ko: `클라우드 백업 ‘{name}’을(를) 삭제했습니다.`
- zh-TW: `已刪除雲端備份「{name}」。`
- zh-CN: `已删除云端备份“{name}”。`

**`backup.uploadDone`**（`{name}`）
- en: `Encrypted backup “{name}” uploaded. The server received ciphertext only.`
- ja: `暗号化バックアップ「{name}」をアップロードしました。サーバーが受け取ったのは暗号文だけです。`
- ko: `암호화 백업 ‘{name}’을(를) 업로드했습니다. 서버는 암호문만 받았습니다.`
- zh-TW: `已上傳加密備份「{name}」。伺服器只收到密文。`
- zh-CN: `已上传加密备份“{name}”。服务器只收到密文。`

**`backup.encrypting`**
- en: `Encrypting…`
- ja: `暗号化中…`
- ko: `암호화 중…`
- zh-TW: `正在加密…`
- zh-CN: `正在加密…`

**改寫 `backup.restored`**（`{name}`，統一用「draft」不用「version」）
- en: `Restored “{name}” and opened it as a new draft in this browser.`
- ja: `「{name}」を復元し、このブラウザーに新しい下書きとして開きました。`
- ko: `‘{name}’을(를) 복원해 이 브라우저에 새 초안으로 열었습니다.`
- zh-TW: `已還原「{name}」，並在這個瀏覽器開成新草稿。`
- zh-CN: `已还原“{name}”，并在这个浏览器打开成新草稿。`

**可刪除的舊 key**（T4 落地同一個 commit，五語系一起刪，否則 parity 測試會紅）：
`backup.create`、`backup.replace`、`backup.defaultName`、`backup.on`、`backup.notSetUp`、`backup.saved`、`backup.deleteConfirm`、`backup.deleted`、`backup.updated`。
保留：`backup.checking`、`backup.restore`、`backup.warningSave`、`backup.warningRestore`、`backup.passphrase`、`backup.confirmPassphrase`、`backup.phMin`、`backup.phYour`、`backup.phAgain`、`backup.encryptSave`、`backup.decryptRestore`、`backup.errStatus`、`backup.errShort`、`backup.errMismatch`、`backup.errSave`、`backup.errRestore`、`backup.errDelete`。

### 1.6 「這台裝置」vs「雲端」，以及儲存提示（`backup.device*`、`storage.*`）

這是全篇最重要的一組：**使用者最大的誤解會是「我上傳了，所以另一台電腦會自動有」**。

**`backup.deviceTitle`**
- en: `This device`
- ja: `この端末`
- ko: `이 기기`
- zh-TW: `這台裝置`
- zh-CN: `这台设备`

**`backup.deviceBody`**
- en: `Drafts saved in this browser for the signed-in account. They open offline and are never uploaded unless you upload them.`
- ja: `ログイン中のアカウント用として、このブラウザーに保存された下書き。オフラインでも開け、自分でアップロードしない限り送信されません。`
- ko: `로그인한 계정용으로 이 브라우저에 저장된 초안입니다. 오프라인에서도 열리며, 직접 업로드하지 않는 한 전송되지 않습니다.`
- zh-TW: `這個瀏覽器為登入帳戶儲存的草稿。可離線開啟，除非你自己上傳，否則不會送出。`
- zh-CN: `这个浏览器为登录账户保存的草稿。可离线打开，除非你自己上传，否则不会传出。`

**`backup.cloudTitle`**
- en: `Cloud`
- ja: `クラウド`
- ko: `클라우드`
- zh-TW: `雲端`
- zh-CN: `云端`

**`backup.cloudBody`**
- en: `Copies you upload by hand. Restoring one downloads it and opens it as a new draft here.`
- ja: `手動でアップロードしたコピー。復元するとダウンロードされ、ここに新しい下書きとして開きます。`
- ko: `직접 업로드한 사본입니다. 복원하면 내려받아 이곳에 새 초안으로 열립니다.`
- zh-TW: `你手動上傳的副本。還原時會下載，並在這裡開成一份新草稿。`
- zh-CN: `你手动上传的副本。还原时会下载，并在这里打开成一份新草稿。`

**`backup.separationNote`**（放在兩個清單之間，視覺上要能一眼看到）
- en: `The two are separate: editing here never updates a cloud copy, and restoring never overwrites this device.`
- ja: `この 2 つは別です。ここでの編集がクラウドのコピーを更新することはなく、復元がこの端末の内容を上書きすることもありません。`
- ko: `둘은 별개입니다. 여기서 편집해도 클라우드 사본이 갱신되지 않고, 복원해도 이 기기의 내용을 덮어쓰지 않습니다.`
- zh-TW: `兩者分開：在這裡編輯不會更新雲端副本，還原也不會覆蓋這台裝置的內容。`
- zh-CN: `两者分开：在这里编辑不会更新云端副本，还原也不会覆盖这台设备的内容。`

**改寫 `storage.title`**
- en: `Your CVs are saved in this browser only.`
- ja: `履歴書はこのブラウザーにのみ保存されます。`
- ko: `이력서는 이 브라우저에만 저장됩니다.`
- zh-TW: `你的履歷只儲存在這個瀏覽器。`
- zh-CN: `你的简历只存储在这个浏览器。`

**改寫 `storage.body`**
- en: `They are not synced to other devices or browsers. Clearing site data, private windows, or the browser reclaiming space will remove them — Safari may delete site data after seven days without a visit. Export a JSON backup or upload an encrypted cloud copy.`
- ja: `他の端末やブラウザーとは同期しません。サイトデータの消去、プライベートウィンドウ、ブラウザーによる容量の解放で削除されます。Safari は 7 日間訪問がないとサイトデータを削除することがあります。JSON バックアップを書き出すか、暗号化したクラウドコピーをアップロードしてください。`
- ko: `다른 기기나 브라우저와 동기화되지 않습니다. 사이트 데이터 삭제, 시크릿 모드, 브라우저의 공간 확보로 삭제되며, Safari는 7일 동안 방문하지 않으면 사이트 데이터를 지울 수 있습니다. JSON 백업을 내보내거나 암호화된 클라우드 사본을 업로드하세요.`
- zh-TW: `不會同步到其他裝置或瀏覽器。清除網站資料、私密瀏覽，或瀏覽器回收空間都會移除它們 — Safari 可能在七天沒有造訪後刪除網站資料。請匯出 JSON 備份，或上傳一份加密雲端副本。`
- zh-CN: `不会同步到其他设备或浏览器。清除网站数据、无痕模式，或浏览器回收空间都会移除它们 — Safari 可能在七天没有访问后删除网站数据。请导出 JSON 备份，或上传一份加密云端副本。`

### 1.7 需同步修正的既有句（不是新增功能，是現在就與事實不符）

| key | 現況問題 | 建議新句（en） |
| --- | --- | --- |
| `gate.localBody` | 沒說「同一瀏覽器不同帳號各自分開」，T1 上線後等於漏講最重要的隱私改善 | `The CV you write here is kept in this browser's local storage, separated by the account signed in here — a second account on the same browser gets its own drafts, not yours.` |
| `login.leadSignedIn` | 「your CV still lives in this browser」單數，且沒說分帳戶 | `The account only covers the cloud layer. Your drafts live in this browser, separated by the account signed in here, unless you upload an encrypted backup.` |
| `login.asideAccountSub` | 寫 `E2EE backup · cross-device · share links` — **分享連結不存在**，`cross-device` 讀起來像自動同步 | `E2EE backup · manual restore · no auto-sync` |
| `login.asideList1` | 「履歷留在瀏覽器」在雲端備份存在時容易被讀成「伺服器什麼都不知道」 | `The CV content stays in this browser, never on our server.` |
| `topbar.localTitle` | 沒說分帳戶；「turn on」暗示是一個開關而不是一次上傳 | `Stored in this browser's IndexedDB for the account signed in here. Only uploaded if you upload an encrypted backup.` |
| `landing.compare.limit.us` | `No limit on local drafts` — T2 之後是 30 份軟上限，**這句會變成不實** | `Up to 30 local drafts` |
| `landing.feature.local.body` | 寫 `no account wall before you can export` — 現在必須登入才開得起來，已不實 | `Your CV lives in this browser's IndexedDB. Drafts are separated by the account signed in here, nothing is uploaded by default, and encrypted backup is opt-in and stores ciphertext only.` |
| `landing.privacy.body` | 「ciphertext it cannot decrypt」正確，但沒說伺服器看得到備份的**存在與標籤** | `No server can read your CV. The working copy lives in IndexedDB inside your browser, separated by the account signed in there; parsing uses pdf.js and mammoth on your machine. The only opt-in upload is an encrypted backup, which the Worker stores as ciphertext it cannot decrypt — it can see that a backup exists, its label, size and update time, never its contents. Remote fonts, tracking scripts and ad networks are not part of the editor.` |
| `landing.privacy.bullet3` | 單數「backup … delete it」 | `Optional encrypted backups store ciphertext only, one per document you choose, and you can delete any of them at any time.` |
| `landing.faq.clear.a` | 只說「clearing data」，沒提 Safari 驅逐，也沒提分帳戶 | `The drafts stored in this browser for the signed-in account are removed. Safari may also delete site data after seven days without a visit. That is why the app offers a JSON backup and an encrypted cloud copy — treat the browser as the working copy, not the only long-term archive.` |
| `landing.faq.upload.a` | `only ciphertext leaves the device` 正確但沒說 metadata | `No. Parsing, editing, previewing and PDF generation all run in your browser. If you upload an encrypted backup, only ciphertext leaves the device; the server can see its label, size and update time, not the content.` |

上述 11 句的英文在表格裡，下面只列 ja／ko／zh-TW／zh-CN（避免同一句英文存兩份、日後改一邊）。

**`gate.localBody`**
- ja: `ここで書いた履歴書はこのブラウザーのローカルストレージに保存され、ここでログインしたアカウントごとに分かれます。同じブラウザーで別のアカウントにログインしても、あなたの下書きは表示されません。`
- ko: `여기서 작성한 이력서는 이 브라우저의 로컬 저장소에 보관되며, 여기서 로그인한 계정별로 나뉩니다. 같은 브라우저의 다른 계정에는 당신의 초안이 보이지 않습니다.`
- zh-TW: `你在這裡撰寫的履歷存在這個瀏覽器的本地儲存，並按在此登入的帳戶分開 — 同一瀏覽器的另一個帳戶只會看到自己的草稿，不會看到你的。`
- zh-CN: `你在这里撰写的简历存在这个浏览器的本地存储，并按在此登录的账户分开 — 同一浏览器的另一个账户只会看到自己的草稿，不会看到你的。`

**`login.leadSignedIn`**
- ja: `アカウントが対象とするのはクラウド部分だけです。下書きはこのブラウザーに、ここでログインしたアカウント用として保存されます（暗号化バックアップをアップロードした場合を除く）。`
- ko: `계정은 클라우드 부분만 담당합니다. 초안은 암호화 백업을 업로드하지 않는 한, 이 브라우저에 로그인한 계정용으로 저장됩니다.`
- zh-TW: `帳戶只涵蓋雲端部分。除非你上傳加密備份，草稿都留在這個瀏覽器，並按在此登入的帳戶分開。`
- zh-CN: `账户只涵盖云端部分。除非你上传加密备份，草稿都留在这个浏览器，并按在此登录的账户分开。`

**`login.asideAccountSub`**
- ja: `E2EE バックアップ · 手動で復元 · 自動同期なし`
- ko: `E2EE 백업 · 수동 복원 · 자동 동기화 없음`
- zh-TW: `端對端加密備份 · 手動還原 · 不會自動同步`
- zh-CN: `端到端加密备份 · 手动还原 · 不会自动同步`

**`login.asideList1`**
- ja: `履歴書の内容はこのブラウザーに留まり、当社のサーバーには置かれません。`
- ko: `이력서 내용은 이 브라우저에 남고, 저희 서버에는 없습니다.`
- zh-TW: `履歷內容留在這個瀏覽器，不在我們的伺服器。`
- zh-CN: `简历内容留在这个浏览器，不在我们的服务器。`

**`topbar.localTitle`**
- ja: `ここでログイン中のアカウント用として、このブラウザーの IndexedDB に保存されます。暗号化バックアップをアップロードしたときだけ送信されます。`
- ko: `여기서 로그인한 계정용으로 이 브라우저의 IndexedDB에 저장됩니다. 암호화 백업을 업로드할 때만 전송됩니다.`
- zh-TW: `存在這個瀏覽器為登入帳戶而設的 IndexedDB。只有你上傳加密備份時才會送出。`
- zh-CN: `存在这个浏览器为登录账户而设的 IndexedDB。只有你上传加密备份时才会传出。`

**`landing.compare.limit.us`**
- ja: `ローカル下書きは最大 30 件`
- ko: `로컬 초안 최대 30개`
- zh-TW: `本機草稿最多 30 份`
- zh-CN: `本地草稿最多 30 份`

**`landing.feature.local.body`**
- ja: `履歴書はこのブラウザーの IndexedDB に保存されます。下書きはここでログインしたアカウントごとに分かれ、既定では何もアップロードされません。暗号化バックアップは任意で、暗号文のみを保存します。`
- ko: `이력서는 이 브라우저의 IndexedDB에 저장됩니다. 초안은 여기서 로그인한 계정별로 나뉘고, 기본적으로 아무것도 업로드되지 않으며, 암호화 백업은 선택 사항으로 암호문만 저장합니다.`
- zh-TW: `履歷存在這個瀏覽器的 IndexedDB。草稿按在此登入的帳戶分開，預設不上傳任何內容；加密備份是選填的，只存密文。`
- zh-CN: `简历存在这个浏览器的 IndexedDB。草稿按在此登录的账户分开，默认不上传任何内容；加密备份是选填的，只存密文。`

**`landing.privacy.body`**
- ja: `サーバーが履歴書を読むことはできません。作業コピーはブラウザーの IndexedDB に、そこでのログインアカウントごとに分かれて存在し、解析は pdf.js と mammoth が端末上で行います。任意のアップロードは暗号化バックアップだけで、Worker は復号できない暗号文として保存します。バックアップの存在、ラベル、サイズ、更新日時は見えますが、中身は見えません。外部フォント、追跡スクリプト、広告ネットワークはエディターに含まれていません。`
- ko: `서버는 이력서를 읽을 수 없습니다. 작업 사본은 브라우저의 IndexedDB에, 그곳에서 로그인한 계정별로 나뉘어 있고, 분석은 pdf.js와 mammoth가 기기에서 수행합니다. 선택 사항인 업로드는 암호화 백업뿐이며, Worker는 복호화할 수 없는 암호문으로 저장합니다. 백업의 존재, 이름, 크기, 수정 시각은 볼 수 있지만 내용은 볼 수 없습니다. 원격 글꼴, 추적 스크립트, 광고 네트워크는 편집기에 없습니다.`
- zh-TW: `沒有伺服器能讀取你的履歷。工作副本存在瀏覽器的 IndexedDB，並按在那裡登入的帳戶分開；解析由 pdf.js 與 mammoth 在你自己的裝置上完成。唯一選填的上傳是加密備份，Worker 只以無法解密的密文儲存 — 它看得到有一份備份、它的名稱、大小與更新時間，但看不到內容。遠端字型、追蹤腳本與廣告網絡都不屬於這個編輯器。`
- zh-CN: `没有服务器能读取你的简历。工作副本存在浏览器的 IndexedDB，并按在那里登录的账户分开；解析由 pdf.js 与 mammoth 在你自己的设备上完成。唯一选填的上传是加密备份，Worker 只以无法解密的密文存储 — 它看得到有一份备份、它的名称、大小与更新时间，但看不到内容。远程字体、跟踪脚本与广告网络都不属于这个编辑器。`

**`landing.privacy.bullet3`**
- ja: `任意の暗号化バックアップは暗号文のみを保存し、選んだ文書ごとに 1 件ずつ作れます。いつでも削除できます。`
- ko: `선택 사항인 암호화 백업은 암호문만 저장하며, 선택한 문서마다 하나씩 만들 수 있고 언제든 삭제할 수 있습니다.`
- zh-TW: `選填的加密備份只存密文，可為你選擇的每份文件各存一份，而且隨時可以刪除。`
- zh-CN: `选填的加密备份只存密文，可为你选择的每份文件各存一份，而且随时可以删除。`

**`landing.faq.clear.a`**
- ja: `このブラウザーにログイン中のアカウント用として保存された下書きが削除されます。Safari は 7 日間訪問がないとサイトデータを削除することがあります。だからこそ JSON バックアップと暗号化クラウドコピーがあり、ブラウザーは作業コピーであって唯一の長期保管場所ではありません。`
- ko: `이 브라우저에 로그인한 계정용으로 저장된 초안이 삭제됩니다. Safari는 7일 동안 방문하지 않으면 사이트 데이터를 지울 수 있습니다. 그래서 JSON 백업과 암호화된 클라우드 사본이 있으며, 브라우저는 작업 사본일 뿐 유일한 장기 보관소가 아닙니다.`
- zh-TW: `這個瀏覽器為登入帳戶儲存的草稿會被移除。Safari 也可能在七天沒有造訪後刪除網站資料。所以我們提供 JSON 備份與加密雲端副本 — 瀏覽器是工作副本，不是唯一的長期保存處。`
- zh-CN: `这个浏览器为登录账户保存的草稿会被移除。Safari 也可能在七天没有访问后删除网站数据。所以我们提供 JSON 备份与加密云端副本 — 浏览器是工作副本，不是唯一的长期保存处。`

**`landing.faq.upload.a`**
- ja: `いいえ。解析、編集、プレビュー、PDF 生成はすべてブラウザーで行われます。暗号化バックアップをアップロードした場合だけ、暗号文が端末を離れます。サーバーが見えるのはラベル、サイズ、更新日時だけで、内容は見えません。`
- ko: `아니요. 분석, 편집, 미리보기, PDF 생성은 모두 브라우저에서 실행됩니다. 암호화 백업을 업로드할 때만 암호문이 기기를 떠나며, 서버는 이름, 크기, 수정 시각만 볼 수 있고 내용은 볼 수 없습니다.`
- zh-TW: `不會。解析、編輯、預覽與 PDF 產生都在你的瀏覽器完成。只有你上傳加密備份時，密文才會離開裝置；伺服器看得到名稱、大小與更新時間，看不到內容。`
- zh-CN: `不会。解析、编辑、预览与 PDF 生成都在你的浏览器完成。只有你上传加密备份时，密文才会离开设备；服务器看得到名称、大小与更新时间，看不到内容。`

---

## 2. 法務一致性檢查

判準：T1 讓「同一瀏覽器、不同帳號」變成隔離空間；T4 讓「一人一份、存一次蓋一次」變成「多份密文＋列表」。任何寫成單數、寫成「我們收不到任何東西」、或寫成「資料會一直在」的句子，都要改。

### 2.1 Privacy：會變得不準確的句子

| § | 現行句（`LegalPage.tsx`） | 為什麼不準 | 建議新句（英文頁面用） |
| --- | --- | --- | --- |
| lead | “The document you create is stored in your browser, not on a cv-builder document server.” | 單數；且現在可以有多份加密備份留在伺服器 | “The documents you create are stored in your browser, not on a cv-builder document server. Encrypted backups, if you choose to create them, are stored as ciphertext only.” |
| §1 | “Your CV, photos, drafts and theme stay in your browser (IndexedDB) unless you create an encrypted backup.” | 沒有說「按帳號分開」；T1 之後使用者的隱私預期正是這一條 | “Your CVs, photos, drafts and theme stay in this browser's storage, separated by the account signed in there, unless you upload an encrypted backup.” |
| §1 | “You do not need an account to edit or export a CV.” | **今天就已不實**：`EditorAccessGate` 要求登入才開得起來（不是 T1/T4 造成的，但同一次修） | “A free sign-in is needed to open the editor; the CV is still written, stored and exported in this browser.” |
| §2 | “The editor stores your resume versions, theme settings and interface preferences in your browser … It remains until you clear it, use a private window that discards it, or the browser evicts it under storage pressure.” | 沒有說分帳號、多份、Safari 的七天驅逐；「evicts under storage pressure」太抽象 | “The editor stores your resume drafts, theme settings and interface preferences in this browser (IndexedDB and, for small preferences, localStorage), separated by the account signed in there. This data is not transmitted to us. It remains until you delete it, clear site data, use a private window, or the browser removes it — Safari may delete site data after seven days without a visit, and any browser may reclaim space.” |
| §4 | “…only if you explicitly create one — an encrypted backup of your document. … We receive the ciphertext, IV and salt, but not the passphrase or the plaintext…” | 單數；而且實際還收到**備份標籤（`name`）、大小、建立／更新時間**（`PUT /api/cv/:id` 與 `GET /api/cv/list`） | “If you create an account, Better Auth stores an email address or OAuth subject identifier and a session record. You may separately upload one or more encrypted backups. Each is encrypted in your browser with a key derived from your passphrase; we receive the ciphertext, IV and salt, plus the label you give the backup and its size and timestamps. We do not receive the passphrase or the plaintext, and without the passphrase the backup cannot be read by us or recovered if the passphrase is lost. Uploading and restoring are manual: backups do not sync automatically between devices.” |
| §4 | “Deleting your account removes the identity, sessions and encrypted backup.” | 單數 | “Deleting your account removes the identity, sessions and every encrypted backup stored for it.” |
| §7 | “We do not retain CV content. … Local data remains until you delete it.” | 現在伺服器上**會**保留多份密文直到使用者刪除；「直到你刪除」對本機也不完全對（Safari 會驅逐） | “We keep encrypted backups until you delete them or delete your account; we cannot read their contents. Hosting and security logs are retained by the hosting provider for the short period needed for operations and abuse prevention. Local data remains until you delete it, clear site data, or the browser removes it.” |
| §8 | “Because the CV is local, you can exercise most of these directly: export a JSON backup, clear site data, or use a private window.” | 沒有提到「逐份刪除雲端備份」與「登出時從此裝置移除」這兩個新權利 | “Because the CV is local, you can exercise most of these directly: export a JSON backup, remove your drafts from this device when you sign out, clear site data, or use a private window. Cloud backups can be listed, downloaded and deleted one by one from your account page.” |
| §9 | “if you use a shared computer, export your data and clear the site when you finish.” | 現在有一個更好的做法（登出時勾選移除），句子還停在舊做法；也不能暗示「已自動清除」 | “If you use a shared computer, sign out with ‘remove my CVs from this device’ selected, or clear the site when you finish. Drafts are separated per account, but they are not encrypted at rest in the browser.” |
| §6／DRAFT-cookie 表 | “encrypted backup ciphertext” | 少了標籤、大小、時間 | “encrypted backup ciphertext, backup label, size and timestamps” |

> **必須由開發決定的兩件事（我不代為決定）**
> 1. `cv_documents.name`（計畫中的新表欄位；現有的 `cv_backups.name` 同樣是明文）會存版本名稱，例如「2026 Google 履歷」→ 洩漏求職目標，而且 `saveEncryptedBackup` 現在就把 `name` 放進 `PUT /api/cv` 的 body。建議把標籤也包進密文（`name` 只存 `null`，列表用密文內的標籤），這樣 §4 可以寫得更有力。若不改，就必須用上面的「we receive … the label」版本，並在 `/api/cv/list` 回傳前不再加其他欄位。
> 2. 每人 8 MB／10 份上限要不要寫進 Terms（見 §2.2 T3）。寫了就是承諾；不寫就可以調。

### 2.2 Terms：會變得不準確的句子

| § | 現行句 | 為什麼不準 | 建議新句 |
| --- | --- | --- | --- |
| §1 | “The document is stored locally in your browser. We do not guarantee that a local copy will survive browser cleanup, private browsing, storage pressure or device loss.” | 單數；沒有說分帳號、沒有說「不會自動同步」；開頭的 `the document` 容易讓人以為只有一份 | “CV drafts are stored locally in your browser, separated by the account signed in there. They are not synced to your other devices or browsers; encrypted backups are uploaded and restored manually. We do not guarantee that a local copy will survive browser cleanup, private browsing, storage pressure (including Safari removing site data after a period without a visit) or device loss. Export a backup for anything important.” |
| §3 | “We claim no licence to your CV because we do not receive it.” | **T4 之後直接不實**：我們會收到並儲存密文 | “You retain all rights to the CV content you create … We claim no licence to your CV. If you upload an encrypted backup, we store and transmit it only to return it to you; we cannot read it.” |
| §8 | “The local editor is free during the public beta…” | 沒有說技術上限不是付費牆，使用者會問「30 份是不是要付費」 | 追加一句：“Technical limits — 30 drafts per browser and, for cloud backups, 10 backups and 8 MB per account — are storage limits, not a paid tier.” |
| §9 | “We may update these terms or discontinue the hosted service.” | 停服時雲端備份會消失，條款沒有給人下載的機會 | 追加一句：“If we discontinue the hosted service, we will post notice on this page beforehand so you can download any cloud backups you want to keep.” |

`docs/legal/PRIVACY.md`、`docs/legal/TERMS.md` 是頁面的鏡像檔，改 `LegalPage.tsx` 時同一 commit 一起改，並更新生效日（建議 **2026-12-XX**，由業主定）。`DRAFT-cookie-and-subprocessors.md` §2 的「The editor stores your resume versions…」也要加「separated by the account signed in there」。

### 2.3 「仍然成立，但要補限定」的對外句

| 現行句 | 判定 | 處理 |
| --- | --- | --- |
| “No server can read your CV.”（`landing.privacy.body`） | **成立** | 保留；同一段補「看得到存在／標籤／大小／時間，看不到內容」 |
| “Your CV stays in your browser unless you turn on encrypted backup.”（hero/footer） | **成立** | 保留；`turn on` 建議改 `upload`（不是開關，是一次手動上傳） |
| “Every draft is stored in this browser only.”（`versions.description`） | 成立但不完整 | 已改為「for the account signed in here」 |
| “cv-builder does not sync to a server.”（`versions.footer`） | **成立**（備份是手動） | 保留，並補「cloud backups are manual」 |
| “Your document is stored in this browser's IndexedDB.”（`topbar.localTitle`） | 成立但不完整 | 已改 |
| “0 bytes of CV content uploaded by default.”（`landing.proof`） | **成立** | 不動 |
| “Works offline.”（`landing.assurance`） | 成立（有 session hint 才成立） | 不動；不要把「跨裝置離線」寫進來 |

### 2.4 若日後把法務頁本地化（本輪**不**落地，只是備好譯文）

現在 `en.ts` 開頭明寫 legal body 不翻譯（要法律審閱）。以下 4 句是這次新增／改寫的核心，先存著，等業主決定要不要做多語法務頁再用。

| # | en | ja | ko | zh-TW | zh-CN |
| --- | --- | --- | --- | --- | --- |
| L1 | Your CVs stay in this browser, separated by the account signed in there, unless you upload an encrypted backup. | 履歴書はこのブラウザーに、そこでのログインアカウントごとに分かれて保存されます。暗号化バックアップをアップロードした場合を除きます。 | 이력서는 이 브라우저에, 그곳에서 로그인한 계정별로 나뉘어 저장됩니다. 암호화 백업을 업로드한 경우는 예외입니다. | 你的履歷留在這個瀏覽器，並按在那裡登入的帳戶分開，除非你上傳加密備份。 | 你的简历留在这个浏览器，并按在那里登录的账户分开，除非你上传加密备份。 |
| L2 | Encrypted backups are stored as ciphertext we cannot read; we can see their labels, sizes and update times. | 暗号化バックアップは当社が読めない暗号文として保存されます。ラベル、サイズ、更新日時は見えます。 | 암호화 백업은 저희가 읽을 수 없는 암호문으로 저장됩니다. 이름, 크기, 수정 시각은 볼 수 있습니다. | 加密備份以我們讀不到的密文儲存；我們看得到名稱、大小與更新時間。 | 加密备份以我们读不到的密文存储；我们看得到名称、大小与更新时间。 |
| L3 | Cloud backups never sync on their own: uploading and restoring are manual. | クラウドバックアップが自動で同期されることはありません。アップロードと復元は手動です。 | 클라우드 백업은 자동으로 동기화되지 않습니다. 업로드와 복원은 수동입니다. | 雲端備份不會自動同步：上傳與還原都要手動。 | 云端备份不会自动同步：上传与还原都要手动。 |
| L4 | We keep encrypted backups until you delete them or your account; clearing site data or browser eviction can remove the copy in this browser. | 暗号化バックアップは、削除するかアカウントを削除するまで保持します。サイトデータの消去やブラウザーによる削除で、このブラウザーのコピーは消えることがあります。 | 암호화 백업은 직접 삭제하거나 계정을 삭제할 때까지 보관합니다. 사이트 데이터 삭제나 브라우저의 정리로 이 브라우저의 사본은 사라질 수 있습니다. | 加密備份會保留到你刪除它或刪除帳戶為止；清除網站資料或瀏覽器回收空間可能移除這個瀏覽器內的副本。 | 加密备份会保留到你删除它或删除账户为止；清除网站数据或浏览器回收空间可能移除这个浏览器内的副本。 |

---

## 3. 禁用句（五語系都要遵守）

| 不可以寫 | 為什麼 | 改成 |
| --- | --- | --- |
| 「跨裝置自動同步」「自動同步到雲端」/ auto-sync / 自動同期 / 자동 동기화 | T4 是手動上傳＋手動還原，沒有即時同步 | 「上傳與還原都要手動」/ “Upload and restore are manual” |
| 「伺服器看不到你的任何資料」/ “we see nothing” | 帳號、IP、備份標籤、大小、時間都看得到 | 「伺服器讀不到履歷內容，但看得到備份的存在、名稱、大小與時間」 |
| 「永久保存」「資料永不被清除」/ “never deleted” | Safari 會驅逐 site data，瀏覽器也會回收空間 | 「瀏覽器可能移除；請匯出 JSON 或上傳加密備份」 |
| 「100% private」「完全匿名」「軍規加密」「bank-level」 | analytics／IP／帳號存在；也沒有第三方加密認證 | 用可驗證的事實句（本文件全部句子都是這個標準） |
| 「一人一份」「只有一份備份」 | T4 改成多份 | 「一個帳號最多 10 份」 |
| 「只存在這個瀏覽器」單獨成句 | T1 之後要加「按帳戶分開」；有備份時要加「密文另存」 | 見 `storage.title`／`storage.body` |
| 「已永久保留在本機（persist 成功）」 | `navigator.storage.persist()` 是請求，不是保證 | 不要提 persist；提匯出與備份 |
| 任何使用者數、評價、獎項、下載數 | 不能捏造 | 不寫 |

---

## 4. 與 onboarding／Beta 的一致性

- `docs/ONBOARDING-SPEC.md` 的 `Your CV stays on this device.` 仍成立（沒有備份時），但**不要**在 onboarding 加「上傳後自動同步」的暗示；若 onboarding 提到備份，用 `backup.deviceBody`／`backup.cloudBody` 的同一組字。
- Beta 標示不變：`gate.beta`（`Free and open`）、`footer.publicBeta`（`Public beta`）。T1～T4 上線**不要**順手把 Beta 拿掉。
- 空狀態：`backup.emptyTitle/Body` 是新的空狀態；`versions` 視窗在 0 份時不可能出現（`deleteVersion` 保留至少 1 份），所以不需要新空狀態。
- 錯誤訊息：`app.saveFailed`、`topbar.couldNotSave`、`import.draftFailed` 已存在，維持；新增的只有 `versions.addBlocked`、`backup.perDocLimit`、`backup.limitBody`。不要為同一個「空間滿」再造第 4 種說法。

---

## 5. 實作要改的檔案與 key 清單

| 檔案 | 動作 | key |
| --- | --- | --- |
| `src/i18n/locales/{en,ja,ko,zh-TW,zh-CN}.ts` | 新增 64、改寫 22、刪除 9（**同一 commit，5 檔一起**） | 新增：`guest.*`(17)、`login.signOutRemove*`+`login.signOutKept`(8)、`versions.count/spaceUsed/nearLimit*/limit*/addBlocked/previous*/restorePrevious*`(13)、`import.keepBoth*`+`import.replacedUnsaved`(4)、`backup.device*/cloud*/separationNote/upload/uploadHint/download/replaceDoc/empty*/count/limit*/perDocLimit/migrated/migrateFailed/legacyName/deleteOneConfirm/deletedOne/uploadDone/encrypting`(22)。<br>改寫(22)：`versions.description`、`versions.footer`、`import.conflictBody`、`import.conflictChoice`、`import.replaced`、`backup.title`、`backup.description`、`backup.deleteAria`、`backup.restored`、`storage.title`、`storage.body`、`gate.localBody`、`login.leadSignedIn`、`login.asideAccountSub`、`login.asideList1`、`topbar.localTitle`、`landing.compare.limit.us`、`landing.feature.local.body`、`landing.privacy.body`、`landing.privacy.bullet3`、`landing.faq.clear.a`、`landing.faq.upload.a`。<br>刪除(9)：`backup.create`、`backup.replace`、`backup.defaultName`、`backup.on`、`backup.notSetUp`、`backup.saved`、`backup.deleteConfirm`、`backup.deleted`、`backup.updated` |
| `src/i18n/locales/en.ts` 頂部註解 | 更新 | 現在寫「Every other locale is typed against it」仍對；補一句「上限數字（25／30、10／1.2 MB／8 MB）不在字典裡，由常數傳入」 |
| `src/components/account/EncryptedBackup.tsx` | 重寫成列表（device/cloud 兩段＋`separationNote`） | 全部 `backup.*` 新 key；移除 `backup.create/on/notSetUp/updated/replace/deleteConfirm` 的使用 |
| `src/components/editor/VersionManagerDialog.tsx` | 加份數列、用量列、25／30 提示、每列的「上一版」與還原 | `versions.count/spaceUsed/nearLimit*/limit*/addBlocked/previous*/restorePrevious*` |
| `src/components/editor/ImportDialog.tsx` | 衝突 footer 改三顆、覆蓋 toast 換句 | `import.conflictBody/Choice/keepBoth*/replaced/replacedUnsaved` |
| `src/pages/LoginPage.tsx` | 登出加勾選框＋確認 dialog | `login.signOutRemove*`、`login.signOutKept` |
| 新元件（建議）`src/components/app/GuestDraftDialog.tsx` | 登入後三選一；由 gate 或 editor 掛載 | `guest.*` |
| `src/components/app/StorageNotice.tsx` | 換句（自動跟 key 走，不用改結構） | `storage.title/body` |
| `src/pages/LegalPage.tsx` | 改 §lead/§1/§2/§4/§6/§7/§8/§9 與 Terms §1/§3/§8/§9；更新 `EFFECTIVE_DATE` | 無 i18n key（法務本文英文） |
| `docs/legal/PRIVACY.md`、`docs/legal/TERMS.md` | 同步鏡像句＋生效日 | — |
| `docs/legal/DRAFT-cookie-and-subprocessors.md` | §2 存儲句＋§3 Cloudflare 欄位加 `backup label, size, timestamps` | — |
| `src/lib/backupLimits.ts` | `backupTooLargeMessage()` 不再回英文給使用者；回 `{ code, sizeKb, overKb }`，client 組 `backup.perDocLimit`（Worker 仍可用英文給 413 body） | 新增 helper，不動既有常數 |
| 新 helper（建議）`src/lib/formatBytes.ts` | `formatBytes(n, locale)`，`versions.spaceUsed`／`backup.count` 用 | — |
| `docs/ONBOARDING-SPEC.md` | 補一句「備份是手動，不自動同步」 | — |
| `docs/PROJECT-BOARD.md` | 收工記錄（不是本文件負責，@開發組長 填） | — |

---

## 6. 留給 @開發組長 的三個決定（會改到句子，不是改字）

1. **D1**：「留在這台裝置」在登入牆下有沒有入口？沒有就改用 `guest.exportTitle/Body`，不要上線 `guest.keep*`。
2. **D2**：雲端備份的 `name` 要不要加密？不加密就用 §2.1 §4 的「we receive … the label」版本；加密就可以寫得更強，但列表要能解出標籤（需要 passphrase 才能列出名稱 → 會改變 UX，請先決定）。
3. **D3**：30 份／10 份／8 MB 是硬上限還是可調？寫進 Terms §8 就變成對外承諾；不寫就只放在 UI（`versions.limitBody`、`backup.limitBody`）。

**沒做的事**：沒有改 `src/`、沒有部署、沒有動 `.env`／`.dev.vars`、沒有碰正式 D1。
**未驗證**：五語系字串尚未跑 typecheck／placeholder parity（要等 key 真的加進去）；法務新句未經業主或法律審閱；`formatBytes` 與 Worker 錯誤碼化都還沒實作。
