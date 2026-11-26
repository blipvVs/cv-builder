-- Aggregated CSP violation counts for the one-week Report-Only window.
--
-- One row per (directive, blocked_origin). Raw reports, document URLs, referrers,
-- source files, script samples, IP addresses and User-Agent strings are never
-- stored; blocked_origin is scheme://host only (see worker/index.ts).
CREATE TABLE IF NOT EXISTS csp_reports (
  directive TEXT NOT NULL,
  blocked_origin TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 1,
  first_seen INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  PRIMARY KEY (directive, blocked_origin)
);
