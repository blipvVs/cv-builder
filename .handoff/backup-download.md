# fix/backup-download（2026-11-26 22:xx HKT）

基底 `master` = `d29a653`（= origin/master）。分支 `fix/backup-download`，**一顆 commit `1573775`**，未 push、未合併、未部署；`master` 未動。

## 改動

- `src/components/editor/VersionManagerDialog.tsx`
  - 「草稿與履歷」footer 新增次要 ghost 按鈕，`data-testid="backup-download"`，文字用既有 `storage.export`（五語系「下載備份檔／Download backup file」…），無 JSON 字樣、無新文案。
  - 沿用 `exportActiveResumeJson()`（目前開啟的那一份）；成功 toast `storage.downloaded`＋檔名，失敗 `storage.failed`。
- `tests/e2e/v03/r08-no-json-export.spec.ts`
  - 五語系迴圈原本用 `openEditor()` 等英文 aria-label `Resume preview`，切到 zh-TW 必失敗；改等 locale 無關的 `.stage`。
  - 迴圈新增 `backup-download` 可見斷言；新增一條「對話框下載目前 CV」測試（真的等到 download、解析檔案 `app === 'cv-builder'`）。

## 驗證（本機，分支 HEAD `1573775`）

```
npm run typecheck        → exit 0
npm run typecheck:worker → exit 0
npm run build            → exit 0（✓ built in 6.96s）
```

```
V03_E2E=1 npx playwright test tests/e2e/v03/r08-no-json-export.spec.ts --project=chromium
→ 3 passed (8.7s)
```

另外手動在 5 語系各開一次對話框按新按鈕，都下載到 `Elena_Marchetti_frontend-resume.json`，`app: cv-builder`；按鈕文字分別為：
`Download backup file` / `下載備份檔` / `下载备份文件` / `バックアップファイルをダウンロード` / `백업 파일 내려받기`（皆無 JSON）。

## 注意

- `data-testid` 在按鈕本身；`storage.export`、`storage.downloaded`、`storage.failed` 五語系已存在，字典仍各 **815 key**（`tests/unit/i18n.spec.ts` 11 passed）。
- 只改上述 2 檔，沒動 `.env`／`.dev.vars`、沒新增網路請求。
