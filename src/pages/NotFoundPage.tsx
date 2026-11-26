import { useEffect } from "react";
import { ArrowRight, FileQuestion } from "lucide-react";
import { SiteLayout } from "@/components/marketing/SiteShell";
import { applyPageMeta } from "@/lib/pageMeta";
import { useT } from "@/i18n";

/**
 * Shown for any path the hand-written router does not know (src/Root.tsx).
 *
 * The static host still answers 200 for these paths — a real 404 needs a Pages
 * Function catch-all, which is an M4 deployment item. What this page fixes is
 * the user-visible half: a mistyped URL no longer silently shows the landing
 * page as if the address were correct.
 */
export function NotFoundPage() {
  const t = useT();

  useEffect(() => {
    document.title = t("notfound.metaTitle");
    // An unknown address has no canonical form; keep it out of the index.
    applyPageMeta({ noindex: true });
  }, [t]);

  return (
    <SiteLayout>
      <div className="legal-page" data-testid="not-found">
        <div className="legal-page__inner">
          <a href="/" className="legal-back">
            <ArrowRight size={14} aria-hidden="true" style={{ transform: "rotate(180deg)" }} />
            {t("notfound.back")}
          </a>
          <span className="site-eyebrow">404</span>
          <h1>{t("notfound.heading")}</h1>
          <div className="legal-body">
            <p className="legal-lead">{t("notfound.lead")}</p>
            <div className="not-found__actions">
              <a className="not-found__action" href="/app">
                <FileQuestion size={16} aria-hidden="true" />
                <span>
                  <strong>{t("notfound.openEditor")}</strong>
                  <span>{t("notfound.openEditorBody")}</span>
                </span>
              </a>
              <a className="not-found__action" href="/">
                <ArrowRight size={16} aria-hidden="true" />
                <span>
                  <strong>{t("notfound.home")}</strong>
                  <span>{t("notfound.homeBody")}</span>
                </span>
              </a>
            </div>
            <p>{t("notfound.report")}</p>
          </div>
        </div>
      </div>
    </SiteLayout>
  );
}
