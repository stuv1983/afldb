import { e2eConfig } from './tests/e2e/support/config';
import { productionParityLane } from './tests/e2e/support/lane';

/**
 * PRODUCTION PARITY — for future, explicitly authorised, read-only execution only (tests/e2e/support/lane.ts;
 * docs/testing.md section 10). Loading this file throws, so nothing runs, unless BOTH are given:
 *
 *   AFLDB_E2E_PRODUCTION_PARITY=read-only
 *   AFLDB_E2E_BASE_URL=https://<production origin>
 *
 * It runs the @parity tests (the pinned historic production identities and counts) plus every test that is
 * neither @seeded-only nor @writes. It holds no database connection and never signs in.
 */
export default e2eConfig(productionParityLane(process.env));
