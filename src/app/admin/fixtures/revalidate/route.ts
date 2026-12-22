import { revalidatePath } from 'next/cache';

import { isAllowedRevalidatePath } from '@/app/admin/fixtures/revalidate-paths';
import { fanOutFixtureSeasons } from '@/lib/admin/fixture-season-fanout';
import { revalidatedPathsOf } from '@/lib/admin/award-season-fanout';
import { applyRevalidateRequest } from '@/lib/admin/revalidate-route';
import { requireCapability } from '@/lib/auth/session';

/**
 * The one place any fixture-admin `revalidatePath` call happens (AFLDB-ISSUE-411; the home AFLDB-ISSUE-162 §22/D-7
 * reserved). See `src/app/admin/coaches/revalidate/route.ts` for the rationale this mirrors: never called from inside
 * a fixture Server Action (the Next 15.5 client hang, ISSUE-156 R-7); the browser posts here only once a mutation has
 * committed; paths are allowlisted by shape (`revalidate-paths.ts`).
 *
 * The admitted `/seasons/<yyyy>/fixtures` path is expired in this worker, and so are the club pages (a fixed route
 * pattern, never caller input), whose upcoming-fixture panels a schedule change moves. The season fan-out then does
 * the same on EVERY worker (`src/lib/admin/fixture-season-fanout.ts`); inert where `AFLDB_REVALIDATE_*` is unset.
 *
 * Guarded by `data.fixtures.edit`: this endpoint exists only to finish a fixture mutation.
 */
export async function POST(request: Request): Promise<Response> {
  await requireCapability('data.fixtures.edit');
  const response = await applyRevalidateRequest(request, isAllowedRevalidatePath);
  const revalidated = await revalidatedPathsOf(response);
  if (revalidated.length > 0) revalidatePath('/clubs/[slug]', 'page');
  await fanOutFixtureSeasons(revalidated);
  return response;
}
