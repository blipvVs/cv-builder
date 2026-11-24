import { z } from 'zod'

/**
 * Strict CSP means no `'unsafe-eval'`, so Zod must not touch the JIT path.
 *
 * By default Zod probes `new Function('')` once to decide whether it can
 * compile its error formatters. The thrown error is caught and the app works,
 * but the browser still records a `securitypolicyviolation` for the probe —
 * which would fill the CSP report table with noise about our own library and
 * hide a real regression later. `jitless` skips the probe and uses the
 * interpreted formatter, which is the correct path for a CSP-locked page.
 *
 * Imported for its side effect before any schema is built
 * (`src/lib/schemaMigrations.ts` is the only Zod consumer).
 */
z.config({ jitless: true })
