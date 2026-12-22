import {
  isPlausibleSeason,
  readRevalidateConfig,
  revalidateSeason,
  type RevalidateConfig,
  type RevalidateOutcome,
} from '@/lib/acquisition/season-revalidation';

/**
 * AFLDB-ISSUE-411: after a fixture mutation commits, refresh the public pages it changed on EVERY worker.
 *
 * `/admin/fixtures/revalidate` (the follow-up every fixture mutation posts) expires the admitted
 * `/seasons/<yyyy>/fixtures` path in the worker that answered it. Each worker holds its own ISR copy, so this posts
 * the existing cross-worker season fan-out (`/api/internal/revalidate-season`, AFLDB-ISSUE-134), which expires the
 * season page, its Brownlow page, its fixture page and the club pages (their upcoming-fixture panels) on every worker.
 * The AFLDB-ISSUE-372 award fan-out shape: bounded, best-effort, never throws, inert where `AFLDB_REVALIDATE_*` is
 * unset (the acting-worker refresh and the ISR window then apply). Route handler only, never a Server Action.
 */

export const MAX_FIXTURE_FANOUT_SEASONS = 2;

/** The one admitted shape (`src/app/admin/fixtures/revalidate-paths.ts`), read for its season. */
const SEASON_FIXTURES_PATH = /^\/seasons\/(\d{4})\/fixtures$/;

function seasonOfFixturePath(path: unknown): number | null {
  if (typeof path !== 'string') return null;
  const match = SEASON_FIXTURES_PATH.exec(path);
  return match ? Number(match[1]) : null;
}

/** The distinct plausible seasons named by admitted fixture paths, in first-seen order, capped. */
export function fixtureSeasonsToFanOut(paths: readonly unknown[]): number[] {
  const seasons: number[] = [];
  for (const path of paths) {
    const season = seasonOfFixturePath(path);
    if (season === null || !isPlausibleSeason(season) || seasons.includes(season)) continue;
    seasons.push(season);
    if (seasons.length === MAX_FIXTURE_FANOUT_SEASONS) break;
  }
  return seasons;
}

export type FixtureFanOutDeps = {
  env?: Record<string, string | undefined>;
  revalidate?: (config: RevalidateConfig, season: number) => Promise<RevalidateOutcome>;
  logError?: (message: string, detail: unknown) => void;
};

/** Fan out the seasons the admitted paths name. Returns the seasons attempted; never throws. */
export async function fanOutFixtureSeasons(
  revalidated: readonly unknown[],
  deps: FixtureFanOutDeps = {},
): Promise<number[]> {
  const logError = deps.logError ?? ((message, detail) => console.error(message, detail));
  const seasons = fixtureSeasonsToFanOut(revalidated);
  if (seasons.length === 0) return [];
  let config: RevalidateConfig | null;
  try {
    config = readRevalidateConfig(deps.env ?? process.env);
  } catch (error) {
    logError('[admin-fixtures] fixture-season fan-out misconfigured', error);
    return [];
  }
  if (!config) return [];
  const revalidate = deps.revalidate ?? ((cfg: RevalidateConfig, season: number) => revalidateSeason(cfg, season));
  for (const season of seasons) {
    try {
      const outcome = await revalidate(config, season);
      if (!outcome.ok) logError('[admin-fixtures] fixture-season fan-out incomplete', outcome.failures);
    } catch (error) {
      logError('[admin-fixtures] fixture-season fan-out failed', error);
    }
  }
  return seasons;
}
