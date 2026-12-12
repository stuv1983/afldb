// tests | Spec driven Classic extractor for the fourteen P4 routes
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { clean, findAll, findFirst, hasClass, textOf, type HNode } from './html';
import type { Extraction, Fixture, P4RouteId } from './model';
import { anchorsOf, bodyRows, cellsOf, headersOf, kindOf, panelOf, robotsOf } from './p3-classic';
import { NORMALISE, P4_SPEC, type ColDef, type P4Spec } from './p4-spec';

/** The `href` of every link under `node` (and `node` itself when it is a link), unique and sorted. */
export const hrefsIn = (node: HNode): string[] => [...new Set(
  [node, ...findAll(node, (n) => n.tag === 'a')].filter((n) => n.tag === 'a' && n.attrs.href !== undefined).map((n) => n.attrs.href),
)].sort();

const emptyRead = () => ({ texts: {}, contains: [], textMarked: [], links: {}, segments: {} });
/** Whitespace-free text, so JSX spacing never fails a comparison. */
export const squash = (text: string): string => text.replace(/\s+/g, '');

/** Classic notice texts: `.notice`, `.empty` parts, `.section-note` (never the "dash" note, which a design rewords), subtitle segments. */
function noticesOf(root: HNode, spec: P4Spec): string[] {
  const out: string[] = [];
  for (const node of findAll(root, (n) => hasClass(n, 'notice') || hasClass(n, 'empty') || (n.tag === 'p' && hasClass(n, 'section-note')))) {
    if (hasClass(node, 'empty')) {
      for (const part of findAll(node, (n) => /^(h[2-4]|p)$/.test(n.tag))) out.push(clean(textOf(part)));
    } else if (!/\bdash\b/i.test(textOf(node))) {
      out.push(clean(textOf(node)));
    }
  }
  if (spec.subtitle) {
    for (const node of findAll(root, (n) => n.tag === 'p' && hasClass(n, 'subtitle'))) {
      out.push(...clean(textOf(node)).split(' · ').map((part) => part.trim()).filter(Boolean));
    }
  }
  return out;
}

/** The Classic render of a P4 route, reduced by the declarative spec (`documentation/plans/PLAN-issue388-p4-parity.md`). */
export function extractClassicP4(
  root: HNode,
  fixture: Fixture,
  base: Pick<Extraction, 'h1' | 'jsonLd' | 'headings'>,
  /** P5 reads its own spec through the same reader. */
  specOverride?: P4Spec,
): Extraction {
  const spec = specOverride ?? P4_SPEC[fixture.route as P4RouteId];
  const opts = { valueKind: fixture.p4?.valueKind ?? 'stat' };
  const out: Extraction = {
    ...base, cells: [], brownlow: {}, brownlowMarked: [], pageIds: [], shellTrail: [], order: {}, anchors: anchorsOf(root),
    notices: noticesOf(root, spec), textLists: {}, robots: robotsOf(root), p4: emptyRead(),
  };
  const read = out.p4!;
  const addRow = (table: string, row: string, node: HNode | HNode[]): void => {
    (out.order[`|${table}`] ??= []).push(row);
    read.links[`${table}|${row}`] = [...new Set((Array.isArray(node) ? node : [node]).flatMap(hrefsIn))].sort();
  };
  const addCell = (table: string, row: string, def: ColDef, cell: HNode): void => {
    const key = `${table}|${row}|${def.col}`;
    const text = def.read ? def.read(cell) : clean(textOf(cell));
    if (def.kind === 'stat') out.cells.push({ table, row, col: def.col, kind: kindOf(text), variant: '' });
    else if (def.kind === 'brownlow') out.brownlow[key] = text;
    else {
      read.texts[key] = NORMALISE[`${table}.${def.col}`]?.(text) ?? text;
      if (def.contains) read.contains.push(key);
    }
  };

  for (const table of findAll(root, (n) => n.tag === 'table')) {
    const headers = headersOf(table);
    const spec4 = spec.tables.find((t) => t.match(headers, panelOf(table)));
    if (!spec4) continue;
    const tableId = spec4.idOf ? spec4.idOf(table) : spec4.id;
    const rows = bodyRows(table);
    const ids = fixture.p4?.rowIds?.[tableId];
    if (!spec4.key && ids?.length !== rows.length) {
      throw new Error(`fixture ${fixture.route}/${fixture.key}: table "${tableId}" needs p4.rowIds of length ${rows.length}, has ${ids?.length}`);
    }
    rows.forEach((tr, i) => {
      const cells = cellsOf(tr);
      const row = spec4.key ? spec4.key(cells) : ids![i];
      addRow(tableId, row, tr);
      headers.forEach((header, c) => {
        const defs = spec4.rowCols ? spec4.rowCols(row, c, header, opts) : spec4.cols(c, header, opts);
        if (!defs || !cells[c]) return;
        for (const def of Array.isArray(defs) ? defs : [defs]) addCell(tableId, row, def, cells[c]);
      });
    });
  }

  for (const strip of spec.strips ?? []) {
    for (const box of findAll(root, (n) => hasClass(n, 'stat-strip'))) {
      let found = false;
      for (const item of findAll(box, (n) => hasClass(n, 'stat'))) {
        const label = clean(textOf(findFirst(item, (n) => hasClass(n, 'label')) ?? item));
        const value = findFirst(item, (n) => hasClass(n, 'value'));
        const col = strip.labels[label];
        if (!col || !value) continue;
        found = true;
        out.cells.push({ table: strip.id, row: strip.row, col, kind: kindOf(textOf(value)), variant: '' });
      }
      if (found) addRow(strip.id, strip.row, box);
    }
  }

  for (const tile of spec.tiles ?? []) {
    for (const item of findAll(root, (n) => hasClass(n, 'stat'))) {
      const label = clean(textOf(findFirst(item, (n) => hasClass(n, 'label')) ?? item));
      const row = tile.labels[label];
      if (!row) continue;
      addRow(tile.id, row, item);
      read.texts[`${tile.id}|${row}|season`] = clean(textOf(findFirst(item, (n) => hasClass(n, 'value')) ?? item));
      const note = findFirst(item, (n) => hasClass(n, 'note'));
      const noteText = note ? clean(textOf(note)) : '';
      if (noteText.includes(' · ')) read.texts[`${tile.id}|${row}|round`] = noteText.slice(noteText.indexOf(' · ') + 3);
    }
  }

  for (const card of spec.cards ?? []) {
    const scopes = card.heading === null ? [root] : findAll(root, (n) => n.tag === 'section' && hasClass(n, 'section')
      && clean(textOf(findFirst(n, (h) => h.tag === 'h2') ?? n)) === card.heading);
    for (const scope of scopes) {
      for (const link of findAll(scope, (n) => n.tag === 'a' && hasClass(n, 'card'))) {
        const href = (link.attrs.href ?? '').replace(/[?#].*$/, '');
        const row = href.startsWith(card.prefix) ? href.slice(card.prefix.length) : href.replace(/^\//, '');
        addRow(card.id, row, link);
        const title = findFirst(link, (n) => n.tag === 'h3');
        const meta = findFirst(link, (n) => hasClass(n, 'meta'));
        read.segments[`${card.id}|${row}`] = [
          ...(title ? [clean(textOf(title))] : []),
          ...(meta ? clean(textOf(meta)).split(' · ').map((s) => s.trim()).filter(Boolean) : []),
        ];
      }
    }
  }

  for (const list of spec.lists ?? []) {
    for (const scope of findAll(root, (n) => n.tag === 'section' && hasClass(n, 'section')
      && clean(textOf(findFirst(n, (h) => h.tag === 'h2') ?? n)) === list.heading)) {
      for (const li of findAll(scope, (n) => n.tag === 'li')) {
        const link = findFirst(li, (n) => n.tag === 'a');
        const row = (link?.attrs.href ?? '').replace(/#.*$/, '');
        addRow(list.id, row, li);
        read.texts[`${list.id}|${row}|title`] = link ? clean(textOf(link)) : '';
        const muted = findFirst(li, (n) => n.tag === 'span' && hasClass(n, 'muted'));
        read.texts[`${list.id}|${row}|detail`] = muted ? clean(textOf(muted)).replace(/^—\s*/, '') : '';
      }
    }
  }

  for (const group of spec.groups ?? []) {
    const node = group.find(root);
    if (!node) continue;
    addRow(group.id, group.row, node);
    read.segments[`${group.id}|${group.row}`] = group.whole ? [clean(textOf(node))]
      : node.children.map((c) => (typeof c === 'string' ? clean(c) : clean(textOf(c)))).filter(Boolean);
  }
  return out;
}
