import type { Metadata } from 'next';
import Link from 'next/link';

import { CreateMatchForm } from '@/app/admin/data-editor/CreateMatchForm';
import { AttachIdentityPanel } from '@/app/admin/draft/AttachIdentityPanel';
import { listManualPlayersAwaitingIdentity } from '@/db/queries/admin-draft';
import { hasCapability } from '@/lib/auth/capabilities';
import { CreatePlayerForm } from '@/app/admin/data-editor/CreatePlayerForm';
import { EditorForm } from '@/app/admin/data-editor/EditorForm';
import { MatchSheetEditor } from '@/app/admin/data-editor/MatchSheetEditor';
import { PlayerFinder } from '@/app/admin/data-editor/PlayerFinder';
import { sql } from '@/db/client';
import { listClubs } from '@/db/queries/clubs';
import { loadMatchSheetAuthoritySummary, loadMatchSheetStaleToken } from '@/db/queries/match-sheet';
import { listVenues } from '@/db/queries/venues';
import { getMatch, getMatchPlayers, getRecentClubLineup } from '@/db/queries/matches';
import { getEditableRow } from '@/db/queries/data-edits';
import { searchAdminMatches } from '@/db/queries/match-admin';
import { listSeasons } from '@/db/queries/seasons';
import { requireCapability } from '@/lib/auth/session';
import { formatDate, formatRoundShort } from '@/lib/format';
import { firstValue, parseSeason } from '@/lib/params';
import { isEditableEntity } from '@/lib/edit/spec';
import { MatchBrowser } from '@/app/admin/data-editor/MatchBrowser';

export const metadata: Metadata = { title: 'Data editor', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

/**
 * Manual corrections, player bio creation, and match creation & sheet editing.
 *
 * Find or create a player, find or create a match, or edit match player statistics.
 *
 * Two domains have left this page for surfaces of their own and are pointed at rather than
 * edited here: draft selections (`/admin/draft`, AFLDB-ISSUE-160 D-5) and awards, Hall of Fame
 * and representative-team selections (`/admin/awards`, AFLDB-ISSUE-165 §10). The awards move
 * was not a tidy-up: a create-only form could not express correction, voiding or replacement,
 * and the rows it wrote carried no durable record, so nothing it created survived a rebuild.
 *
 * Every save is audited in data_edits; the CSV pipeline remains the path for bulk jobs.
 */
export default async function DataEditorPage(
  { searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> },
) {
  const admin = await requireCapability('data.dataEditor');
  const params = await searchParams;

  const mode = firstValue(params.mode) ?? '';
  const entityParam = firstValue(params.entity) ?? '';
  const entity = isEditableEntity(entityParam) ? entityParam : null;
  const id = Number(firstValue(params.id));
  const seasonParam = parseSeason(firstValue(params.season) ?? '');
  const clubIdParam = Number(firstValue(params.club_id)) || null;
  const roundParam = Number(firstValue(params.round)) || null;
  const matchQueryParam = firstValue(params.match_q)?.trim() ?? '';

  const [clubs, venues, seasonsList] = await Promise.all([
    listClubs(),
    listVenues(),
    listSeasons(),
  ]);

  const matchForSheet = (mode === 'match-sheet' && Number.isInteger(id) && id > 0)
    ? await getMatch(id)
    : null;
  // Token FIRST: if a settle lands between the two reads the token is the older
  // one, so the save is refused as stale rather than blessing rows never shown.
  const matchSheetToken = matchForSheet ? await loadMatchSheetStaleToken(sql, id) : '';
  // Raw stored votes: the sheet shows evidence to an admin and never writes them (AFLDB-ISSUE-367).
  const matchSheetPlayers = matchForSheet ? await getMatchPlayers(id, { brownlow: 'raw' }) : [];
  // ISSUE-257 D-257-6: the match's active durable decisions (import-role read; fails
  // closed to "unavailable", never to "none").
  const authoritySummary = matchForSheet ? await loadMatchSheetAuthoritySummary(id) : null;

  const [homeRecentLineup, awayRecentLineup] = matchForSheet
      ? await Promise.all([
        getRecentClubLineup(matchForSheet.homeClubId, matchForSheet.id),
        getRecentClubLineup(matchForSheet.awayClubId, matchForSheet.id),
      ])
    : [[], []];

  const row = (mode !== 'match-sheet' && entity && Number.isInteger(id) && id > 0)
    ? await getEditableRow(entity, id)
    : null;

  const [awaiting] = row?.entity === 'players' && hasCapability(admin, 'data.draft.edit')
    ? await listManualPlayersAwaitingIdentity(row.rowId)
    : [];

  const adminMatchesResult = (!matchForSheet && !row && entity !== 'draft_picks')
    ? await searchAdminMatches({
        season: seasonParam,
        clubId: clubIdParam,
        roundNumber: roundParam,
        query: matchQueryParam,
        limit: 35,
      })
    : { rows: [], total: 0 };

  return (
    <>
      <div className="page-header">
        <h1>Data editor</h1>
        <p className="subtitle">
          One-off corrections, player creation, and match creation &amp; sheets, saved with a note and audited.
        </p>
      </div>

      <section className="section" style={{ display: 'grid', gap: '1.5rem' }}>
        <div>
          <h2>Players & recruitment</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
            <PlayerFinder />
            <CreatePlayerForm />
          </div>
        </div>

        <div>
          <h2>Awards, Hall of Fame &amp; representative teams</h2>
          <p className="muted">
            Award winners, Hall of Fame inductions and representative-team selections moved to
            their own surface (AFLDB-ISSUE-165): <Link href="/admin/awards">Awards &amp; honours</Link>.
            This page no longer records or edits them. The new surface adds what this one never
            had — correction, voiding, reinstatement and replacement, each recorded durably enough
            to survive a source reload and a full rebuild.
          </p>
        </div>

        <div>
          <h2>Matches</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', alignItems: 'end', marginBottom: '0.75rem' }}>
            <CreateMatchForm clubs={clubs} venues={venues} />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', alignItems: 'end' }}>
            <form method="get" style={{ display: 'flex', gap: '0.5rem', alignItems: 'end' }}>
              <input type="hidden" name="entity" value="matches" />
              <label style={{ display: 'grid', gap: '0.2rem', fontSize: '0.85rem' }}>
                Jump to match details (scores/venue)
                <input type="number" name="id" min={1} placeholder="Match ID" defaultValue={mode !== 'match-sheet' && entity === 'matches' && id > 0 ? id : undefined} />
              </label>
              <button type="submit">Open details</button>
            </form>
            <form method="get" style={{ display: 'flex', gap: '0.5rem', alignItems: 'end' }}>
              <input type="hidden" name="mode" value="match-sheet" />
              <label style={{ display: 'grid', gap: '0.2rem', fontSize: '0.85rem' }}>
                Jump to match sheet (lineup & player stats)
                <input type="number" name="id" min={1} placeholder="Match ID" defaultValue={mode === 'match-sheet' && id > 0 ? id : undefined} />
              </label>
              <button type="submit" className="btn btn-primary">Open match sheet</button>
            </form>
          </div>
        </div>

        <div>
          <h2>Draft picks</h2>
          <p className="muted">
            Draft selections and new-player-through-draft intake moved to their own surface
            (AFLDB-ISSUE-160): <Link href="/admin/draft">Draft administration</Link>. This page no
            longer edits them.
          </p>
        </div>
      </section>

      {!matchForSheet && !row && entity !== 'draft_picks' && (
        <MatchBrowser
          matches={adminMatchesResult.rows}
          total={adminMatchesResult.total}
          clubs={clubs}
          seasons={seasonsList}
          currentSeason={seasonParam}
          currentClubId={clubIdParam}
          currentRound={roundParam}
          currentQuery={matchQueryParam}
        />
      )}

      {matchForSheet && (
        <MatchSheetEditor
          match={matchForSheet}
          initialPlayers={matchSheetPlayers}
          staleToken={matchSheetToken}
          authoritySummary={authoritySummary ?? { status: 'unavailable', reason: 'Not loaded.' }}
          homeRecentLineup={homeRecentLineup}
          awayRecentLineup={awayRecentLineup}
        />
      )}

      {mode === 'match-sheet' && id > 0 && !matchForSheet && (
        <section className="section">
          <div className="empty"><h3>No match with id #{id} found</h3></div>
        </section>
      )}

      {mode !== 'match-sheet' && entity === 'draft_picks' && id > 0 && (
        <section className="section">
          <div className="empty">
            <h3>Draft selections are edited in Draft administration</h3>
            <p><Link href={`/admin/draft/${id}`}>Open selection #{id} in Draft administration</Link></p>
          </div>
        </section>
      )}

      {mode !== 'match-sheet' && entity && entity !== 'draft_picks' && id > 0 && !row && (
        <section className="section">
          <div className="empty"><h3>No {entity === 'players' ? 'player' : 'match'} with id {id}</h3></div>
        </section>
      )}

      {awaiting && (
        <AttachIdentityPanel playerId={awaiting.playerId} displayName={awaiting.displayName} />
      )}

      {row && (
        <EditorForm
          entityKey={row.entity}
          rowId={row.rowId}
          title={row.title}
          values={row.values}
        />
      )}
    </>
  );
}
