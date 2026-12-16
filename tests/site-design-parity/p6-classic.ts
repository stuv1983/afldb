// tests | Spec driven Classic extractor for the twelve P6 routes
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { clean, findAll, findFirst, hasClass, textOf, type HNode } from './html';
import type { Extraction, Fixture, P6RouteId } from './model';
import { anchorsOf, bodyRows, cellsOf, headersOf, panelOf, robotsOf } from './p3-classic';
import { hrefsIn, squash } from './p4-classic';
import { P6_SPEC, type P6Col, type P6Spec } from './p6-spec';

/** A statistic cell is `not-recorded` only when Classic wraps it in `.not-recorded` (the glyph alone is the same as an absent dash). */
const marked = (cell: HNode): boolean => hasClass(cell, 'not-recorded') || findFirst(cell, (n) => hasClass(n, 'not-recorded')) !== undefined;

/** `absent`: a dash, `––`, a dash range ("— – —"), nothing, or a sentence the column declares. */
export const isAbsentText = (text: string, declared: readonly string[] = []): boolean => /^[—–\s]*$/.test(text) || declared.includes(text);
/** `signed`: a figure with its minus kept. */
export const isSignedText = (text: string): boolean => /^-\d/.test(text);

/**
 * Classic notes a design must show verbatim: `.notice`, the parts of `.empty`, table captions, `p.section-note`, `p.lede`,
 * `p.tagline`, a `p.muted` empty line, and the `p.subtitle` segments (split on " · "). Counts in `summary` notes are derived
 * labels, not notes, and are not part of this inventory.
 */
function notesOf(root: HNode): string[] {
  const out: string[] = [];
  const wanted = (n: HNode): boolean => hasClass(n, 'notice') || hasClass(n, 'empty') || n.tag === 'caption'
    || (n.tag === 'p' && (hasClass(n, 'section-note') || hasClass(n, 'lede') || hasClass(n, 'tagline') || hasClass(n, 'muted') || hasClass(n, 'subtitle')));
  for (const node of findAll(root, wanted)) {
    if (hasClass(node, 'empty')) {
      for (const part of findAll(node, (n) => /^(h[2-4]|p)$/.test(n.tag))) out.push(clean(textOf(part)));
    } else if (node.tag === 'p' && hasClass(node, 'subtitle')) {
      out.push(...clean(textOf(node)).split(' · ').map((part) => part.trim()).filter(Boolean));
    } else {
      out.push(clean(textOf(node)));
    }
  }
  return out;
}

/** The Classic render of a P6 route, reduced by the declarative spec (`documentation/plans/PLAN-issue388-p6-parity.md`). */
export function extractClassicP6(root: HNode, fixture: Fixture, base: Pick<Extraction, 'h1' | 'jsonLd' | 'headings'>): Extraction {
  const spec: P6Spec = P6_SPEC[fixture.route as P6RouteId] ?? { tables: [] };
  const out: Extraction = {
    ...base, cells: [], brownlow: {}, brownlowMarked: [], pageIds: [], shellTrail: [], order: {}, anchors: anchorsOf(root),
    notices: notesOf(root), textLists: {}, robots: robotsOf(root),
    p4: { texts: {}, contains: [], textMarked: [], links: {}, segments: {} },
    p6: { absent: {}, signed: {}, columns: {}, seasonLabels: [] },
  };
  const read = out.p4!;
  const p6 = out.p6!;
  const addRow = (table: string, row: string, node: HNode | HNode[]): void => {
    (out.order[`|${table}`] ??= []).push(row);
    read.links[`${table}|${row}`] = [...new Set((Array.isArray(node) ? node : [node]).flatMap(hrefsIn))].sort();
  };
  const addCell = (table: string, row: string, def: P6Col, cell: HNode): void => {
    const key = `${table}|${row}|${def.col}`;
    const text = clean(def.read ? def.read(cell) : textOf(cell));
    if (def.kind === 'n') {
      out.cells.push({ table, row, col: def.col, kind: text === '0' ? 'zero' : 'value', variant: '' });
    } else if (def.kind === 'nr') {
      out.cells.push({ table, row, col: def.col, kind: marked(cell) ? 'null' : text === '0' ? 'zero' : 'value', variant: '' });
    } else {
      read.texts[key] = text;
      if (isAbsentText(text, def.absentTexts)) p6.absent[key] = text;
      if (isSignedText(text)) p6.signed[key] = text;
      if (def.col === 'season' && text !== '') p6.seasonLabels.push(text);
    }
  };
  const defsOf = (value: P6Col | P6Col[] | undefined): P6Col[] => (value === undefined ? [] : Array.isArray(value) ? value : [value]);

  for (const table of findAll(root, (n) => n.tag === 'table')) {
    const headers = headersOf(table);
    const matched = spec.tables.find((candidate) => candidate.match(headers, panelOf(table)));
    if (!matched) continue;
    const tableId = matched.idOf ? matched.idOf(table) : matched.id;
    const printed = new Set<string>();
    headers.forEach((header, c) => defsOf(matched.cols(c, header)).forEach((def) => printed.add(def.col)));
    // A header-only Classic table (no body row, e.g. a player with no seasons) has no cell a design could hook, so it sets
    // no column expectation (ISSUE-388 P6 F-FR-01, orchestrator ruling 15 Dec 2026); every table with a row still does.
    if (bodyRows(table).length > 0) p6.columns[tableId] = [...printed];
    bodyRows(table).forEach((tr, i) => {
      const cells = cellsOf(tr);
      const row = matched.key ? matched.key(cells) : String(i + 1);
      addRow(tableId, row, tr);
      headers.forEach((header, c) => {
        if (!cells[c]) return;
        for (const def of defsOf(matched.cols(c, header))) addCell(tableId, row, def, cells[c]);
      });
    });
  }

  for (const strip of spec.strips ?? []) {
    const boxes = strip.find ? [strip.find(root)].filter((b): b is HNode => b !== undefined) : findAll(root, (n) => hasClass(n, 'stat-strip'));
    for (const box of boxes) {
      let found = false;
      findAll(box, (n) => hasClass(n, 'stat')).forEach((item, i) => {
        const label = clean(textOf(findFirst(item, (n) => hasClass(n, 'label')) ?? item));
        const value = findFirst(item, (n) => hasClass(n, 'value'));
        if (!value) return;
        if (strip.values) {
          const def = strip.values[i];
          if (!def) return;
          found = true;
          addCell(strip.id, strip.row, def, value);
          const labelCol = strip.labelCols?.[i];
          if (labelCol) addCell(strip.id, strip.row, { col: labelCol, kind: 't' }, findFirst(item, (n) => hasClass(n, 'label')) ?? item);
          return;
        }
        const def = strip.labels?.[label];
        if (!def) return;
        found = true;
        addCell(strip.id, strip.row, def, value);
      });
      if (found) addRow(strip.id, strip.row, box);
    }
  }

  for (const group of spec.rows ?? []) {
    group.find(root).forEach((node, i) => {
      const row = group.key(node, i);
      addRow(group.id, row, node);
      for (const [col, def] of Object.entries(group.cols ?? {})) addCell(group.id, row, { ...def, col }, node);
      if (group.segments) read.segments[`${group.id}|${row}`] = group.segments(node).map(squash);
    });
  }

  for (const list of spec.lists ?? []) {
    for (const scope of findAll(root, (n) => n.tag === 'section' && hasClass(n, 'section')
      && clean(textOf(findFirst(n, (h) => h.tag === 'h2') ?? n)) === list.heading)) {
      for (const li of findAll(scope, (n) => n.tag === 'li')) {
        const link = findFirst(li, (n) => n.tag === 'a');
        const row = link?.attrs.href ?? '';
        addRow(list.id, row, li);
        read.texts[`${list.id}|${row}|title`] = link ? clean(textOf(link)) : '';
      }
    }
  }

  // A season page names its season in the h1 (`<label> AFLW season`); every other label is a `season` column text.
  if (fixture.route === 'aflw-season') for (const h1 of base.h1) p6.seasonLabels.push(h1.replace(/ AFLW season$/, ''));
  p6.seasonLabels = [...new Set(p6.seasonLabels)];
  return out;
}
