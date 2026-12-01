import { useEffect, useRef } from "react";

/**
 * One Google AdSense display unit.
 *
 * Only the marketing and legal pages mount this (LandingPage, LegalPage). The
 * editor (`/app`) never does, and its Content-Security-Policy blocks
 * `adsbygoogle.js` outright, so the CV is never read by ad code.
 *
 * The loader itself is in `index.html` (`<head>`) for every page — AdSense's
 * review looks for it in the served HTML. This component only fills a unit.
 */

const AD_CLIENT = "ca-pub-7950600836091508";

/**
 * TODO(adsense): replace with the responsive unit id from
 * AdSense → Ads → By ad unit. Until the owner creates the unit, the loader is
 * present (which is what the review needs) but no creative can fill.
 */
const DEFAULT_AD_SLOT = "0000000000";

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

interface AdSlotProps {
  /** Responsive unit id from the AdSense dashboard. */
  slot?: string;
  className?: string;
}

export function AdSlot({ slot = DEFAULT_AD_SLOT, className }: AdSlotProps) {
  const pushed = useRef(false);

  useEffect(() => {
    if (pushed.current) return;

    // `adsbygoogle` only exists once the async loader has run. On /app it never
    // exists (CSP blocks it), in development it may not be there at all, and an
    // ad blocker removes it; none of those may throw.
    const push = () => {
      const queue = window.adsbygoogle;
      if (!queue || typeof queue.push !== "function") return false;
      pushed.current = true;
      try {
        queue.push({});
      } catch {
        // A broken or blocked loader is not a page error.
      }
      return true;
    };

    if (push()) return;

    const timer = window.setInterval(() => {
      if (push()) window.clearInterval(timer);
    }, 250);
    const stop = window.setTimeout(() => window.clearInterval(timer), 10_000);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(stop);
    };
  }, []);

  return (
    <aside className={className ? `ad-slot ${className}` : "ad-slot"}>
      <span className="ad-slot__label">Advertisement</span>
      <ins
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={AD_CLIENT}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}
