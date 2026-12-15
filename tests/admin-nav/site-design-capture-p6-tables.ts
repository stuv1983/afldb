// tests | Playwright P6 page readers Classic reducer and probes
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { BrowserContext, Page } from '@playwright/test';

import { clean, closest, findAll, findFirst, hasClass, parseHtml, textOf, type HNode } from '../site-design-parity/html';
import type { P6RouteId } from '../site-design-parity/model';
import { P6_SPEC, type P6Col, type P6Spec } from '../site-design-parity/p6-spec';
import type { ClassicP4, DesignP4, StatCell } from './site-design-capture-p4-tables';

/**
 * ISSUE-388 P6 (plan PLAN-issue388-p6-execution.md sections 1, 5 (E3, E5, E6, E9, E10), 6; parity table PLAN-issue388-p6-parity.md): the readers and
 * probes behind the P6 capture passes. Nothing here registers a test. The Classic side is the rendered DOM (`page.content()`) reduced through
 * `P6_SPEC`, the SAME declarative spec the vitest parity harness (`tests/site-design-parity/p6-classic.ts`) uses, so the live comparison and the
 * vitest parity cannot disagree about which table is which or how a row is keyed. `p6-classic.ts` cannot be imported here (it reaches
 * `@/lib/format` through `p3-classic.ts`), so its extractor is mirrored below with the same kinds: `n` (a statistic that is never null), `nr` (a
 * statistic that is not recorded iff its cell carries `.not-recorded`), `t` (text compared whole; `absent` when it is a dash) and `s` (signed text).
 * The design side is read by `readDesignP4` of the P4 tables module (the hook contract is the same) plus `readDesignColumns` for omitted columns.
 */

export const P6_PAGE_IDS: readonly string[] = Object.keys(P6_SPEC);
/** The page ids of the AFLW instances (their `data-ds-page` value; the shell's AFLW nav swap applies to every `/aflw` path). */
export const isAflwPath = (path: string): boolean => path.split('?')[0].split('#')[0] === '/aflw' || path.startsWith('/aflw/') || path.startsWith('/aflw?');

export type P6Route = {
  name: string; path: string; audience: string; expect: number; widths?: number[]; logging?: boolean;
  /** Added to the capture JSON for group p6 only (routes.cjs `capture`). */
  pageId?: string | null; absentPageId?: string; states?: string[]; noCapture?: boolean;
};

export type P6Kinds = { absent: Record<string, string>; signed: Record<string, string>; columns: Record<string, string[]>; seasonLabels: string[] };
/** What the Classic pass stores under `p6.routes[<path>]` of the Classic not-recorded file. */
export type ClassicP6 = ClassicP4 & { p6: P6Kinds; tokens: string[]; mainText: string };
/** What the Classic pass stores for a not-found instance and for the E10 staff pages. */
export type ClassicNotFound = { status: number; h1: string; actions: Array<{ text: string; href: string | null }>; emptyText: string };
export type StyleRead = Record<string, string>;
export type ClassicP6File = {
  at: string;
  routes: Record<string, ClassicP6>;
  notFound: Record<string, ClassicNotFound>;
  e10: Record<string, { light: StyleRead; dark: StyleRead }>;
};

// --- Classic ----------------------------------------------------------------------------------------------------------------------

export const P6_MENS_TOKENS = ['Brownlow', 'Coleman', 'Draft', 'VFL', 'Hall of Fame', 'Rising Star'] as const;
export const mensTokensIn = (text: string): string[] => P6_MENS_TOKENS.filter((t) => text.includes(t));
const squash = (text: string): string => text.replace(/\s+/g, '');
const norm = (text: string): string => clean(text).replace(/[↑↓↕]/g, '').trim();
const cellsOf = (tr: HNode): HNode[] => tr.children.filter((c): c is HNode => typeof c !== 'string' && (c.tag === 'td' || c.tag === 'th'));
const headersOf = (table: HNode): string[] => {
  const head = findFirst(table, (n) => n.tag === 'thead');
  const tr = head && findFirst(head, (n) => n.tag === 'tr');
  return tr ? cellsOf(tr).map((c) => norm(textOf(c))) : [];
};
const bodyRows = (table: HNode): HNode[] => findAll(table, (n) => n.tag === 'tr' && closest(n, (p) => p.tag === 'tbody') !== null);
function panelOf(node: HNode): string {
  const details = closest(node, (p) => p.tag === 'details' && hasClass(p, 'table-details'));
  const title = details && findFirst(details, (n) => n.tag === 'summary');
  const heading = title && findFirst(title, (n) => /^h[2-4]$/.test(n.tag));
  return heading ? clean(textOf(heading)) : '';
}
const hrefsIn = (node: HNode): string[] => [...new Set(
  [node, ...findAll(node, (n) => n.tag === 'a')].filter((n) => n.tag === 'a' && n.attrs.href !== undefined).map((n) => n.attrs.href),
)].sort();
const marked = (cell: HNode): boolean => hasClass(cell, 'not-recorded') || findFirst(cell, (n) => hasClass(n, 'not-recorded')) !== undefined;
export const isAbsentText = (text: string, declared: readonly string[] = []): boolean => /^[—–\s]*$/.test(text) || declared.includes(text);
export const isSignedText = (text: string): boolean => /^-\d/.test(text);

/** Classic notes a design must show verbatim: `.notice`, parts of `.empty`, captions, `p.section-note|lede|tagline|muted`, `p.subtitle` segments. */
function notesOf(root: HNode): string[] {
  const out: string[] = [];
  const wanted = (n: HNode): boolean => hasClass(n, 'notice') || hasClass(n, 'empty') || n.tag === 'caption'
    || (n.tag === 'p' && (hasClass(n, 'section-note') || hasClass(n, 'lede') || hasClass(n, 'tagline') || hasClass(n, 'muted') || hasClass(n, 'subtitle')));
  for (const node of findAll(root, wanted)) {
    if (hasClass(node, 'empty')) for (const part of findAll(node, (n) => /^(h[2-4]|p)$/.test(n.tag))) out.push(clean(textOf(part)));
    else if (node.tag === 'p' && hasClass(node, 'subtitle')) out.push(...clean(textOf(node)).split(' · ').map((part) => part.trim()).filter(Boolean));
    else out.push(clean(textOf(node)));
  }
  return [...new Set(out)];
}

const NO_ID = new Set(['input', 'select', 'textarea', 'label', 'button', 'form', 'option']);

/** The Classic render of a P6 page, reduced by the declarative spec (a `ClassicP4` plus the P6 kinds). `mainText` and `tokens` are set by the caller. */
export function reduceClassicP6(html: string, pageId: string): ClassicP6 {
  const root = parseHtml(html);
  const spec: P6Spec = P6_SPEC[pageId as P6RouteId] ?? { tables: [] };
  const out: ClassicP6 = {
    rows: 0, cells: [], brownlow: {}, texts: {}, contains: [], links: {}, segments: {}, order: {}, positional: [], notices: notesOf(root), ids: [],
    h1: findAll(root, (n) => n.tag === 'h1').map((h) => clean(textOf(h))), aflDbRound: false,
    p6: { absent: {}, signed: {}, columns: {}, seasonLabels: [] }, tokens: [], mainText: '',
  };
  const addRow = (table: string, row: string, node: HNode | HNode[]): void => {
    (out.order[table] ??= []).push(row);
    out.rows += 1;
    out.links[`${table}|${row}`] = [...new Set((Array.isArray(node) ? node : [node]).flatMap(hrefsIn))].sort();
  };
  const addCell = (table: string, row: string, def: P6Col, cell: HNode): void => {
    const key = `${table}|${row}|${def.col}`;
    const text = clean(def.read ? def.read(cell) : textOf(cell));
    if (def.kind === 'n') out.cells.push({ table, row, col: def.col, kind: text === '0' ? 'zero' : 'value' });
    else if (def.kind === 'nr') out.cells.push({ table, row, col: def.col, kind: marked(cell) ? 'null' : text === '0' ? 'zero' : 'value' });
    else {
      out.texts[key] = text;
      if (isAbsentText(text, def.absentTexts)) out.p6.absent[key] = text;
      if (isSignedText(text)) out.p6.signed[key] = text;
      if (def.col === 'season' && text !== '') out.p6.seasonLabels.push(text);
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
    out.p6.columns[tableId] = [...printed];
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
      if (group.segments) out.segments[`${group.id}|${row}`] = group.segments(node).map(squash);
    });
  }
  for (const list of spec.lists ?? []) {
    for (const scope of findAll(root, (n) => n.tag === 'section' && hasClass(n, 'section') && clean(textOf(findFirst(n, (h) => h.tag === 'h2') ?? n)) === list.heading)) {
      for (const li of findAll(scope, (n) => n.tag === 'li')) {
        const link = findFirst(li, (n) => n.tag === 'a');
        const row = link?.attrs.href ?? '';
        addRow(list.id, row, li);
        out.texts[`${list.id}|${row}|title`] = link ? clean(textOf(link)) : '';
      }
    }
  }
  if (pageId === 'aflw-season') for (const h1 of out.h1) out.p6.seasonLabels.push(h1.replace(/ AFLW season$/, ''));
  out.p6.seasonLabels = [...new Set(out.p6.seasonLabels)];
  const main = findFirst(root, (n) => n.tag === 'main' && n.attrs.id === 'main');
  out.ids = main ? findAll(main, (n) => n.attrs.id !== undefined && !NO_ID.has(n.tag) && /^[A-Za-z][A-Za-z0-9-]*$/.test(n.attrs.id)).map((n) => n.attrs.id) : [];
  return out;
}

// --- Design -----------------------------------------------------------------------------------------------------------------------

/** `data-ds-table` to the `data-ds-col` values its cells carry (so an omitted column is provable). */
export async function readDesignColumns(page: Page): Promise<Record<string, string[]>> {
  return page.evaluate(() => {
    const out: Record<string, string[]> = {};
    for (const el of Array.from(document.querySelectorAll('[data-ds-col]'))) {
      const table = el.closest('[data-ds-table]')?.getAttribute('data-ds-table');
      if (table === null || table === undefined) continue;
      const col = el.getAttribute('data-ds-col') ?? '';
      (out[table] ??= []);
      if (!out[table].includes(col)) out[table].push(col);
    }
    return out;
  });
}

export const P6_KEYS = ['absent', 'signed', 'columns', 'seasonLabels', 'tokens', 'nrCounts'] as const;
export type P6Key = (typeof P6_KEYS)[number];

/** The P6 kinds beyond `compareP4`: absent keeps Classic's text without `data-not-recorded`; signed keeps its minus; columns omitted equal; season labels; men's tokens. */
export function compareP6(classic: ClassicP6, design: DesignP4, columns: Record<string, string[]>, designMainText: string): Record<P6Key, string[]> {
  const problems = Object.fromEntries(P6_KEYS.map((k) => [k, [] as string[]])) as Record<P6Key, string[]>;
  const dCell = new Map<string, DesignP4['cells'][number]>();
  for (const c of design.cells) if (c.visible && c.table !== '' && !dCell.has(`${c.table}|${c.row}|${c.col}`)) dCell.set(`${c.table}|${c.row}|${c.col}`, c);
  for (const [key, text] of Object.entries(classic.p6.absent)) {
    const got = dCell.get(key);
    if (!got) problems.absent.push(`${key}: Classic "${text}", no visible design cell`);
    else {
      if (squash(got.text) !== squash(text)) problems.absent.push(`${key}: Classic "${text}", design "${got.text}"`);
      if (got.notRecorded) problems.absent.push(`${key}: an absent cell carries data-not-recorded`);
    }
  }
  for (const [key, text] of Object.entries(classic.p6.signed)) {
    const got = dCell.get(key);
    if (!got || squash(got.text) !== squash(text) || !isSignedText(squash(got.text))) problems.signed.push(`${key}: Classic "${text}", design "${got?.text ?? 'no cell'}" (the minus is kept)`);
  }
  for (const [table, cols] of Object.entries(classic.p6.columns)) {
    const got = columns[table] ?? [];
    if (got.length === 0) { problems.columns.push(`${table}: no hooked design cells`); continue; }
    for (const c of cols) if (!got.includes(c)) problems.columns.push(`${table}|${c}: printed by Classic, absent in the design`);
    for (const c of got) if (!cols.includes(c)) problems.columns.push(`${table}|${c}: omitted by Classic, present in the design`);
  }
  const text = squash(design.pageText);
  for (const label of classic.p6.seasonLabels) if (!text.includes(squash(label))) problems.seasonLabels.push(`season label "${label}" is not in the design`);
  for (const token of mensTokensIn(designMainText)) if (!classic.tokens.includes(token)) problems.tokens.push(`men's competition token "${token}" in an AFLW page (Classic: ${classic.tokens.join(', ') || 'none'})`);
  const classicNr = classic.cells.filter((c: StatCell) => c.kind === 'null').length;
  const designNr = design.cells.filter((c) => c.visible && c.kind === 'stat' && c.notRecorded).length;
  if (classicNr !== designNr) problems.nrCounts.push(`not-recorded cells: Classic ${classicNr}, design ${designNr} (visible statistic cells carrying data-not-recorded)`);
  return problems;
}

// --- in-page probes (self-contained: Playwright serialises them) -------------------------------------------------------------------

export type ClipHit = { el: string; text: string; why: string };
/** E3 clipped text: the vr-probe element list; own clipping, ellipsis, a value wider than its field, and clipping by an overflow:hidden|clip ancestor. */
export const clipRead = (): ClipHit[] => {
  const hits: ClipHit[] = [];
  const name = (el: Element): string => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/)[0]}` : ''}`;
  const canvas = document.createElement('canvas').getContext('2d');
  for (const el of Array.from(document.querySelectorAll('h1,h2,h3,caption,figcaption,label,button,a,summary,th,legend,select,input'))) {
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 1 || rect.height <= 1) continue;
    const input = el as HTMLInputElement;
    if (el.tagName === 'INPUT' && ['hidden', 'checkbox', 'radio', 'submit', 'button'].includes(input.type)) continue;
    const text = (el.tagName === 'INPUT' || el.tagName === 'SELECT' ? (el.tagName === 'SELECT' ? (el as HTMLSelectElement).selectedOptions[0]?.text ?? '' : input.value) : el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
    const clips = cs.overflowX === 'hidden' || cs.overflowX === 'clip';
    if (el.tagName === 'INPUT') {
      if (input.value !== '' && el.scrollWidth > el.clientWidth + 1) hits.push({ el: name(el), text, why: `value wider than the field (${el.scrollWidth} > ${el.clientWidth})` });
    } else if (el.tagName === 'SELECT') {
      if (canvas && text !== '') {
        canvas.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const room = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 18;
        if (canvas.measureText(text).width > room + 1) hits.push({ el: name(el), text, why: `selected option wider than the field (${Math.round(canvas.measureText(text).width)} > ${Math.round(room)})` });
      }
    } else if ((clips || cs.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1) {
      hits.push({ el: name(el), text, why: `${cs.textOverflow === 'ellipsis' ? 'ellipsis truncation' : 'overflow clipped'} (${el.scrollWidth} > ${el.clientWidth})` });
    }
    for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      const pcs = getComputedStyle(p);
      const clipX = pcs.overflowX === 'hidden' || pcs.overflowX === 'clip';
      const clipY = pcs.overflowY === 'hidden' || pcs.overflowY === 'clip';
      if (!clipX && !clipY) continue;
      const pr = p.getBoundingClientRect();
      if (pr.width <= 1 || pr.height <= 1) continue;
      if ((clipX && (rect.right > pr.right + 1 || rect.left < pr.left - 1)) || (clipY && (rect.bottom > pr.bottom + 2 || rect.top < pr.top - 2))) {
        hits.push({ el: name(el), text, why: `clipped by ancestor ${name(p)}` });
        break;
      }
    }
  }
  return hits;
};

export type NavEntry = { href: string; visible: boolean };
/** Every shell nav link (the design hook `a[data-ds-nav-item]`; the first nav's links of a design that has none), with its visibility. */
export const navRead = (): NavEntry[] => {
  const hooked = Array.from(document.querySelectorAll('a[data-ds-nav-item]'));
  const links = hooked.length > 0 ? hooked : Array.from(document.querySelectorAll('header a[href], nav a[href]')).filter((a) => !a.closest('main#main') && !a.closest('footer'));
  return links.map((a) => ({ href: a.getAttribute('href') ?? '', visible: a.getClientRects().length > 0 && getComputedStyle(a).visibility !== 'hidden' }));
};
export const AFLW_NAV_HREFS = ['/aflw/players', '/aflw/clubs', '/aflw/seasons', '/aflw/venues'];
export const AFL_ONLY_NAV_HREFS = ['/players', '/clubs', '/seasons', '/venues', '/records', '/coaches', '/awards', '/draft'];

/** Computed-style read of the E10 staff pages (compared with Classic's read of the same page). */
export const styleRead = (): StyleRead => {
  const pick = (selector: string, props: string[]): StyleRead => {
    const el = document.querySelector(selector);
    const cs = el ? getComputedStyle(el) : null;
    return Object.fromEntries(props.map((p) => [`${selector}|${p}`, cs ? cs.getPropertyValue(p) : 'absent']));
  };
  return {
    ...pick('body', ['background-color', 'color', 'font-family', 'font-size']),
    ...pick('h1', ['font-size', 'font-family', 'color']),
    ...pick('a', ['color', 'text-decoration-line']),
    ...pick('button', ['background-color', 'color', 'border-top-left-radius']),
    ...pick('input', ['background-color', 'color', 'border-top-color']),
  };
};

/**
 * In the page: the first body row's identity cell against its scroll region (self-contained: Playwright serialises it).
 * The identity cell is the row header (`th[scope=row]`) where the row has one, else the first cell (F-S4v-r1-01: the
 * Stats Desk team sheets lead with the unpinned jumper and pin the player row header behind it).
 */
export const identityRead = (el: Element) => {
  const row = el.querySelector('tbody tr') as HTMLTableRowElement | null;
  const cell = row ? (Array.from(row.cells).find((c) => c.tagName === 'TH' && c.getAttribute('scope') === 'row') ?? row.cells[0] ?? null) : null;
  if (!row || !cell) return { found: false as const };
  window.scrollTo({ top: Math.max(0, window.scrollY + row.getBoundingClientRect().top - window.innerHeight / 2), behavior: 'instant' });
  const box = el.getBoundingClientRect();
  const left = box.left + el.clientLeft;
  const right = left + el.clientWidth;
  const r = cell.getBoundingClientRect();
  // S4a: the pinned group may be several cells wide (a rank and a name): its painted edge is the right edge of the last sticky cell of the row
  let edge: Element = cell;
  for (const c of Array.from(row.cells).slice(cell.cellIndex)) { if (getComputedStyle(c).position === 'sticky') edge = c; else break; }
  const hit = document.elementFromPoint((Math.max(r.left, left) + Math.min(r.right, right)) / 2, r.top + Math.min(r.height / 2, 12));
  return {
    found: true as const, wholly: r.left >= left - 0.5 && r.right <= right + 0.5, hitInside: hit !== null && cell.contains(hit),
    sticky: getComputedStyle(cell).position === 'sticky', pinRight: r.right, edgeRight: edge.getBoundingClientRect().right, top: r.top, left: r.left, regionLeft: left, regionRight: right, text: (cell.textContent ?? '').trim().slice(0, 40),
  };
};
export const regionGeom = (el: Element) => ({
  table: (el.closest('[data-ds-table]') ?? el.querySelector('[data-ds-table]'))?.getAttribute('data-ds-table') ?? '',
  scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, position: getComputedStyle(el).position,
});


// --- pixels -----------------------------------------------------------------------------------------------------------------------

const lin = (v: number): number => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
export const luminance = (rgb: number[]): number => 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
export const contrastRatio = (a: number[], b: number[]): number => {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};
/** Decodes a PNG in a separate about:blank page (never the page under test) and reads the RGB at each point (image pixels). */
export async function readPixels(ctx: BrowserContext, png: Buffer, points: Array<[number, number]>): Promise<number[][]> {
  const page = await ctx.newPage();
  try {
    await page.goto('about:blank');
    return await page.evaluate(async ([b64, pts]) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const g = c.getContext('2d', { willReadFrequently: true })!;
      g.drawImage(img, 0, 0);
      return (pts as Array<[number, number]>).map(([x, y]) => Array.from(g.getImageData(Math.max(0, Math.min(c.width - 1, x)), Math.max(0, Math.min(c.height - 1, y)), 1, 1).data.slice(0, 3)));
    }, [png.toString('base64'), points] as const);
  } finally {
    await page.close();
  }
}
