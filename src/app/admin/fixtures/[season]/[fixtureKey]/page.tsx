import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ClubsPanel } from '@/app/admin/fixtures/ClubsPanel';
import {
  CONFIRMATION_LABELS, FIXTURE_STATUS_LABELS, PLAYED_REASON_TEXT, PLAYED_STATE_LABELS, participantText,
  roundHeading,
} from '@/app/admin/fixtures/labels';
import { LifecyclePanel } from '@/app/admin/fixtures/LifecyclePanel';
import { NotesPanel } from '@/app/admin/fixtures/NotesPanel';
import { ReplacedFixtureVoidPanel } from '@/app/admin/fixtures/ReplacedFixtureVoidPanel';
import { ReschedulePanel } from '@/app/admin/fixtures/ReschedulePanel';
import { RoundPanel } from '@/app/admin/fixtures/RoundPanel';
import { VenuePanel } from '@/app/admin/fixtures/VenuePanel';
import {
  eligibleFixtureClubs, hasUnresolvedParticipant, isPlayedState, isProviderManaged, isVoidableReplacedFixture, readFixture,
  type SeasonFixtureRow,
} from '@/db/queries/admin-fixtures';
import { listVenues } from '@/db/queries/venues';
import { hasCapability } from '@/lib/auth/capabilities';
import { requireCapability } from '@/lib/auth/session';
import { formatDate, matchPath } from '@/lib/format';

export const dynamic = 'force-dynamic';

function fixtureSides(fixture: SeasonFixtureRow) {
  return {
    home: participantText({ clubName: fixture.homeClubName, placeholder: fixture.homePlaceholder }),
    away: participantText({ clubName: fixture.awayClubName, placeholder: fixture.awayPlaceholder }),
  };
}

export async function generateMetadata(
  { params }: { params: Promise<{ season: string; fixtureKey: string }> },
): Promise<Metadata> {
  await requireCapability('data.fixtures.read');
  const { fixtureKey } = await params;
  const fixture = await readFixture(fixtureKey);
  const sides = fixture ? fixtureSides(fixture) : null;
  return {
    title: sides ? `${sides.home.text} v ${sides.away.text}` : 'Fixture',
    robots: { index: false, follow: false },
  };
}

/**
 * `/admin/fixtures/[season]/[fixtureKey]` — the fixture detail/edit surface
 * (AFLDB-ISSUE-162 §28). Identity, provenance and the played resolution
 * render read-only above the mutation panels; Admin sees every fact with no
 * editing controls, Super Admin sees the panel set §15 admits for this
 * fixture's current state, and none the backend forbids.
 *
 * A played fixture (§18) shows only Notes: hiding the other panels is a
 * convenience, not the boundary — every action still asserts
 * `data.fixtures.edit` and the backend still refuses `played_locked` on its
 * own account (§15's `isFixtureEditAllowed`).
 */
export default async function FixtureDetailPage(
  { params }: { params: Promise<{ season: string; fixtureKey: string }> },
) {
  const admin = await requireCapability('data.fixtures.read');
  const { season: seasonParam, fixtureKey } = await params;
  const season = Number(seasonParam);
  if (!Number.isInteger(season)) notFound();

  const fixture = await readFixture(fixtureKey);
  if (!fixture || fixture.season !== season) notFound();

  const canEdit = hasCapability(admin, 'data.fixtures.edit');
  const played = isPlayedState(fixture.playedState);
  // A void row is terminal and accepts `fixture_notes` and nothing else
  // (§16, §37.8 item 8), exactly as a played one does. `isFixtureEditAllowed()`
  // refuses every other field group for it, so rendering the schedule, venue,
  // round and club panels there would offer four controls that can only ever
  // fail. Hiding them is a convenience, never the boundary: the backend gate
  // is unchanged and still refuses a forged request against any of them.
  const providerManaged = isProviderManaged(fixture);
  // A provider-managed row (D-229-6) is read-only here: every edit on it is refused by the backend, so no panel is
  // offered for it. Hiding is a convenience; the backend refusal (`provider_owned`) is the boundary.
  const schedulable = !played && fixture.status !== 'void' && !providerManaged;
  const { home, away } = fixtureSides(fixture);
  const unresolved = hasUnresolvedParticipant(fixture);

  // Fetched unconditionally: both reads are cheap, and keeping one code path
  // avoids a ternary that would otherwise need to unify two differently-typed
  // branches. Unused (never rendered) when the viewer cannot edit.
  const [clubs, venues] = await Promise.all([eligibleFixtureClubs(season), listVenues()]);

  return (
    <>
      <div className="page-header">
        <p className="eyebrow"><Link href={`/admin/fixtures/${season}`}>← {season} fixtures</Link></p>
        <h1>{home.text} v {away.text}</h1>
        <p className="subtitle">
          {season} · {roundHeading(fixture)} · {FIXTURE_STATUS_LABELS[fixture.status]}
          {' · '}<span className={fixture.confirmation === 'unconfirmed' ? 'badge badge-warn' : 'badge'} data-confirmation={fixture.confirmation}>
            {CONFIRMATION_LABELS[fixture.confirmation]}
          </span>
          {' · '}<Link href={`/admin/audit/entity/fixtures/${fixture.id}`}>Audit trail</Link>
        </p>
      </div>

      <section className="section">
        <h2>Schedule &amp; identity</h2>
        <div className="table-wrap">
          <table>
            <tbody>
              <tr>
                <th scope="row">Home</th>
                <td data-participant={home.tbc ? 'tbc' : 'club'}>{home.text}</td>
                <th scope="row">Away</th>
                <td data-participant={away.tbc ? 'tbc' : 'club'}>{away.text}</td>
              </tr>
              <tr>
                <th scope="row">Date</th>
                <td>{fixture.matchDate ? formatDate(fixture.matchDate) : 'TBC'}</td>
                <th scope="row">Local start time</th>
                <td>{fixture.matchTime ?? 'TBC'}</td>
              </tr>
              <tr>
                <th scope="row">Venue</th>
                <td>
                  {fixture.venueId !== null
                    ? fixture.venueRaw
                    : fixture.venueRaw !== null
                      ? <>{fixture.venueRaw} <span className="badge">Unmapped</span></>
                      : 'TBC'}
                </td>
                <th scope="row">Status</th>
                <td>
                  {FIXTURE_STATUS_LABELS[fixture.status]}
                  {fixture.statusReason && <span className="muted"> — {fixture.statusReason}</span>}
                </td>
              </tr>
              <tr>
                <th scope="row">Played</th>
                <td colSpan={3}>
                  <span className={
                    fixture.playedState === 'ambiguous' ? 'badge badge-danger'
                      : fixture.playedState === 'played_home_away_differs' || fixture.playedState === 'unresolved' ? 'badge badge-warn' : undefined
                  }>
                    {PLAYED_STATE_LABELS[fixture.playedState]}
                  </span>
                  {played && fixture.playedMatchId !== null && (
                    <> · <a href={matchPath(fixture.playedMatchId)}>View the match →</a></>
                  )}
                  {fixture.playedState === 'played_home_away_differs' && (
                    <p className="muted" style={{ fontSize: '0.85rem', margin: '0.3rem 0 0' }}>
                      The played match has home and away the other way round from this fixture.
                    </p>
                  )}
                  {fixture.playedReason && fixture.playedReason !== 'several_candidates' && (
                    <p className="notice" role="alert" data-testid="played-reason" style={{ margin: '0.3rem 0 0' }}>
                      {PLAYED_REASON_TEXT[fixture.playedReason]} AFLDB has deliberately linked nothing.
                      {fixture.relatedMatch && (
                        <> Compare <a href={matchPath(fixture.relatedMatch.id)}>match {fixture.relatedMatch.id}</a> (round{' '}
                          {fixture.relatedMatch.roundCode}, {fixture.relatedMatch.providerMatchId
                            ? `provider match ${fixture.relatedMatch.providerMatchId}` : 'no provider match id'}).</>
                      )}
                    </p>
                  )}
                  {fixture.playedState === 'ambiguous' && (fixture.playedReason ?? 'several_candidates') === 'several_candidates' && (
                    <p className="notice" role="alert" style={{ margin: '0.3rem 0 0' }}>
                      More than one played match could be this fixture, so AFLDB has deliberately
                      linked nothing. Correct the round or the clubs on one of the candidate
                      matches, then reload this page.
                    </p>
                  )}
                  {fixture.scheduleDiffersFromResult && (
                    <p className="notice" role="alert" style={{ margin: '0.3rem 0 0' }}>
                      The played match disagrees with this fixture on its date, time or venue. The
                      result is authoritative for what happened; this fixture records what was
                      scheduled.
                    </p>
                  )}
                </td>
              </tr>
              <tr>
                <th scope="row">Created</th>
                <td>{formatDate(fixture.createdAt)}</td>
                <th scope="row">Updated</th>
                <td>{formatDate(fixture.updatedAt)}</td>
              </tr>
              {fixture.providerMatchId && (
                <tr>
                  <th scope="row">Provider match</th>
                  <td colSpan={3} style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{fixture.providerMatchId}</td>
                </tr>
              )}
              <tr>
                <th scope="row">Fixture key</th>
                <td colSpan={3} style={{ whiteSpace: 'normal', wordBreak: 'break-all', fontFamily: 'monospace', fontSize: '0.8rem' }}>{fixture.fixtureKey}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {fixture.confirmation === 'unconfirmed' && (
        <section className="section">
          <p className="notice" role="note" data-testid="unconfirmed-note">
            The provider has not confirmed this fixture. It is a scheduled fixture, not a result: its date and
            kick-off time{unresolved ? ', and at least one participant,' : ''} stay TBC until the provider confirms them.
          </p>
        </section>
      )}
      {providerManaged && fixture.status === 'void' && (
        <section className="section">
          <p className="muted" data-testid="provider-void-note">
            An administrator voided this provider fixture. It is not shown on public pages. The fixture settle keeps it
            void, and it cannot be reinstated here.
          </p>
        </section>
      )}
      {canEdit && isVoidableReplacedFixture(fixture) && fixture.providerMatchId && fixture.relatedMatch?.providerMatchId && (
        <ReplacedFixtureVoidPanel
          fixtureKey={fixture.fixtureKey}
          expectedUpdatedAt={fixture.updatedAt}
          fixtureName={`${home.text} v ${away.text}, ${roundHeading(fixture)}, ${season}`}
          providerMatchId={fixture.providerMatchId}
          replacedBy={fixture.relatedMatch.providerMatchId}
        />
      )}
      {providerManaged && fixture.status !== 'void' && (
        <section className="section">
          <p className="muted" data-testid="provider-managed-note">
            This fixture is managed by the fixture importer ({fixture.sourceKey ?? 'unknown source'}) and is read-only
            here. It is updated by the next fixture settle once the provider confirms it.
            {unresolved && (
              <> A manual fixture cannot be added in this round while a participant is still to be confirmed.</>
            )}
          </p>
        </section>
      )}

      {canEdit && schedulable && (
        <ReschedulePanel fixtureKey={fixture.fixtureKey} matchDate={fixture.matchDate} matchTime={fixture.matchTime} expectedUpdatedAt={fixture.updatedAt} />
      )}
      {canEdit && schedulable && (
        <VenuePanel fixtureKey={fixture.fixtureKey} venueId={fixture.venueId} venueRaw={fixture.venueRaw} venues={venues.map((v) => ({ id: v.id, canonicalName: v.canonicalName }))} expectedUpdatedAt={fixture.updatedAt} />
      )}
      {canEdit && schedulable && (
        <RoundPanel fixtureKey={fixture.fixtureKey} roundType={fixture.roundType} roundNumber={fixture.roundNumber} expectedUpdatedAt={fixture.updatedAt} />
      )}
      {canEdit && schedulable && fixture.homeClubId !== null && fixture.awayClubId !== null
        && fixture.homeClubName !== null && fixture.awayClubName !== null && (
        <ClubsPanel
          fixtureKey={fixture.fixtureKey}
          homeClubId={fixture.homeClubId}
          homeClubName={fixture.homeClubName}
          awayClubId={fixture.awayClubId}
          awayClubName={fixture.awayClubName}
          clubs={clubs.map((c) => ({ id: c.id, name: c.name }))}
          expectedUpdatedAt={fixture.updatedAt}
        />
      )}

      {canEdit && !providerManaged && (
        <NotesPanel fixtureKey={fixture.fixtureKey} notes={fixture.notes} expectedUpdatedAt={fixture.updatedAt} />
      )}
      {(!canEdit || providerManaged) && fixture.notes && (
        <section className="section">
          <h2>Notes</h2>
          <p>{fixture.notes}</p>
        </section>
      )}

      {/* A played fixture still offers Reinstate when it is cancelled (AFLDB-ISSUE-289,
          D-289-1): its game was played after it was cancelled. Cancel and Void stay hidden
          for it, and the backend still refuses every other group as `played_locked`. */}
      {canEdit && !providerManaged && (!played || fixture.status === 'cancelled') && (
        <LifecyclePanel fixtureKey={fixture.fixtureKey} status={fixture.status} expectedUpdatedAt={fixture.updatedAt} played={played} />
      )}
      {/* An editor is told this by LifecyclePanel's own terminal branch; this
          is the same fact for a read-only Admin, who never sees that panel. */}
      {!canEdit && !providerManaged && !played && fixture.status === 'void' && (
        <section className="section">
          <p className="muted">
            This fixture was voided as a data-entry error. It is kept so its audit trail and
            durable record stay resolvable, but it is not maintained — only its notes may still be
            changed.
          </p>
        </section>
      )}
      {played && (
        <section className="section">
          <p className="muted">
            This fixture has been played. The result is authoritative for what happened, so only
            its notes may be changed here — correcting a played match&rsquo;s own identity, round,
            date or clubs is match administration, not fixture administration.
            {fixture.status === 'cancelled' && (
              <> A cancelled fixture whose game was played can still be reinstated above.</>
            )}
          </p>
        </section>
      )}
    </>
  );
}
