// tests | Pure comparison of Gridley G-c findings against the accepted ISSUE-373 residual
/**
 * AFLDB-ISSUE-412 round 2 (S7, plan R2-005/R2-006). The Gridley corpus acceptance test N7 used to assert that the RAW
 * strict-parity list is empty, which fails by construction while the 118 owner-approved findings (ISSUE-373 accepted
 * residual: 78 approved deferrals + 40 approved brother disagreements, over 113 distinct cells) exist. N7 now asserts that
 * the strict finding set EQUALS that tracked list, so a new finding, a vanished finding, a finding for a different Gridley
 * player or a duplicate each fail.
 *
 * Pure and DB-free apart from reading the tracked CSV. The CSV is only ever read here, never written or regenerated, and
 * its LF-blob sha256 is pinned (CRLF is normalised before hashing so a Windows checkout cannot fail it spuriously).
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const ACCEPTED_RESIDUAL_CSV = 'docs/v2/evidence/backlog-20261121/issue373-gc-investigation/failing-cells-118.csv';
export const ACCEPTED_RESIDUAL_SHA256 = 'ab7c94ab02601df85c17f0a801dd8ab1db7163767fde6e78912387b1c8c39bb1';
export const ACCEPTED_RESIDUAL_FINDINGS = 118;
export const ACCEPTED_RESIDUAL_CELLS = 113;
const HEADER = 'board,cell,row,col,category,blocking_criterion,other_criterion,gridley_player_lacking,approved_by';

/** The part of a corpus finding the key reads (a structural subset of the test's CellFinding). */
export type ResidualFinding = {
  board: number; cell: string; row: string; col: string; category: string; rowAxis: string; colAxis: string;
  siblingEvidence?: { gridleyPlayerId: number };
};

export type AcceptedResidual = { keys: string[]; findings: number; distinctCells: number; sha256: string };

/** `[board, cell, row, col, category, blockingCriterion, gridleyPlayer]`; the player is `gNNNN` for a disagreement, else ''. */
const makeKey = (board: number, cell: string, row: string, col: string, category: string, blocking: string, player: string): string =>
  JSON.stringify([board, cell, row, col, category, blocking, player]);

/** Identity of one strict finding. A disagreement without its player evidence gets the player `g?`, which matches nothing accepted. */
export function residualFindingKey(f: ResidualFinding): string {
  let blocking = '';
  if (f.category === 'unsupported') {
    blocking = [[f.row, f.rowAxis], [f.col, f.colAxis]].filter(([, axis]) => axis === 'unsupported').map(([id]) => id).join('|');
  } else if (f.category === 'criterion disagreement') {
    blocking = [[f.row, f.rowAxis], [f.col, f.colAxis]].filter(([, axis]) => axis.startsWith('has_brother(')).map(([id]) => id).join('|');
  }
  const player = f.category === 'criterion disagreement'
    ? (f.siblingEvidence ? `g${f.siblingEvidence.gridleyPlayerId}` : 'g?') : '';
  return makeKey(f.board, f.cell, f.row, f.col, f.category, blocking, player);
}

/** Minimal RFC 4180 reader: quoted fields may hold commas. */
function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (quoted) throw new Error('accepted-residual CSV: unterminated quoted field');
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row); }
  return rows;
}

/**
 * Parse the tracked CSV text (LF or CRLF) into accepted keys. Throws unless the sha256 of the LF-normalised text equals the
 * pinned value, the header is the expected one, every row is well formed, and the list is exactly 118 distinct findings over
 * 113 distinct cells.
 */
export function parseAcceptedResidual(text: string, expectedSha256: string = ACCEPTED_RESIDUAL_SHA256): AcceptedResidual {
  const lf = text.replace(/\r\n/g, '\n');
  const sha256 = createHash('sha256').update(lf).digest('hex');
  if (sha256 !== expectedSha256) {
    throw new Error(`Gridley accepted residual list is stale or altered: sha256 ${sha256} != pinned ${expectedSha256}; a changed list needs its own owner decision (AFLDB-ISSUE-373)`);
  }
  const rows = parseCsvRows(lf);
  if (rows.shift()?.join(',') !== HEADER) throw new Error('accepted-residual CSV: unexpected header');
  const keys: string[] = [];
  const cells = new Set<string>();
  for (const r of rows) {
    if (r.length !== 9) throw new Error(`accepted-residual CSV: row has ${r.length} fields: ${r.join(',')}`);
    const [board, cell, row, col, category, blocking, , lacking] = r;
    if (!/^\d+$/.test(board)) throw new Error(`accepted-residual CSV: bad board '${board}'`);
    const m = /\(g(\d+)\)\s*$/.exec(lacking);
    if (category === 'criterion disagreement' && !m) throw new Error(`accepted-residual CSV: a disagreement without a Gridley player on ${board}:${cell}`);
    if (category !== 'criterion disagreement' && lacking !== '') throw new Error(`accepted-residual CSV: unexpected player on ${board}:${cell}`);
    keys.push(makeKey(Number(board), cell, row, col, category, blocking, m ? `g${m[1]}` : ''));
    cells.add(`${board}:${cell}`);
  }
  if (new Set(keys).size !== keys.length) throw new Error('accepted-residual CSV: duplicate finding keys');
  if (keys.length !== ACCEPTED_RESIDUAL_FINDINGS || cells.size !== ACCEPTED_RESIDUAL_CELLS) {
    throw new Error(`accepted-residual CSV: ${keys.length} findings over ${cells.size} cells, expected ${ACCEPTED_RESIDUAL_FINDINGS} over ${ACCEPTED_RESIDUAL_CELLS}`);
  }
  return { keys, findings: keys.length, distinctCells: cells.size, sha256 };
}

/** Read (never write) the tracked list. */
export function loadAcceptedResidual(root: string = join(__dirname, '..')): AcceptedResidual {
  return parseAcceptedResidual(readFileSync(join(root, ACCEPTED_RESIDUAL_CSV), 'utf8'));
}

/** Readable form of a key for failure output. */
export function describeResidualKey(key: string): string {
  const [board, cell, row, col, category, blocking, player] = JSON.parse(key) as [number, string, string, string, string, string, string];
  return `#${board} ${cell} [${category}] ${row} x ${col} :: blocking=${blocking || '-'} player=${player || '-'}`;
}

export type ResidualComparison = {
  /** Strict findings seen (a duplicate counts again). */
  findings: number;
  /** Distinct `board:cell` among them. */
  distinctCells: number;
  /** Findings present beyond what is accepted (new, or a duplicate of an accepted one). */
  added: string[];
  /** Accepted findings that no longer occur. */
  removed: string[];
  passed: boolean;
};

/**
 * Multiset comparison of the strict finding set with the accepted list. Passes only if nothing is added or removed AND the
 * counts are 118 findings over 113 cells, so a duplicate can never collapse into a set.
 */
export function compareAcceptedResidual(findings: readonly ResidualFinding[], accepted: AcceptedResidual): ResidualComparison {
  const want = new Map<string, number>();
  for (const k of accepted.keys) want.set(k, (want.get(k) ?? 0) + 1);
  const have = new Map<string, number>();
  for (const f of findings) { const k = residualFindingKey(f); have.set(k, (have.get(k) ?? 0) + 1); }
  const added: string[] = [];
  const removed: string[] = [];
  for (const [k, n] of have) for (let i = want.get(k) ?? 0; i < n; i++) added.push(describeResidualKey(k));
  for (const [k, n] of want) for (let i = have.get(k) ?? 0; i < n; i++) removed.push(describeResidualKey(k));
  const distinctCells = new Set(findings.map((f) => `${f.board}:${f.cell}`)).size;
  return {
    findings: findings.length, distinctCells, added: added.sort(), removed: removed.sort(),
    passed: added.length === 0 && removed.length === 0
      && findings.length === ACCEPTED_RESIDUAL_FINDINGS && distinctCells === ACCEPTED_RESIDUAL_CELLS,
  };
}
