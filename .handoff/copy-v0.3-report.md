# v0.3 文案工單回報（@產品上市）

日期：2026-11-26 21:0x HKT
分支：**`fix/copy-v0.3`**，commit **`ab7e49e`**（base `15395ff` master），**未推、未合併**
位置：`./.worktrees/copy-v0.3`（主工作區當時有 `fix/remove-cloud-backup` 的未提交改動，所以另開 worktree，沒碰那些檔）
試併：`git merge-tree fix/copy-v0.3 fix/print-multipage` 無衝突（`2ba91c1` 的 Export JSON 刪除可自動併入）。
驗證：`npm run typecheck`／`typecheck:worker`／`npm run build` 全綠；`tests/unit/i18n`＋`version-limits`＋`tests/smoke/routes` **63 passed**；build 後 preview 實測 zh-TW 1440／390 無水平溢出、console 0 error。

範圍來源：`.handoff/task-copy-v0.3.md` 尚未出現，依 `v0.3-decisions.md` ＋ 組長 brief 執行。只改文案與法律頁本文，未動任何功能程式。

---

## 1. 改了什麼

### 1.1 五語系字典（65 key × 5：en／ja／ko／zh-TW／zh-CN）

`{limit}`／`{email}`／`{count}` placeholder 集合與 en 完全一致（腳本逐 key 比對，0 不一致）。key 數 864 → 864（未增刪；`backup.*` 留給 `fix/remove-cloud-backup` 一次刪）。

| key | 新 en 值 |
| --- | --- |
| `footer.tagline` | A private, deterministic CV builder. Your document is written and kept in this browser — there is no document server. |
| `footer.publicBeta` | Free to use |
| `footer.noAccount` | No account needed |
| `landing.meta.description` | Build an ATS-ready CV with a live canvas, eight templates and local PDF import. Start without an account — your CV never leaves this browser. No AI rewriting. |
| `landing.badge` | Free · No account needed |
| `landing.hero.lead` | …Write one CV without an account, sign in to keep up to five, and nothing is ever uploaded. |
| `landing.proof.uploaded` | of CV content sent to a server |
| `landing.proof.pageValue` | Live |
| `landing.proof.page` | page count with an overflow budget |
| `landing.feature.local.body` | …Each account gets its own workspace — one CV without an account, five when signed in — and no CV content is ever sent to a server. |
| `landing.feature.portable.body` | Export a designed PDF … or print a fully vector PDF. The file goes straight to your device; no account holds it. |
| `landing.step.shape.title` | Shape the layout |
| `landing.step.export.body` | Download a designed PDF … Your own copy, on your own device. |
| `landing.privacy.body` | …There is no backup upload, no sync and no cross-device copy… |
| `landing.privacy.bullet1` | No account is needed for one CV; signing in adds up to five, each in its own workspace. |
| `landing.privacy.bullet3` | Nothing is uploaded — there is no cloud backup and no sync. |
| `landing.privacy.bullet4` | This browser is the only copy. Download a backup file regularly. |
| `landing.privacy.diagramLabel` | Where the file goes |
| `landing.privacy.optionalEncrypted` | only when you export |
| `landing.privacy.backup` | PDF export |
| `landing.privacy.ciphertext` | saved to your device |
| `landing.privacy.noPlaintext` | no server copy |
| `landing.compare.account.label` | Account needed to start |
| `landing.compare.account.us` | No — optional |
| `landing.compare.limit.us` | 5 CVs (1 without an account) |
| `landing.compare.sources` | …They change; we re-check periodically.（原文寫「上線前重查」，站已上線） |
| `landing.faq.account.q` | Do I need an account to start? |
| `landing.faq.account.a` | No. You can write and export one CV without signing in. A free Google sign-in gives you up to five CVs, each in its own workspace in this browser. Nothing is uploaded either way. |
| `landing.faq.upload.a` | No. Parsing, editing, previewing and PDF generation all run in your browser, and no CV content is ever sent to a server. |
| `landing.faq.clear.a` | …there is no server copy to restore them from. Download a backup file regularly and keep it somewhere safe. |
| `landing.faq.cost.a` | It is free to use. Every template and export path is included, and a single CV needs no account. |
| `landing.final.body` | Pick one of the eight templates and start typing, or import your current file…（配合 #1 模板優先） |
| `login.lead` | Sign in with Google to keep up to five CVs in this browser. One CV works without an account — nothing is ever uploaded. |
| `login.leadSignedIn` | Your CVs live in this browser, not on our servers. This account has its own workspace here, separate from other accounts. |
| `login.justLookingBody` | The editor opens without an account, with room for one CV. Signing in raises that to five. |
| `login.deleteConfirm` | …removes the sign-in identity and the CVs this browser stored for the account…（刪掉 encrypted backups） |
| `login.asideTitle` | An account for the workspace, not the document. |
| `login.asideAccountSub` | Up to 5 CVs · separate workspace · no upload |
| `login.asideList1` | The CV stays on this device and is never uploaded. |
| `login.signOutRemoveHint` | Deletes the CVs this browser stores for {email}. Other accounts on this browser are not affected. |
| `login.signOutRemoveConfirmBody` | …there is no server copy. Other accounts on this browser are not affected. |
| `gate.docTitle` | Sign in to keep more than one CV — cv-builder |
| `gate.title` | Keep up to five CVs |
| `gate.lead` | One CV works without an account. Sign in with Google to keep up to five… |
| `gate.offlineBody` | The editor still works offline once it has loaded. Signing in needs a connection. |
| `gate.asideLabel` | What a sign-in adds |
| `gate.asideTitle` | Sign-in separates workspaces, not files. |
| `gate.asideBody` | Signing in gives this browser a workspace per account and room for five CVs… |
| `gate.asideAccountSub` | Google sign-in · up to 5 CVs · no password stored |
| `topbar.localTitle` | …stored in this browser’s IndexedDB and is never uploaded. |
| `versions.exportJson` | Download backup file（由「Export JSON」改名，見 §4） |
| `versions.jsonDownloaded` | Backup file downloaded. |
| `versions.countOver` | {count} CVs — new ones stop at {limit} |
| `versions.limitTitle` | New CVs stop at {limit} in this workspace. |
| `versions.limitBody` | Delete a CV to make room — download a backup file first… |
| `versions.addBlocked` | Not added: this workspace has reached its {limit}-CV limit. |
| `versions.footer` | …Download a backup file before clearing site data — there is no server copy. |
| `import.draftFailed` | …Download a backup file or free some space. |
| `import.blockedNewImport` | …this workspace already holds {limit} CVs… |
| `guest.exportBody` | Downloads each draft as a backup file… |
| `storage.body` | Clearing site data or using private mode deletes it, and there is no copy on a server… |
| `storage.export` | Download backup file |
| `storage.failed` | Could not download a backup file… |
| `design.onePage` | 1 page target（未寫死上限；等 #9／#10 真的要宣稱 3 頁再加） |
| `design.budgetNote` | …as soon as the CV passes the page budget and shows the page count… |

另：`landing.hero.titleA/B` 的 zh-TW／zh-CN 改了斷行（原「一份永遠不／離開瀏覽器的履歷。」在 1440 折成 3 行、末行只有「歷。」；改為「一份永遠不離開／瀏覽器的履歷。」2 行）；`landing.compare.note` 的 zh 兩版去掉「付費方案」字樣。

### 1.2 法律頁（`src/pages/LegalPage.tsx`，英文本文）
- Privacy：帳號改「optional」；免登入 1 份／登入 5 份；§4 改名 **Accounts and local drafts**，刪掉 Better Auth 存 encrypted backup、AES 密文、IV／salt 整段；刪 public beta；§8 權利改「download a backup file」；§9 共享電腦建議同改；contact 段「Download a backup file regularly」。
- Terms：lead 刪 public beta → free to use；§1 寫 1／5；**§2 Beta software → Availability and changes**；§3 刪「if you upload an encrypted backup…」；**§8 Paid features → Price**（免費、所有模板與匯出包含在內、若收費會先顯示）。
- `EFFECTIVE_DATE` 25 → **26 November 2026**（重大修訂）。
- `docs/legal/PRIVACY.md`、`TERMS.md` 鏡像同步（含表頭狀態與日期）。

### 1.3 SEO／meta
- `index.html`：`description`、`og:description`、`twitter:description`、JSON-LD `description` 全部移除 encrypted backup；JSON-LD `featureList` 的「Opt-in encrypted backup」→「One CV without an account, five when signed in」。
- `docs/SEO.md` 的 JSON-LD 範例同步。
- `docs/ONBOARDING-SPEC.md`：空狀態說明改模板優先＋免帳號 1 份；主按鈕 `Start blank` → `Choose a template`；§4「Beta 標示」→「版本標示」（`v0.3.0`，`Public beta` 移除），已知限制第 4 條改成本機唯一副本、定期下載備份檔。

---

## 2. 未改、但要跟功能分支一起落地（否則線上不一致）

| 項目 | 現況 | 需要 |
| --- | --- | --- |
| `backup.*`（55 key × 5） | 仍在字典，UI 仍掛 `EncryptedBackup` | `fix/remove-cloud-backup` 已在本工作區刪掉（未提交）；**與我這顆同時合併**，否則 bundle 內仍有 “Encrypted cloud backup” 字樣 |
| `versions.exportJson` 按鈕 | **已被 `fix/print-multipage` 的 `2ba91c1` 移除**（連同 `versions.exportJson`／`versions.jsonDownloaded` 兩個 key） | 合併時請以 `2ba91c1` 的「刪除」為準，丟掉我對這兩個 key 的改寫即可 |
| `/app` 登入牆 | 程式仍擋（`EditorAccessGate`） | `feat/guest-single-document` 落地後我的 gate 文案才成立（現在是「第 2 份才需要登入」的語氣） |
| `PAGE_LIMIT` = 1 | 常數仍是 1 | 文案刻意不寫死頁數（`design.budgetNote` 只說「page budget」），所以今天上線也不會說謊；#9／#10 落地後要宣稱「最多 3 頁」再開一顆文案 |
| 隱私區塊圖示 | 右邊節點文案已是「PDF export」，icon 仍是 `LockKeyhole`（鎖） | 換成下載／文件圖示（1 行，`LockKeyhole` → `FileDown` 或 `Download`） |

## 3. 需要組長裁決的一件事（不擋合併）

`fix/print-multipage` 的 `2ba91c1` 已把 drafts 對話框的匯出鈕移除，現在全站只剩 `StorageNotice` 那顆「Download backup file」——它**只出現一次**，按 X 或下載後就 `localStorage` 記住不再回來。法務頁與 FAQ 卻寫「請定期下載備份檔」，照現況使用者只有一次機會。兩個選項：

1. **建議**：在帳號頁或 drafts 對話框放一個常駐、低調的「Download backup file」（標籤已無 JSON 字樣，符合 #8 的「不要 JSON 匯出」），否則「定期下載」是做不到的建議。
2. 維持只出現一次：我把 `landing.privacy.bullet4`、`landing.faq.clear.a`、`storage.body`、contact 那幾句改成「這個瀏覽器是唯一副本；清除網站資料就沒了」，不提「定期」。

## 4. 驗證與未驗

已驗：typecheck／typecheck:worker／build；i18n parity（key 數、placeholder）；63 條 unit＋smoke；build 後 preview 的 zh-TW 1440／390（`scrollWidth == innerWidth`、console 0 error、hero 2 行）；bundle 掃描 “Public beta／public beta／30 local drafts／E2EE／auto-sync” 皆 0；殘留的 “encrypted backup／cloud backup” 全部在 `backup.*` 區塊（由另一分支刪）。

未驗：真實 `/app` 流程（等 guest 分支）；Safari 實機；五語系逐頁目視只抽了 zh-TW 與 en；`npm run test` 全量沒跑（只跑相關 3 個 spec）。法律文字不是法律意見，仍需業主／專業人士審閱。

合併後清 worktree：`git worktree remove .worktrees/copy-v0.3`。
