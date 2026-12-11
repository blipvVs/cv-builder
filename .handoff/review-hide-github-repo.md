# C2 — 移除 GitHub repo 連結與開源宣稱（2026-12-11）

## 指示
業主：「hide the github repo from my project」。與 2026-11-27 `6eb5e12` 同一個要求，這次是第二輪（2026-12-05 曾因 repo 轉 public 而加回），因此照同一做法完整移除，不用開關。

## 改動（15 檔）
- `src/lib/site.ts`：刪 `GITHUB_URL`、`GITHUB_LINK_ENABLED`，留一段註記說明 2026-12-11 的指示。
- `src/components/marketing/SiteShell.tsx`：header 的 GitHub、footer 的 GitHub 與「Open source · MIT licensed」全部移除（含 import）。
- `src/pages/LandingPage.tsx`：`#open-source` 窄帶、FAQ 的 openSource 條目、import 移除。
- `src/pages/SupportPage.tsx`：repo 連結段移除（含 import）。
- `src/pages/LegalPage.tsx`：Terms §5 的「source code is published under the MIT licence」段落移除；§6 起編號不變。
- `docs/legal/TERMS.md`、`docs/legal/PRIVACY.md`：同步（去掉「開源 MIT」字樣）。
- `content/about.html`：刪「Open source」整段（含 GitHub 連結）。
- `content/guides/local-vs-cloud-cv-builder.html`：bullet「The source is public under the MIT licence」改成描述免帳號可試的內容。
- `src/index.css`：`.landing-open` 全部規則。
- `src/i18n/locales/{en,ja,ko,zh-TW,zh-CN}.ts`：各刪 11 個 key（`site.github`、`footer.github`、`footer.license`、`site.githubTitle`、`landing.faq.openSource.q/a`、`landing.open.*`×4、`gate.free`）；`landing.badge`、`landing.meta.description`、`support.otherWays` 去開源字樣（五語系）。
- `tests/e2e/v04/copy.spec.ts`、`tests/e2e/v04/support.spec.ts`、`tests/e2e/production/v04-live.spec.ts`：改成斷言「不存在」——0 個 GitHub 連結、無 open source／MIT 字樣、`#open-source` 不存在、FAQ 無該題；landing 區塊順序改回 ATS → privacy。

## 驗證
- `npm run typecheck` exit 0；`npm run build` exit 0；預渲染 17 頁全出。
- `dist` 掃 `ssgterrence|blipvVs` **0**、`open source|MIT licen` **0**；首頁 badge「Free · No account needed」、`open-source` 0 次。
- `/about` **15,188 bytes**／關 JS **930** 字；指南 15,700–16,428 bytes；`dist/app.html`、`login.html` 仍各 **4,896** bytes（未受影響）；sitemap 17 條不變。
- Playwright chromium：`adsense`＋`routes`＋v04 `copy`／`support` **50 passed**；v04 全套 **48 passed**。
- 未 push、未部署；repo 的 README／LICENSE 不動（私人 repo 內，非站台內容）。

## 風險
- 部署是讓改動上站的唯一方法；AdSense 重審已送件，部署時機由業主決定（純移除連結，不動 17 頁的 title／description／canonical）。
- live spec 的「不存在」斷言要等部署後才成立；部署前跑 live suite 會紅，屬預期。

## 部署（2026-12-11 14:5x HKT，業主回「部署」）
- `master` `cab121c` → `e297d02`（ff，已 push）。Worker：`e8447454-0fc2-4a67-946e-3c0181c87e8f`，回滾點 `92816bf7-2145-4e34-a069-49eb07715627`。版本仍 0.4.9。
- 正式站實測：`/` 54,572（badge「Free · No account needed」、`#open-source` 0）、`/about` 16,302／930 字、`/guides` 12,754、`/support` 13,311、`/terms` 14,570、`/privacy` 18,634、`/contact` 13,385；全部 200、h1=1、`index, follow`、canonical 自身。
- `/` 那 1 個 `github.com` 是示範履歷的 `github.com/alexm`，不是本站 repo；`/about` 起全部 0 個。
- `/guides/does-not-exist` 404＋`noindex, follow`；sitemap 17；`/app/doc/1` 6,010 bytes（來源 4,896＋Cloudflare 1,114），CSP 無 pagead2；`/guides` CSP 有 pagead2。
- repo 本身仍公開（業主確認保留）：站上不提，程式碼與 LICENSE 不動。
