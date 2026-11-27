# v0.4 文案：公開、免費、開源、贊助頁

> 版本：2026-11-27
> 撰寫：產品上市
> 基準：`master` = `8a9e999`；對照 scaffold `ee75930`（2026-11-27 09:16）
> 狀態：**待程式開發套用**。本文只是文案與需求，`src/` 未改、未 commit。
> 對應需求：`task-v0.4.md` #1（公開／免費／BMC）、#2（無限份數）、#6（GitHub／開源）、#7（登入選配）

---

## 0. 先讀這段（套用前必看）

### 0.1 與 `ee75930` 的對帳（重要）

開發組長已在 `ee75930`（`feat/v04-strings-scaffold`）先鋪好五語系與 `src/lib/site.ts` 常數：unlimited 文案、`support.*` 13 條、`storage.full*`、`guest.later*`。**本文件是對該 commit 的修訂，不是從零重寫。**

| 狀況 | 處理 |
|---|---|
| `ee75930` 已有的 key（`site.github`、`site.nav.support`、`footer.github`、`footer.support`、`footer.license`、13 條 `support.*`、`storage.full*`） | **沿用同名 key**，只改本文件標 CHG 的字串；不要新增別名 |
| 本文件標 NEW 的 key（A1、A4、B9–B16、E3、F14–F16） | 直接新增 |
| 3 條改名（A2、D1、G9） | 移除舊 key，五語系同步 |
| `landing.compare.*`（33 條） | 全刪，landing 不再有競品／方案比較 |

`ee75930` 有 4 條把「無上限」寫成絕對句，和瀏覽器儲存上限矛盾，本文已改成有上限的誠實版本：

| key | `ee75930` 現值 | 問題 |
|---|---|---|
| `landing.privacy.bullet1` | “each one can sit in its own workspace” | 工作區是**帳號**的，不是每份 CV 一個 |
| `login.justLookingBody` | “no limit on how many CVs you keep” | 上限是瀏覽器儲存空間 |
| `gate.asideAccountSub` | “unlimited CVs” | 同上，且與配額錯誤訊息互相打臉 |
| `topbar.guestTitle` | “has no CV limit either way” | 同上 |

另外 `gate.title`／`gate.lead` 已改成「Your own workspace, no CV limit」，但仍假設登入是必經的入口；依 #7 登入改為選配，D2–D5 一併改掉。

### 0.2 五語系規則

- 順序固定：`en` / `ja` / `ko` / `zh-TW` / `zh-CN`，與 `locales/` 檔名一致，預設英文。
- 地區用語差異（不是直譯）：
  - `zh-TW`：履歷、範本、工作區、瀏覽器、程式碼、開源、儲存空間、匯出、帳號。
  - `zh-CN`：简历、模板、工作区、浏览器、代码、开源、存储空间、导出、账户。
  - `ja`：CV（不寫「履歴書」當產品名）、テンプレート、ワークスペース、ブラウザー、ソースコード、書き出し。
  - `ko`：이력서/CV、템플릿、워크스페이스, 브라우저, 소스 코드, 내보내기.
- 標點：en 用 `—` / `’`；ja 用 `、`／`。`；ko 用 `·`；zh 用 `，`／`。`
- 產品名 `cv-builder`、`GitHub`、`Buy Me a Coffee`、`MIT`、`Cloudflare`、`Google` 不翻譯。
- 不要在字串裡出現：`Beta`、`public beta`、`早鳥`、`受邀`、`價格`、`價格頁`、`方案比較`、`訂閱`、`升級`、`Pro`、`JSON`、`雲端備份`、`同步`。否定的用法可以（例如「沒有付費方案」）。

### 0.3 本文的「無 beta」定義

`gate.beta` 與 `footer.publicBeta` 兩個 **key 名稱**本身含 beta，容易讓下一個人以為還有 beta 流程，因此本文把它們改名（見 A2、D1）。改名後 `rg -i beta src/` 應該只剩 0 筆。

---

## 1. 套用需求（給程式開發／開發組長）

| # | 需求 | 備註 |
|---|---|---|
| R1 | 依本文新增／改名／刪除 key，五份字典同步；`en.ts` 是型別來源 | 缺 key 會讓 `typecheck` 失敗，這是預期行為 |
| R2 | 新增 `/support` 路由與頁面，套用 F 段全文 | 頁面必須存在後 footer 連結才可上線，否則 404 |
| R3 | `landing.compare` 整段移除（33 個 key ＋ `COMPARISON` 常數 ＋ 兩個外部價格連結） | 理由見 §5；移除後 landing 不應再出現任何價格／方案／競品比較 |
| R4 | landing 新增「Open source」窄帶，位置見 §4 | 不進 hero、不搶 final CTA |
| R5 | GitHub 相關 UI 由 `src/lib/site.ts` 的 `GITHUB_LINK_ENABLED` 控制，維持 `false` | 沿用組長 `ee75930` 的常數，不要另加 env flag。repo 轉 public 且掃描通過才改 `true` 並重新部署 |
| R6 | BMC 按鈕需要一個對稱開關 | 目前 `BUYMEACOFFEE_URL` 無條件產生，handle 未確認就會 404。建議在 `site.ts` 加 `BUYMEACOFFEE_ENABLED = false`；`false` 時 `/support` 顯示 `support.unavailable`，且 footer 的 `Support` 連結一起隱藏 |
| R7 | `/support` 連結加入 footer Trust 欄與（可選）nav | nav 空間不足時只放 footer，hero 不放 |
| R8 | `import.jsonRestored` 改名 `import.backupRestored` | key 名含 JSON 也算殘留 |
| R9 | 版本字串 `v0.4.0` 由 `package.json` 帶入，不改字典 | 頁尾／帳號頁／版本徽章一致 |

**不要做**：不要新增價格頁、不要新增「升級」入口、不要在 landing 寫「未來會收費」、不要寫「100% private」（Cloudflare RUM 與帳號登入讓這句話不成立）。

---

## 2. 變更總表

| 類別 | 數量 | key |
|---|---|---|
| 新增 NEW | 14 | A1、A4、B9–B16、E3、F14–F16 |
| 改名 RENAME | 3 | `footer.publicBeta`→`footer.freeToUse`、`gate.beta`→`gate.free`、`import.jsonRestored`→`import.backupRestored` |
| 修改 CHG | 34 | §3 標 `CHG` 者 |
| 保留 KEEP | 5 | §3 的 `support.eyebrow`／`coffeeCta`／`dataTitle`／`backHome`／`openEditor`；另外 `site.github`、`site.nav.support`、`footer.github`、`footer.support` 四條在 §3 A 的 KEEP 註記，不另列 heading |
| 刪除 DELETE | 33 | `landing.compare.*` 全部（§5 有完整清單） |

需要動的字串：**51 條 × 5 語系 = 255 條**（14＋34＋3；KEEP 不計）。不含 §4 法律頁本文與 §5 刪除清單。

## 3. 逐 key 五語系字串

格式：每條一個 block，`NEW`＝新增、`CHG`＝改值、`RENAME`＝改名後的新 key。變數 `{...}` 原樣保留。

### A. 站台導覽與頁尾

> `ee75930` 已建 `site.github`、`site.nav.support`、`footer.github`、`footer.support`、`footer.license`。這幾條**不要重複新增**；本節只列要改或要補的，最後列 KEEP。

#### A1 `site.githubTitle` — NEW（aria-label／title；`site.github` 本身保留 `GitHub`）
```text
en    : cv-builder source code on GitHub (opens in a new tab)
ja    : GitHub の cv-builder ソースコード（新しいタブで開きます）
ko    : GitHub의 cv-builder 소스 코드(새 탭에서 열림)
zh-TW : GitHub 上的 cv-builder 原始碼（另開新視窗）
zh-CN : GitHub 上的 cv-builder 源代码（在新标签页打开）
```

#### A2 `footer.freeToUse` — RENAME（原 `footer.publicBeta`）
```text
en    : Free · No paid plan
ja    : 無料・有料プランなし
ko    : 무료 · 유료 플랜 없음
zh-TW : 免費 · 沒有付費方案
zh-CN : 免费 · 没有付费方案
```

#### A3 `footer.license` — CHG（現值 `MIT licensed` 只說授權，沒說開源）
```text
en    : Open source · MIT licensed
ja    : オープンソース・MIT ライセンス
ko    : 오픈 소스 · MIT 라이선스
zh-TW : 開源 · MIT 授權
zh-CN : 开源 · MIT 许可证
```

#### A4 `footer.supportNote` — NEW
```text
en    : Tips are optional and unlock nothing.
ja    : チップは任意で、何も解放されません。
ko    : 후원은 선택 사항이며 아무것도 해제되지 않습니다.
zh-TW : 贊助完全自願，不會解鎖任何功能。
zh-CN : 赞助完全自愿，不会解锁任何功能。
```

**KEEP（不改）**：`site.github` = `GitHub`、`site.nav.support` = `Support`（zh 支持）、`footer.github` = `GitHub`、`footer.support` = `Support`（zh 支持）。

> nav 空間：桌面 ≥1280px 才放 `Support`；1280px 以下只留 footer，否則會擠掉 `Open editor`。`site.nav.support` 這條 key 留著，由 CSS 斷點決定顯示。

### B. Landing

#### B1 `landing.meta.title` — CHG
```text
en    : cv-builder — a free, local-first CV builder
ja    : cv-builder — 無料のローカル優先 CV ビルダー
ko    : cv-builder — 무료 로컬 우선 이력서 빌더
zh-TW : cv-builder — 免費、本地優先的履歷工具
zh-CN : cv-builder — 免费、本地优先的简历工具
```

#### B2 `landing.meta.description` — CHG（150–160 字元內，en 為準）
```text
en    : Build an ATS-ready CV with a live canvas, eight templates and local PDF import. Free and open source, no account needed — your CV never leaves this browser.
ja    : ライブキャンバス、8 つのテンプレート、ローカル PDF インポートで ATS を意識した CV を作成。無料・オープンソースでアカウント不要、CV がこのブラウザーの外に出ることはありません。
ko    : 실시간 캔버스, 8개 템플릿, 로컬 PDF 가져오기로 ATS를 고려한 이력서를 만드세요. 무료·오픈 소스이며 계정이 필요 없고, 이력서는 이 브라우저를 벗어나지 않습니다.
zh-TW : 用即時畫布、八款範本與本機 PDF 匯入，做出顧及 ATS 的履歷。免費、開源、免帳號，履歷不會離開這個瀏覽器。
zh-CN : 用实时画布、八款模板和本机 PDF 导入，做出顾及 ATS 的简历。免费、开源、免账户，简历不会离开这个浏览器。
```

#### B3 `landing.badge` — CHG
```text
en    : Free · Open source · No account needed
ja    : 無料・オープンソース・アカウント不要
ko    : 무료 · 오픈 소스 · 계정 불필요
zh-TW : 免費 · 開源 · 免帳號
zh-CN : 免费 · 开源 · 免账户
```

#### B4 `landing.hero.lead` — CHG
```text
en    : A precise, local-first resume editor with a live A4 canvas, eight ATS-aware templates and a deterministic PDF importer. Keep as many CVs as this browser can hold — no account, no upload, no paid plan.
ja    : ライブ A4 キャンバス、ATS を意識した 8 つのテンプレート、決定的な PDF インポーターを備えた、正確なローカル優先の CV エディター。このブラウザーが保存できるだけの CV を保持できます。アカウント不要、アップロードなし、有料プランもありません。
ko    : 실시간 A4 캔버스, ATS를 고려한 8개 템플릿, 예측 가능한 PDF 가져오기를 갖춘 정교한 로컬 우선 이력서 편집기. 이 브라우저가 보관할 수 있는 만큼 이력서를 만들 수 있고, 계정도 업로드도 유료 플랜도 없습니다.
zh-TW : 精準、本地優先的履歷編輯器：即時 A4 畫布、八款顧及 ATS 的範本，以及可預期的 PDF 匯入器。這個瀏覽器存得下多少份，就能寫多少份 — 免帳號、不上傳、沒有付費方案。
zh-CN : 精准、本地优先的简历编辑器：实时 A4 画布、八款顾及 ATS 的模板，以及可预期的 PDF 导入器。这个浏览器存得下多少份，就能写多少份 — 免账户、不上传、没有付费方案。
```

#### B5 `landing.privacy.bullet1` — CHG
```text
en    : No account is needed, and there is no limit on the number of CVs you keep — the only ceiling is this browser’s storage. Each account gets its own workspace.
ja    : アカウントは不要で、CV の件数に上限はありません。上限はこのブラウザーの保存容量だけです。アカウントごとに独立したワークスペースになります。
ko    : 계정이 필요 없고 이력서 개수 제한도 없습니다. 유일한 한도는 이 브라우저의 저장 공간입니다. 계정마다 별도 워크스페이스가 생깁니다.
zh-TW : 免帳號，也沒有份數上限 — 唯一的上限是這個瀏覽器的儲存空間；每個帳號有獨立工作區。
zh-CN : 免账户，也没有份数上限 — 唯一的上限是这个浏览器的存储空间；每个账户有独立工作区。
```

#### B6 `landing.faq.account.a` — CHG
```text
en    : No. The editor opens without an account and keeps as many CVs as this browser can store. Signing in with Google only gives this browser a separate workspace per account, so CVs from different accounts do not mix. Nothing is uploaded either way.
ja    : いいえ。アカウントなしでエディターが開き、このブラウザーが保存できるだけの CV を保持できます。Google でログインすると、アカウントごとにこのブラウザー内のワークスペースが分かれ、別アカウントの CV と混ざりません。どちらでも CV の内容はアップロードされません。
ko    : 아니요. 계정 없이 편집기가 열리고 이 브라우저가 보관할 수 있는 만큼 이력서를 만들 수 있습니다. Google로 로그인하면 계정마다 이 브라우저 안의 워크스페이스가 나뉘어 다른 계정의 이력서와 섞이지 않습니다. 어느 쪽이든 이력서 내용은 업로드되지 않습니다.
zh-TW : 不用。免帳號就能開啟編輯器，這個瀏覽器存得下多少份就寫多少份。用 Google 登入只是讓每個帳號在這個瀏覽器有獨立工作區，不會和其他帳號的履歷混在一起。兩種方式都不會上傳履歷內容。
zh-CN : 不用。免账户就能打开编辑器，这个浏览器存得下多少份就写多少份。用 Google 登录只是让每个账户在这个浏览器有独立工作区，不会和其他账户的简历混在一起。两种方式都不会上传简历内容。
```

#### B7 `landing.faq.cost.q` — CHG
```text
en    : Does it cost anything?
ja    : 料金はかかりますか？
ko    : 비용이 있나요?
zh-TW : 要付費嗎？
zh-CN : 要付费吗？
```

#### B8 `landing.faq.cost.a` — CHG
```text
en    : No. Every template and export path is included, there is no paid tier and no subscription. If that ever changes, this page will say so before anything is charged. The optional tips on the support page are voluntary and unlock nothing.
ja    : いいえ。すべてのテンプレートと書き出し方法が含まれ、有料プランもサブスクリプションもありません。将来変更する場合は、課金の前にこのページでお知らせします。サポートページのチップは任意で、何も解放されません。
ko    : 아니요. 모든 템플릿과 내보내기 방식이 포함되어 있고 유료 등급이나 구독도 없습니다. 나중에 바뀐다면 결제 전에 이 페이지에서 알려 드립니다. 후원 페이지의 팁은 선택 사항이며 아무것도 해제하지 않습니다.
zh-TW : 不用。所有範本與匯出方式都包含在內，沒有付費方案，也沒有訂閱。若未來改變，會在收費前先在本頁說明。贊助頁的小額支持完全自願，不會解鎖任何功能。
zh-CN : 不用。所有模板和导出方式都包含在内，没有付费方案，也没有订阅。若未来改变，会在收费前先在本页说明。赞助页的小额支持完全自愿，不会解锁任何功能。
```

#### B9 `landing.faq.openSource.q` — NEW
```text
en    : Is the code open source?
ja    : コードはオープンソースですか？
ko    : 코드는 오픈 소스인가요?
zh-TW : 程式碼是開源的嗎？
zh-CN : 代码是开源的吗？
```

#### B10 `landing.faq.openSource.a` — NEW
```text
en    : Yes. The editor, templates and importer are on GitHub under the MIT licence, so you can check what runs in your browser, report a bug or run your own copy. The cv-builder name and logo are not covered by that licence.
ja    : はい。エディター、テンプレート、インポーターは MIT ライセンスで GitHub に公開しています。ブラウザーで動くものを確認し、不具合を報告し、自分のコピーを動かせます。cv-builder の名称とロゴはこのライセンスの対象外です。
ko    : 네. 편집기, 템플릿, 가져오기 도구는 MIT 라이선스로 GitHub에 공개되어 있습니다. 브라우저에서 실행되는 코드를 확인하고, 버그를 알리고, 직접 복사본을 운영할 수 있습니다. cv-builder 이름과 로고는 이 라이선스에 포함되지 않습니다.
zh-TW : 是。編輯器、範本與匯入器以 MIT 授權放在 GitHub，你可以檢查瀏覽器裡實際執行的程式、回報問題，或自己跑一份。cv-builder 的名稱與標誌不在此授權範圍內。
zh-CN : 是。编辑器、模板和导入器以 MIT 许可证放在 GitHub，你可以检查浏览器里实际运行的代码、报告问题，或自己跑一份。cv-builder 的名称和标志不在此许可证范围内。
```

> 上線前提：這條與 B16 的連結只在 `GITHUB_LINK_ENABLED=true` 時渲染。repo 未 public 前，FAQ 問題與答案都不出現（避免使用者點到 404）。

#### B11 `landing.faq.support.q` — NEW
```text
en    : How is the project funded?
ja    : 運営費はどうしていますか？
ko    : 운영 비용은 어떻게 마련하나요?
zh-TW : 這個專案怎麼支應成本？
zh-CN : 这个项目怎么负担成本？
```

#### B12 `landing.faq.support.a` — NEW
```text
en    : Out of pocket, plus optional tips from people who want to help with the domain and hosting. Tips do not buy features, priority or influence, and the tool stays the same whether or not anyone tips.
ja    : ドメインとホスティングの費用を自分で負担し、希望する人からの任意のチップで補っています。チップで機能や優先対応、影響力が買えるわけではなく、チップの有無でツールは変わりません。
ko    : 도메인과 호스팅 비용은 직접 부담하고, 돕고 싶어 하는 분들의 선택적 후원으로 일부를 충당합니다. 후원으로 기능이나 우선 지원, 영향력을 살 수 없고, 후원 여부와 관계없이 도구는 같습니다.
zh-TW : 目前由我自己負擔，加上願意幫忙的人給的小額支持，用來付網域與主機費用。贊助買不到功能、優先處理或影響力，有沒有贊助，工具都一樣。
zh-CN : 目前由我自己负担，加上愿意帮忙的人给的小额支持，用来付域名和主机费用。赞助买不到功能、优先处理或影响力，有没有赞助，工具都一样。
```

#### B13 `landing.open.eyebrow` — NEW
```text
en    : Open source
ja    : オープンソース
ko    : 오픈 소스
zh-TW : 開源
zh-CN : 开源
```

#### B14 `landing.open.title` — NEW
```text
en    : Read the code before you trust it.
ja    : 信じる前に、コードを読んでください。
ko    : 믿기 전에 코드를 읽어 보세요.
zh-TW : 先讀程式碼，再決定要不要相信。
zh-CN : 先读代码，再决定要不要相信。
```

#### B15 `landing.open.body` — NEW
```text
en    : The editor, the eight templates and the importer are published on GitHub under the MIT licence. Privacy claims are easier to check when the source is public — and you can run your own copy.
ja    : エディター、8 つのテンプレート、インポーターを MIT ライセンスで GitHub に公開しています。ソースが公開されていればプライバシーの主張も確かめやすく、自分のコピーを動かすこともできます。
ko    : 편집기, 8개 템플릿, 가져오기 도구를 MIT 라이선스로 GitHub에 공개했습니다. 소스가 공개되면 개인정보 보호 주장을 확인하기 쉽고, 직접 복사본을 운영할 수도 있습니다.
zh-TW : 編輯器、八款範本與匯入器都以 MIT 授權公開在 GitHub。原始碼公開後，隱私主張比較容易查證，你也可以自己跑一份。
zh-CN : 编辑器、八款模板和导入器都以 MIT 许可证公开在 GitHub。源代码公开后，隐私主张比较容易查证，你也可以自己跑一份。
```

#### B16 `landing.open.link` — NEW
```text
en    : View the repository on GitHub
ja    : GitHub でリポジトリを見る
ko    : GitHub에서 저장소 보기
zh-TW : 在 GitHub 看儲存庫
zh-CN : 在 GitHub 查看仓库
```

#### B17 `landing.final.body` — CHG
```text
en    : Pick one of the eight templates and start typing, or import your current file. Keep as many drafts as this browser can hold; everything is editable, undoable and exportable, and nothing is uploaded.
ja    : 8 つのテンプレートから選んで書き始めるか、今のファイルをインポートしてください。このブラウザーが保存できるだけ下書きを保持でき、すべて編集・元に戻す・書き出しが可能で、何もアップロードされません。
ko    : 8개 템플릿 중 하나를 골라 쓰기 시작하거나 지금 쓰는 파일을 가져오세요. 이 브라우저가 보관할 수 있는 만큼 초안을 둘 수 있고, 모두 편집·실행 취소·내보내기가 되며 아무것도 업로드되지 않습니다.
zh-TW : 挑一款範本開始寫，或匯入你現在的檔案。這個瀏覽器存得下多少份草稿就留多少份；全部都能改、能復原、能匯出，什麼都不會上傳。
zh-CN : 挑一款模板开始写，或导入现在的文件。这个浏览器存得下多少份草稿就留多少份；全都能改、能撤销、能导出，什么都不会上传。
```

### C. 登入頁

#### C1 `login.justLookingBody` — CHG
```text
en    : The editor opens without an account, with room for as many CVs as this browser can store. Signing in only separates workspaces.
ja    : エディターはアカウントなしで開き、このブラウザーが保存できるだけの CV を置けます。ログインはワークスペースを分けるだけです。
ko    : 편집기는 계정 없이 열리고, 이 브라우저가 보관할 수 있는 만큼 이력서를 둘 수 있습니다. 로그인은 워크스페이스를 나눌 뿐입니다.
zh-TW : 編輯器免帳號就能開，這個瀏覽器存得下多少份履歷就放多少份。登入只是把工作區分開。
zh-CN : 编辑器免账户就能开，这个浏览器存得下多少份简历就放多少份。登录只是把工作区分开。
```

#### C2 `login.asideAccountSub` — CHG
```text
en    : Free · separate workspace · no upload
ja    : 無料・別ワークスペース・アップロードなし
ko    : 무료 · 별도 워크스페이스 · 업로드 없음
zh-TW : 免費 · 獨立工作區 · 不上傳
zh-CN : 免费 · 独立工作区 · 不上传
```

### D. 編輯器入口（gate）

> 依 #7，登入不再擋編輯。這組字串改成**非阻擋式說明卡**；若元件直接刪除，D1–D5 可一併刪，但不能留下「sign in to keep more than one CV」這種舊句子。

#### D1 `gate.free` — RENAME（原 `gate.beta`）
```text
en    : Free · Open source
ja    : 無料・オープンソース
ko    : 무료 · 오픈 소스
zh-TW : 免費 · 開源
zh-CN : 免费 · 开源
```

#### D2 `gate.docTitle` — CHG
```text
en    : Open the editor — cv-builder
ja    : エディターを開く — cv-builder
ko    : 편집기 열기 — cv-builder
zh-TW : 開啟編輯器 — cv-builder
zh-CN : 打开编辑器 — cv-builder
```

#### D3 `gate.title` — CHG
```text
en    : Your CVs stay in this browser
ja    : CV はこのブラウザーに残ります
ko    : 이력서는 이 브라우저에 남습니다
zh-TW : 履歷留在這個瀏覽器
zh-CN : 简历留在这个浏览器
```

#### D4 `gate.lead` — CHG
```text
en    : No account needed. Keep as many CVs as this browser can store. Signing in with Google is optional and only gives each account its own workspace here; no CV content is uploaded either way.
ja    : アカウントは不要です。このブラウザーが保存できるだけの CV を保持できます。Google ログインは任意で、アカウントごとにこのブラウザー内のワークスペースが分かれるだけです。どちらでも CV の内容はアップロードされません。
ko    : 계정이 필요 없습니다. 이 브라우저가 보관할 수 있는 만큼 이력서를 둘 수 있습니다. Google 로그인은 선택 사항이며 계정마다 이 브라우저 안의 워크스페이스를 나눌 뿐입니다. 어느 쪽이든 이력서 내용은 업로드되지 않습니다.
zh-TW : 免帳號。這個瀏覽器存得下多少份履歷就留多少份。用 Google 登入是選配，只是讓每個帳號在這裡有獨立工作區；兩種方式都不會上傳履歷內容。
zh-CN : 免账户。这个浏览器存得下多少份简历就留多少份。用 Google 登录是可选的，只是让每个账户在这里有独立工作区；两种方式都不会上传简历内容。
```

#### D5 `gate.asideAccountSub` — CHG
```text
en    : Google sign-in · separate workspace · no password stored
ja    : Google ログイン・別ワークスペース・パスワード保存なし
ko    : Google 로그인 · 별도 워크스페이스 · 비밀번호 저장 없음
zh-TW : Google 登入 · 獨立工作區 · 不存密碼
zh-CN : Google 登录 · 独立工作区 · 不存密码
```

### E. App 內提示

#### E1 `topbar.guest` — CHG
```text
en    : Guest
ja    : ゲスト
ko    : 게스트
zh-TW : 訪客
zh-CN : 访客
```

#### E2 `topbar.guestTitle` — CHG
```text
en    : Sign in to give these CVs a named workspace. The editor is free either way, and the only CV limit is this browser’s storage.
ja    : ログインすると、これらの CV に名前付きのワークスペースを割り当てられます。どちらでも無料で、CV の上限はこのブラウザーの保存容量だけです。
ko    : 로그인하면 이 이력서들에 이름이 있는 워크스페이스를 지정할 수 있습니다. 어느 쪽이든 무료이며, 이력서 한도는 이 브라우저의 저장 공간뿐입니다.
zh-TW : 登入後可為這些履歷指定具名工作區。兩種方式都免費，份數的唯一上限是這個瀏覽器的儲存空間。
zh-CN : 登录后可为这些简历指定具名工作区。两种方式都免费，份数的唯一上限是这个浏览器的存储空间。
```

#### E3 `app.saveFailedHelp` — NEW（接在 `app.saveFailed` 後，儲存配額錯誤）
```text
en    : Free up space in this browser, or export a backup and delete older drafts, then try again.
ja    : このブラウザーの空き容量を増やすか、バックアップを書き出して古い下書きを削除してから、もう一度お試しください。
ko    : 이 브라우저의 공간을 확보하거나 백업을 내보낸 뒤 오래된 초안을 지우고 다시 시도하세요.
zh-TW : 先清出這個瀏覽器的空間，或匯出備份後刪掉較舊的草稿，再試一次。
zh-CN : 先清出这个浏览器的空间，或导出备份后删掉较旧的草稿，再试一次。
```

### F. `/support` 頁

> `ee75930` 已建 13 條 `support.*`。以下**沿用同名 key**，只改需要改的字串，另補 3 條。不要建 `support.button`／`support.external` 之類的別名，也不要刪 `support.openEditor`（它是頁尾 CTA）。
>
> 三個必須修的理由：`paywall` 是技術黑話且負面框架；`Donations` 在法律上會被讀成「捐贈」（本頁不是慈善募款，是給付小費）；`Free stays free` 等於承諾未來永遠免費，和「若未來變更會先公告」的立場衝突。

#### F1 `support.metaTitle` — CHG
```text
en    : Support cv-builder — Buy Me a Coffee
ja    : cv-builder を支援 — Buy Me a Coffee
ko    : cv-builder 후원 — Buy Me a Coffee
zh-TW : 支持 cv-builder — Buy Me a Coffee
zh-CN : 支持 cv-builder — Buy Me a Coffee
```

#### F2 `support.eyebrow` — KEEP（現值 en `Support`／ja `サポート`／ko `후원`／zh `支持` 都可留）

#### F3 `support.title` — CHG
```text
en    : Keep cv-builder free
ja    : cv-builder を無料のままに
ko    : cv-builder를 무료로 유지하기
zh-TW : 讓 cv-builder 繼續免費
zh-CN : 让 cv-builder 继续免费
```

#### F4 `support.lead` — CHG
```text
en    : cv-builder is free, has no paid tier and does not sell data. If it saved you time, you can leave a one-off tip towards the domain and hosting. It is optional, and the tool works the same either way.
ja    : cv-builder は無料で、有料プランもなく、データを販売しません。時間の節約になったら、ドメインとホスティングのために一度だけチップを送れます。任意で、送っても送らなくてもツールは同じです。
ko    : cv-builder는 무료이고 유료 등급도 없으며 데이터를 판매하지 않습니다. 시간을 아꼈다면 도메인과 호스팅을 위해 한 번만 후원할 수 있습니다. 선택 사항이며, 후원 여부와 관계없이 도구는 같습니다.
zh-TW : cv-builder 免費、沒有付費方案，也不賣資料。如果它幫你省了時間，可以留一筆一次性的小額支持，用來付網域與主機。完全自願，有沒有支持，工具都一樣。
zh-CN : cv-builder 免费、没有付费方案，也不卖数据。如果它帮你省了时间，可以留一笔一次性小额支持，用来付域名和主机。完全自愿，有没有支持，工具都一样。
```

#### F5 `support.body` — CHG
```text
en    : Running it costs a little — hosting, a domain and the hours spent on templates, the importer and translations. If it saved you time, you can leave a tip.
ja    : 運営には少しだけ費用がかかります — ホスティング、ドメイン、テンプレート・インポーター・翻訳にかけた時間です。時間の節約になったら、チップを送れます。
ko    : 운영에는 적은 비용이 듭니다 — 호스팅, 도메인, 템플릿·가져오기 도구·번역에 쓴 시간입니다. 시간을 아꼈다면 후원할 수 있습니다.
zh-TW : 營運只需要一點成本——主機、網域，以及花在範本、匯入器與翻譯上的時間。如果它替你省下時間，可以留一筆小額支持。
zh-CN : 运营只需要一点成本——主机、域名，以及花在模板、导入器和翻译上的时间。如果它帮你省下时间，可以留一笔小额支持。
```

#### F6 `support.coffeeCta` — KEEP（現值 `Buy me a coffee`／`コーヒーをおごる`／`커피 한 잔 사주기`／`請我喝杯咖啡` 都可留；品牌名不譯）

#### F7 `support.coffeeNote` — CHG
```text
en    : The button opens buymeacoffee.com in a new tab. A tip is optional, is handled by Buy Me a Coffee under its own terms and privacy policy, and changes nothing about the app.
ja    : ボタンは新しいタブで buymeacoffee.com を開きます。チップは任意で、Buy Me a Coffee が自社の規約とプライバシーポリシーに基づいて処理します。アプリの動作は変わりません。
ko    : 버튼을 누르면 새 탭에서 buymeacoffee.com이 열립니다. 후원은 선택 사항이며 Buy Me a Coffee가 자체 약관과 개인정보 처리방침에 따라 처리합니다. 앱 동작은 달라지지 않습니다.
zh-TW : 按鈕會在新分頁開啟 buymeacoffee.com。贊助完全自願，由 Buy Me a Coffee 依其條款與隱私政策處理，不會改變 app 的任何功能。
zh-CN : 按钮会在新标签页打开 buymeacoffee.com。赞助完全自愿，由 Buy Me a Coffee 按其条款和隐私政策处理，不会改变 app 的任何功能。
```

#### F8 `support.freeTitle` — CHG
```text
en    : No paid tier
ja    : 有料プランはありません
ko    : 유료 등급 없음
zh-TW : 沒有付費方案
zh-CN : 没有付费方案
```

#### F9 `support.freeBody` — CHG
```text
en    : Nothing is unlocked by paying. A tip is a thank-you, never a requirement, and it does not buy a feature or priority.
ja    : 支払いで解除される機能はありません。チップはお礼であり、条件でも、機能や優先対応を買うものでもありません。
ko    : 결제로 열리는 기능은 없습니다. 후원은 감사의 표시일 뿐 조건이 아니며, 기능이나 우선 지원을 사는 것이 아닙니다.
zh-TW : 沒有任何功能需要付費解鎖。贊助是感謝，不是條件，也買不到功能或優先處理。
zh-CN : 没有任何功能需要付费解锁。赞助是感谢，不是条件，也买不到功能或优先处理。
```

#### F10 `support.dataTitle` — KEEP（現值都可留）

#### F11 `support.dataBody` — CHG（`donation page` → `tip page`）
```text
en    : Support is a plain link out. No CV content, account detail or email address is passed to the tip page.
ja    : 支援は単なる外部リンクです。CV の内容、アカウント情報、メールアドレスはチップページに渡されません。
ko    : 후원은 단순한 외부 링크입니다. 이력서 내용, 계정 정보, 이메일 주소는 후원 페이지로 전달되지 않습니다.
zh-TW : 贊助只是一個外部連結。履歷內容、帳號資料與電子郵件都不會傳到贊助頁面。
zh-CN : 赞助只是一个外部链接。简历内容、账户资料和电子邮件都不会传到赞助页面。
```

#### F12 `support.backHome` — KEEP
#### F13 `support.openEditor` — KEEP

#### F14 `support.unavailable` — NEW（`BUYMEACOFFEE_URL` 未設定／handle 未確認時取代按鈕）
```text
en    : The tip page is not live yet. Check back soon — the editor stays free.
ja    : チップページはまだ公開していません。もう少ししてからお越しください。エディターは無料のままです。
ko    : 후원 페이지는 아직 열리지 않았습니다. 곧 다시 확인해 주세요. 편집기는 계속 무료입니다.
zh-TW : 贊助頁還沒上線，請稍後再回來看；編輯器維持免費。
zh-CN : 赞助页还没上线，请稍后再回来看看；编辑器保持免费。
```

#### F15 `support.otherWays` — NEW
```text
en    : Prefer not to pay? Report a bug, suggest a template or star the repository — that helps just as much.
ja    : 支払わない方法もあります。不具合の報告、テンプレートの提案、リポジトリへのスターは同じくらい助かります。
ko    : 결제하지 않아도 됩니다. 버그를 알리거나 템플릿을 제안하거나 저장소에 별을 눌러 주는 것도 같은 만큼 도움이 됩니다.
zh-TW : 不想付費也完全可以。回報問題、建議範本，或在儲存庫按星號，都一樣有幫助。
zh-CN : 不想付费也完全可以。报告问题、建议模板，或在仓库点星标，都一样有帮助。
```

#### F16 `support.thanks` — NEW（放在 CTA 之後的收尾句）
```text
en    : Thank you. The tool stays free and unchanged either way.
ja    : ありがとうございます。チップの有無にかかわらず、ツールは無料のまま変わりません。
ko    : 감사합니다. 후원 여부와 관계없이 도구는 무료로 그대로입니다.
zh-TW : 謝謝你。無論有沒有支持，工具都維持免費、不變。
zh-CN : 谢谢你。无论有没有支持，工具都保持免费、不变。
```

### G. JSON 字樣清除（9 條）

理由：匯入／備份對使用者是「檔案」，`JSON` 是實作細節；把備份檔講成「cv-builder backup file」更清楚，也符合 v0.4 的「不露技術殘留」。功能不變（`.json` 仍接受）。

#### G1 `app.dropError` — CHG
```text
en    : Drop a PDF, DOCX, TXT or a cv-builder backup file.
ja    : PDF、DOCX、TXT、または cv-builder のバックアップファイルをドロップしてください。
ko    : PDF, DOCX, TXT 또는 cv-builder 백업 파일을 놓아 주세요.
zh-TW : 請拖入 PDF、DOCX、TXT 或 cv-builder 備份檔。
zh-CN : 请拖入 PDF、DOCX、TXT 或 cv-builder 备份文件。
```

#### G2 `app.dropBody` — CHG
```text
en    : PDF, DOCX, TXT or a cv-builder backup — parsed locally, never uploaded.
ja    : PDF、DOCX、TXT、cv-builder のバックアップ — すべてローカルで解析し、アップロードしません。
ko    : PDF, DOCX, TXT 또는 cv-builder 백업 — 모두 로컬에서 처리하며 업로드하지 않습니다.
zh-TW : PDF、DOCX、TXT 或 cv-builder 備份檔 — 全部在本機解析，不會上傳。
zh-CN : PDF、DOCX、TXT 或 cv-builder 备份文件 — 全部在本机解析，不会上传。
```

#### G3 `topbar.uploadTitle` — CHG
```text
en    : Upload an existing PDF, DOCX or a cv-builder backup
ja    : 既存の PDF、DOCX、cv-builder のバックアップを読み込む
ko    : 기존 PDF, DOCX 또는 cv-builder 백업 가져오기
zh-TW : 匯入現有的 PDF、DOCX 或 cv-builder 備份檔
zh-CN : 导入现有的 PDF、DOCX 或 cv-builder 备份文件
```

#### G4 `landing.feature.import.body` — CHG
```text
en    : Drop a PDF, DOCX or a cv-builder backup file. pdf.js and mammoth read it locally, and a deterministic parser reconstructs sections and dates.
ja    : PDF、DOCX、cv-builder のバックアップをドロップしてください。pdf.js と mammoth がローカルで読み取り、決定的なパーサーがセクションと日付を再構成します。
ko    : PDF, DOCX 또는 cv-builder 백업 파일을 놓으세요. pdf.js와 mammoth가 로컬에서 읽고, 예측 가능한 파서가 섹션과 날짜를 재구성합니다.
zh-TW : 拖入 PDF、DOCX 或 cv-builder 備份檔。pdf.js 與 mammoth 在本機讀取，再由規則式解析器重建區塊與日期。
zh-CN : 拖入 PDF、DOCX 或 cv-builder 备份文件。pdf.js 与 mammoth 在本机读取，再由规则式解析器重建区块和日期。
```

#### G5 `landing.step.import.body` — CHG
```text
en    : Drop a PDF, DOCX, TXT or a cv-builder backup file. The importer reads it locally and proposes sections, dates and contact details.
ja    : PDF、DOCX、TXT、cv-builder のバックアップをドロップしてください。インポーターがローカルで読み取り、セクション・日付・連絡先を提案します。
ko    : PDF, DOCX, TXT 또는 cv-builder 백업 파일을 놓으세요. 가져오기 도구가 로컬에서 읽고 섹션, 날짜, 연락처를 제안합니다.
zh-TW : 拖入 PDF、DOCX、TXT 或 cv-builder 備份檔。匯入器會在本機讀取，並提出區塊、日期與聯絡方式。
zh-CN : 拖入 PDF、DOCX、TXT 或 cv-builder 备份文件。导入器会在本机读取，并提取区块、日期和联系方式。
```

#### G6 `import.description` — CHG
```text
en    : Start from your current PDF, DOCX or a cv-builder backup. Parsing happens locally in this browser, and the import is saved as a draft you can finish later.
ja    : 現在の PDF、DOCX、cv-builder のバックアップから始められます。解析はこのブラウザー内で行われ、インポートは下書きとして保存され、後から続けられます。
ko    : 지금 쓰는 PDF, DOCX 또는 cv-builder 백업에서 시작하세요. 분석은 이 브라우저에서 이루어지고, 가져온 내용은 초안으로 저장되어 나중에 이어서 쓸 수 있습니다.
zh-TW : 從你現有的 PDF、DOCX 或 cv-builder 備份開始。解析在這個瀏覽器內完成，匯入結果會存成草稿，之後可以繼續。
zh-CN : 从现有 PDF、DOCX 或 cv-builder 备份开始。解析在这个浏览器内完成，导入结果会存成草稿，之后可以继续。
```

#### G7 `import.supported` — CHG
```text
en    : Supported: PDF, DOCX, TXT, cv-builder backup
ja    : 対応形式：PDF、DOCX、TXT、cv-builder のバックアップ
ko    : 지원 형식: PDF, DOCX, TXT, cv-builder 백업
zh-TW : 支援格式：PDF、DOCX、TXT、cv-builder 備份檔
zh-CN : 支持格式：PDF、DOCX、TXT、cv-builder 备份文件
```

#### G8 `import.orChoose` — CHG
```text
en    : or choose a file — PDF, DOCX, TXT, cv-builder backup
ja    : またはファイルを選択 — PDF、DOCX、TXT、cv-builder のバックアップ
ko    : 또는 파일 선택 — PDF, DOCX, TXT, cv-builder 백업
zh-TW : 或選擇檔案 — PDF、DOCX、TXT、cv-builder 備份檔
zh-CN : 或选择文件 — PDF、DOCX、TXT、cv-builder 备份文件
```

#### G9 `import.backupRestored` — RENAME（原 `import.jsonRestored`）
```text
en    : Backup recognised. Styling settings from the file will be restored too.
ja    : バックアップを認識しました。ファイルのスタイル設定も復元されます。
ko    : 백업을 인식했습니다. 파일의 스타일 설정도 함께 복원됩니다.
zh-TW : 已辨識備份檔，檔案中的樣式設定也會一併還原。
zh-CN : 已识别备份文件，文件中的样式设置也会一并恢复。
```

---

## 4. 法律頁本文（非字典 key，英文本文）

法律頁本文依專案慣例**只出英文**（`en.ts` 第 9 行：legal-page bodies 不翻譯）。以下提供英文最終句與 zh-TW 對照供業主審閱；**不要**把中文放進 `LegalPage.tsx`。

### 4.1 現況與要修的點

| 位置 | 現況 | 問題 |
|---|---|---|
| Privacy §1 第 3 點 | "one CV ... room for five" | 與 #2 矛盾 |
| Privacy §3 第 2 段 | "If privacy-friendly, cookieless analytics are added..." | Cloudflare RUM 可能已開（#5）；要對得上事實 |
| Privacy §4 | "Without one, you can write and export one CV ... up to five" | 與 #2 矛盾 |
| Privacy §6 | 只列 Cloudflare | 新增 BMC 為外部處理者 |
| Terms §1 | "signing in allows up to five" | 與 #2 矛盾 |
| Terms §8 Price | "If that ever changes, the price and billing terms will be shown..." | 改成「目前無付費方案；若未來推出，先公告再收費」 |
| Terms §5 | 未提開源授權 | 加上 MIT 範圍與商標排除 |

### 4.2 Privacy 替換句

**P-1（§1 第 3 點，整條換掉）**
```text
The editor opens without an account and keeps as many CVs as this browser can store. Signing in with Google gives each account its own workspace in this browser. Nothing is uploaded either way.
```
zh-TW：編輯器免帳號即可使用，這個瀏覽器存得下多少份就留多少份。用 Google 登入只讓每個帳號在這個瀏覽器有獨立工作區。兩種方式都不會上傳。

**P-2（§3 第 2 段，二選一，依 #5 的實際結果）**

*P-2a：Cloudflare Web Analytics 尚未啟用（現況，正式站 CSP 尚無 `cloudflareinsights`）*
```text
The site does not include third-party advertising or cross-site tracking. If cookieless, privacy-friendly analytics are enabled, this page will name the provider and the data collected before they start.
```

*P-2b：Cloudflare Web Analytics 已啟用*
```text
The site uses Cloudflare Web Analytics to count page views and measure load times. It is cookieless: it does not set cookies, does not build a cross-site profile and does not receive your CV content. Cloudflare processes this measurement data as our hosting provider.
```
zh-TW（b）：本站用 Cloudflare Web Analytics 統計瀏覽量與載入時間。它不使用 cookie、不建立跨站側寫，也拿不到你的履歷內容；Cloudflare 以主機服務商身分處理這些量測資料。

> 選哪個版本由 @測試上線 在部署前確認正式站 HTML 是否載入 `static.cloudflareinsights.com/beacon.min.js`，再把結果給程式開發。

**P-3（§4 整節換掉，標題保留 "Accounts and local drafts"）**
```text
An account is optional. Without one you can write, keep and export as many CVs as this browser can store. Signing in gives each account its own workspace in this browser, so CVs from different accounts do not mix. When you sign in, Better Auth stores an email address or OAuth subject identifier and a session record. No CV content, photo or draft is sent to us or stored on our servers.
```
zh-TW：帳號是選配。沒有帳號也能寫、能留、能匯出，數量只受這個瀏覽器儲存空間限制。登入後每個帳號在這個瀏覽器有獨立工作區，不同帳號的履歷不會混在一起。登入時 Better Auth 只存電子郵件或 OAuth 主體識別碼與 session 記錄；履歷內容、照片、草稿都不會傳給我們，也不存在我們的伺服器。

**P-4（§6 Service providers，清單加一項；Cloudflare 那項不動）**
```text
· Buy Me a Coffee — optional tips. The support page links to buymeacoffee.com; the payment and any details you enter there are handled by Buy Me a Coffee under its own terms and privacy policy. We receive the amount and any name or message a supporter chooses to publish, never your CV or payment details.
```
zh-TW：Buy Me a Coffee — 自願贊助。贊助頁連到 buymeacoffee.com，付款與你填的資料由該服務依其條款與隱私政策處理。我們只會看到金額與你選擇公開的名字或留言，不會收到履歷或付款資料。

> BMC 實際提供給創作者的欄位（金額、姓名、留言、email）待業主建立帳號後確認；若 BMC 會給 email，這句要補上。

**P-5（§11 Changes，加一句在段末）**
```text
cv-builder is free to use and has no paid plan. If a paid feature is ever introduced, its price and terms will be published on this page before anything is charged.
```
zh-TW：cv-builder 免費使用，目前沒有付費方案。若未來推出付費功能，價格與條款會先公布在本頁，之後才收費。

### 4.3 Terms 替換句

**T-1（§1 第 1–3 句換掉）**
```text
cv-builder provides a browser-based CV editor. The document is stored locally in your browser. The editor opens without an account and keeps as many CVs as this browser can store; signing in gives each account its own workspace in this browser.
```
zh-TW：cv-builder 提供瀏覽器內的履歷編輯器，文件存在你的瀏覽器。免帳號即可使用，份數只受瀏覽器儲存空間限制；登入後每個帳號有獨立工作區。

**T-2（§8 Price 整節換掉，標題可改 "Price and contributions"）**
```text
cv-builder is free to use. Every template and export path is included; there is no paid plan and no subscription. If a paid feature is ever introduced, its price and terms will be published on this page before anything is charged. Optional tips through the support page are voluntary contributions: they do not buy any good or service and do not change your access.
```
zh-TW：cv-builder 免費使用，所有範本與匯出方式都包含在內，沒有付費方案也沒有訂閱。若未來推出付費功能，價格與條款會先公布在本頁再收費。贊助頁的贊助屬自願性給付，不交換任何商品或服務，也不改變你的使用權限。

> 退款條款**刻意不寫**：BMC 的退款政策屬業主與 BMC 之間的安排，寫錯會產生承諾。若業主要寫，需先確認 BMC 的退款機制。

**T-3（§5 Intellectual property，段末加一句）**
```text
The source code is published under the MIT licence. That licence covers the code; it does not grant rights to the cv-builder name or logo.
```
zh-TW：原始碼以 MIT 授權公開。該授權只及於程式碼，不授予 cv-builder 名稱或標誌的使用權。

### 4.4 不要動的地方

- 不新增管轄權、準據法、仲裁、集體訴訟棄權、SLA、賠償上限以外的承諾。
- 不寫「永遠免費」或「保證不收費」——只寫「目前沒有付費方案；若變更會先公告」。
- 不改營運主體 `LocalCVBuilder`、香港、`hello@`／`security@`。
- 生效日建議 `27 November 2026`，**待業主確認**後才改；`docs/legal/PRIVACY.md`、`docs/legal/TERMS.md` 要同步（頁面仍是唯一真實來源）。

---

## 5. 刪除清單：`landing.compare.*`（33 key）

移除整段競品比較，理由：

1. 這張表的核心是「方案／價格／免費額度」比較，v0.4 已無方案可比較。
2. 表內對 Novoresume／Canva 的價格與 AI 額度是 2026-11-24 抓的，公開後必須持續查證，否則變成不實陳述。
3. 任務明確要求移除「方案比較」殘留；保留會讓 landing 同時說「沒有付費方案」又展示別人的方案。

**要刪的 key（33）**
```text
landing.compare.eyebrow
landing.compare.title
landing.compare.lead
landing.compare.tableLabel
landing.compare.header
landing.compare.novo
landing.compare.canva
landing.compare.account.label
landing.compare.account.us
landing.compare.account.novo
landing.compare.account.canva
landing.compare.limit.label
landing.compare.limit.us
landing.compare.limit.novo
landing.compare.limit.canva
landing.compare.brand.label
landing.compare.brand.us
landing.compare.brand.novo
landing.compare.brand.canva
landing.compare.ai.label
landing.compare.ai.us
landing.compare.ai.novo
landing.compare.ai.canva
landing.compare.where.label
landing.compare.where.us
landing.compare.where.novo
landing.compare.where.canva
landing.compare.offline.label
landing.compare.offline.us
landing.compare.offline.novo
landing.compare.offline.canva
landing.compare.note
landing.compare.sources
```

**連帶移除**：`LandingPage.tsx` 的 `COMPARISON` 常數、`landing-compare` 區塊、`novoresume.com/pricing` 與 `canva.com/pricing` 兩個外鏈。移除後 landing 不應再有任何 `.com/pricing` 連結。

**同時清掉的殘留檢查**（部署前 grep，應為 0）：
```bash
rg -i "beta|publicBeta|pricing|/pricing|subscription|upgrade|premium|invite|waitlist|JSON" src/ public/
rg -n "five CVs|up to five|1 CV|one CV" src/
```
例外：`landing.ats.*` 的 "limits" 是頁面預算，不是方案限制；`preview.*` 的 `limit` 是頁數預算，保留。

---

## 6. Landing 區塊順序（套用後）

| # | 區塊 | 變動 |
|---|---|---|
| 1 | Hero（badge／title／lead／CTA） | 文案改 |
| 2 | 四個產品實況數字 | 不動 |
| 3 | Features 六格 | `feature.import.body` 改 |
| 4 | Templates | 不動 |
| 5 | Three steps | `step.import.body` 改 |
| 6 | ATS | 不動 |
| 7 | **Open source 窄帶（新）** | B13–B16；淺色 hairline，單欄，不加卡片陰影 |
| 8 | Privacy（深色） | bullet1 改 |
| 9 | ~~Compare~~ | **整段刪除** |
| 10 | FAQ（5→7 條） | 改 2 條、新增 2 條 |
| 11 | Final CTA | body 改；CTA 不動 |
| 12 | Footer | 新增 Open source／GitHub／Support |

順序理由：開源證明放在「ATS」之後、「隱私」之前，讀者剛看完「我們沒有騙你 ATS」的克制語氣，接「原始碼可查」最順；不進 hero、不放在 final CTA 前，避免搶轉換。

## 7. SEO / OG 附註

- `landing.meta.title` 以 en 為準 44 字元；`description` 148 字元（≤160）。
- 目前 locale 是**同一個 URL 的 client-side 切換**，搜尋引擎只會索引到預設英文版。不要加 `hreflang`（會指向不存在的 URL）；若之後要日／韓／繁中 SEO，需改成 `/ja/`、`/ko/`、`/zh-tw/` 實體路由，這是另一張工單。
- OG image：沿用現有資產；文案不變。若重做，標語用 B14 的英文，不要放「100% private」。
- `robots.txt`／`sitemap.xml`：`/support` 上線後加入 sitemap；`/support` 允許索引（它是公開頁，不是工具頁）。

## 8. 驗收清單

- [ ] 五份字典 key 數一致，`npm run typecheck` 綠
- [ ] `rg -i "beta" src/` = 0
- [ ] `rg -i "pricing|subscription|upgrade|premium" src/` = 0
- [ ] `rg -n "five|up to 5|1 CV" src/i18n/` = 0（頁數 `limit` 除外）
- [ ] `rg -n "JSON" src/i18n/locales/` = 0
- [ ] `/support` 在 5 語系都可用；`BUYMEACOFFEE_ENABLED=false` 時顯示 F14，不產生死連結
- [ ] `GITHUB_LINK_ENABLED=false` 時，nav／footer／FAQ／Open source 區塊**全部**不出現
- [ ] landing 無 `/pricing` 外鏈、無 compare 區塊
- [ ] 法律頁英文句與 §4 一致；生效日待業主確認
- [x] 本文件未改 `src/`、未 commit

---

## 9. 待業主／待他人

| 項目 | 誰 | 說明 |
|---|---|---|
| BMC handle | 業主 | 預設 `localcvbuilder`。**2026-11-27 查到 `buymeacoffee.com/localcvbuilder` 回 404，即目前無人使用**；但 404 不等於保留，業主仍要親自註冊。註冊後把 handle 給程式開發改 `BUYMEACOFFEE_HANDLE`，並把 `BUYMEACOFFEE_ENABLED` 設 `true` |
| GitHub repo 轉 public | 業主 | 先由 @測試上線 掃 history，見 `open-source.md` |
| 法律頁生效日與 P-2 版本 | 業主＋@測試上線 | RUM 是否真的啟用，決定 P-2a／P-2b |
| 比較表移除 | 業主（默認已決） | 若業主想保留，需重抓競品條款並改寫成非價格比較，另開工單 |
