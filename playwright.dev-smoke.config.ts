import { e2eConfig } from './tests/e2e/support/config';
import { devSmokeLane } from './tests/e2e/support/lane';

/**
 * DEV smoke (tests/e2e/support/lane.ts; docs/testing.md section 10): read-only, against DEV on loopback.
 *
 *   AFLDB_E2E_BASE_URL=http://127.0.0.1:3100              # on the DEV host, or a local SSH tunnel to it
 *   AFLDB_E2E_BETA_ENV_FILE=<DEV service env file>        # optional: mints a 4-hour beta claim in-process
 *
 * Consent is declined up front. Excludes @parity, @seeded-only and @writes tests: nothing here signs in as an
 * admin or makes the server write.
 */
export default e2eConfig(devSmokeLane(process.env));
