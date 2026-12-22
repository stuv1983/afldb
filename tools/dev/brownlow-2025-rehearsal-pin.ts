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
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { FixturePrerequisitePin } from '../v2/brownlow-fixture-prerequisite';

export type RehearsalSnapshotPin = Readonly<{
  /** `data/sources/afl_api/<kind>/<label>` under the rehearsal source root. */
  kind: 'fixtures' | 'matches' | 'brownlow';
  label: string;
  /** sha256 of the manifest.json bytes. */
  manifestSha256: string;
  /** Files the manifest lists (manifest.json itself excluded). */
  files: number;
}>;

export const BROWNLOW_2025_REHEARSAL_PINS = Object.freeze({
  /**
   * One bounded run of tools/dev/acquire-brownlow-2025-rehearsal-sources.ts on streamanator (Node 22.23.2), retained
   * read-only at /mnt/ssd/afldb-retained-sources/i413-afl-api-2025-20261222 (SHA256SUMS sha256 2a3ce9eb…18f8).
   * Record: issues/closed/AFLDB-ISSUE-413-evidence/ACQUISITION.md (endpoints, times, per-file comparison).
   */
  acquiredAtUtc: '2026-12-21T21:46:21.784Z/2026-12-21T21:48:11.738Z',
  season: 2025,
  /** Feed of 216 matches; every one of the 217 files is byte-identical to the 2026-10-20 acquisition (tracked hashes). */
  fixtures: Object.freeze({ kind: 'fixtures', label: 'afl-api-2025-2026-12-21-214621',
    manifestSha256: '8d80770f019984b287ded94a015ce8b0755bc43ccceb995549021ba6cad43505', files: 217 }) as RehearsalSnapshotPin,
  /** Feed + playerStats + matchRoster for all 216 concluded matches (no 2026-10-20 counterpart: new evidence). */
  matches: Object.freeze({ kind: 'matches', label: 'afl-api-2025-2026-12-21-214622',
    manifestSha256: '4a3b38e51e37024261ad53d6bb8f621c87df6d931c21da9ac1d5307c720ed4a9', files: 649 }) as RehearsalSnapshotPin,
  /** Both responses byte-identical to the 2026-10-20 acquisition (f860e0a6…4717, cce0428d…c3a3). */
  brownlow: Object.freeze({ kind: 'brownlow', label: 'afl-api-brownlow-2025-2026-12-21-214811',
    manifestSha256: 'd075dce5ec4216a760ba1c48b32b4070a2810de1b3e512ed4ee7cbfdd3b714ab', files: 2 }) as RehearsalSnapshotPin,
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
  /**
   * The records digest of the governed stage B0 plan over the 2026-10-20 bytes (recorded 2 Nov 2026 in
   * docs/v2/evidence/block-b-package-20261102/linux-rehearsal/stage-b0/plan-summary.txt:31). The digest covers the built
   * records, not the manifest, so an identical re-acquisition reproduces it; a provider change to any 2025 fixture fails.
   */
  historicalRecordsDigest: 'd6bbe18465b02915627defde6db6a42849de80fbfedb5822d9fd2c980c9e671f',
});

/** The env var naming the rehearsal source root (a directory holding data/sources/afl_api/<kind>/<label>). */
export const BROWNLOW_REHEARSAL_SOURCE_ENV = 'AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT';
/** Labels of the withheld 2026-10-20 acquisition; any tool that meets one refuses. */
export const WITHHELD_2025_LABELS = Object.freeze(['afl-api-2025-2026-10-20-014218', 'afl-api-brownlow-2025-2026-10-20-014218']);

/** The governed stage B0 pin for the re-pinned fixtures snapshot: its own bytes, the historical build contract. */
export function rehearsalFixturePin(): FixturePrerequisitePin {
  const c = BROWNLOW_2025_REHEARSAL_FIXTURE_CONTRACT;
  return Object.freeze({ season: c.season, scopeKey: c.scopeKey, builtRecords: c.builtRecords,
    refusedProviderMatchIds: c.refusedProviderMatchIds, label: BROWNLOW_2025_REHEARSAL_PINS.fixtures.label,
    manifestSha256: BROWNLOW_2025_REHEARSAL_PINS.fixtures.manifestSha256 });
}

const refusePin = (why: string): never => { throw new Error(`refused: ${why}`); };

/** Offline: the snapshot's manifest equals its pin and every listed file equals the manifest. */
export function verifyPinnedSnapshot(root: string, pin: RehearsalSnapshotPin): string {
  if (pin.label === 'UNSET' || /^0+$/.test(pin.manifestSha256)) refusePin(`the ${pin.kind} pin is not set (tools/dev/brownlow-2025-rehearsal-pin.ts)`);
  const dir = join(root, 'data', 'sources', 'afl_api', pin.kind, pin.label);
  const manifestPath = join(dir, 'manifest.json');
  if (!existsSync(manifestPath)) refusePin(`${pin.kind} snapshot ${pin.label} is not under ${root}`);
  const bytes = readFileSync(manifestPath);
  const sha = createHash('sha256').update(bytes).digest('hex');
  if (sha !== pin.manifestSha256) refusePin(`${pin.kind} ${pin.label}: manifest.json sha256 ${sha} differs from the pin`);
  const files = (JSON.parse(bytes.toString('utf8')) as { files?: Array<{ file: string; sha256: string }> }).files ?? [];
  if (files.length !== pin.files) refusePin(`${pin.kind} ${pin.label}: manifest lists ${files.length} files, pin ${pin.files}`);
  for (const f of files) {
    const actual = createHash('sha256').update(readFileSync(join(dir, f.file))).digest('hex');
    if (actual !== f.sha256) refusePin(`${pin.kind} ${pin.label}: ${f.file} differs from its manifest sha256`);
  }
  return dir;
}

/** All three pinned snapshots under one root; returns null when every one verifies, else the first refusal. */
export function rehearsalSourceProblem(root: string): string | null {
  try {
    for (const kind of ['fixtures', 'matches', 'brownlow'] as const) verifyPinnedSnapshot(root, BROWNLOW_2025_REHEARSAL_PINS[kind]);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}
