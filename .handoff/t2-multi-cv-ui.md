# T2 多份 CV 體驗（軟上限、用量、同名三選一）— 實作紀錄

分支 `feat/t2-multi-cv-ui`（基底 master `03362db`）
狀態：**完成，未 merge、未 push、`dist/` 未 commit**。工作區乾淨（本檔 commit 後）。

## 0. 一句話

25 份提示、30 份擋新增（空白／範例／複製／上傳新檔），但覆蓋永遠可用；同名上傳改成三選一，保留兩份沿用同一個 `uniqueVersionName`（`… (2)`、`… (3)`）；版本視窗標明份數與「這個網站在這個瀏覽器」的用量，列上標出來源。

## 1. Commit

| SHA | 內容 |
| --- | --- |
| `d342123` | `feat(limits)`：`versionLimits.ts`（`VERSION_WARN_AT`／`VERSION_SOFT_CAP`、`versionCapacity`、`canAddVersion`、`uniqueVersionName`）、`formatBytes.ts`（`formatBytes`、`formatStorageUsage`）、`ResumeVersion.origin`、unit 14 條 |
| `10447be` | `feat(store)`：`createVersion`／`duplicateVersion` 回 boolean、`saveImportDraft` 回 `string \| null`，上限時拒絕；新版本改帶 `origin`；命名改走 `uniqueVersionName` |
| `c06fc45` | `feat(i18n)`：五語系 `versions.count/spaceUsed/nearLimit*/limit*/addBlocked/source*`、`import.keepBoth*`；`conflictChoice` 改寫；`landing.compare.limit.us` 改「最多 30 份」 |
| `48b412a` | `feat(import)`：三選一、上限時 disabled＋說明、新檔在上限時不存 |
| `62bd2e9` | `feat(versions)`：份數列、用量列、25／30 提示、來源標籤、新增／複製 disabled |
| `1999775` | `test(e2e)`：`tests/e2e/multi-cv-ui.spec.ts`（2 條 × chromium／webkit） |

## 2. 行為

### 2.1 軟上限

- 擋：`createVersion`（blank／sample／duplicate）、`duplicateVersion`、`saveImportDraft`、ImportDialog 的「保留兩份」、ImportDialog 的「新檔」確認鍵。
- 不擋：`importResume({ replaceVersionId })`（覆蓋）、`renameVersion`、`restoreSnapshot`、刪除。
- store 是後盾：三個 action 在拒絕時回 `false`／`null`，不是靜默 return；呼叫端先看回傳值再 toast。
- UI 在 30 份時：
  - 版本視窗：`{count}／30`、`versions.limitTitle/Body`（role="status"）、`New blank`／`Sample`／每列的複製 disabled（`title` 說明）。
  - 上傳視窗 idle：同一組提示，`Start blank`／`Load sample`／兩張卡片 disabled。
  - 上傳新檔到 30 份：仍會解析並顯示結果（可先看一眼），但不寫入；顯示「先刪一份或匯出 JSON」，主要按鈕 disabled。
  - 同名上傳到 30 份：`保留兩份` disabled、`aria-describedby` 指向衝突框內的說明；`取代` 仍可按，且份數不變。

### 2.2 用量列

- `navigator.storage.estimate()` 在對話框開啟與 `versions.length` 變動時量一次（開啟、刪除、新增／匯入），不輪詢。
- `quota <= 0`、`estimate()` 回 null／拋錯、`usage` 非數字 → 整行不顯示（不是 0）。
- 文案明講來源：en `{used} of about {quota} — storage this site uses in this browser`；zh-TW `這個網站在這個瀏覽器已用 {used}，可用上限約 {quota}`。

### 2.3 同名上傳

- footer：`保留兩份 — 存成「name (2)」`（primary、autoFocus）→ `取代「name」`（danger）→ `放棄這次匯入`（ghost）。
- 保留兩份不帶 `replaceVersionId`，`sourceFileName` 仍是原檔名；新名字由 `uniqueVersionName(importedName(), 現有 names)` 產生。
- 第 2 次同名上傳 → `(2)`，第 3 次 → `(3)`；有洞時補最小可用號（`cv`、`cv (3)` → `cv (2)`）。
- 成功 toast：`import.keepBothDone`（舊名不變、新名已加）。

### 2.4 版本列

- 每次都顯示來源 badge：
  - 上傳：`PDF`／`DOCX`／`JSON`／`TXT`，檔名仍在 meta 行。
  - 空白／範例／複製：`origin` 欄位 → `Blank`／`Sample`／`Copy`。
  - 種子版本、舊資料、雲端還原（`manual` 或無來源）→ `Created here`。
- 段落數／項目數沿用既有 `versions.sectionCount`／`entryCount`（`itemCount`）。

### 2.5 Landing

`landing.compare.limit.us` 五語系由「不限」改為 30：`Up to 30 local drafts`／`ローカル下書きは最大 30 件`／`로컬 초안 최대 30개`／`本機草稿最多 30 份`／`本地草稿最多 30 份`。

## 3. 驗證

- `npm run typecheck`：通過。
- `npm run build`：通過（7.2s）。
- `npm test`（`PLAYWRIGHT_PORT=4299 CSP_PORT=4298`，chromium＋webkit）：**329 passed / 3 skipped / 0 failed**（3.6m）。
  - 新增 unit：`tests/unit/version-limits.spec.ts` 14 條（兩引擎共 28）：容量 24／25／29／30／31、`canAddVersion` 29／30／31、`(2)`／`(3)`／補洞／大小寫、`formatBytes`（含「不印 1024 KB」）、`formatStorageUsage` 四種 null。
  - 新增 e2e：`tests/e2e/multi-cv-ui.spec.ts` 2 條 × 兩引擎：
    1. 同名上傳出現 `保留兩份／取代／放棄`；保留兩份 → `(2)`，第三次 → `(3)`；兩個版本都在；用量列依瀏覽器是否回 quota 出現／消失；390px 三鍵 footer 不橫向溢出。
    2. 種 30 份後：份數列、limit 提示、`New blank`／`Sample`／複製 disabled；上傳新檔被擋且主鍵 disabled；同名仍可 `取代`，份數維持 30；390px 提示不破版。
  - i18n parity 既有測試綠：五語系 key 集合與 placeholder 完全一致。

## 4. 偏離設計

1. **檔案拆分**：設計 §3.5 把 `formatStorageUsage` 放 `versionLimits.ts`；照 copy 文件改用 `src/lib/formatBytes.ts`（`formatBytes`＋`formatStorageUsage`），`versionLimits.ts` 只留容量與命名。理由：位元組格式化與備份大小提示屬同一類，且 copy 文件的檔案清單已指定 `formatBytes.ts`。
2. **用量文案**：copy 文件 en 是 `{used} of about {quota} used by this site`；依組長「必須寫明這個網站在這個瀏覽器的用量」改成更完整的句子（五語系同步加「in this browser／在這個瀏覽器」）。placeholder 不變。
3. **新增 `ResumeVersion.origin`**：`sourceType` 只描述上傳檔型，無法區分空白／範例／複製；不另建 map，直接加一個 optional 欄位。舊資料與種子沒有此欄位 → 顯示 `Created here`（符合設計 §3.4）。
4. **命名後綴統一**：既有 `createVersion` 用 `Name 2`、`duplicateVersion` 用 `Name Copy`（且不防撞）；現在三者都走 `uniqueVersionName`，新名稱會是 `Name (2)`、`Name Copy (2)`。這是「不要另寫一套」的直接結果，屬可見的字串變化。
5. **新版本不再寫 `sourceType: 'manual'`**：由 `origin` 表達；`sourceType` 留給真正的檔案來源。雲端還原走 `importResume` 預設仍是 `manual`，顯示 `Created here`。
6. **ImportDialog 在 handler 再擋一次**：除了按鈕 disabled，`performImport` 自己再檢查 `canAddVersion` 並 toast `versions.addBlocked`，避免鍵盤／競態繞過。
7. **`importResume`（非覆蓋）本身沒有上限 guard**：設計 §3.1 的擋點清單沒有它，且雲端備份還原也走這條路；為免破壞 T4 前的還原流程，維持原行為（見 §5）。

## 5. 已知限制／測不到

- **雲端備份還原可超過 30 份**：`backup-client.ts` 走 `importResume` 非覆蓋分支，未受軟上限约束。屬 T4 範圍（多份雲端文件會重寫這條路徑），本輪刻意不動。
- **真機 Safari 未驗**：`navigator.storage.estimate()` 在 iOS Safari 的回傳值未在實機確認；e2e 是「若瀏覽器回 quota>0 就必須顯示、否則必須整行消失」的雙向斷言，所以兩種行為都不會紅，但沒有實機截圖。
- **25 份提示只有 unit**：e2e 種 30 份（擋下情境），沒有另種 25 份跑「near」畫面，避免多一條慢測試；`versionCapacity(25/29)` 由 unit 釘住，UI 分支與 full 共用同一個 notice 結構。
- **390px 只做溢出斷言**：`documentElement.scrollWidth <= innerWidth + 1`，不是人眼截圖；1440px 與 390px 都由 Playwright 實際 render。
- **用量是全 origin**：包含同源的其他資料（session 快取等），不是「你的 CV 佔多少」；文案已照此寫，但數字可能大於 30 份草稿的總和。
- 未 merge、未 push、未部署、`dist/` 未 commit。

## 6. 留給測試上線的驗證點

1. 種 25 份 → 版本視窗出現 `已有 25 份草稿 — 距離上限還有 5 份`，新增仍可用。
2. 種 29 份 → 新增一份成功、變 30；再按 `New blank`／`Sample`／複製都被擋並有說明。
3. 30 份時刪一份 → 不用 reload，`New blank`／`Sample`／複製立即恢復可用。
4. 同名上傳 → 保留兩份；重新載入頁面後兩個名稱仍是 `X`／`X (2)`，且原檔名 badge 都在。
5. 30 份時同名上傳 → `保留兩份` disabled 且有說明文字，`取代` 成功、份數仍 30、上一版快照（T3）照常。
6. 瀏覽器不支援 `storage.estimate`（或用 devtools 覆寫成 `{quota:0}`）→ 用量整行消失，其餘版面不變。
7. 手機 390px：版本視窗、上傳視窗三鍵 footer 都不橫向捲動。

## 7. 組長審查移交（2026-11-26）

審查通過並合併；八項覆核、驗證重跑、以及**交給 T4 的收斂點**（雲端還原與訪客併入可超過 30 份、`storageMigration` 的第二份命名實作、雲端還原來源標籤）→ `.handoff/t2-review.md` §3。
