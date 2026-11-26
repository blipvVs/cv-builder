import { useEffect } from "react";
import { ArrowLeft, Mail, ShieldCheck } from "lucide-react";
import { SiteLayout } from "@/components/marketing/SiteShell";
import { applyPageMeta } from "@/lib/pageMeta";
import { useT } from "@/i18n";
import type { MessageKey } from "@/i18n";

export const CONTACT_EMAIL = "hello@localcvbuilder.com";
export const SECURITY_EMAIL = "security@localcvbuilder.com";
const OPERATOR = "LocalCVBuilder";
const EFFECTIVE_DATE = "25 November 2026";

type LegalKind = "privacy" | "terms" | "contact";

const TITLE_KEYS: Record<LegalKind, MessageKey> = {
  privacy: "legal.privacy",
  terms: "legal.terms",
  contact: "legal.contact",
};

function Privacy() {
  return (
    <>
      <p className="legal-lead">
        cv-builder is a local-first CV editor operated by {OPERATOR}, a sole
        proprietorship established in the Hong Kong Special Administrative
        Region (“we”, “us”, “our”). The document you create is stored in your
        browser, not on a cv-builder document server. This policy explains the
        small amount of data that does leave your device when you use the hosted
        site.
      </p>

      <h2>1. The short version</h2>
      <ul>
        <li>
          Your CVs, photos, drafts and theme stay in this browser’s storage,
          separated by the account signed in there, unless you upload an
          encrypted backup.
        </li>
        <li>Importing a PDF, DOCX, TXT or JSON file happens on your device.</li>
        <li>
          A free sign-in is needed to open the editor; the CV is still written,
          stored and exported in this browser.
        </li>
        <li>We do not sell personal data or use advertising cookies.</li>
        <li>
          Clearing site data deletes the local working copy. Export a backup
          first.
        </li>
      </ul>

      <h2>2. Data stored on your device</h2>
      <p>
        The editor stores your resume versions, theme settings and interface
        preferences in your browser (IndexedDB and, for small preferences,
        localStorage). This data is not transmitted to us. It remains until you
        clear it, use a private window that discards it, or the browser evicts
        it under storage pressure.
      </p>

      <h2>3. Data we may receive</h2>
      <p>
        The hosted site is delivered by a static hosting provider. Like any web
        server, that provider may process request metadata such as your IP
        address, user agent, requested URL and timestamp for delivery, security
        and abuse prevention. Those requests do not carry your CV content.
      </p>
      <p>
        The public beta does not include third-party advertising, cross-site
        tracking or a CV analytics pipeline. If privacy-friendly, cookieless
        analytics are added, this page will name the provider and the data
        collected before it is enabled.
      </p>

      <h2>4. Accounts and encrypted backup</h2>
      <p>
        A free account is needed to open the editor. When you sign in, Better
        Auth stores an email address or OAuth subject identifier, a session
        record and — only if you explicitly create one — an encrypted backup of
        your document. The
        encryption key is derived from a passphrase in your browser. We receive
        the ciphertext, IV and salt, but not the passphrase or the plaintext;
        without the passphrase, the backup cannot be read by us, and there is no
        recovery mechanism if it is lost.
      </p>
      <p>
        Deleting your account removes the identity, sessions and encrypted
        backup, and also the drafts this browser stored for that account. Drafts
        belonging to other accounts in the same browser are not affected.
      </p>

      <h2>5. Cookies</h2>
      <p>
        The editor uses browser storage for preferences, not advertising
        cookies. Signing in sets a strictly necessary session cookie; nothing
        else is set by the editor. If non-essential cookies are introduced, we
        will ask for consent where required.
      </p>

      <h2>6. Service providers</h2>
      <ul>
        <li>
          <strong>Cloudflare</strong> — static hosting, CDN, DNS, D1 database and
          the auth Worker. Request metadata may be processed to deliver and
          protect the site.
        </li>
      </ul>
      <p>
        Email sign-in is not enabled during the public beta, so no email
        delivery provider is listed. If we enable it, or add any other
        processor, this page will name the provider and the data it receives
        before it is switched on.
      </p>

      <h2>7. Retention</h2>
      <p>
        We do not retain CV content. Hosting and security logs are retained by
        the hosting provider for the short period needed for operations and
        abuse prevention. Local data remains until you delete it.
      </p>

      <h2>8. Your rights</h2>
      <p>
        Depending on where you live, you may have rights to access, correct,
        export, delete or restrict processing of personal data. Because the CV
        is local, you can exercise most of these directly: export a JSON backup,
        clear site data, or use a private window. For account data or hosting
        logs, contact us at the address below.
      </p>

      <h2>9. Security</h2>
      <p>
        We use HTTPS, a restrictive Content Security Policy, dependency review
        and local-only document processing. No system is perfectly secure: if
        you use a shared computer, export your data and clear the site when you
        finish.
      </p>

      <h2>10. Children</h2>
      <p>The service is intended for people aged 16 and over.</p>

      <h2>11. Changes</h2>
      <p>
        We will update this page before changing what data leaves your device.
        The effective date at the top will change with each material revision.
      </p>

      <h2>12. Who we are</h2>
      <p>
        The controller of the personal data described in this policy is{" "}
        {OPERATOR}, a sole proprietorship established in the Hong Kong Special
        Administrative Region. We do not maintain a public street address; use
        the email addresses below for any privacy request or legal notice.
      </p>

      <h2>13. Contact</h2>
      <p>
        Privacy questions and data requests:{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        <br />
        Security reports:{" "}
        <a href={`mailto:${SECURITY_EMAIL}`}>{SECURITY_EMAIL}</a>
      </p>
    </>
  );
}

function Terms() {
  return (
    <>
      <p className="legal-lead">
        These terms are an agreement between you and {OPERATOR}, a sole
        proprietorship established in the Hong Kong Special Administrative
        Region (“we”, “us”, “our”), which operates cv-builder. By using the
        hosted site and editor, you agree to these terms. The editor is offered
        as a public beta.
      </p>

      <h2>1. The service</h2>
      <p>
        cv-builder provides a browser-based CV editor. The document is stored
        locally in your browser. We do not guarantee that a local copy will
        survive browser cleanup, private browsing, storage pressure or device
        loss. Export a backup for anything important.
      </p>

      <h2>2. Beta software</h2>
      <p>
        Features may change or be withdrawn during the beta. The service is
        provided “as is” and “as available”, without warranties of fitness for a
        particular purpose, uninterrupted availability or error-free operation.
      </p>

      <h2>3. Your content</h2>
      <p>
        You retain all rights to the CV content you create. You are responsible
        for its accuracy and for having the right to use any text, image or link
        you include. We claim no licence to your CV. If you upload an encrypted
        backup, we store and transmit it only to return it to you; we cannot
        read it.
      </p>

      <h2>4. Acceptable use</h2>
      <ul>
        <li>
          Do not use the service to create unlawful, fraudulent or harassing
          content.
        </li>
        <li>
          Do not attempt to disrupt the hosting, bypass security controls or
          probe other users.
        </li>
        <li>Do not misrepresent generated documents as official records.</li>
      </ul>

      <h2>5. Intellectual property</h2>
      <p>
        The editor, templates, design system and site content are owned by their
        respective authors. Your use of the editor does not transfer ownership
        of the software.
      </p>

      <h2>6. Third-party links</h2>
      <p>
        CVs may contain links to third-party sites. We are not responsible for
        their content or privacy practices.
      </p>

      <h2>7. Limitation of liability</h2>
      <p>
        To the maximum extent permitted by law, we are not liable for indirect,
        incidental or consequential losses, or for lost data, lost opportunities
        or lost profits arising from use of the service. Nothing in these terms
        excludes liability that cannot lawfully be excluded.
      </p>

      <h2>8. Paid features</h2>
      <p>
        The local editor is free during the public beta. If paid features are
        introduced, their price, billing terms and cancellation policy will be
        presented before purchase. Writing and exporting a local CV is not
        intended to require a paid plan.
      </p>

      <h2>9. Changes and termination</h2>
      <p>
        We may update these terms or discontinue the hosted service. Material
        changes will be reflected on this page. You may stop using the service
        at any time and keep your exported files.
      </p>

      <h2>10. Governing law and jurisdiction</h2>
      <p>
        These terms are governed by the laws of the Hong Kong Special
        Administrative Region. You and we submit to the exclusive jurisdiction
        of the courts of the Hong Kong Special Administrative Region. Nothing in
        this section limits any right you have under mandatory consumer
        protection law in your country of residence.
      </p>

      <h2>11. Contact</h2>
      <p>
        Questions about these terms:{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        <br />
        Security reports:{" "}
        <a href={`mailto:${SECURITY_EMAIL}`}>{SECURITY_EMAIL}</a>
      </p>
    </>
  );
}

function Contact() {
  return (
    <>
      <p className="legal-lead">
        cv-builder is a small, independent product operated by {OPERATOR}, a
        sole proprietorship in the Hong Kong Special Administrative Region. If
        something is broken, unclear or missing, a short message with the
        browser and what you were doing is the fastest way to fix it.
      </p>

      <div className="legal-contact-grid">
        <a
          className="legal-contact-card"
          href={`mailto:${CONTACT_EMAIL}?subject=cv-builder%20feedback`}
        >
          <Mail size={18} aria-hidden="true" />
          <strong>Product and privacy</strong>
          <span>{CONTACT_EMAIL}</span>
        </a>
        <a
          className="legal-contact-card"
          href={`mailto:${SECURITY_EMAIL}?subject=cv-builder%20security`}
        >
          <ShieldCheck size={18} aria-hidden="true" />
          <strong>Security disclosure</strong>
          <span>{SECURITY_EMAIL}</span>
        </a>
      </div>

      <p className="mt-4 text-[12.5px] leading-relaxed text-ink-3">
        Please do not include a real CV or personal data in a security report.
        For privacy requests, write to {CONTACT_EMAIL}.
      </p>

      <h2>What to include</h2>
      <ul>
        <li>The browser and version (Chrome, Safari, Firefox, Edge).</li>
        <li>Whether you were importing, editing, previewing or exporting.</li>
        <li>The exact error message, if there was one.</li>
        <li>A screenshot only if it does not contain personal data.</li>
      </ul>

      <h2>What we cannot help with</h2>
      <p>
        Because the CV is stored only in your browser, we cannot recover a
        document that was deleted by clearing site data or by using private
        browsing. Export a JSON backup regularly.
      </p>

      <h2>Response time</h2>
      <p>
        This is a beta run by one person. We aim to reply within a few working
        days. Security reports are prioritised.
      </p>
    </>
  );
}

export function LegalPage({ kind }: { kind: LegalKind }) {
  const t = useT();
  const title = t(TITLE_KEYS[kind]);

  useEffect(() => {
    document.title = `${title} — cv-builder`;
    applyPageMeta({ path: `/${kind}` });
  }, [kind, title]);

  return (
    <SiteLayout>
      <div className="legal-page">
        <div className="legal-page__inner">
          <a href="/" className="legal-back">
            <ArrowLeft size={14} aria-hidden="true" />
            {t("legal.back")}
          </a>
          <span className="site-eyebrow">{t("legal.effective", { date: EFFECTIVE_DATE })}</span>
          <h1>{title}</h1>
          <div className="legal-body">
            {kind === "privacy" ? <Privacy /> : null}
            {kind === "terms" ? <Terms /> : null}
            {kind === "contact" ? <Contact /> : null}
          </div>
        </div>
      </div>
    </SiteLayout>
  );
}
