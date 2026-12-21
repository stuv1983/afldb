// tools-ops | Re-pinned 2025 AFL API rehearsal sources for the Brownlow rehearsal tests (AFLDB-ISSUE-413)
/**
 * AFLDB-ISSUE-413, owner decision of 2026-12-22: a FRESH, public, read-only acquisition of the concluded 2025 season,
 * re-pinned here, replaces the owner-withheld 2026-10-20 acquisition (`afl-api-2025-2026-10-20-014218`,
 * `afl-api-brownlow-2025-2026-10-20-014218`) as the input of the seven Brownlow rehearsal cases (S3, S5, S7, T1, T3, B1,
 * B2). Those bytes are ISSUE-331 derivatives and are never read, staged or hashed.
 *
 * What is pinned and what is not:
 *  - Each snapshot is identified by its label and the sha256 of its `manifest.json` (which lists the sha256 of every
 *    file, the request URL, HTTP status and retrieval time). Retrieval times make every acquisition's manifest unique,
 *    so these pins say "exactly these bytes", never "the same as 2026-10-20".
 *  - The PRODUCTION governed pin `FIXTURE_PREREQUISITE_PIN` (tools/v2/brownlow-fixture-prerequisite.ts) is deliberately
 *    NOT changed: it records the snapshot production's stage B0 executed on 2026-11-02, and the governed workflow must
 *    stay bound to it. These rehearsal pins are a separate, test-only contract.
 *  - The HISTORICAL expectations the tests assert (207 vote sets, 621 positive rows, 188 players, 212 built fixtures with
 *    four finals refused, the twelve provider-ineligible players, the winner) are NOT re-derived from the new bytes. A
 *    fresh source that disagrees fails the test, and the difference is reported (AFLDB-ISSUE-413 record).
 *
 * Changing a pin is a reviewed code change with its own dated record; it is never an input or a flag.
 */

export type RehearsalSnapshotPin = Readonly<{
  /** `data/sources/afl_api/<kind>/<label>` under the rehearsal source root. */
  kind: 'fixtures' | 'matches' | 'brownlow';
  label: string;
  /** sha256 of the manifest.json bytes. */
  manifestSha256: string;
  /** Files the manifest lists (manifest.json itself excluded). */
  files: number;
}>;

/** Placeholder until the acquisition record is reviewed; a pin of all zeroes matches nothing and refuses every load. */
const UNSET = '0'.repeat(64);

export const BROWNLOW_2025_REHEARSAL_PINS = Object.freeze({
  /** Recorded in issues/closed/AFLDB-ISSUE-413-evidence/ACQUISITION.md (endpoints, times, per-file hashes). */
  acquiredAtUtc: 'UNSET',
  season: 2025,
  fixtures: Object.freeze({ kind: 'fixtures', label: 'UNSET', manifestSha256: UNSET, files: 0 }) as RehearsalSnapshotPin,
  matches: Object.freeze({ kind: 'matches', label: 'UNSET', manifestSha256: UNSET, files: 0 }) as RehearsalSnapshotPin,
  brownlow: Object.freeze({ kind: 'brownlow', label: 'UNSET', manifestSha256: UNSET, files: 0 }) as RehearsalSnapshotPin,
});

/**
 * The fixtures contract the governed stage B0 loader must reproduce on the re-pinned bytes. These are the HISTORICAL
 * values of the production pin (216 fixtures, 212 built, the same four finals refused), not values read from the new
 * snapshot: if the fresh feed builds differently, the loader refuses and the test fails.
 */
export const BROWNLOW_2025_REHEARSAL_FIXTURE_CONTRACT = Object.freeze({
  season: 2025,
  scopeKey: 'season=2025',
  builtRecords: 212,
  refusedProviderMatchIds: Object.freeze(['CD_M20250142501', 'CD_M20250142502', 'CD_M20250142503', 'CD_M20250142504']),
});

/** The env var naming the rehearsal source root (a directory holding data/sources/afl_api/<kind>/<label>). */
export const BROWNLOW_REHEARSAL_SOURCE_ENV = 'AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT';
/** Labels of the withheld 2026-10-20 acquisition; any tool that meets one refuses. */
export const WITHHELD_2025_LABELS = Object.freeze(['afl-api-2025-2026-10-20-014218', 'afl-api-brownlow-2025-2026-10-20-014218']);
