# cv-builder — 商業化上市計畫

> 版本：2026-11-17  
> 範圍：產品定位、登入與同步架構、部署選型、安全、設計、上市路線圖  
> 原則：**Local-first 不妥協；帳號是選配，不是編輯的前置條件。**

---

## 0. 先講結論

| 決策             | 建議                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------- |
| 定位             | 「不上傳 CV 的隱私優先履歷工具」：本地優先、離線可用、無 AI 改寫、ATS 可驗證                            |
| 登入             | **需要 Google 登入才能開編輯器**（2026-11-26 定案）。公開、全免費、不做邀請制；CV 內容仍只留在瀏覽器，登入只為帳號與可選的加密備份                      |
| 身分驗證         | **Better Auth + Cloudflare Workers + D1**（已選定；OAuth，目前只開 Google；magic link 不採用）          |
| 同步             | 端對端加密（E2EE）密文 blob，伺服器看不到 CV 內容；不開同步就完全留在本機                               |
| 部署             | **單一 Cloudflare Worker ＋ Workers static assets**（`dist` 同版部署，`run_worker_first = ["/api/*"]`）＋ D1 |
| 網域             | **`localcvbuilder.com`**（2026-11-25 已上線；apex＋www 由 Worker `custom_domain` 建 DNS／憑證）           |
| 總成本           | 上線期 **US$0/月 + 網域年費**；有流量後才開始付費                                                       |
| 最關鍵的產品缺口 | 已從「PDF 是點陣圖」改為**實機 Safari 列印目視**與 **Cloudflare RUM 造成的 CSP console 噪音**（前者業主暫緩，後者待 dashboard 關閉） |
| 最關鍵的資料風險 | 全部資料塞在單一 `localStorage` key；Safari 可能 7 天清掉、5MB 配額、XSS 可整包偷走                     |
| 最關鍵的品牌問題 | 名稱已統一為 **cv-builder**；舊 `Dossier` 儲存 key 與資料庫會自動遷移                                   |

---

## 1. 現況審計

### 1.1 已經很好的地方

- 八個模板、單頁目標、即時預覽、拖拽、行內編輯，功能密度已超過多數免費工具。
- 解析器完全本地（pdfjs + mammoth），隱私故事是真的，不是行銷話術。
- `DOMPurify` 白名單、匯入 JSON 清洗、`rel="noreferrer noopener"` 都已具備。
- 設計系統（Swiss/editorial、navy、mono index、紙張為主角）有明確個性。
- 型別檢查與 production build 目前可通過。

### 1.2 上市前必須修的阻礙

> 以下為初次審計。Sprint 0+1 已修復 PDF 文字層、IndexedDB、檔案上限、CSP、Tiptap StrictMode 崩潰與品牌命名；保留此表作為歷史基線。

| 優先 | 問題                                                                     | 影響                                                                  | 修法                                                                           |
| ---- | ------------------------------------------------------------------------ | --------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| P0   | PDF 用 `html2canvas + jsPDF` 輸出 JPEG                                   | ATS 讀不到文字；違反 `index.html` 的「vector PDF」描述                | 改用可選取文字的向量 PDF（print CSS 或 pdf-lib/react-pdf 渲染器）              |
| P0   | 所有版本存在單一 `localStorage` key                                      | 5MB 配額、Safari ITP 7 天清除、XSS 一次偷光、每次 autosave 序列化整包 | 遷移到 IndexedDB（Dexie/idb），照片存 Blob，加入 `navigator.storage.persist()` |
| P0   | 沒有任何遷移機制（只有 `version: 1`）                                    | 下一次改 schema 會讓舊使用者資料壞掉                                  | schemaVersion + migrations + 匯入驗證（zod）                                   |
| P0   | 匯入沒有檔案大小／解壓上限                                               | 大型 PDF/DOCX 可凍結分頁（DoS）                                       | 10–15MB 上限、Web Worker、解壓後上限                                           |
| P0   | 沒有 CSP／安全標頭                                                       | XSS 一旦發生，localStorage 全失                                       | `_headers` + 嚴格 CSP + HSTS                                                   |
| P1   | 初始 JS ~1MB、dist 8MB、235 個字型檔                                     | 手機首次載入慢，轉換率差                                              | 路由層 code split；pdfjs/mammoth/html2canvas 延遲載入；字型子集化              |
| P1   | 沒有登入、沒有同步、沒有分享                                             | 無法跨裝置、無法做成長迴路                                            | 見第 3、4 節                                                                   |
| P1   | 沒有 landing page／品牌／法律頁                                          | 不像商業產品，SEO 為零                                                | 見第 7 節                                                                      |
| P1   | 沒有測試與 CI                                                            | 動登入與儲存層時容易回歸                                              | Playwright smoke + GitHub Actions                                              |
| P2   | README 與 meta 描述不一致（vector vs raster、pageLimit 0/1/2 vs 強制 1） | 使用者期待落差、退款／客訴風險                                        | 統一文案與型別                                                                 |

### 1.3 品牌

- **正式名稱：cv-builder**。所有 UI、儲存 key、IndexedDB 名稱與事件已統一。
- 舊 `Dossier` 命名只保留在遷移路徑（`dossier.cv`、`dossier.cv.v1`），資料搬移成功後自動刪除。
- 對外聯絡：`hello@localcvbuilder.com`（客服／隱私）、`security@localcvbuilder.com`（安全）；營運主體 **LocalCVBuilder**（香港獨資，2026-11-25 定案，已套用到 Privacy / Terms / Contact）。
- 上線前仍需：商標檢索、網域與社交帳號一致性、Logo／wordmark／OG image。`cv-builder` 偏 generic，若之後要更強的 SEO／商標辨識，可再評估一個更獨特的名稱，但不要在 Sprint 2 中途改名。

---

## 2. Local-first 與登入如何並存

### 2.1 三種模式，不要混為一談

| 模式                  | 是否需要伺服器           | CV 內容在哪              | 適合               |
| --------------------- | ------------------------ | ------------------------ | ------------------ |
| **A. 純本地**         | 否                       | 瀏覽器 IndexedDB         | 預設；最大隱私     |
| **B. 本地＋可選帳號** | 是（只存身分與可選密文） | 本機；開啟同步才上傳密文 | **建議的商業模式** |
| **C. 雲端優先**       | 是                       | 伺服器明文或密文         | 不建議，會摧毀定位 |

### 2.2 重要觀念

- **Local-first ≠ 完全沒有網路。** OAuth 一定要有伺服器做 token exchange；但「CV 內容」可以永遠不離開裝置。
- 若堅持「零伺服器」，就不能做真正的 OAuth，只能做本機 passphrase 鎖（不是身分驗證），也無法跨裝置。
- 商業上建議 B：**編輯、匯出、離線永遠不需要帳號**；帳號只用於備份、同步、分享、訂閱權益。

### 2.3 登入流程（建議）

```
┌─────────────────────────────────────────────┐
│  你的 CV，只留在你的裝置                     │
│                                             │
│  [ 直接開始（不需要帳號） ]  ← 主要 CTA      │
│                                             │
│  已經有帳號？  Sign in                      │
│  ─────────────────────────────────          │
│  [G] Google   [in] LinkedIn   [GH] GitHub   │
│  [✉] 用 Email 傳送登入連結                   │
│                                             │
│  登入只為了：跨裝置備份 / 分享 / 訂閱        │
│  我們不會看到你的 CV 內容。                  │
└─────────────────────────────────────────────┘
```

登入後才問：

```
要不要開啟「加密備份」？
- 是：設定一組還原密語 → 產生 recovery code
- 稍後再說：資料仍只在這一台裝置
```

### 2.4 OAuth 提供者優先順序

| 提供者           | 優先 | 理由                                        | 注意                                   |
| ---------------- | ---- | ------------------------------------------- | -------------------------------------- |
| Google           | P0   | 覆蓋率最高、基本 email/profile 非敏感 scope | OAuth consent screen 要設定正式網域    |
| LinkedIn         | P0   | 求職者族群最直覺                            | 用 OpenID Connect；需建立 LinkedIn app |
| GitHub           | P1   | 工程師族群                                  | 最簡單，適合先打通                     |
| Email magic link | P0   | 不想綁社群的人                              | 需要 SPF/DKIM/DMARC 與可靠 SMTP        |
| Apple            | P2   | iOS 生態                                    | US$99/年開發者計畫；網頁版可延後       |
| Microsoft        | P2   | 企業用戶                                    | 可延後                                 |
| Passkey          | P1   | 最佳 UX、抗釣魚                             | Clerk 需 Pro；Better Auth 可自建       |

**不要自己做密碼登入。** 魔術連結＋OAuth＋（未來）passkey 已足夠，還能避開密碼外洩與重設流程。

---

## 3. 身分驗證與同步架構選型

### 3.1 三個選項

| 方案                            | 免費額度                    | 最適                   | 優點                                                      | 缺點                                                              |
| ------------------------------- | --------------------------- | ---------------------- | --------------------------------------------------------- | ----------------------------------------------------------------- |
| **Clerk Hobby**                 | 50,000 MRU/app              | 最快上線               | 預建 UI、OAuth、magic link、bot protection、無 idle pause | 免費版有 branding、3 個 social、session 固定 7 天、無 passkey/MFA |
| **Supabase Free**               | 50,000 MAU、500MB DB        | 想要 auth + DB 一套    | Postgres + RLS、OAuth、magic link                         | **閒置 1 週會暫停**；免費無備份；規模後 US$25/月                  |
| **Better Auth + Cloudflare D1** | Workers 100k req/日、D1 5GB | 最大自主權、長期最便宜 | 無 idle pause、資料在自己手上、可 passkey                 | 要自己部署與維護，安全責任較高                                    |

**建議**：

- 若目標是「兩週內有登入、先驗證市場」→ **Clerk**。
- 若目標是「隱私品牌要做到極致、長期不付固定月費」→ **Better Auth + D1**。
- **不建議 Supabase 當唯一auth**，因為早期零使用者時專案會 idle pause，第一個使用者可能看到登入壞掉。

> **已決策（2026-11-24）：選 Better Auth 自建於同一個 Cloudflare Worker ＋ D1。** 下面 3.2 的 Clerk 架構保留為「當初的選項比較」，不是現況；現況見 `docs/deploy.md` 與 `worker/index.ts`。也沒有接 Turnstile。

### 3.2 建議的正式架構（Clerk + Cloudflare）— **未採用，保留作比較**

> 現況：登入頁與 `/api/auth/*` 同一個 origin，session 是 HttpOnly cookie（Better Auth），沒有第三方 script、沒有 Clerk JWKS。以下圖只記錄當初的評估。

```
Browser (Cloudflare Pages, static)
  ├─ IndexedDB: 你的 CV（預設唯一副本）
  ├─ Clerk JS: 登入 / session（httpOnly cookie）
  └─ 可選：fetch /api/sync
        │
Cloudflare Worker
  ├─ 驗證 Clerk JWT（JWKS）
  ├─ D1: users, resumes(id, user_id, ciphertext, iv, rev, updated_at)
  └─ R2: 大型附件／備份（可選）
        │
Resend: magic link / 通知
```

- **D1 只存密文。** 金鑰由使用者 passphrase 派生（Argon2id 或 PBKDF2-SHA256 ≥600k + AES-GCM 256）。
- 伺服器持有 salt、wrapped key、ciphertext；沒有 passphrase 無法解。
- 忘記 passphrase → 用 recovery code；兩者都丟 → 資料不可救（必須明講）。
- 同步衝突：以 `rev` + `updatedAt` 做 last-write-wins；若兩邊都改，產生「衝突副本」而不是靜默覆蓋。
- 分享連結：`/s/<random-id>#<key>`，key 只放 fragment（不會送到伺服器）；支援到期、撤銷、密碼、`noindex`。

### 3.3 帳號功能的最小集合

- 登入／登出、刪除帳號、下載全部資料。
- 已登入裝置列表與撤銷 session。
- 連結／解除連結 OAuth provider。
- 備份開關、上次同步時間、衝突提示。
- **不要**做團隊、協作、招募者後台（現階段）。

---

## 4. 商業產品還缺什麼

### 4.1 P0：沒有這些，不建議公開發布

1. **可選取文字的 PDF**（ATS 根本）。
2. **DOCX / TXT 匯出**（招募者常要求）。
3. **IndexedDB + PWA + 備份／還原 + 配額與清除警告**。
4. **Landing page + 品牌 + 法律頁 + OG/SEO**。
5. **Onboarding + 模板畫廊 + 範例資料 + 空白狀態**。
6. **錯誤監控與隱私 analytics**：beta 決議不接 Sentry（2026-11-25），用 Worker 端聚合計數；Cloudflare Web Analytics 未啟用，啟用前要寫進 Privacy。
7. **安全性標頭／CSP、匯入大小限制、JSON schema 驗證**。
8. **Playwright smoke test + CI**。
9. **i18n 架構**（5 語系：en／ja／ko／zh-TW／zh-CN，預設英文；日期與 CV 慣例依 locale）。**2026-11-26 已上線**：PR #2 `54e2dc4` 合併、文案修正 `1cab306` 合併、Worker `605903fb` 部署；5 份字典各 781 key、內嵌（landing 首屏 gzip 176.2 kB），M2 再把非英文字典拆成 `import()` chunk。
10. **效能**：初始 JS 目標 <250KB（gzip），pdfjs/mammoth 延遲載入。

### 4.2 P1：差異化與成長

- **本地 ATS 檢查器**：貼上 JD，比對關鍵字／職稱／技能，給出缺漏與密度；完全在瀏覽器做，無 AI。
- **LinkedIn PDF 匯入**：求職者手上通常有 LinkedIn 匯出的 PDF，這是最強的 acquisition hook。
- **Cover letter**：與 CV 同一套 design tokens，匯出 PDF。
- **版本裁剪／比較**：同一份 CV 針對不同 JD 產生 variant，diff 顯示差異。
- **唯讀分享連結**：E2EE、到期、密碼、撤銷。這是天然成長迴路。
- **加密雲端備份／跨裝置同步**。
- **更多模板與產業包**：12–20 個，含 ATS 分級與預覽縮圖。
- **履歷健康分數**：缺欄位、日期格式、過長、重複動詞、無量化成果（規則式）。
- **匯出 JSON Resume 標準**，方便與其他工具互通。

### 4.3 P2：之後再想

- 履歷投遞追蹤器（job tracker）。
- 招募者／團隊版。
- 付費（Paddle / Lemon Squeezy 作為 Merchant of Record，處理 VAT）。
- 選擇性 AI（BYO API key、明確 opt-in；不要破壞「no AI」品牌，可另開產品線）。
- 推薦計畫、聯盟行銷。

### 4.4 不要做的事

- 不要強制登入才能編輯或下載。
- 不要在上傳 CV 時呼叫任何遠端 API（會直接摧毀定位）。
- 不要做假 testimonial、假使用者數。
- 不要在免費版 PDF 加難看的大浮水印（會傷口碑）；用模板/功能分級。
- 不要同時做求職者與招募者兩邊。

---

## 5. 部署研究：極致便宜但不寒酸

### 5.1 託管比較

| 平台                             | 免費額度                                                           | 商業使用                | 靜態 SPA | 結論                           |
| -------------------------------- | ------------------------------------------------------------------ | ----------------------- | -------- | ------------------------------ |
| **Cloudflare Pages**             | 500 builds/月、20,000 檔、25MiB/檔、100 自訂網域、**靜態流量無限** | 允許                    | 優秀     | **首選**                       |
| Cloudflare Workers Static Assets | 100,000 req/日、20,000 檔                                          | 允許                    | 優秀     | Pages 的替代；適合已用 Workers |
| Vercel Hobby                     | 100GB、1M requests                                                 | **條款限個人／非商業**  | 優秀     | 商業產品需 Pro US$20/月，不選  |
| GitHub Pages                     | 100GB 軟上限                                                       | **條款禁止 SaaS／商業** | 可以     | 不選                           |
| Netlify Free                     | 約 100GB/月、300 build 分（以官網為準）                            | 通常允許                | 優秀     | 次選                           |
| Render Free                      | 靜態免費；服務會 sleep                                             | 允許                    | 可以     | 後端不適合                     |
| Railway / Fly.io / Heroku        | 已無真正免費                                                       | —                       | —        | 不選                           |

### 5.2 建議組合（總成本 US$0/月）

| 元件         | 選擇                           | 免費額度            | 超過後       |
| ------------ | ------------------------------ | ------------------- | ------------ |
| 前端託管     | Cloudflare Pages               | 無限靜態流量        | 幾乎不會超   |
| 網域         | Cloudflare Registrar / Porkbun | —                   | ~US$10–12/年 |
| 身分驗證     | Better Auth（自建 Worker）     | Workers 免費額度    | —            |
| 可選同步 API | Cloudflare Workers             | 100,000 req/日      | US$5/月      |
| 同步資料庫   | Cloudflare D1                  | 5GB                 | US$0.75/GB   |
| 大型備份     | Cloudflare R2                  | 10GB、egress 免費   | US$0.015/GB  |
| 登入信       | Resend                         | 3,000 封/月、100/日 | US$20/月     |
| Analytics    | Cloudflare Web Analytics       | 免費、無 cookie     | 未啟用（待決）|
| 錯誤追蹤     | 不接第三方（beta）             | Worker 端聚合計數   | 需要時再評估 |
| uptime       | Better Stack Free              | 10 monitors         | —            |
| CI           | GitHub Actions                 | 公開 repo 免費      | —            |

**上線期實際支出：只有網域年費。**  
**第一個付費觸發點**：Clerk 超過 50k MRU（很遠）或 Supabase 500MB／需 24h 備份（US$25/月）。

### 5.3 部署步驟

1. 買網域，放 Cloudflare DNS。
2. GitHub repo → Cloudflare Pages：
   - Build command：`npm run build`
   - Output：`dist`
   - `NODE_VERSION=22`
3. 加 `public/_redirects`：
   ```
   /*    /index.html   200
   ```
4. 加 `public/_headers`（見第 6.4 節）。
5. 綁自訂網域，開 Always Use HTTPS、HSTS、Brotli。
6. Better Auth：`BETTER_AUTH_URL`／`APP_URL`／`TRUSTED_ORIGINS` 一次改完，三個 OAuth redirect URI 指向正式網域。
7. Worker：`/api/*`、D1 binding、R2 binding；先跑 `wrangler d1 migrations apply --remote`。
8. Resend：驗證網域，設 SPF / DKIM / DMARC。
9. uptime（Better Stack）；Analytics 與 Sentry 未啟用（見 6.4）。
10. 上線前跑：Lighthouse、securityheaders.com、Safari iOS / Chrome Android / Firefox 實機。

### 5.4 快取策略

- `assets/*`（有 hash）：`Cache-Control: public, max-age=31536000, immutable`
- `index.html`：`no-cache`
- 字型：immutable
- Service Worker：`no-cache`，更新要能接管

---

## 6. 安全性

### 6.1 威脅模型（依風險排序）

| #   | 風險                    | 情境                                               | 影響               | 對策                                                                  |
| --- | ----------------------- | -------------------------------------------------- | ------------------ | --------------------------------------------------------------------- | --- | ---------------- |
| 1   | **XSS 偷走全部 CV**     | 惡意匯入 HTML／貼上內容／第三方 script             | 個資全失           | 嚴格 CSP、DOMPurify（已做）、避免 `dangerouslySetInnerHTML`、依賴審計 |
| 2   | **PDF/DOCX 解析 DoS**   | 超大檔、zip bomb、惡意 PDF                         | 分頁凍結、OOM      | 檔案上限、解壓上限、Web Worker、timeout                               |
| 3   | **本機資料被清除**      | Safari ITP 7 天、配額滿、使用者清 cache            | 使用者失去整份 CV  | IndexedDB、persist、PWA、備份提醒、自動匯出                           |
| 4   | **OAuth 實作錯誤**      | state/nonce 缺失、redirect 未白名單、secret 放前端 | 帳號接管           | 用 Clerk/Better Auth；PKCE；httpOnly cookie；不要自寫                 |
| 5   | **分享連結 IDOR／外洩** | 可猜 ID、永久有效、被搜尋引擎索引                  | 個資公開           | 256-bit 隨機 ID、到期、撤銷、`noindex`、key 放 fragment               |
| 6   | **同步資料外洩**        | 伺服器明文存 CV、DB 被入侵                         | 大規模個資外洩     | E2EE、只存密文、最小化 metadata                                       |
| 7   | **遠端圖片洩漏 IP**     | 匯入 JSON 的 photo 是外部 URL                      | 違反隱私承諾、追蹤 | 只允許 `data:image/(jpeg                                              | png | webp)`，其他拒絕 |
| 8   | **匯入 schema 不合**    | 惡意 JSON 讓 render crash                          | 阻斷服務           | zod 驗證、預設值、錯誤隔離                                            |
| 9   | **供應鏈**              | npm 套件被投毒                                     | 任意程式碼         | lockfile、`npm audit`、Dependabot、 pinned versions、不用 CDN script  |
| 10  | **法律／隱私**          | 宣稱「100% 隱私」但有 analytics／帳號              | 客訴、監管風險     | 精準文案、Privacy Policy、DPA、consent、刪除權                        |
| 11  | **郵件濫用**            | magic link 被當炸彈                                | 寄件信譽受損       | rate limit、Turnstile、Resend 限制                                    |
| 12  | **建置洩密**            | `VITE_*` 被當秘密                                  | secret 外洩        | 前端只有 public key；secret 只放 Worker                               |

### 6.2 現有程式碼的具體發現

> 本節 2026-11-24 寫成，2026-11-25 依 M0／M1 實作更新。清單只寫現況，不重複歷史。
> 安全標頭以 `public/_headers` 為單一來源，見 `docs/CSP.md`。

- ✅ `sanitizeHtml` 使用 DOMPurify 白名單與 URI 正則（`src/lib/utils.ts`）。
- ✅ 外部連結有 `rel="noreferrer noopener"`。
- ✅ **照片**：只接受 `data:image/(jpeg|jpg|png|webp);base64,…`，其他一律拒絕（`src/lib/utils.ts`），無外部 URL、無 SVG。
- ✅ **檔案大小**：匯入在 `file.size` 就擋，上限 15 MB（`MAX_JSON_BYTES`／`MAX_JSON_CHARS`，`src/lib/schemaMigrations.ts`）。
- ✅ **儲存**：草稿在 IndexedDB（不再用 localStorage 存整份文件）；`saveSnapshot` 為 async，失敗會設 `saveState: 'error'`，桌機與手機都有可見徽章。
- ✅ **CSP**：主題腳本已外置成 `/theme-init.js`，`public/_headers` 有完整強制 CSP（`script-src 'self'`，無 hash、無 inline）；`style-src` 是唯一放寬（`'unsafe-inline'`，React inline style）。Report-Only 走 `/api/csp-report`，只存聚合。
- ✅ **HSTS／frame 保護／permissions policy**：都在 `public/_headers`。
- ✅ **Schema 驗證與遷移**：匯入走 zod 驗證＋`schemaVersion` 向前遷移（`src/lib/schemaMigrations.ts`），未知版本與壞資料不會進 renderer。
- ⚠️ **未解（不擋 beta）**：`/api/csp-report` 無頻率限制；`style-src 'unsafe-inline'`；真 HTTP 404 仍回 200（前端已顯示 NotFound 頁，catch-all 留 M4）。

### 6.3 安全標頭（Cloudflare Pages `public/_headers`）

現況：**已上線，`public/_headers` 是唯一來源**（2026-11-24，`docs/CSP.md`）。本節只留摘要，實際政策以該檔為準，不要在兩處各寫一份。

現行強制政策（逐字）：

```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self';
worker-src 'self' blob:; frame-src 'self' blob: data: about:;
object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'
```

同檔另有：`X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy: strict-origin-when-cross-origin`、`Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`、`Cross-Origin-Opener-Policy: same-origin-allow-popups`、`Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`，以及一列 `Content-Security-Policy-Report-Only`（same directives ＋ `report-uri /api/csp-report`）。

跟 2026-11-24 版本的差異（當初的範例已失效，別照抄）：
- 沒有 Clerk／Turnstile 網域：身分驗證是自建 Better Auth（`worker/index.ts`），登入在同一個 origin，不需要第三方 script 或 frame。
- 不需要 `'sha256-<theme-script-hash>'`：主題腳本已外置。
- `style-src 'unsafe-inline'` 是唯一放寬項，原因是 React inline style；`script-src` 沒有 `unsafe-inline`、沒有 `unsafe-eval`（zod 用 `jitless`）。
- 上線前報告窗口：Report-Only 一週，判讀日 2026-12-01（判準見 `docs/PROJECT-BOARD.md`）。

### 6.4 隱私／法律清單

- Privacy Policy：明確寫出「CV 內容預設只存在瀏覽器」；若開帳號／同步，寫出存什麼密文、哪些 subprocessor（現況：Cloudflare、Resend；Better Auth 自建、不列為 subprocessor；**beta 不接 Sentry**）。Draft 文案見 `docs/legal/DRAFT-cookie-and-subprocessors.md`。
- Terms of Service、Cookie Policy（只有 essential cookie 就不需要 cookie banner；analytics 用 cookieless）。
- GDPR/CCPA：資料匯出、刪除、處理者清單、DPA。
- 年齡 16+。
- 資料外洩通報流程與安全聯絡方式（`security.txt`）。
- 不要說「100% private」如果同時有 analytics、Sentry、Clerk；改說「Your CV never leaves your browser unless you turn on encrypted backup.」

### 6.5 上線前安全檢查

- [ ] `npm audit` 無 high/critical
- [ ] CSP Report-Only 一週無異常
- [ ] securityheaders.com A 級
- [ ] OAuth redirect URI 只允許正式網域
- [ ] 前端 bundle 搜尋不到 secret
- [ ] 匯入 10MB / 惡意 JSON / 惡意 PDF 測試
- [ ] 分享連結過期與撤銷測試
- [ ] 刪除帳號會刪除 D1/R2 所有資料
- [ ] Sentry：beta 決議**不接**（2026-11-25，@測試上線）；若日後接，必須先過 `beforeSend` 去識別清單，並把 Sentry 加進 subprocessor 與 Privacy 頁
- [ ] `docs/.well-known/security.txt` 換上真實 `Contact` 與未來 `Expires`（草稿：`docs/legal/DRAFT-security.txt`）
- [ ] 備份還原演練一次

---

## 7. 設計：從「工具」變成「產品」

### 7.1 品牌與視覺

- 選定名稱後，做：wordmark、monogram、favicon、OG image、社群頭像。
- 延續 Swiss/editorial：navy `#1E3A5F`、hairline、mono 標籤、紙張為主角。
- 行銷頁可以比 app 更有張力：大標、留白、live demo，但不要玻璃擬態／漸層噪音。
- 建立「隱私」視覺語言：鎖、盾、離線、本機晶片圖示；不要用誇張的 3D 鎖。

### 7.2 Landing page（目前完全沒有）

必要區塊：

1. Hero：一句話定位 + 可互動的 CV 範例（直接可在頁面上改名字看效果）。
2. 隱私證明：`No upload`、`Works offline`、`No AI rewriting`、`Open source`（若適用）。
3. 模板畫廊：真實渲染縮圖，不是截圖。
4. 三步驟：匯入 / 編輯 / 匯出。
5. ATS 區塊：文字可選取、關鍵字檢查。
6. 比較表：vs 雲端履歷工具（誠實、不貶低）。
7. FAQ、CTA、footer（legal、contact、status）。
8. 不要假 social proof；可以放「Beta」與真實 changelog。

### 7.3 Onboarding

- 第一次進入：`Start with a template` / `Import PDF` / `Start blank`。
- 隱私說明一行，附「如何運作」連結。
- 引導填寫：姓名 → 職稱 → 第一段經歷 → 匯出。
- 完成度／頁面預算提示，不要一次丟出所有欄位。

### 7.4 登入頁設計

- 左側：表單；右側：模糊的 CV 預覽或隱私示意圖（桌面）。
- 主要 CTA 是「直接開始」，不是「註冊」。
- OAuth 按鈕要有品牌色與清楚 label；錯誤訊息要具體（例如「此瀏覽器封鎖了彈出視窗」）。
- 不要在登入頁問太多資料；姓名之後再補。
- 支援 keyboard、focus ring、loading、rate limit 訊息。

### 7.5 App 內設計缺口

- **Resume health 面板**：缺 email、日期格式不一致、bullet 太長、沒有數字成果。
- **頁面預算**：已有，但要更清楚地說「超出 12mm，建議刪 2 個 bullet 或按 Fill page」。
- **空狀態**：每個 section 都要有範例與「加入第一個項目」。
- **錯誤狀態**：匯入失敗要能下載原始檔、回報問題。
- **離線狀態**：離線時顯示 banner，說明仍可編輯，恢復後同步。
- **存檔狀態**：已做得不錯；再加「上次備份」與「匯出備份」。
- **手機**：底部 tab（Content / Design / Preview）、sticky 儲存、16px 輸入避免 iOS zoom。
- **無障礙**：WCAG 2.2 AA；drag 的鍵盤替代、對比、reduced motion 已有基礎。
- **i18n**：先把字串集中；日期格式跟隨 market；EU/Asia 可放照片，US/UK 預設隱藏。
- **效能感知**：骨架屏、延遲載入預覽、匯入進度。

### 7.6 信任設計

- 在 app header 放一個小型「Local only」狀態，點開說明資料在哪。
- 設定頁有「匯出全部資料」「清除本機資料」「登入裝置」。
- 分享連結顯示「任何人只要有連結就能看，直到你撤銷」。
- 明確標示 Beta 與已知限制（掃描 PDF 無 OCR、ATS 建議非保證）。

---

## 8. 路線圖（單人可執行）

### Sprint 0（2–3 天）：能見人

- 品牌名稱定案、網域、favicon/OG。
- Cloudflare Pages 部署 + `_redirects` + `_headers`。
- Landing page（可先用現有 design tokens）。
- Privacy / Terms / Contact / Status。
- Worker 端聚合計數 + uptime；Analytics／Sentry 未啟用。

### Sprint 1（5–7 天）：能信任

- IndexedDB 遷移 + schema version + migrations。
- `navigator.storage.persist()` + 配額/清除警告 + 匯出/還原。
- 向量 PDF（先 print CSS，再 pdf-lib）。
- 匯入大小限制 + Worker + zod 驗證 + 照片 URL 白名單。
- CSP/security headers + 安全掃描。
- Playwright smoke + CI。

### Sprint 2（5–7 天）：能回來

- Clerk（或 Better Auth）登入：Google / LinkedIn / GitHub / magic link。
- 可選 E2EE 備份（Worker + D1 + R2）。
- 帳號設定、刪除、裝置管理。
- 登入/同步的錯誤與衝突處理。

### Sprint 3（5–7 天）：能成長

- ATS 檢查器（本地、JD 關鍵字）。
- LinkedIn PDF 匯入。
- 唯讀分享連結（E2EE、到期、撤銷）。
- Cover letter（可選）。
- i18n：5 語系（en／ja／ko／zh-TW／zh-CN），字串集中、日期格式依 locale，預設英文。
- 模板畫廊 + 2–4 個新模板。

### 之後

- 付費（Paddle/Lemon Squeezy）。
- 更多市場與 SEO 內容。
- 選擇性 AI（另開品牌或明確 opt-in）。

---

## 9. 已決定 / 待決定

已決定：

1. **品牌**：cv-builder；移除 Dossier。
2. **登入策略**：Better Auth + Cloudflare Workers + D1。
3. **登入與本機編輯的關係**（2026-11-25 修正、2026-11-26 定案並上線）：**公開版維持登入牆**——公開對外、全免費，但 `/app`、`/editor` 要 **Google 登入**才能開；不開 allowlist／邀請制。CV 內容仍只留在瀏覽器，登入只用於身分與可選的 E2EE 備份；離線時以「伺服器上次確認過的登入」放行（`cvbuilder.session-hint.v1`）。landing 與 gate 文案已由 `fix/public-copy` 改成事實句並隨 `1cab306` 部署，正式站不再有「不用帳號／受邀 beta」；法律頁本文的 public beta／付費敘述仍待法務審。
4. **聯絡 email**：`hello@localcvbuilder.com`（客服）、`security@localcvbuilder.com`（安全）；營運主體 LocalCVBuilder（香港獨資）。
5. **雲端備份**：接受，但只存 E2EE 密文。
6. **正式網域**：`localcvbuilder.com`（2026-11-25 上線；apex 為 canonical，www 301）。
7. **公開範圍**（2026-11-26）：先開放給大眾使用；**不做價格頁、不做首發市場決策**；介面 5 語系（English／日本語／한국어／繁體中文／简体中文），預設英文；全部功能免費。

待決定：

1. **是否開源客户端**：開源能強化隱私信任與獲客，但會增加維護與抄襲風險。
2. **品牌最終名稱／商標**：先用 cv-builder；公開後再做一次商標檢索，屆時網域／OG／社群要一起評估。
3. **何時開始談付費**：公開版全免費；建議先看 30 天的啟用率與備份使用率，再決定要不要做價格頁。

---

## 10. 參考資料（2026-11 查核）

- Cloudflare Pages limits：500 builds/月、20,000 檔、25MiB/檔、100 網域、靜態流量無限。
- Cloudflare Workers limits：100,000 req/日、10ms CPU、128MB。
- Supabase Pricing：Free 50,000 MAU、500MB DB、5GB egress、閒置 1 週暫停、2 projects；Pro US$25/月。
- Clerk Pricing：Hobby 50,000 MRU/app、3 social、magic link、7 天 session、branding；Pro US$25/月。
- Vercel Pricing / Terms：Hobby 100GB、1M requests；條款限個人／非商業。
- GitHub Pages limits：ToS 禁止 SaaS／商業；100GB 軟上限。

---

## 11. Sprint 0+1 落地狀態（2026-11-17）

已完成：

- **Landing / legal / routes**：`/`、`/app`、`/privacy`、`/terms`、`/contact`，含 SEO/OG meta、favicon、404 fallback。
- **IndexedDB 持久化**：新 `cvbuilder.cv` 資料庫、寫入序列化、舊 `dossier.cv` / `dossier.cv.v1` 自動遷移、`storage.persist()`、備份提醒與 JSON 匯出。
- **PDF 文字層**：直接下載的 PDF 現在包含不可見但可選取／可被 ATS 讀取的文字層；新增「Print / Save as PDF」向量路徑。
- **安全**：Cloudflare `_headers`（CSP、HSTS、frame 保護、permissions policy）、匯入 15MB 上限、照片只允許本地 JPEG/PNG/WebP data URL、Tiptap StrictMode 崩潰修正。
- **PWA / 離線**：manifest、service worker、offline shell。
- **CI**：GitHub Actions typecheck + build。
- **效能**：編輯器改為 `/app` lazy chunk；landing 首屏不再載入 Tiptap/PDF/編輯器邏輯。

### Sprint 2 落地狀態（2026-11-21）

- **Better Auth + Cloudflare Worker + D1**：Google / GitHub / LinkedIn OAuth、Email magic link、session、rate limit。
- **登入介面**：`/login`，可選帳號、Continue locally、provider capabilities、錯誤／載入／已登入狀態、刪除帳號。（2026-11-26 更新：已改為**必須 Google 登入**才能開編輯器、magic link 關閉，見 §9；此列保留為 11-21 當時狀態。）
- **加密備份**：PBKDF2-SHA-256（310k）+ AES-GCM；D1 只存 ciphertext / iv / salt；可建立、覆蓋、還原、刪除。
- **Session UI**：TopBar 顯示 account chip；未登入時顯示 Sign in。
- **品牌**：全專案移除 Dossier，舊 IndexedDB / localStorage 自動遷移。
- **設計**：Swiss Editorial（暖紙、墨藍、Lora display、Inter UI、mono labels）。

尚未完成（Sprint 3+）：

- 分享連結（E2EE、到期、撤銷）。
- ATS 關鍵字檢查、LinkedIn 匯入、DOCX 匯出。
- i18n、更多模板、正式網域與商標。
- 真正的向量 PDF 渲染器（目前向量路徑依賴瀏覽器列印；直接下載是 raster + text layer）。
