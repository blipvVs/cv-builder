# v0.4 開源與公開：README／LICENSE／SECURITY／landing 擺位／掃描清單

> 版本：2026-11-27
> 撰寫：產品上市
> 基準：`master` = `8a9e999`；`package.json` 0.3.0（本輪升 0.4.0）
> 狀態：**待業主與 @測試上線 執行**。本文未改 `src/`、未 commit、**未掃 repo**。
> 對應需求：`task-v0.4.md` #6；文案字串見 `.handoff/copy-v0.4.md`

---

## 0. 結論先講

| 項目 | 決定 | 理由 |
|---|---|---|
| 授權 | **MIT** | 與「隱私可查證」的定位一致；最容易被外部貢獻者接受；不需要 CLA |
| 公開發布方式 | **建議開一個乾淨的 public repo，第一個 commit 就是 v0.4.0**（squash 既有 history） | 現有 history 含 18 個 `.handoff/`、3 個 `qa/`、175 個 `.opencode/skills` 檔與部署紀錄；逐檔刪除不等於從 history 消失 |
| repo 名稱／URL | `https://github.com/ssgterrence/cv-builder`（沿用） | 已在任務定案；改名要多改一輪連結 |
| 上線開關 | `GITHUB_LINK_ENABLED=true` 才渲染 GitHub 相關 UI | repo 目前 **private（API 404）**；先上線會產生死連結 |
| 商標 | MIT 只授權程式碼，不授權 `cv-builder` 名稱與 logo | 避免衍生產品冒名；寫進 LICENSE 上方與 README |

**現況風險**：`package.json` 是 `"private": true`、`"license"` 未填、沒有 `LICENSE`／`SECURITY.md`／`CONTRIBUTING.md`。這四項要在轉 public 前補齊，否則 GitHub 會顯示 "No license"（法律上等於「保留所有權利」，和開源宣告矛盾）。

---

## 1. README 開源段（英文，可直接貼）

### 1.1 放在哪

| 位置 | 內容 |
|---|---|
| 標題下、第一段之後 | 一行狀態列：live 網址、授權、CI |
| 「Getting started」之前 | `## What this is`（把現有第一段改成不帶商業色彩的版本） |
| 「Getting started」之後 | `## Running it locally`（現有章節可留，補 Node 版本與測試指令） |
| 文件最後、`## License` 之前 | `## Contributing`、`## Security`、`## Privacy model` |
| 檔尾 | `## License`、`## Third-party notices` |

### 1.2 可直接貼的內容

**狀態列（標題下）**
```markdown
[![CI](https://github.com/ssgterrence/cv-builder/actions/workflows/ci.yml/badge.svg)](https://github.com/ssgterrence/cv-builder/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Live: <https://localcvbuilder.com> · Free, no paid plan · Your CV stays in your browser
```

> badge 的 workflow 檔名要先確認是 `ci.yml`；不是的話改成實際檔名，不要留死 badge。

**`## What this is`（取代現有第一段）**
```markdown
cv-builder is a browser-based CV editor built around one constraint: the
document should not have to leave the device to be useful. It ships eight
templates, a live A4/Letter canvas, a rule-based PDF/DOCX importer and direct
PDF export. Parsing, editing, previewing and PDF generation all run locally;
there is no document server and no AI rewriting.

The hosted version at <https://localcvbuilder.com> is free, has no paid tier and
keeps as many CVs as the browser can store. An account is optional and only
separates browser workspaces.

The source is public so the privacy claims can be checked, not because the
project needs a community to survive. Bug reports and small, focused pull
requests are welcome.
```

**`## Running it locally`**
```markdown
Requirements: Node 22 and npm.

```bash
npm ci
npm run dev          # http://localhost:5173 — frontend only
npm run typecheck    # strict TypeScript
npm run build        # typecheck + production build
npm run test         # Playwright (starts its own dev server)
```

The editor works without any backend. Sign-in and the optional account
workspace need a Cloudflare Worker and D1 database; see
[`docs/deploy.md`](docs/deploy.md). Copy `.dev.vars.example` to `.dev.vars` and
fill in your own OAuth credentials. Never commit `.dev.vars` or `.env`.

There is no seed data and no test account. The editor opens with a sample and a
blank template you can delete.
```

> 三引號巢狀在 Markdown 裡要處理：實際貼上時把內層 ``` 改成四個反引號，或直接不包外層。

**`## Privacy model`**
```markdown
- CV content, photos and drafts are stored in the browser (IndexedDB).
- Importing a PDF, DOCX, TXT or a cv-builder backup happens on the device.
- There is no document API: `/api/cv*` is not implemented and returns 404.
- The only server-side data is sign-in identity (email or OAuth subject) and a
  session record, plus Cloudflare request metadata.
- Cloudflare Web Analytics, when enabled, is cookieless. The Privacy Policy names
  every processor; if you add one in a fork, update your own policy.

The full policy is at <https://localcvbuilder.com/privacy>. It is written for the
hosted instance, not for forks.
```

**`## Contributing`**
```markdown
Issues are the best place to start. For code:

1. Open an issue describing the bug or the change before a large pull request.
2. Branch from `main`, keep the change to one concern.
3. Run `npm run typecheck`, `npm run build` and `npm run test`.
4. If you touch UI copy, change all five locales in `src/i18n/locales/`
   (`en`, `ja`, `ko`, `zh-TW`, `zh-CN`). Missing keys fail typecheck by design.
5. Do not add analytics, remote fonts, ad scripts or an endpoint that receives CV
   content. Those changes will be declined regardless of intent.

Never include a real CV or personal data in an issue, screenshot or test fixture.
Use the sample data in `src/lib/` or invent one.
```

**`## Security`**
```markdown
Please do not open a public issue for a vulnerability. Write to
<security@localcvbuilder.com> with the affected version, a short reproduction and
the impact you believe it has. We read every report. Do not attach a real CV.
See [SECURITY.md](SECURITY.md).
```

**`## License`**
```markdown
MIT — see [LICENSE](LICENSE).

The licence covers the source code. It does not grant rights to the `cv-builder`
name, the wordmark or the logo, and it does not make any statement about the
hosted service's terms.
```

**`## Third-party notices`**
```markdown
Bundled fonts are licensed under the SIL Open Font License 1.1 and are distributed
via Fontsource: Inter, Roboto, Source Sans 3, Merriweather, Lora, JetBrains Mono,
Noto Sans TC and Noto Serif TC. Their licence files are kept in
`THIRD-PARTY-NOTICES.md`.

Notable dependencies: pdf.js (Apache-2.0), mammoth (BSD-2-Clause), Tiptap and
ProseMirror (MIT), Radix UI (MIT), Lucide (ISC), Zustand (MIT), DOMPurify
(Apache-2.0 OR MPL-2.0). Run `npx license-checker --summary` before release and
regenerate the notice file.
```

> 依賴授權清單要在轉 public 前用 `license-checker` 或 `npm-license-crawler` 實跑一次；上面是依 `package.json` 的已知套件，**尚未逐一驗證版本對應的授權檔**。

---

## 2. LICENSE（建議 MIT）

根目錄新增 `LICENSE`，全文：

```text
MIT License

Copyright (c) 2026 LocalCVBuilder

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

同時改 `package.json`：`"license": "MIT"`；`"private": true` 可保留（只擋 npm publish）或改 false，但**不要**把套件發到 npm。

### 2.1 替代方案（若業主有顧慮）

| 授權 | 適合 | 代價 |
|---|---|---|
| **MIT**（建議） | 最大採用率；與「隱私可查」一致 | 別人可拿去開商業 SaaS，不需回饋 |
| **AGPL-3.0** | 不想讓別人直接架一個收費副本 | 某些公司禁止使用 AGPL；貢獻意願下降；需要原始碼提供條款 |
| **Apache-2.0** | 想要專利授權與商標條款 | 比 MIT 長；與目前依賴（pdf.js Apache-2.0）相容 |

若選 AGPL，README 的 `## License` 與 landing 的 B10（"MIT licence"）都要同步改；目前文案已寫死 MIT。

### 2.2 名稱與 logo

在 `LICENSE` 之後加 `TRADEMARKS.md`（一頁）：

```markdown
The MIT licence covers the source code. It does not grant permission to use the
"cv-builder" name, wordmark or logo in a way that suggests your fork is the
official service, or to present a modified version as localcvbuilder.com.

You may state that your project is "based on cv-builder" and link to this
repository. Forks should use their own name and icon.
```

---

## 3. SECURITY.md（可直接貼）

```markdown
# Security policy

## Supported versions

Only the current release on <https://localcvbuilder.com> is supported. Older
commits and forks are not.

## Reporting a vulnerability

Email <security@localcvbuilder.com>. Include:

- the version or commit you tested,
- browser and operating system,
- what you did, what happened, and what you expected,
- the impact you believe it has.

Do not include a real CV, photo or personal data in a report or screenshot.
Do not open a public issue, pull request or discussion for a vulnerability.

We read every report. We cannot promise a fixed response time, and we do not run
a paid bounty programme. If you want credit, say so and tell us the name to use;
we will only publish it with your agreement.

## Scope

In scope: the hosted site, the editor bundle, the sign-in Worker and D1 schema,
the PDF/DOCX importer, and the service worker.

Out of scope: findings that require a compromised device or browser extension,
self-XSS, missing security headers on non-production deployments, reports
generated only by an automated scanner without a working reproduction, and
issues in third-party services (report those to Cloudflare or Better Auth).

## What we already do

Strict CSP with no inline or eval scripts, HSTS, frame denial, DOMPurify
sanitising, a 15 MB import limit, local-only document processing, and no CV
content in server storage. The privacy model is documented in the README.
```

> 「不提供固定回應時間、不提供獎金」是刻意的：避免寫出做不到的 SLA。若業主想給 72 小時回應承諾，要先確認自己能做到。

一併發布 `public/.well-known/security.txt`（草稿在 `docs/legal/DRAFT-security.txt`）：`Contact: mailto:security@localcvbuilder.com`、`Expires` 設 12 個月後、`Canonical` 指正式站。這是安全研究者會先找的檔案，成本低。

---

## 4. CONTRIBUTING.md（最小版，避免 README 太長）

README 的 `## Contributing` 已足夠；若要獨立檔，內容就是 README 那段再加上：

```markdown
## Translations

Five locales are maintained in-repo. Machine translation is not accepted as-is;
a native speaker or someone fluent should review the change. Keep the key set
identical across locales — a missing key fails `npm run typecheck`.

## What will be declined

- Sending CV content, photos or drafts to any server.
- Adding an LLM or any "AI rewrite" feature to the free editor.
- Analytics that set cookies, fingerprint devices or collect CV data.
- Price pages, paywalls or feature gates.
```

---

## 5. landing 擺放位置與順序

完整字串見 `copy-v0.4.md` §3 A、B13–B16、F；這裡只定位置，不改 CTA。

| 位置 | 元件 | 內容 | 約束 |
|---|---|---|---|
| 1 | 頂部 nav | `GitHub`（外鏈，`target="_blank" rel="noopener noreferrer"`） | 放在 FAQ 之後、`Sign in` 之前；不取代 `Open editor` 主按鈕 |
| 2 | Landing 區塊 7（ATS 之後、Privacy 之前） | `landing.open.*` 四條 ＋ GitHub 按鈕 | 淺色 hairline 窄帶，單欄，無卡片陰影；高度 ≤ 220px 桌面 |
| 3 | FAQ | `landing.faq.openSource.*` 與 `landing.faq.support.*` | 放在 `cost` 之後；順序：account → upload → clear → linkedin → ats → cost → openSource → support |
| 4 | Final CTA | 不動 | 開源區塊**不可**放在 final CTA 與 footer 之間，會稀釋轉換 |
| 5 | Footer「Trust」欄 | Privacy、Terms、Contact、GitHub（`footer.github`，值就是 `GitHub`） | 依現有欄位，不加第五欄；`footer.license` 放 Status 欄 |
| 6 | Footer「Status」欄 | `footer.freeToUse`、`footer.noAccount`、`footer.noUploads`、`footer.supportNote` | `footer.publicBeta` 改名為 `footer.freeToUse`；`footer.supportNote` 是一句短句，可直接放 footer |
| 7 | `/support` | 由 footer 進入；landing 本體**不放**贊助按鈕 | 避免 landing 出現付款感，BMC 只在專頁 |

**為什麼 GitHub 不進 hero**：hero 的主張是「CV 不離開瀏覽器」，GitHub 是佐證不是主張；放 hero 會把注意力從「開始寫」拉到「看程式碼」。放在 ATS 之後，读者已经相信「这个人不吹牛」，此时给证据最有效。

**為什麼 Support 不進 nav**：nav 已有 6 個項目（Features／Templates／Privacy／FAQ／GitHub／Sign in），再加會擠壓 `Open editor`；贊助是低頻動作，footer 足夠。

---

## 6. 上線開關需求（給程式開發／開發組長）

組長已在 `ee75930` 把開關放進 `src/lib/site.ts`（不用環境變數，這個決定是對的：常數不會因為 staging build 誤指到正式網域）。沿用，不要另加 `VITE_*`。

| 常數 | 現值 | 上線前要做的 |
|---|---|---|
| `GITHUB_URL` | `https://github.com/ssgterrence/cv-builder` | 不改 |
| `GITHUB_LINK_ENABLED` | `false` | repo 轉 public ＋掃描通過才改 `true`，然後重新 build／deploy |
| `BUYMEACOFFEE_HANDLE` | `localcvbuilder` | 業主建立帳號後確認，被占用就改 |
| `BUYMEACOFFEE_URL` | 由 handle 組合，**無條件有效** | 建議加 `BUYMEACOFFEE_ENABLED = false`，對稱 `GITHUB_LINK_ENABLED`；`false` 時 `/support` 顯示 `support.unavailable`，footer 的 Support 連結一併隱藏 |
| `SITE_ORIGIN`／`SITE_NAME` | 正式站 | 不改 |

**硬性規則**

1. `GITHUB_LINK_ENABLED=false` 時，`rg "ssgterrence" dist/` 必須是 0；`site.github`／`site.nav.support` 的 key 可以留，但 GitHub 的 `<a>` 不渲染。
2. `BUYMEACOFFEE_ENABLED=false` 時，`rg "buymeacoffee" dist/` 必須是 0（`support.coffeeNote` 也要一起藏，否則頁面會提到一個不存在的按鈕）。
3. 兩個開關都是 **build-time 常數**；Cloudflare 部署前由 runbook 確認值，部署後在 live HTML 驗證。
4. `/support` 路由本身可以永遠存在（關閉時仍可讀，顯示 `support.unavailable`），但**入口**（footer Support）建議跟 BMC 開關同步，避免帶人去空頁。
5. `public/sitemap.xml` 加 `/support` 只在入口上線後；`lastmod` 用部署日。`robots.txt` 不用改。

**部署順序（不可顛倒）**

```text
掃描通過 → 補 LICENSE／SECURITY／README／NOTICE → 建乾淨 public repo → 推第一版
→ 設 GITHUB_LINK_ENABLED=true、BUYMEACOFFEE_ENABLED=true
→ npm run build → wrangler deploy → live 驗證四個 GitHub 入口與 /support 按鈕
```

若順序反了（先部署再轉 public），正式站會有一段時間的 404 連結，搜尋引擎與使用者都會看到。

## 7. 全 history secret 掃描清單（交給 @測試上線，我不執行）

> 這一節是**工作指令與判定標準**，不是掃描結果。我沒有讀取 repo 的 commit 內容、沒有跑任何掃描工具。

### 7.1 掃描範圍

| 範圍 | 為什麼 |
|---|---|
| 所有 refs：`git rev-list --all`、tags、`refs/pull/*`、`refs/remotes/*` | 只掃 HEAD 會漏掉已刪分支 |
| dangling／unreachable commits：`git fsck --lost-found` | 曾被 reset 掉的 commit 仍可取出 |
| `.git/config`、`.git/packed-refs` | remote URL 可能含 token |
| GitHub Actions 的 log 與 artifacts（現有 workflow 執行紀錄） | 印過環境變數的步驟會留下 |
| GitHub Releases、wiki、issue／PR 附件 | 不在 git 內，但公開後同樣可見 |
| 已追蹤的 `.handoff/`、`qa/`、`docs/`、`.opencode/` | 不是 secret，但是內部營運資訊（見 7.4） |

### 7.2 工具（依序跑，全部唯讀）

```bash
# 1) gitleaks：整段 history
gitleaks detect --source . --log-opts="--all" --redact --report-format json \
  --report-path /tmp/gitleaks.json

# 2) trufflehog：只列已驗證與未知，減少雜訊
trufflehog git file://. --results=verified,unknown --json > /tmp/trufflehog.json

# 3) 人工模式掃描（不看 diff，只看所有 blob）
git rev-list --all --objects | git cat-file --batch-check='%(objecttype) %(objectname) %(rest)' \
  | awk '$1=="blob"{print $2}' | sort -u \
  | xargs -I{} sh -c 'git cat-file -p {} | grep -nEI "(CF_API_TOKEN|CLOUDFLARE_API_TOKEN|BETTER_AUTH_SECRET|CLIENT_SECRET|RESEND_API_KEY|BEGIN (RSA|EC|OPENSSH) PRIVATE KEY|Bearer [A-Za-z0-9._-]{20,})" && echo "BLOB {}"'
```

### 7.3 必查圖樣與檔案

**憑證與金鑰**
- `BETTER_AUTH_SECRET`、`GOOGLE_CLIENT_SECRET`、`GITHUB_CLIENT_SECRET`、LinkedIn client secret
- `CLOUDFLARE_API_TOKEN`、`CF_API_TOKEN`、`wrangler secret` 的值、`account_id`
- `RESEND_API_KEY`（`re_` 開頭）、任何 `sk-`／`ghp_`／`github_pat_`／`xoxb-`
- PEM／`*.pem`／`*.p12`／`*.pfx`／`id_rsa`／`id_ed25519`
- `.env`、`.env.*`、`.dev.vars`、`worker/.env`、`.wrangler/`、`*.local`
- JWT／session cookie 範例、資料庫匯出、D1 `.sql` dump 含真實 email

**設定檔**
- `wrangler.toml`：`database_id`／`account_id` 不是 secret，但屬內部識別；確認是否要公開（可保留，Cloudflare 文件本身也公開格式）
- `worker/index.ts`：是否有 hardcode 的測試帳號、allowlist email
- `public/_headers`／`_redirects`：不應有內部主機名

**檔案層面**
```bash
git ls-files | grep -Ei "\.(env|pem|p12|pfx|key|jks|keystore)$|(^|/)\.dev\.vars|secret|credential"
git log --all --diff-filter=A --name-only --pretty=format: | sort -u | grep -Ei "\.env|\.dev\.vars|\.pem|secret"
```

**圖片與二進位**
- 截圖是否含信箱、Cloudflare dashboard、token、真實履歷
- `dist/`、`playwright-report/`、`test-results/` 是否曾進版控（`.gitignore` 有，但要確認 history）

### 7.4 非 secret、但公開前要處理的內部資訊

| 路徑 | 內容 | 建議 |
|---|---|---|
| `.handoff/`（18 檔） | 任務單、部署 runbook、回滾 version id、內部決策 | **不進 public repo**（含 history） |
| `qa/`（3 檔） | 驗收紀錄、baseline commit | 同上，或只留去識別後的測試說明 |
| `docs/PROJECT-BOARD.md`、`docs/launch-plan.md`、`STATUS.md` | 商業路線、成本、待辦 | 不進 public repo |
| `.opencode/skills/`（175 檔） | 代理工具庫，與產品無關 | 從 public repo 移除 |
| `docs/deploy.md`、`docs/CSP.md`、`docs/SEO.md`、`docs/legal/` | 技術文件與法律草稿 | 可留 deploy／CSP／SEO；法律草稿留頁面本文即可，DRAFT 檔移除 |

### 7.5 判定標準

- **PASS**：gitleaks 0 findings；trufflehog `verified` 0、`unknown` 全部人工看過並判定為誤報；上述人工 grep 0 命中；7.4 的內部檔案不在 public history。
- **FAIL**：任何一項命中真實憑證 → **先 rotate，再處理 history**。不要先 rewrite 再 rotate（rewrite 期間金鑰仍有效）。
- 發現憑證後的順序：撤銷／輪替 → 檢查使用紀錄（Cloudflare audit log、GitHub security log）→ `git filter-repo` 或 BFG 清 history → force-push → 請 GitHub Support 清 cached view → 假設已洩漏並通知受影響方。
- 若採用「乾淨 public repo」方案，history 掃描範圍縮小到**要推出去的那一個 commit**；仍要掃 working tree 與 staged 內容。

### 7.6 建議直接採用的發布方式

```bash
# 在一個新的空目錄，從 master 的檔案建立單一 commit，不帶舊 history
git clone --depth 1 /Users/genshi/Documents/_Self/ai-workspace/CV-editor cv-builder-public  # repo 尚 private，從本機複製
cd cv-builder-public
rm -rf .git
# 刪除 7.4 的內部檔案、補 LICENSE／SECURITY／README／NOTICE
git init -b main
git add -A
git commit -m "cv-builder v0.4.0"
```

優點：18 個 handoff、部署紀錄、舊 commit 的祕密風險一次歸零。缺點：失去開發 history 與 blame。以目前單人開發、尚無外部貢獻者而言，這個代價很小。

> 這段指令是給 @測試上線／業主的執行參考。**我沒有執行**，也沒有建立任何 repo。`rm -rf .git` 只能在剛複製出來的 `cv-builder-public` 裡跑，不要在母 repo 執行。

---

## 8. 轉 public 前的檢查清單（依序）

- [ ] `LICENSE`（MIT）存在，`package.json` 有 `"license": "MIT"`
- [ ] `SECURITY.md`、`README` 的 Contributing／Security／License 段已加
- [ ] `THIRD-PARTY-NOTICES.md` 由 `license-checker` 產生，字型 OFL 文字齊全
- [ ] `.gitignore` 涵蓋 `.env*`、`.dev.vars`、`.wrangler/`、`.handoff/`、`qa/`、`STATUS.md`、`test-results/`、`playwright-report/`
- [ ] 移除 `.opencode/`、`local/`、`dist/`、`node_modules/`（若曾追蹤）
- [ ] GitHub repo 設定：Secret scanning ＋ Push protection 開啟、Dependabot alerts 開啟、`main` 分支保護（require PR、require CI）
- [ ] Actions 的 secrets 只以 `${{ secrets.* }}` 引用，workflow log 不 `echo` 環境變數
- [ ] 7.2／7.3 掃描 PASS，報告存檔（不入 repo）
- [ ] 業主按下轉 public；**轉完才**把 `GITHUB_LINK_ENABLED` 改 `true` 並部署
- [ ] 部署後 live 驗證：nav GitHub、footer GitHub、landing 開源區塊、FAQ openSource 四處都在，且 `rel="noopener noreferrer"`
- [ ] `/support` 按鈕指向 `https://www.buymeacoffee.com/<handle>`；`BUYMEACOFFEE_ENABLED=false` 時顯示 `support.unavailable`

---

## 9. 未驗證與待決

| 項目 | 狀態 |
|---|---|
| 依賴授權逐套件核對 | 未跑 `license-checker`；README 範例是依已知套件推斷 |
| CI workflow 檔名 | 未確認，badge 需對照 `.github/workflows/` |
| BMC handle `localcvbuilder` | 2026-11-27 查 `buymeacoffee.com/localcvbuilder` 回 **404**，即未有人使用；但 404 不等於保留，業主仍須註冊後才開按鈕 |
| GitHub repo 現況 | 任務記載 private（API 404）；我未呼叫 GitHub API 驗證 |
| 法律頁 MIT 敘述與 Terms §5 | 已在 `copy-v0.4.md` §4 T-3 給句，待業主審 |
| history 是否 squash | 建議 squash，最終由業主決定 |
