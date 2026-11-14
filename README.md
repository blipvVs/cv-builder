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
| State       | Zustand + `zundo` undo/redo, localStorage persistence                         |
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

Requires Node 20+ (developed on Node 22).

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
- Center: paper canvas with zoom (50–150%), fit-to-screen, page count, dashed page-break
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

- Autosave (debounced) to `localStorage`, an explicit **Save draft** action and a live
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
- The PDF is rendered at 2–3× pixel density. It is image-based rather than a vector/selectable
  PDF, which keeps templates and inline font sizes pixel-accurate.
- Multi-page CVs are sliced into A4/Letter pages; the preview warning tells you when the
  document exceeds the one-page target.

---

## Architecture

```
src/
├── App.tsx                     # shell, dialogs, keyboard shortcuts
├── main.tsx                    # font imports + entry
├── index.css                   # tokens, components, responsive + PDF export rules
├── styles/document.css         # resume typography and the 8 template layouts
├── types/resume.ts             # ResumeData, ResumeSection, ThemeConfig …
├── store/
│   ├── useResumeStore.ts       # CRUD, versions, zundo history, autosave
│   └── useUiStore.ts           # theme, zoom, design drawer, mobile view
├── utils/resumeParser.ts       # PDF/DOCX/JSON/text → ResumeData
├── lib/
│   ├── constants.ts            # templates, fonts, palettes, page geometry
│   ├── sampleData.ts           # seeded demo resume(s)
│   ├── completion.ts           # deterministic completeness score
│   └── utils.ts                # dates, sanitizing, files, image compression
└── components/
    ├── layout/TopBar.tsx
    ├── editor/                 # personal form, sections, items, skills, dialogs
    ├── design/DesignPanel.tsx
    ├── preview/PreviewPane.tsx # stage, zoom, page breaks, inline edit, PDF portal
    ├── templates/              # 8 templates + shared document primitives
    └── ui/                     # button, field, dialog, dropdown, controls, toast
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
(zoom, app theme) persist separately under `dossier.ui.v1`; resume versions and the active
document live under `dossier.cv.v1`.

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
- No analytics, telemetry, remote fonts at runtime, or document upload.
- Photos are downscaled to a 480px square JPEG data URL before storage.
- Data lives only in `localStorage`; use **Export JSON** to keep a portable backup.

---

## Design system

The shipped tokens, components, template rules and accessibility checklist live in
[`design-system/pretty-cv-builder/MASTER.md`](design-system/pretty-cv-builder/MASTER.md).

Highlights:

- Swiss/editorial direction: navy `#1E3A5F`, hairline rules, mono indices.
- Inter for UI, JetBrains Mono for labels; resume typography is em-based so the size
  slider scales every template coherently.
- Full light/dark workspace; the CV paper always stays white.
- Resume heading tracking capped at `0.05em` so heading shapes stay crisp at PDF export scale.

---

## Verification performed

- `tsc -b` — zero errors, strict mode with unused checks.
- `vite build` — production build succeeds.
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
- The PDF is image-based (high-DPI raster) rather than a text/vector PDF. Layout and inline
  font sizes stay exact, but text is not selectable. Use the JSON export for data portability.
- Preview uses one continuous sheet with page-break guides rather than physically separated
  page cards. The PDF exporter slices it into A4/Letter pages.
- Inline editing uses the browser's `contentEditable`; pasted HTML is sanitised and reduced to
  the supported rich-text subset (paragraphs, lists, links, emphasis, per-paragraph size).
- Sidebar template is intentionally tagged **Review layout**: two-column resumes parse in
  most modern ATS but can be reordered by older ones.
- Executive intentionally keeps a formal, restrained masthead; photos are opt-in and can
  be hidden with one toggle.
