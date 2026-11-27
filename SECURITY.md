# Security policy

cv-builder is a local-first CV editor. A CV, its photo and every draft stay in
the browser's IndexedDB; the Worker stores only Better Auth identity tables and
aggregated CSP reports. The most likely security issues are therefore in the
static app (XSS through imported files or pasted HTML, CSP gaps, dependency
compromise) and in the optional account API.

## Reporting a vulnerability

Email **security@localcvbuilder.com**.

- Do **not** open a public GitHub issue, discussion or pull request for a
  vulnerability. The repository may not be public yet, and a public report
  would expose users before a fix ships.
- Please do not include a real CV or personal data in a report. A minimal
  reproduction with invented names is enough.
- Include the affected route or file, the browser and version, the steps to
  reproduce, and what you expected instead. A screenshot only if it contains no
  personal data.

You will get an acknowledgement, and we will tell you whether the report is in
scope and when a fix is expected. Reports are prioritised over feature work.
Please give us a reasonable window to fix the issue before any public
disclosure; we will credit you if you want to be named.

## In scope

- The hosted site `https://localcvbuilder.com` (landing, `/app`, `/login`,
  `/support`, legal pages).
- The same application served from a self-hosted build of this repository.
- The auth Worker: `/api/auth/*`, `/api/migrate`, `/api/health`, `/api/csp-report`.
- Anything that lets one account read another account's browser-local
  workspace, or that sends CV content off the device.
- Import and export paths: PDF, DOCX, TXT and JSON parsing, the HTML sanitiser,
  the direct PDF exporter.
- CSP, headers, service-worker caching and dependency supply chain.

## Out of scope

- A CV that was lost because site data was cleared, a private window was used,
  or the browser evicted storage. The app says this on `/privacy`; download a
  backup file and keep it somewhere safe.
- Reports that require a compromised browser, a compromised device, a malicious
  extension or physical access.
- Findings that only show a missing header on a route that serves no data, with
  no demonstrated impact.
- Volumetric denial of service, spam or social engineering.
- Automated scanner output with no reproduction steps.

## Before this repository becomes public

The link to the repository stays disabled in the UI until every step below has
been done and recorded. Flipping the constant first would publish a 404, and a
public history exposes anything that was ever committed.

1. **Full-history secret scan.** Run both tools over the whole history, not just
   the current tree, and keep the reports with the release notes:

   ```bash
   gitleaks detect --source . --redact -v
   trufflehog git file://. --only-verified
   ```

   A hit is not dismissed because the branch is old: either rotate the
   credential or rewrite history before the repository is made public.
2. **Build output scan.** `dist/` is git-ignored, but confirm it carries no
   secret and no source map that embeds one:

   ```bash
   npm run build
   grep -rEi 'api[_-]?key|secret|token|password|BEGIN [A-Z ]*PRIVATE KEY' dist
   ```

3. **Confirm the files that must never be tracked** are absent from the whole
   history, not only from `HEAD`:

   ```bash
   git log --all --name-only --pretty=format: | sort -u | grep -E '(^|/)\.env|\.dev\.vars|\.wrangler'
   ```

4. **Rotate anything that was ever committed.** Changing the file later does not
   remove the value from history; rotate the Worker secrets, D1 tokens and OAuth
   client secrets, then verify `/api/health` and a test sign-in.
5. **Check the test fixtures.** Sample CVs and fixtures must use invented people
   and non-routable addresses; no real user exports, no real profile photos.
6. Only then make the repository public and set `GITHUB_LINK_ENABLED = true` in
   `src/lib/site.ts`, redeploy, and confirm the footer and `/support` links
   resolve.
