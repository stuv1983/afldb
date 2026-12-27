import type { Metadata } from 'next';
import Link from 'next/link';

import { DebutantConfirmForm, type DebutantChoice } from '@/app/admin/player-links/afl-api/DebutantConfirmForm';
import { readDebutantQueue, type DebutantQueueRow } from '@/db/queries/afl-api-debutants';
import { formatPlayerSummary } from '@/db/queries/player-match-candidates';
import { requireCapability } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'AFL API providers', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const nameOf = (row: DebutantQueueRow) => [row.givenName, row.surname].filter(Boolean).join(' ') || row.providerId;

/**
 * AFLDB-ISSUE-235 §7.3, extended by AFLDB-ISSUE-332: the `afl_api` players no settle can place.
 *
 * ISSUE-332 replaces D9/D12's "no bulk, no name-based suggestion" for one case only: a provider that
 * meets every condition of `afl-api-debutant-rule.ts`, where a name alone is never enough and a person
 * still ticks each row. Everything else keeps its own page and its own decision.
 */
export default async function AflApiPlayerLinksPage() {
  await requireCapability('data.playerLinks');
  const queue = await readDebutantQueue();

  const choices = queue.rows.flatMap((row): DebutantChoice[] => {
    const { outcome } = row;
    if (outcome.group === 'review') return [];
    const shared = {
      providerId: row.providerId, fingerprint: row.fingerprint, name: nameOf(row), club: row.clubNames.join(', '),
      jumper: row.jumperNumbers.join(', '), because: outcome.because.join('; '),
    };
    if (outcome.group === 'link') {
      const player = queue.players.get(outcome.playerId);
      const summary = formatPlayerSummary(player);
      return [{
        ...shared, group: 'link', targetId: outcome.playerId,
        target: `${player?.displayName ?? `player ${outcome.playerId}`}${summary ? ` (${summary})` : ''}`,
        targetHref: player ? `/players/${player.slug}-${player.playerId}` : null,
      }];
    }
    const selection = queue.selections.get(outcome.draftPickId)!;
    return [{
      ...shared, group: 'register', targetId: outcome.draftPickId,
      target: `${selection.name}, ${selection.draftYear} ${selection.draftType}`, targetHref: null,
    }];
  });
  const review = queue.rows.flatMap((row) => (row.outcome.group === 'review' ? [{ row, outcome: row.outcome }] : []));

  return (
    <>
      <div className="page-header">
        <h1>AFL API providers</h1>
        <p className="subtitle">
          <Link href="/admin/player-links">← Player links</Link>
        </p>
      </div>

      <section className="section">
        <p className="section-note">
          The nightly AFL API run stops when it meets a player it cannot place, and keeps that player
          here. Link everyone below and the next scheduled run settles the night. Nothing is linked
          until you confirm it.
        </p>
      </section>

      <section className="section">
        <h2>Ready to confirm ({choices.length})</h2>
        <p className="section-note">
          Each has one possible match, and something besides the name ties that match to the club.
          Check the evidence, then tick the ones you agree with.
        </p>
        {choices.some((choice) => choice.group === 'register') && (
          <p className="section-note">
            &ldquo;Registered from&rdquo; adds a new player, who is public at once. Revoking the link later does not
            remove that player. A link can be revoked only until a settle has used it.
          </p>
        )}
        {choices.length === 0 && <p>No players are ready to confirm together.</p>}
        <DebutantConfirmForm choices={choices} />
      </section>

      <section className="section">
        <h2>Needs individual review ({review.length})</h2>
        {review.length === 0 ? <p>None.</p> : (
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Players needing individual review">
            <table>
              <thead>
                <tr>
                  <th scope="col">AFL API player</th>
                  <th scope="col">Why</th>
                  <th scope="col">Possible players</th>
                </tr>
              </thead>
              <tbody>
                {review.map(({ row, outcome }) => (
                  <tr key={row.providerId}>
                    <td style={{ whiteSpace: 'normal' }}>
                      <Link href={`/admin/player-links/afl-api/${row.providerId}`}>{nameOf(row)}</Link>
                      {row.jumperNumbers.length > 0 && ` (#${row.jumperNumbers.join(', ')})`}
                      <div className="muted">{row.clubNames.join(', ')}</div>
                    </td>
                    <td style={{ whiteSpace: 'normal' }}>{outcome.reasons.join(' ')}</td>
                    <td style={{ whiteSpace: 'normal' }}>
                      {outcome.possiblePlayerIds.length === 0 ? 'None found' : outcome.possiblePlayerIds.map((id) => {
                        const player = queue.players.get(id);
                        return (
                          <div key={id}>{player?.displayName ?? `Player ${id}`} {player && `(${formatPlayerSummary(player) || 'no games'})`}</div>
                        );
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {review.length > 0 && (
          <p className="section-note">
            If the player is not registered yet, <Link href="/admin/data-editor">add them in the data editor</Link>,
            then return here.
          </p>
        )}
      </section>

      {queue.awaitingSettle.length > 0 && (
        <section className="section">
          <h2>Linked, waiting for the next settle ({queue.awaitingSettle.length})</h2>
          <ul>
            {queue.awaitingSettle.map((provider) => (
              <li key={provider.providerId}>
                <Link href={`/admin/player-links/afl-api/${provider.providerId}`}>{provider.providerId}</Link>
                {provider.state === 'L-I' ? ' (linked by the importer)' : ' (a wrong link can still be revoked there)'}
              </li>
            ))}
          </ul>
        </section>
      )}

      {queue.anomalous.length > 0 && (
        <section className="section">
          <h2>Anomalous ({queue.anomalous.length})</h2>
          <ul>
            {queue.anomalous.map((provider) => (
              <li key={provider.providerId}>
                <Link href={`/admin/player-links/afl-api/${provider.providerId}`}>{provider.providerId}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
