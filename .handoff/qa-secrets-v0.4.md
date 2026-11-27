# v0.4 開源前 secret 掃描（歷史 + 工作區）

- 日期：2026-11-27
- 執行者：測試上線（QA 與發布）
- 範圍：`/Users/genshi/Documents/_Self/ai-workspace/CV-editor`，HEAD `e50bc20`（integration/v0.4）
- 結論：**可以轉 public**（已提交歷史 0 筆 secret）。工作區有一份未入庫的 `.dev.vars`，**不可 commit、轉 public 前確認它在 `.gitignore` 內**（已確認）。

## 工具

| 項目 | 值 |
| --- | --- |
| 工具 | gitleaks |
| 版本 | v8.30.1（`go install github.com/zricethezav/gitleaks/v8@v8.30.1`，binary 未內嵌版本字串，`gitleaks version` 回 "version is set by build process"） |
| 規則集 | 內建預設（無自訂 config） |

## 指令

```bash
# 1) 已提交歷史（所有 ref：全部分支 + tag）
gitleaks git --no-banner --redact --log-opts="--all" \
  --report-format json --report-path /tmp/gitleaks-all.json .

# 2) 目前工作區（含未追蹤檔案）
gitleaks dir --no-banner --redact \
  --report-format json --report-path /tmp/gitleaks-dir.json .
```

## 掃描範圍

| 項目 | 數量 |
| --- | --- |
| refs | 本地 30 個分支（含 `integration/v0.4`、`master`、`test/*`）、remote-tracking 8 個、tag `v0.2.0` |
| commits（`git rev-list --all`） | 207（含 merge） |
| gitleaks 實際掃描 | 181 commits / ~7.46 MB diff（合併 commit 無 diff、部分空 commit 不計） |
| 首個 commit | `0e9933c init` |
| 最後 commit | `e50bc20`（2026-11-27 09:29 +0800） |

## Findings — 已提交歷史

**0 筆。** 無 commit sha、無路徑、無需 rotate 的金鑰。

## Findings — 工作區（未入庫）

| # | 檔案 | 行 | 規則 | 變數 | 入庫狀態 | 需 rotate |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `.dev.vars` | 7 | generic-api-key | `BETTER_AUTH_SECRET` | 未追蹤，`git ls-files` 查無 | 否（從未進 git） |
| 2 | `.dev.vars` | 18 | generic-api-key | `GOOGLE_CLIENT_SECRET` | 未追蹤 | 否 |
| 3 | `.dev.vars` | 20 | generic-api-key | `GITHUB_CLIENT_SECRET` | 未追蹤 | 否 |

- 只記錄變數名，未寫入任何值。
- `.dev.vars` 在本機仍存在且含真實 dev 憑證：轉 public 後若有人 clone 不會取得它；但**不要**在公開 repo 的 issue/PR/CI log 貼出它的內容。

## `.env` / `.dev.vars` 是否曾入庫

**沒有。**

```bash
git log --all --oneline --name-only --pretty=format:'' -- '.env' '.dev.vars' '*/.env' '*/.dev.vars'
# → 無輸出
```

`.gitignore` 目前內容（相關行）：

```
5: .env
6: .env.*
7: !.env.example
8: .dev.vars
10: worker/.env
11: !.dev.vars.example
```

## 結論

- 已提交歷史：**可以轉 public**，不需 rewrite history，不需 rotate 任何金鑰。
- 工作區：3 筆僅存在於未追蹤的 `.dev.vars`，已被 `.gitignore` 排除；發布前再做一次 `gitleaks git --log-opts="--all"` 確認仍為 0 即可。
- 未驗證：GitHub 端 secret scanning / push protection 是否開啟（需 repo 權限，未操作）；`.dev.vars` 內的 credentials 是否有實際效力（未測試、未使用）。
