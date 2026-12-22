// tools-ops | One bounded, read-only public acquisition of the concluded 2025 AFL API sources for the Brownlow rehearsal
/**
 * AFLDB-ISSUE-413 (owner decision of 2026-12-22: "fresh download and re-pin"). Acquires, once, with the repository's
 * own acquisition code and nothing else:
 *
 *   1. fixtures  `acquire-afl-api.ts --season 2025 --fixtures-only`  public  GET aflapi.afl.com.au/afl/v2/matches
 *                (the season fixture feed; what the withheld 2026-10-20 fixtures snapshot held)
 *   2. matches   `acquire-afl-api.ts --season 2025`                  the feed again, plus per concluded match the CFS
 *                `playerStats` and `matchRoster` (the stat-vector evidence that identifies the Brownlow voters)
 *   3. brownlow  `acquire-afl-api-brownlow.ts --season 2025`         CFS `bfawards/season/<CD_S>` and
 *                `bfawards/leaderboard/season/<CD_S>`
 *
 * Each snapshot is written by the existing tool under `<root>/data/sources/afl_api/<kind>/<label>/`, manifest LAST, with
 * a sha256, HTTP status, ETag and retrieval time per file. Nothing is parsed or adjudicated here and no database is
 * opened: the two-key ingestion controls those tools normally read from `site_settings` are supplied in memory (the
 * tools' documented injection point), exactly as the original 2026-10-20 rehearsal acquisition did, because this run
 * targets no database and one concluded historical season only. No other season, provider or crawl is possible: the
 * season is fixed to 2025 in code.
 *
 * Output: one JSON record on stdout (labels, manifest sha256, file counts, retrieval window, request URL patterns),
 * which is what `tools/dev/brownlow-2025-rehearsal-pin.ts` re-pins after review. A partial snapshot (no manifest) is
 * removed by the same cleanup the CLIs use. Refuses to run if `<root>` already holds a withheld 2026-10-20 label.
 *
 * Usage: node --import tsx tools/dev/acquire-brownlow-2025-rehearsal-sources.ts --root <dir with data/reference>
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import type { AflApiIngestionControls } from '../../src/lib/acquisition/afl-api-ingestion-control';
import { runBrownlowAcquisition } from '../current-season/acquire-afl-api-brownlow';
import { cleanupPartialSnapshot, runAcquisition } from '../current-season/acquire-afl-api';

import { WITHHELD_2025_LABELS } from './brownlow-2025-rehearsal-pin';

const SEASON = 2025;
const IN_MEMORY_CONTROLS: AflApiIngestionControls = { currentSeasonEnabled: true, brownlowAdminEnabled: true };

type ManifestEntry = { file: string; sha256: string; http_status?: number; retrieved_at?: string; request?: { url?: string } };

export function summariseSnapshot(kind: string, dir: string, label: string): Record<string, unknown> {
  const bytes = readFileSync(join(dir, 'manifest.json'));
  const manifest = JSON.parse(bytes.toString('utf8')) as { files?: ManifestEntry[]; season?: number; acquisition_kind?: string };
  const files = manifest.files ?? [];
  const times = files.map((f) => f.retrieved_at).filter((t): t is string => typeof t === 'string').sort();
  const urlPatterns = [...new Set(files.map((f) => (f.request?.url ?? '').replace(/CD_M\d+/g, 'CD_M{match}')))].sort();
  for (const f of files) {
    const actual = createHash('sha256').update(readFileSync(join(dir, f.file))).digest('hex');
    if (actual !== f.sha256) throw new Error(`${kind} ${label}: ${f.file} does not match its manifest sha256`);
  }
  return {
    kind, label, season: manifest.season, acquisition_kind: manifest.acquisition_kind ?? null,
    manifest_sha256: createHash('sha256').update(bytes).digest('hex'),
    files: files.length,
    http_statuses: [...new Set(files.map((f) => f.http_status))].sort(),
    retrieved_first: times[0] ?? null, retrieved_last: times[times.length - 1] ?? null,
    request_url_patterns: urlPatterns,
  };
}

async function main(argv: string[]): Promise<void> {
  const i = argv.indexOf('--root');
  if (i < 0 || !argv[i + 1]) throw new Error('--root <dir> is required (a checkout or source root holding data/reference)');
  const root = resolve(argv[i + 1]);
  if (!existsSync(join(root, 'data', 'reference', 'afl-api-identities.json'))) throw new Error(`${root} holds no data/reference/afl-api-identities.json`);
  for (const kind of ['fixtures', 'matches', 'brownlow']) {
    for (const label of WITHHELD_2025_LABELS) {
      if (existsSync(join(root, 'data', 'sources', 'afl_api', kind, label))) {
        throw new Error(`refused: ${root} holds the withheld ${label} (AFLDB-ISSUE-331 lineage); use a clean root`);
      }
    }
  }
  const log = (line: string) => process.stderr.write(`${line}\n`);
  const startedAt = new Date().toISOString();
  const record: Record<string, unknown>[] = [];
  const step = async (kind: string, run: (onClaim: (dir: string) => void) => Promise<{ snapshotDir: string; label: string }>) => {
    let claimed: string | null = null;
    try {
      const r = await run((dir) => { claimed = dir; });
      record.push(summariseSnapshot(kind, r.snapshotDir, r.label));
    } finally {
      if (claimed) cleanupPartialSnapshot(claimed, log);
    }
  };
  await step('fixtures', (onClaim) => runAcquisition({ season: SEASON, status: null, since: null, match: [], fixturesOnly: true },
    { fetchImpl: fetch, projectRoot: root, log, onSnapshotDirClaimed: onClaim, ingestionControls: IN_MEMORY_CONTROLS }));
  await step('matches', (onClaim) => runAcquisition({ season: SEASON, status: 'CONCLUDED', since: null, match: [] },
    { fetchImpl: fetch, projectRoot: root, log, onSnapshotDirClaimed: onClaim, ingestionControls: IN_MEMORY_CONTROLS }));
  await step('brownlow', (onClaim) => runBrownlowAcquisition({ season: SEASON },
    { fetchImpl: fetch, projectRoot: root, log, onSnapshotDirClaimed: onClaim, ingestionControls: IN_MEMORY_CONTROLS,
      env: { AFLDB_AFL_API_BROWNLOW_ENABLED: 'true' } }));
  process.stdout.write(`${JSON.stringify({ season: SEASON, started_utc: startedAt, finished_utc: new Date().toISOString(),
    node: process.version, snapshots: record }, null, 2)}\n`);
}

main(process.argv.slice(2)).catch((e: unknown) => {
  process.stderr.write(`acquire-brownlow-2025-rehearsal-sources: ${e instanceof Error ? e.message : String(e)}\n`);
  process.exitCode = 1;
});
