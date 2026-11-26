import { useEffect } from "react";
import { ArrowRight, FileQuestion } from "lucide-react";
import { SiteLayout } from "@/components/marketing/SiteShell";
import { applyPageMeta } from "@/lib/pageMeta";

/**
 * Shown for any path the hand-written router does not know (src/Root.tsx).
 *
 * The static host still answers 200 for these paths — a real 404 needs a Pages
 * Function catch-all, which is an M4 deployment item. What this page fixes is
 * the user-visible half: a mistyped URL no longer silently shows the landing
 * page as if the address were correct.
 */
export function NotFoundPage() {
  useEffect(() => {
    document.title = "Page not found — cv-builder";
    // An unknown address has no canonical form; keep it out of the index.
    applyPageMeta({ noindex: true });
  }, []);

  return (
    <SiteLayout>
      <div className="legal-page" data-testid="not-found">
        <div className="legal-page__inner">
          <a href="/" className="legal-back">
            <ArrowRight size={14} aria-hidden="true" style={{ transform: "rotate(180deg)" }} />
            Back to cv-builder
          </a>
          <span className="site-eyebrow">404</span>
          <h1>Page not found</h1>
          <div className="legal-body">
            <p className="legal-lead">
              This address does not exist on cv-builder. Nothing was lost — your CV
              drafts stay in this browser until you clear site data.
            </p>
            <div className="not-found__actions">
              <a className="not-found__action" href="/app">
                <FileQuestion size={16} aria-hidden="true" />
                <span>
                  <strong>Open the editor</strong>
                  <span>Continue with the draft already in this browser.</span>
                </span>
              </a>
              <a className="not-found__action" href="/">
                <ArrowRight size={16} aria-hidden="true" />
                <span>
                  <strong>Go to the home page</strong>
                  <span>Features, templates and the privacy summary.</span>
                </span>
              </a>
            </div>
            <p>
              If a link inside the site brought you here, that link is broken —
              the contact page is the fastest way to report it.
            </p>
          </div>
        </div>
      </div>
    </SiteLayout>
  );
}
