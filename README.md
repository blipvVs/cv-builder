# cv-builder — Commercial Resume Builder & CV Editor

A private, deterministic resume editor in the spirit of Reactive Resume, FlowCV and
OpenResume. cv-builder ships eight document templates, a live A4/Letter canvas, a rule-based
PDF/DOCX importer, multi-version management and direct PDF downloads.

It is built around a **one-page target**: the live canvas warns as soon as the CV spills
onto another page and can tighten the layout to fit. You can still download a multi-page PDF;
the preview marks exactly what is outside the page budget.

**No AI. No LLM. No network calls for document processing.** Every edit, parse and
format decision happens locally in the browser.

---

## Stack

| Concern     | Choice                                                                        |
| ----------- | ----------------------------------------------------------------------------- |
| Framework   | Vite + React 19 + TypeScript (strict)                                         |
| Styling     | Tailwind CSS v4 + shadcn-style primitives on Radix UI                         |
| Icons       | lucide-react                                                                  |
| State       | Zustand + `zundo` undo/redo, IndexedDB persistence                            |
| Auth        | Better Auth on Cloudflare Workers + D1, optional account                      |
| Drag & drop | `@dnd-kit/core` + `@dnd-kit/sortable`                                         |
| Rich text   | Tiptap (bold, italic, underline, strike, links, lists, paragraph font size)   |
| Import      | `pdfjs-dist` (PDF lines), `mammoth` (DOCX), native JSON                       |
| Export      | `html2canvas-pro` + `jsPDF` — direct PDF download, no print dialog            |
| Sanitizing  | DOMPurify                                                                     |
| Fonts       | Fontsource (Inter, Roboto, Source Sans 3, Merriweather, Lora, JetBrains Mono) |

---

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build
npm run typecheck  # strict TypeScript only
npm run preview    # serve the production build
```

Node 20 or newer builds locally; CI and Cloudflare Pages run Node 22
(`.github/workflows/ci.yml`, `NODE_VERSION=22`). `package.json` does not pin an `engines`
field, so the Node version is only enforced by CI and Pages.

---

## Open source

cv-builder is free to use and open source under the [MIT licence](LICENSE). The source
lives at <https://github.com/ssgterrence/cv-builder>; **that repository is not public yet**,
so the site deliberately does not link to it until the pre-public checklist in
[SECURITY.md](SECURITY.md) has been run (full-history secret scan, build output scan) and
the owner has flipped it public. The single switch is `GITHUB_LINK_ENABLED` in
`src/lib/site.ts`.

There is no paid tier, no commercial edition and no hosted sync: every template, export and
draft is included, and the only support the project asks for is an optional, outbound
"buy me a coffee" link on `/support`. The editor stays local-first — imported files are
parsed on the device and CV content is never sent to a server, so running the project
yourself needs no document backend.

Run the checks the project uses before opening a pull request:

```bash
npm ci
npm run typecheck        # strict TypeScript, app + tests
npm run typecheck:worker # the auth Worker
npm run build            # type-check + production bundle in dist/
npm test                 # Playwright (npx playwright install chromium first)
```

Security reports go to the address in [SECURITY.md](SECURITY.md), never to a public issue.

---

## Routes

| Path | Page |
| --- | --- |
| `/` | Marketing site (hero, templates, privacy, FAQ, legal links) |
| `/app` | The editor |
| `/editor` | Alias of `/app` (same editor chunk) |
| `/login` | Optional account: OAuth and email link |
| `/privacy` | Privacy policy |
| `/terms` | Terms of service |
| `/contact` | Contact and security disclosure |
| `/support` | Optional support: free, public, no paid tier |

The app is a static SPA. The SPA fallback comes from the Workers assets setting
`not_found_handling = "single-page-application"` in `wrangler.toml`; there is no
`public/_redirects` (its `/* /index.html 200` rule is rejected by the assets layer as an
infinite loop and the fallback setting already does the same job).

`public/_headers` ships CSP, HSTS, frame protection, permissions policy and immutable
asset caching. The theme bootstrap is an external `/theme-init.js` file, so the production
CSP can keep `script-src` at `'self'` without an inline hash.

### Deploy: one Worker serves the site and the API

Production is `https://localcvbuilder.com`, served by the `cv-builder-auth` Worker: `/api/*`
runs `worker/index.ts`, everything else is the built `dist/`. There is no Pages project.

1. `npm ci && npm run build` — `dist/` must exist before deploying.
2. `npx wrangler deploy` — uploads the assets and the Worker, and the
   `localcvbuilder.com` custom domain route creates its own DNS record and certificate.
3. Verify `https://localcvbuilder.com/api/health`, `/`, `/app` and `/privacy`.

`docs/deploy.md` has the full runbook (secrets, D1 migration, rollback). Because the CV is
local, there is no document storage to pay for at launch.

---

## Authentication

Login is optional. It identifies the account whose browser-local workspace is open, and it
is never a gate on editing or exporting. The backend is a separate Cloudflare Worker using
Better Auth + D1; the CV itself never leaves the browser.

### Local development

```bash
cp .dev.vars.example .dev.vars   # fill BETTER_AUTH_SECRET and MIGRATION_SECRET
npm run db:create                # copy the database_id into wrangler.toml
npm run worker:dev               # http://127.0.0.1:8787
npm run dev                      # Vite proxies /api -> the Worker
```

Create the better-auth tables once:

```bash
curl -X POST http://127.0.0.1:8787/api/migrate \
  -H "x-migration-secret: $MIGRATION_SECRET"
```

`/api/migrate` is idempotent and also creates the `csp_reports` table. It is protected by
`MIGRATION_SECRET`; remove or rotate that secret after setup if you prefer.

### OAuth redirect URIs

Register these for each provider (replace the production host):

```
http://localhost:5173/api/auth/callback/google
http://localhost:5173/api/auth/callback/github
http://localhost:5173/api/auth/callback/linkedin
https://<production-host>/api/auth/callback/google
https://<production-host>/api/auth/callback/github
https://<production-host>/api/auth/callback/linkedin
```

The production host is not chosen yet (see `docs/PROJECT-BOARD.md` §4). Register the real
host once the domain is bought; `wrangler.toml` still carries `cv-builder.app` placeholders.

Set `GOOGLE_CLIENT_ID`, `GITHUB_CLIENT_ID`, `LINKEDIN_CLIENT_ID` and their secrets as
Worker secrets. Providers without credentials are shown as disabled in the login UI.

Email magic links use Resend (`RESEND_API_KEY`, `EMAIL_FROM`). The sending domain must be
verified in Resend, including SPF/DKIM/DMARC; `@gmail.com` cannot be used as the From
address.

### No cloud copy of the CV

Encrypted cloud backup was removed in v0.3. The Worker has no CV route: `/api/cv*` answers
404, and D1 stores only the Better Auth identity tables plus aggregated CSP reports. A CV’s
text, photos, drafts and versions stay in this browser’s IndexedDB. The only portable copy is
the local JSON/PDF export.

### Production routing

Route `https://<production-host>/api/*` to the Worker on the same zone so session cookies stay
same-origin. If you split the frontend and Worker across different sites, set
`VITE_AUTH_URL`, add the frontend origin to `TRUSTED_ORIGINS`, and configure cross-site
cookie attributes and CSP `connect-src` deliberately.

---

## Feature map

### A. Import, export and the deterministic parser

- **Upload an existing PDF** from the top bar, the blank-resume call-to-action, or by dropping
  a file anywhere on the workspace. A `.pdf`, `.docx`, `.txt` or `.json` can all be used.
- **PDF extraction** — `pdfjs-dist` reads text items with coordinates; lines are
  reconstructed by baseline and x-position, preserving visual reading order.
- **DOCX extraction** — `mammoth` returns raw text; blank lines are preserved as item
  separators.
- **Rule-based parser** — regex detects email, phone, LinkedIn, GitHub, portfolio domains
  and city/country locations; section headings are matched against a broad alias table
  (including letter-spaced PDF headings); date ranges accept `Mar 2021 — Present`,
  `03/2021 – 04/2023`, `2020 – 2022`, and more. Entry boundaries, titles, employers,
  locations, bullet lists and grouped skills are inferred without any model.
- **Review step** — line/section/entry counts, detected identity, section chips and
  warnings are shown while the parsed result is already saved as an inactive draft.
- **Draft-first import** — parsing immediately writes the draft to local storage with its
  original filename and type. You can close the dialog at any point and restore it from
  **Recent imports** in the upload dialog or **Drafts & resumes** in the top bar.
  **Open draft & continue** activates it when you are ready.
- **Same-name protection** — uploading a file whose name (or derived draft name) already
  exists prompts **Replace** or **Discard new import**. Replace overwrites only that draft;
  other drafts are untouched.
- **JSON backup** — `personal + sections + theme` with a schema version. Native cv-builder
  JSON and JSON Resume documents are both accepted.
- **Scanned PDFs** are reported honestly: there is no OCR.

### B. Split-screen workspace

- Left: profile form, rich-text summary, repeatable sections, drag handles, per-item and
  per-section visibility, duplicate, delete, inline section rename.
- **Resizable editor panel** — drag the divider between the editor and preview (or focus it
  and use `←` / `→`). Double-click resets the width; the choice is remembered.
- **Inline section height** — each section has Tight / Normal / Roomy spacing without
  touching the global design settings.
- **Drag on the page** — section and entry grip handles appear when you hover the resume
  itself. Drag sections to reorder, and drag entries between sections.
- **Click-to-edit on the page** — click a name, headline, contact value, section heading,
  entry title, subtitle or description and type directly on the paper. The pencil button in
  the preview toolbar toggles this behaviour; images, rules and non-text areas are ignored.
- **Inline text formatting** — clicking a summary or description opens a floating
  bold / italic / underline / strike / text-size bar. The left editor also has a
  paragraph-level text-size selector (Tiptap paragraph attribute) and rich-text toolbar.
- **Inline emphasis** — summary and every description support bold, italic, underline,
  strike, bullets, numbered lists, links and clear-formatting. Entry titles can be toggled
  bold or italic directly beside the title field.
- Center: paper canvas with zoom (30–150%; presets at 50/75/90/100%), fit-to-screen, page count, dashed page-break
  guides and page gutter labels.
- **One-page target** — the preview warns when the document overflows, shows the millimetres
  over, and hatches the out-of-budget area. **Fill page** resizes all text, leading, section
  height and spacing in either direction: it shrinks when the CV is too long and grows when
  it is too short. Use the wand button in the preview toolbar or Design → Fill page.
  Downloads include every page, with a warning when the CV is longer than the one-page target.
- Sections: Experience, Education, Skills (grouped + proficiency labels), Projects,
  Certifications, Awards, Languages, Volunteering and user-defined custom sections
  (bullets or timeline layout).
- Photo upload with circular/square crop, vertical focal point and one-click visibility.
- Responsive: below 860px the preview becomes a full-screen mode; below 640px the top
  bar collapses into an overflow menu.

### C. Template engine

All eight templates consume the same `ResumeData` and `ThemeConfig`:

1. **Executive / Harvard Classic** — centered caps masthead, ruled sections, serif or
   sans body; the ATS gold standard.
2. **Modern Tech** — accent bar, ruled heading with marker, skill pills, optional photo.
3. **Split Sidebar** — 33.5% tinted rail for contact/education/skills/languages/certs.
4. **Minimal Swiss** — 30mm label gutter with dated meta and tight grid alignment.
5. **Compact ATS** — dense single column with plain ruled headings; built for parsers.
6. **Bold Banner** — full-bleed accent masthead followed by a single-column body.
7. **Editorial** — centred masthead, double rules and magazine-style section titles.
8. **Career Timeline** — dated gutter, continuous rule and dots for every role.

### D. Design panel

Template, typeface, base size (8–12pt), line height (1.05–1.6), text color, accent color
(5 presets + custom), A4/Letter, margins (12/16/21mm), section spacing (0.5–1.6),
**one-page budget**, date format (`MM/YYYY`, `MMM YYYY`, `YYYY`), contact icons and dark
interface. The page-budget section also exposes the one-click **Fill page — auto-resize all
text** action.

### E. Document management and PDF output

- Autosave (debounced) to IndexedDB, an explicit **Save draft** action and a live
  “Draft saved …” indicator that moves through unsaved → saving → saved.
- Undo/redo (80 steps, 400ms grouping), keyboard shortcuts.
- Multiple resumes with independent content + styling; create blank/sample/duplicate,
  rename inline, delete with inline confirmation, switch instantly.
- **Drafts & resumes** lists every version by last-edited time, with a PDF/DOCX/JSON/TXT
  badge and the original filename for imported drafts. Click a row (or the recent-import
  row in the upload dialog) to restore it.
- JSON download for portable backups.
- **Direct PDF download** via `html2canvas-pro` + `jsPDF`: click **PDF** and the file is
  saved immediately — no browser print dialog. A4 or Letter, filename
  `{FullName}_Resume_{YYYY-MM-DD}.pdf`.
- The PDF is rendered at 2–3× pixel density and includes an invisible, selectable
  text layer for ATS extraction. For a fully vector PDF, use **Print / Save as PDF**
  (the printer button in the preview toolbar or the mobile menu).
- Multi-page CVs are sliced into A4/Letter pages; the preview warning tells you when the
  document exceeds the one-page target.

---

## Architecture

```
src/
├── App.tsx                     # shell, dialogs, keyboard shortcuts
├── Root.tsx                    # /, /app, /login and legal routes
├── main.tsx                    # storage bootstrap + lazy app entry
├── index.css                   # tokens, components, responsive + PDF export rules
├── styles/document.css         # resume typography and the 8 template layouts
├── types/resume.ts             # ResumeData, ResumeSection, ThemeConfig …
├── store/
│   ├── useResumeStore.ts       # CRUD, versions, zundo history, autosave
│   └── useUiStore.ts           # theme, zoom, design drawer, mobile view
├── pages/                      # Landing, Login, Privacy/Terms/Contact
├── utils/resumeParser.ts       # PDF/DOCX/JSON/text → ResumeData
├── lib/
│   ├── storage.ts              # IndexedDB + legacy migration + persistence
│   ├── auth-client.ts          # Better Auth React client
│   ├── constants.ts            # templates, fonts, palettes, page geometry
│   ├── pdfExport.ts            # canvas slices + invisible ATS text layer
│   ├── sampleData.ts           # seeded demo resume(s)
│   ├── completion.ts           # deterministic completeness score
│   ├── tiptapFontSize.ts       # per-paragraph font-size extension
│   └── utils.ts                # dates, sanitizing, files, image compression
├── hooks/useOptionalSession.ts # lightweight session badge without auth bundle
└── components/
    ├── marketing/              # site header, footer, brand
    ├── layout/TopBar.tsx
    ├── editor/                 # personal form, sections, items, skills, dialogs
    ├── design/DesignPanel.tsx
    ├── preview/PreviewPane.tsx # stage, zoom, page breaks, inline edit, PDF portal
    ├── templates/              # 8 templates + shared document primitives
    └── ui/                     # button, field, dialog, dropdown, controls, toast
```

```
worker/
├── index.ts                    # Better Auth handler and capabilities
└── tsconfig.json               # Cloudflare Workers typecheck
wrangler.toml                   # D1 binding + Worker routes
.dev.vars.example               # local secrets template
```

### Data model

```ts
interface ResumeData {
  personal: PersonalDetails;
  sections: ResumeSection[]; // ordered, hideable, renameable
}

interface ResumeItem {
  id: string;
  visible: boolean;
  title: string;
  subtitle: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  url: string;
  description: string; // sanitized HTML
  titleBold?: boolean;
  titleItalic?: boolean;
  skills: Skill[];
}

interface ResumeSection {
  id: string;
  type:
    | "summary"
    | "experience"
    | "education"
    | "skills"
    | "projects"
    | "certifications"
    | "awards"
    | "languages"
    | "volunteering"
    | "custom";
  title: string;
  visible: boolean;
  content: string; // summary / custom intro (sanitized HTML)
  layout?: "bullets" | "timeline";
  density?: number; // per-section 0.72 / 1 / 1.28 spacing
  items: ResumeItem[]; // ordered, hideable
}

interface ThemeConfig {
  template:
    | "executive"
    | "modern"
    | "sidebar"
    | "swiss"
    | "compact"
    | "banner"
    | "editorial"
    | "timeline";
  fontFamily: string;
  fontSize: number; // 8–12 pt
  lineHeight: number; // 1.05–1.6
  textColor: string;
  accentColor: string;
  pageSize: "A4" | "Letter";
  margin: "compact" | "normal" | "generous";
  sectionSpacing: number;
  pageLimit: 1; // one-page target; warnings only, downloads still work
  dateFormat: "MM/YYYY" | "MMM YYYY" | "YYYY";
  showIcons: boolean;
}
```

State is split so the undo stack only tracks the document and its theme. UI preferences
(zoom, app theme) persist separately under `cvbuilder.ui.v1`; resume versions and the active
document live in IndexedDB (`cvbuilder.cv` → `state` → `active`). The old
`dossier.cv` database and `dossier.cv.v1` localStorage payload are migrated once on boot
and removed after the new IndexedDB write succeeds.

---

## Keyboard shortcuts

| Shortcut             | Action                                         |
| -------------------- | ---------------------------------------------- |
| `⌘/Ctrl + Z`         | Undo (outside text fields; native undo inside) |
| `⌘/Ctrl + Shift + Z` | Redo                                           |
| `⌘/Ctrl + S`         | Save the draft locally immediately             |
| `⌘/Ctrl + P`         | Download the PDF directly (no print dialog)    |
| `Esc`                | Close the design drawer or an open dialog      |

---

## Privacy

- All parsing is local (`pdfjs-dist` + `mammoth` run in the browser).
- No analytics, telemetry, remote fonts at runtime, or document upload inside the editor.
  The marketing pages set no cookies today; if cookieless analytics are enabled, the provider
  is named in the Privacy Policy and the editor stays free of it.
- The optional account stores only an identity (Better Auth tables plus aggregated CSP
  reports). No CV content, photo or draft is ever sent to the Worker.
- Photos are downscaled to a 480px square JPEG data URL before storage; imported
  photos are restricted to local JPEG/PNG/WebP data URLs (no remote tracking pixels).
- Data lives in IndexedDB; use **Export JSON** to keep a portable backup. The browser
  can still evict site data under storage pressure — export before clearing site data.

---

## Design system

The shipped tokens, components, template rules and accessibility checklist live in
[`design-system/cv-builder/MASTER.md`](design-system/cv-builder/MASTER.md).

Highlights:

- **Genre: Swiss Editorial.** Warm paper canvas, deep ink navy, hairline rules and mono
  indices. Lora is used for display headings; Inter stays on controls and dense editor UI.
- Light mode uses a warm `#F2EFE8` canvas; dark mode is a warm-black `#0B0E12` with brass
  `#C8A96E` for primary actions.
- The CV paper always stays white, in both themes.
- Resume heading tracking is capped at `0.05em` so heading shapes stay crisp at PDF export scale.

---

## Verification performed

- `tsc -b` and `tsc -p worker/tsconfig.json` — zero errors.
- `vite build` — production build succeeds; the marketing/login shell is a separate chunk and
  the editor chunk is lazy-loaded from `/app`.
- `wrangler deploy --dry-run` — Worker bundles cleanly (1.8 MB raw / 328 KB gzip).
- Local Worker checks: `/api/health`, `/api/auth/capabilities`, programmatic Better Auth
  migrations and the session cookie against local D1; `/api/cv*` answers 404.
- Headless Chromium checks: landing, login, mobile login, privacy page and editor render without
  console errors under the production CSP; IndexedDB autosave and the Dossier→cvbuilder
  migration survive a full reload; the direct PDF downloads a valid 2-page A4 file, and pdf.js
  extracts 2,514 characters from page 1 and 649 from page 2.
- Headless Chromium checks: click-to-edit updates the profile form, paragraph font size
  persists, inline bold survives blur, preview drag handles stay visible while the text is
  focused, a labelled drag ghost follows the cursor, preview section drag reorders, preview
  entry drag moves an item between sections, the editor panel resizes 468 → 558 px, one-click
  Fill page shrinks a 2-page sample to 1 page and grows a blank resume to the maximum type
  size, and the PDF button downloads a valid A4 file with no console errors.
- PDF draft flow: parsing auto-saves an inactive draft without disturbing the open resume;
  closing and reopening shows it under Recent imports; restoring it works; re-uploading the
  same file triggers Replace/Discard, and neither path creates a duplicate.
- Responsive editor/preview/design drawer, JSON download, custom section creation and photo
  upload remain in the manual pass.

---

## Known trade-offs

- Parsing is heuristic by design. Complex multi-column PDFs, tables, or scanned files may
  need manual cleanup after import; the review screen calls this out.
- The one-page target is a warning, not a hard lock. Multi-page PDFs download normally; the
  preview marks the overflow so you can trim or use **Fill page** (which also grows short CVs
  to make better use of the page).
- Auto-fit trades type size and spacing for page count. It is undoable like any other
  styling change, but a very dense CV may still need content trimmed.
- The direct PDF is a high-DPI raster page with an invisible text layer. Text is selectable
  and ATS-extractable, but the visual layer is not vector. Use **Print / Save as PDF** for a
  fully vector file; non-Latin text is visual-only in the direct download.
- Preview uses one continuous sheet with page-break guides rather than physically separated
  page cards. The PDF exporter slices it into A4/Letter pages.
- Inline editing uses the browser's `contentEditable`; pasted HTML is sanitised and reduced to
  the supported rich-text subset (paragraphs, lists, links, emphasis, per-paragraph size).
- Sidebar template is intentionally tagged **Review layout**: two-column resumes parse in
  most modern ATS but can be reordered by older ones.
- Executive intentionally keeps a formal, restrained masthead; photos are opt-in and can
  be hidden with one toggle.
