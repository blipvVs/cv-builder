# T4 獨立驗證 — master `acdf83a`（測試上線）

- 時間：2026-11-26 16:04–16:20 HKT
- 環境：macOS、Node 22（`node -v` 見下）、wrangler 4.166.0、repo 工作目錄乾淨（HEAD `acdf83a`）
- 範圍：只跑本機／`--local`；**未執行任何 `--remote` 操作、未部署、未讀寫 `.dev.vars`、未改 source**
- 結論：**程式與 migration 可上線；CI 待最後一輪確認（quality＋chromium 已綠，webkit 當時仍在跑）；正式部署仍需業主核准**

---

## 1. 五項驗證（我自己的輸出）

| # | 指令 | 結果 |
| --- | --- | --- |
| 1 | `npm run typecheck` | exit 0，無輸出 |
| 2 | `npm run typecheck:worker` | exit 0，無輸出 |
| 3 | `npm run build` | `✓ built in 6.75s`；只有既有 >500 kB chunk 警告（App 678 kB / jspdf 390 kB…），無錯誤 |
| 4 | `PLAYWRIGHT_PORT=4299 CSP_PORT=4298 npm test` | **369 passed / 3 skipped / 0 failed**，3.8m，exit 0（chromium＋webkit） |
| 5 | `npm run test:d1` | **21 項全 PASS**（跨帳號讀／刪／覆寫、列表不含密文、legacy 冪等、舊列較新會同步、已刪不復活） |
| 6 | `npm audit --omit=dev --audit-level=high` | `found 0 vulnerabilities` |
| 7 | dist secret／env 掃描（與 CI 同一組樣式） | 無 `.env*`／`.dev.vars*`／`wrangler.toml`，無 `sk_live_`／`sk-`／`AKIA`／`ghp_`／PRIVATE KEY 字串 |

## 2. 乾淨 local D1 的 migration

```
rm -rf /tmp/qa-d1-fresh
npx wrangler d1 migrations apply cv-builder-auth --local --persist-to /tmp/qa-d1-fresh
```

- 第一次：`0001` ✅ → `0002` ✅（`2 commands` + `5 commands executed successfully`）
- 第二次：`✅ No migrations to apply!`（冪等）
- `sqlite_master` 回讀與 migration 檔一致：
  - `csp_reports`：複合 PK `(directive, blocked_origin)`
  - `cv_backups`：原 7 欄 + `migrated_at INTEGER`
  - `cv_documents`：`PRIMARY KEY (user_id, id)`
  - `cv_documents_user_updated ON cv_documents (user_id, updated_at DESC)`

> 併發跑兩個 wrangler 指令打同一個 persist 目錄時出現一次 `SQLITE_BUSY`（第二個指令自己重試後成功）；序列執行沒有問題，與程式無關。

## 3. `wrangler dev` 關鍵行為（local D1、真 HTTP）

設定：`wrangler dev --port 8788 --persist-to /tmp/qa-dev`，用一次性 local secret 與三個測試帳號 A／B／C 的自簽 session（非正式 secret、非正式 D1）。

| 行為 | 結果 |
| --- | --- |
| 未登入 `GET /api/cv/list` | **401** `{"error":"Sign in first.","code":"unauthorized"}`（17ms） |
| 未登入 `PUT /api/cv/:id` | **401**（2ms） |
| 列表不含密文 | 200，10 份，欄位只有 `createdAt,id,name,size,updatedAt,version`；整份回應掃不到 `ciphertext` 或密文內容 |
| 第 11 份 | **409** `document_limit`，訊息「already holds 10 cloud copies…Delete a cloud copy…Nothing on this device was changed.」（8ms） |
| 替換既有第 10 份 | 200，version +1，份數仍 10 |
| 單份 1,200,001 字元 | **413** `document_too_large`（10ms） |
| 單份剛好 1,200,000 字元 | 200（26ms） |
| A 讀 / 刪 B 的 id | 兩者都 **404**，B 自己下載仍 200 |
| 舊 `GET /api/cv` | 200，`exists:true`、`version:4` |
| 舊 `GET /api/cv/download` | 200，回原密文 |
| 舊 `PUT /api/cv` | 200，版本 5 |
| 舊資料惰性遷移 | `/api/cv/list` 回 1 份 `legacy`、`legacyMigration: not-needed`（本次 PUT 已先鏡射／標記），未重複 |
| 20 MB body | **413**，伺服器端 **76ms**；client 端往返 92ms，回應 413 而非 500／timeout → 沒有先把 body 完整緩衝再 parse |
| 刪一份後 | 列表少一份；舊端點不會把已刪的 `legacy` 拉回來 |

> 20 MB 的錯誤碼仍是 `document_too_large`（不是 `payload_too_large`）；狀態碼 413 正確，只是 code 名稱與新增的 request-body 上限共用。已記在下方待辦，不影響上線。

全部 16 條自寫檢查 `ALL CHECKS PASSED`（腳本 `/tmp/qa-t4-check.mjs`，未進 repo）。

## 4. production 現況（部署前基準）

- Worker version：`605903fb-8be1-4ce7-ab0b-71ad78d7fd04`（100%，created 2026-11-26T02:29:25Z）
- `GET /api/cv/list` → **404**（仍是舊程式）；`/api/cv`、`/api/cv/download` → 401；`/api/health` → 200；`/app`、`/login`、`/` → 200
- 正式 D1 只有 `0001`，`cv_documents` 不存在（依 `docs/deploy.md` 與 `/api/cv/list` 404）

## 5. CI（GitHub Actions）

- Repo：`ssgterrence/cv-builder`（private；本機沒有 `gh`，用已登入的瀏覽器查）
- Run：`#39`，commit `acdf83a`，push 到 master
- 觀察時狀態（16:12–16:19 HKT）：**In progress**
  - `Typecheck / Build / Audit / Secret scan`：完成，1m 7s
  - `Playwright chromium`：**186 passed**（2.1m）
  - `Playwright webkit`：當時仍 `1/2 job completed`
- 判定規則：**webkit 未綠前不得說「可上線」**；請以 Run #39 最終狀態為準（若紅，先查是不是既有 flake，再決定是否重跑）。

## 6. 未驗證

- 正式 D1 `--remote` migration、正式 deploy。
- 兩個真 Google 帳號 A/B（缺第二個帳號）；本地只有自簽 session。
- `DELETE /api/auth/delete-user` 的兩表 purge：本機自簽 session 被 better-auth origin 檢查擋下（403 `INVALID_ORIGIN`），未重現；T4 審查 §4 記錄開發組長在 `wrangler dev` 實測 `cv_backups=0, cv_documents=0`。
- iOS Safari／Android Chrome 實機、CSP Report-Only 一週窗口、securityheaders 掃描。

## 7. 建議（非阻擋）

1. 20 MB 超大 body 的錯誤碼可獨立成 `request_too_large`（前端目前只顯示訊息，不改也可）。
2. `public/sw.js` cache 版本升 `v2`；否則部署後回訪使用者可能拿到舊 shell。
3. 把 `wrangler dev` 的 A/B 檢查腳本收進 `tests/support/`，下次 release 可一鍵重跑（目前靠手寫 session，需一次性 secret）。
