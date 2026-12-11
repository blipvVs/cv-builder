import manifestJson from '../../content/manifest.json'

/**
 * The About page and the ten guide pages, as written by @產品上市 and reviewed
 * in `.handoff/review-content-b1.md`.
 *
 * `content/manifest.json` is the single source of truth for a page's route,
 * title and description: `scripts/prerender.mjs` writes the head from it, and
 * the pages read the same entry at runtime, so the static HTML and the live
 * document cannot drift apart. The visible prose lives in `content/*.html`
 * fragments and is injected unchanged.
 */
export type GuideSlug =
  | 'ats-cv-format'
  | 'cv-length'
  | 'work-experience-bullets'
  | 'cv-summary-examples'
  | 'cv-for-career-change'
  | 'fresh-graduate-cv'
  | 'templates'
  | 'tailor-cv-to-job'
  | 'cv-mistakes'
  | 'local-vs-cloud-cv-builder'

export type ContentKind = 'about' | 'guide-index' | 'guide'

export interface ContentPage {
  route: string
  file: string
  kind: ContentKind
  title: string
  description: string
  h1: string
  wordCount: number
  sitemapPriority: string
  related: string[]
}

const manifest = manifestJson as { pages: ContentPage[] }

/** Manifest order, which is also the order the pages are prerendered in. */
export const CONTENT_PAGES: readonly ContentPage[] = manifest.pages

export const GUIDE_SLUGS: readonly GuideSlug[] = [
  'ats-cv-format',
  'cv-length',
  'work-experience-bullets',
  'cv-summary-examples',
  'cv-for-career-change',
  'fresh-graduate-cv',
  'templates',
  'tailor-cv-to-job',
  'cv-mistakes',
  'local-vs-cloud-cv-builder',
]

/** The manifest must describe exactly the slugs this module knows, or a page
 *  could be linked without a route to serve it. Checked at build time. */
if (CONTENT_PAGES.filter((page) => page.kind === 'guide').length !== GUIDE_SLUGS.length) {
  throw new Error('content/manifest.json and GUIDE_SLUGS disagree about the guide count')
}

export function isGuideSlug(value: string): value is GuideSlug {
  return (GUIDE_SLUGS as readonly string[]).includes(value)
}

/**
 * Every `content/**\/*.html` fragment, keyed by its path from the project root
 * (`content/guides/cv-length.html`). `?raw` imports are plain strings, so the
 * server render and the client render inject identical bytes and hydration
 * never sees a mismatch. No markdown dependency is needed for twelve files.
 */
const FRAGMENTS = import.meta.glob<string>('../../content/**/*.html', {
  query: '?raw',
  import: 'default',
  eager: true,
})

function fragmentKey(file: string): string {
  return file.replace(/^(?:\.\.\/)+/, '').replace(/^\.\//, '')
}

const FRAGMENTS_BY_FILE = new Map(
  Object.entries(FRAGMENTS).map(([file, html]) => [fragmentKey(file), html]),
)

export function contentPage(route: string): ContentPage | undefined {
  return CONTENT_PAGES.find((page) => page.route === route)
}

/** The reviewed HTML for a route. Throws when a manifest entry has no file. */
export function contentFragment(route: string): string {
  const page = contentPage(route)
  if (!page) throw new Error(`No content page is declared for ${route}`)
  const html = FRAGMENTS_BY_FILE.get(page.file)
  if (!html) throw new Error(`content/manifest.json points at a missing file: ${page.file}`)
  return html
}
