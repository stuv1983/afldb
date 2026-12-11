// components | footy-record HonourTeam presentation: the selections of one honour team
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { HonourTeamDesignProps } from '@/components/site-design/pages/types-p4';
import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import { isLinked, playerPath, shouldShowUnmatched } from '@/lib/format';

import { FrBlank, FrFold } from './fr-p3-parts';
import { FrLedger, FrP4Masthead, type FrLedgerColumn } from './fr-p4-parts';

type Member = HonourTeamDesignProps['members'][number];

/** Position and role columns exist only where at least one member has one, exactly as Classic's table does. */
function columnsFor(members: Member[]): FrLedgerColumn<Member>[] {
  const columns: FrLedgerColumn<Member>[] = [];
  if (members.some((m) => m.position)) {
    columns.push({ key: 'position', label: 'Position', kind: 'text', render: (m) => m.position ?? <FrBlank /> });
  }
  columns.push(
    {
      key: 'player',
      label: 'Player',
      kind: 'text',
      render: (m) => (
        <>
          {m.playerId && isLinked(m.linkStatus) ? (
            <Link href={playerPath(m.playerSlug!, m.playerId)}>{m.playerName}</Link>
          ) : (
            <span title="No VFL/AFL record in AFLDB">{m.playerName}</span>
          )}
          {shouldShowUnmatched({ linkStatus: m.linkStatus, clubName: m.clubNameRaw }) && (
            <UnmatchedPlayer targetTable="honour_team_members" targetId={m.id} />
          )}
        </>
      ),
    },
    { key: 'club', label: 'Club', kind: 'text', render: (m) => m.clubNameRaw ?? <FrBlank /> },
  );
  if (members.some((m) => m.role)) {
    columns.push({ key: 'role', label: 'Role', kind: 'text', render: (m) => m.role ?? <FrBlank /> });
  }
  return columns;
}

/**
 * `/honour-teams/[slug]` in Footy Record (AFLDB-ISSUE-388 P4): the team as one ruled table in the query's order (the
 * team's own sort order, not a reader sort). A member AFLDB cannot identify is the source's spelling in plain text with
 * no link, and the sentence that says how many is Classic's. The table holds text only, so it carries no `n/r` key.
 */
export function FootyRecordHonourTeam({ teamName, members, unlinked, breadcrumbs }: HonourTeamDesignProps) {
  return (
    <div className="ds-page ds-fr-record-board" data-ds-page="honour-team">
      <Breadcrumbs items={breadcrumbs} />

      <FrP4Masthead kicker="Team of the century" title={teamName}>
        <p className="ds-fr-lede">{members.length} selected.</p>
      </FrP4Masthead>

      {unlinked > 0 && (
        <p className="ds-fr-notice">
          {unlinked} of these selections name a player with no VFL/AFL record in AFLDB — several of these teams were chosen
          across leagues. Those names are listed as the source spelled them, without a link.
        </p>
      )}

      <div className="ds-fr-section">
        <FrFold title="Selections">
          <FrLedger
            id="selections"
            columns={columnsFor(members)}
            rows={members}
            rowKey={(m) => m.id}
            ariaLabel={`${teamName}: selections`}
          />
        </FrFold>
      </div>
    </div>
  );
}
