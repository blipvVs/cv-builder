# cv-builder CV — Design System

> Source of truth for the cv-builder CV editor. Generated from the **Resume / CV Builder**
> reasoning profile (Minimalism & Swiss Style, professional navy) and then tuned for a
> document-first application. Deviations from the generator are recorded with rationale.

**Product:** cv-builder — a private, deterministic resume builder
**Genre:** Swiss Editorial — warm paper, ink navy, serif display, mono labels
**Category:** Resume / CV builder · professional tool
**Design dials:** Motion 4/10 (standard) · Density 6/10 (standard)
**Modes:** Light + dark workspace; the resume paper is always white

---

## 1. Design principles

1. **The document is the hero.** Chrome stays quiet, hairline-thin and monochrome so the
   paper is the brightest, most detailed object on screen.
2. **Swiss, not sterile.** Strict alignment, mono index numbers and generous negative
   space give the tool an editorial, drafting-table character.
3. **Confidence through precision.** Tabular numerals, 1px rules, 4/8px rhythm, and
   measured control heights (28–36px) make the workspace feel engineered.
4. **ATS before decoration.** Resume output favors selectable text, real headings,
   readable date strings and restrained letter-spacing.
5. **No surprises.** Deterministic parsing, explicit save state, visible undo, and
   confirmation before destructive version deletion.

---

## 2. Color

### 2.1 Workspace tokens

| Token           | Light     | Dark      | Usage                          |
| --------------- | --------- | --------- | ------------------------------ |
| `--canvas`      | `#F2EFE8` | `#0B0E12` | Preview stage, app background  |
| `--surface`     | `#FFFFFF` | `#12161C` | Panels, cards, dialogs         |
| `--surface-2`   | `#FAF8F2` | `#171B22` | Nested fields, footers         |
| `--surface-3`   | `#EFEAE0` | `#1D222A` | Segmented tracks, hovers       |
| `--ink`         | `#141A21` | `#ECEBE5` | Primary text                   |
| `--ink-2`       | `#4B5560` | `#AAA79F` | Secondary text                 |
| `--ink-3`       | `#6B7077` | `#8B8880` | Labels, metadata (≥4.5:1)      |
| `--line`        | `#E2DCD0` | `#262B33` | Hairline borders               |
| `--line-strong` | `#CFC6B6` | `#363C45` | Input borders                  |
| `--brand`       | `#1E3A5F` | `#C8A96E` | Primary actions, active states |
| `--on-brand`    | `#FFFFFF` | `#07111F` | Text on brand                  |
| `--brand-soft`  | `#E8EDF3` | `#23201A` | Selected chips, focus tint     |
| `--success`     | `#15803D` | `#6EC18A` | Saved state, ATS-ready         |
| `--danger`      | `#B91C1C` | `#F18B85` | Destructive                    |
| `--focus`       | `#2563EB` | `#7AA7EF` | Focus ring, links in editor    |

Notes:

- Navy is the default document accent; green is reserved for _status_ (saved, ATS-safe),
  never for primary actions.
- Every accent color used inside the resume must clear 4.5:1 on white at body size.
  Curated accents: Navy `#1E3A5F`, Slate `#334155`, Emerald `#047857`,
  Burgundy `#7F1D1D`, Ink `#111827`.

### 2.2 Resume theme

| Token               | Default   | Controlled by                                 |
| ------------------- | --------- | --------------------------------------------- |
| `--doc-text`        | `#111827` | Text color presets / picker                   |
| `--doc-accent`      | `#1E3A5F` | Accent presets / picker                       |
| `--doc-size`        | `10pt`    | Base size slider (8–12pt)                     |
| `--doc-leading`     | `1.4`     | Line-height slider (1.1–1.6)                  |
| `--doc-pad`         | `16mm`    | Margins: compact 12 / normal 16 / generous 21 |
| `--doc-section-gap` | `1.0`     | Section spacing (0.6–1.6)                     |

---

## 3. Typography

### 3.1 Interface

| Role             | Family                     | Treatment                                 |
| ---------------- | -------------------------- | ----------------------------------------- |
| Display / marketing | **Lora** 600            | Hero and section headings, `-0.03em`      |
| UI / body        | **Inter** 400–700          | 14px base, `-0.02em` display tracking     |
| Labels / indices | **JetBrains Mono** 400–500 | 9–10px, uppercase, `0.12–0.14em` tracking |
| Panel titles     | Inter 600                  | 16–19px, `-0.02em`                        |
| Numerals         | Inter `tabular-nums`       | Timestamps, counts, zoom                  |

### 3.2 Resume fonts (selectable)

Inter · Roboto · Source Sans 3 · Merriweather · Lora · JetBrains Mono.
Serif options are for editorial/executive CVs; Inter is the default for clarity.

### 3.3 Resume type scale (em-based, scales with base size)

| Element         | Size       | Notes                                                     |
| --------------- | ---------- | --------------------------------------------------------- |
| Name            | 2.25–3.0em | Tight tracking (`-0.04em` Swiss, centered caps Executive) |
| Headline        | 1.0em      | Accent color                                              |
| Section heading | 0.8em      | Uppercase, `0.05em` max tracking                          |
| Role            | 1.01em     | 650 weight                                                |
| Body / bullets  | 0.94em     | 1.4 default leading                                       |
| Meta / dates    | 0.82em     | Muted, tabular numerals                                   |

**Critical ATS rule:** never exceed `0.05em` letter-spacing in resume headings. Larger
tracking makes PDF text extractors emit spaced letters (`E D U C A T I O N`), which
breaks ATS section detection. This was verified by round-tripping the exported PDF
through the app's own parser.

---

## 4. Space, radius, elevation

- **Spacing rhythm:** 4 / 8 / 12 / 16 / 20 / 24 / 32 / 48. Editor padding 20px,
  card padding 10–14px, control gap 8–10px.
- **Radii:** 6px (small controls), 8–9px (buttons, inputs), 12px (cards), 14px (dialogs),
  999px (chips, switches).
- **Borders:** 1px hairline is the primary separator. Shadows are reserved for floating
  layers and paper.
- **Paper shadow:** `0 1px 2px rgba(15,23,42,.05), 0 24px 48px -22px rgba(15,23,42,.34)`.
- **Popover:** `0 16px 48px -12px rgba(15,23,42,.28), 0 2px 6px rgba(15,23,42,.06)`.

---

## 5. Components

### Buttons

| Variant   | Surface     | Border                 | Text         | Height         |
| --------- | ----------- | ---------------------- | ------------ | -------------- |
| Primary   | `--brand`   | none                   | `--on-brand` | 34px (sm 29px) |
| Secondary | `--surface` | `--line-strong`        | `--ink`      | 34px           |
| Ghost     | transparent | none                   | `--ink-2`    | 34px           |
| Dashed    | transparent | dashed `--line-strong` | `--ink-2`    | 34px           |
| Danger    | transparent | danger @30%            | `--danger`   | 34px           |

Hover changes background/border only — never size or position. Active press may shift
0.5px; no layout-shifting transforms.

### Inputs

- 34px height, 7px radius, 13px text (16px on mobile to prevent iOS zoom).
- Focus: `--focus` border + 3px 16%-opacity ring.
- Invalid: danger border + 3px danger tint; error text is wired with `aria-describedby`.
- Every field has a persistent visible label; placeholders are examples, never labels.

### Section card

- Hairline card, 12px radius, mono ordinal (`01`, `02`…), title, count, eye toggle,
  overflow menu, chevron.
- Collapse uses `grid-template-rows: 0fr → 1fr` (240ms) rather than unmounting.
- Drag state: elevated shadow + brand-tinted border, 0.92 opacity.
- Hidden section: `--surface-2` background + “hidden” mono tag.

### Toolbar / paper stage

- Floating 36px toolbar centered over the canvas (zoom, fit, page count).
- Dot grid at 22px pitch, 11% ink on light / 14% light ink on dark.
- Paper is centered with a 68px top inset so the toolbar never covers it.

### Dialogs

- Radix overlay `rgba(8,13,24,.5)` + 3px blur; 600/720px width; 14px radius.
- Mobile: bottom sheet, full width, 16px top radius, 88dvh max.
- Body scrolls; footer stays fixed for primary actions.

### Status language

- Save: green dot + “Saved 2m ago”; no toast on autosave.
- ATS badge: Excellent = green shield, Good = neutral, Review layout = amber warning.
- Toasts: success (check), info (i), danger (triangle); 3.2s; max 3; `aria-live="polite"`.

---

## 6. Motion

- Interface transitions: 150–240ms, `cubic-bezier(.22,.61,.36,1)`.
- Accordions: 240ms height; chevrons rotate 180°.
- Menus 130ms, dialogs 180ms, toasts 220ms; no bounce/overshoot in dense UI.
- All motion disabled under `prefers-reduced-motion: reduce`.
- No autoplay, parallax, or attention-seeking loops.

---

## 7. Resume templates

| Template            | Structure                                                                      | ATS           | Use when                                         |
| ------------------- | ------------------------------------------------------------------------------ | ------------- | ------------------------------------------------ |
| **Executive**       | Single column, centered caps masthead, ruled sections                          | Excellent     | Corporate, finance, academia, US/UK applications |
| **Modern Tech**     | Single column, accent bar, pill skills, optional photo                         | Excellent     | Product/engineering roles                        |
| **Split Sidebar**   | 33.5% tinted rail (contact, education, skills, languages, certs) + main column | Review layout | Design-forward/EU applications                   |
| **Minimal Swiss**   | 30mm label gutter + content column, dated meta                                 | Good          | Editorial, consulting, senior IC                 |
| **Compact ATS**     | Dense single column, plain ruled headings, no decoration                       | Excellent     | High-volume applications, strict ATS portals     |
| **Bold Banner**     | Full-bleed accent masthead + single column                                     | Good          | Marketing, sales, creative leadership            |
| **Editorial**       | Centred masthead, double rules, magazine-style headings                        | Good          | Academia, publishing, communications             |
| **Career Timeline** | Dated gutter, continuous rule and dots per role                                | Good          | Candidates with a clear linear progression       |

Shared rules:

- Items never split across printed pages (`break-inside: avoid`); headings stay with
  their first item (`break-after: avoid`).
- Dates are formatted globally: `MM/YYYY`, `MMM YYYY`, `YYYY`; end date reads “Present”.
- Links are real `mailto:`, `tel:` and `https:` anchors, never images.
- Skill labels render a literal colon so extracted text keeps `Group: skill, skill`.
- Photos are opt-in, cropped to a 480px square data URL, and hidden from ATS-first
  workflows with one toggle.

---

## 8. Accessibility

- Visible 2px focus ring on every interactive control; modal controls included.
- Body/secondary text meets 4.5:1; muted labels were darkened to `#64748B` to pass.
- Icon-only buttons always carry `aria-label`; toggles expose `aria-pressed`,
  accordions `aria-expanded`, dialogs labelled titles/descriptions.
- Drag-and-drop has keyboard alternatives (dnd-kit KeyboardSensor) and every reorder
  handle is a focusable button.
- Color is never the sole state indicator (eye icon + “hidden” text, ATS badge + text).
- Reduced motion honored globally.
- Mobile controls ≥32px visual with padded hit areas; inputs 16px to avoid zoom.
- Dialogs trap focus via Radix; Escape closes; the design drawer has a click-away scrim.

---

## 9. Anti-patterns

- ❌ Emojis as structural icons — Lucide SVG only.
- ❌ AI-generated resume text or “rewrite” suggestions — deliberately out of scope.
- ❌ Letter-spaced resume headings (>0.05em) — destroys ATS extraction.
- ❌ Rasterized/canvas CV output — text must stay selectable.
- ❌ Decorative gradients, glass panels, or accent-heavy chrome.
- ❌ Hiding required actions behind hover only.
- ❌ Full-page dark mode affecting the paper — the CV always prints white.
- ❌ Silent destructive actions — version deletion is confirmed inline.

---

## 10. Pre-delivery checklist

- [x] TypeScript strict build passes with zero errors
- [x] Production bundle builds cleanly
- [x] Light + dark workspace contrast checked independently
- [x] Focus rings on editor, menus, dialogs, drag handles
- [x] Reduced-motion behavior verified
- [x] 390px / 768px / 1024px / 1440px layouts verified
- [x] No horizontal overflow in the app shell (paper stage scrolls intentionally)
- [x] A4 and US Letter PDFs verified at 595×842pt / 612×792pt
- [x] PDF text selectable, links clickable, filename `{Name}_Resume_{Date}.pdf`
- [x] PDF round-trips through the deterministic importer (9 sections, 17 entries)
- [x] Photo upload, cropping shape, visibility and position
- [x] Section + item drag-and-drop, visibility, duplicate, delete, undo
- [x] Multi-resume create / switch / rename / duplicate / delete / JSON backup
