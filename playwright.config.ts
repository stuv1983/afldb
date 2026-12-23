import { e2eConfig } from './tests/e2e/support/config';
import { seededLane } from './tests/e2e/support/lane';

/**
 * The supported E2E suite: the SEEDED lane (tests/e2e/support/lane.ts; docs/testing.md section 10).
 *
 * A production build on loopback, served from a disposable copy of the seeded base with the E2E seed
 * applied, and the runner under `tools/v2/isolated-pg.ts run <that copy> --` so global setup resolves
 * identities and oracle counts from the same database the server reads. With AFLDB_E2E_BASE_URL unset it
 * starts `.next/standalone/server.js` on 127.0.0.1:3100 itself; a non-loopback base URL is refused.
 *
 * DEV smoke: playwright.dev-smoke.config.ts. Production parity (future, authorised, read-only):
 * playwright.prod-parity.config.ts.
 */
export default e2eConfig(seededLane(process.env));
