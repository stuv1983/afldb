// tests | Playwright P5 page readers kit loader and Classic reducer
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { createRequire } from 'node:module';
import { join } from 'node:path';

import type { Browser, BrowserContext, ElementHandle, Page } from '@playwright/test';

import { clean, closest, findAll, findFirst, hasClass, parseHtml, textOf, type HNode } from '../site-design-parity/html';
import { NORMALISE, type ColDef, type P4Spec, type ReadOpts } from '../site-design-parity/p4-spec';
import { P5_SPEC } from '../site-design-parity/p5-spec';
import type { ClassicP4, StatCell } from './site-design-capture-p4-tables';

/**
 * ISSUE-388 P5 (plan P5 sections 6, 8 E3 and E5-E9, 10; amendments 15.2-15.8 and 15.11): the readers and helpers behind the
 * capture spec's P5 passes. Nothing here registers a test.
 *
 * Kit: the P5 host kit (`issues/closed/AFLDB-ISSUE-388-evidence/p5/tools`, copied to the host and named by AFLDB_KIT_DIR) owns the
 * telemetry layer (`lib-telemetry.cjs`: run-tag header, paced and ledgered logging loads, beacon sink, cluster abort list), the
 * `/search` state judge (`search-states.cjs`) and the in-page overflow probe (`probe-overflow.cjs`). They are CommonJS files outside
 * the repository tree, so they are loaded at run time (never at import, so `--list` needs no kit), through `createRequire`.
 *
 * Classic: `reduceClassicP5` mirrors `extractClassicP4` of the vitest parity harness (`tests/site-design-parity/p4-classic.ts`) read
 * through `P5_SPEC`, adding the three P5 spec features (`idOf`, `rowCols`, `lists`). `p4-classic.ts` cannot be imported here (it reaches
 * `@/lib/format` through `p3-classic.ts`; the path alias does not resolve under Playwright), so its small extractor is mirrored.
 * The design side is read by `readDesignP4` and compared by `compareP4` of the P4 tables module (the hook contract is the same).
 */

// --- kit loader -----------------------------------------------------------------------------------------------------------------

export type KitReport = {
  cls: string; port: string; build: string | null; tool: string | null; passId: string | null; planned: number;
  refused: Array<{ at: string; url: string; why?: string }>; aborts: Array<{ at: string; url: string }>; blocked: string[];
  beacons: number; logging: number; autocomplete: number;
};
export type KitTarget = {
  cls: string; base: string; port: string; dir: string;
  newContext: (browser: Browser, options?: NonNullable<Parameters<Browser['newContext']>[0]>) => Promise<BrowserContext>;
  report: () => KitReport;
};
export type StateExp = { kind: string; q?: string; headline?: string; refine?: boolean; intentText?: string; headlinePrefix?: string };
export type StateResult = { ok: boolean; kind?: string; problems: string[] };
export type OverflowRead = {
  scrollWidth: number; innerWidth: number; bodyScrollWidth: number; escapeCount: number; contentOverflowCount: number;
  top: unknown[]; contentTop: unknown[];
};
export type Kit = {
  RUN_TAG: string;
  RUN_TAG_HEADER: string;
  makeTarget: (o: Record<string, unknown>) => KitTarget;
  betaCookie: (env: Record<string, string>, ttlSec?: number) => string;
  needsState: (route: { path: string; expect?: number }) => boolean;
  assertDom: (page: Page, exp: StateExp | undefined, opt?: { status?: number; strict?: boolean }) => Promise<StateResult>;
  probeInPage: () => OverflowRead;
  overflows: (m: OverflowRead) => boolean;
};

let loaded: Kit | undefined;

/** The three kit modules the P5 passes use (AFLDB_KIT_DIR is exported by `run.sh`). Throws a plain message when the kit is absent. */
export function loadKit(): Kit {
  if (loaded) return loaded;
  const dir = process.env.AFLDB_KIT_DIR;
  if (!dir) throw new Error('AFLDB_KIT_DIR is not set: the P5 passes load lib-telemetry.cjs, search-states.cjs and probe-overflow.cjs from the host kit (run.sh exports it)');
  const req = createRequire(join(dir, 'kit-loader.cjs'));
  const tel = req('./lib-telemetry.cjs') as Pick<Kit, 'RUN_TAG' | 'RUN_TAG_HEADER' | 'makeTarget' | 'betaCookie'>;
  const states = req('./search-states.cjs') as Pick<Kit, 'needsState' | 'assertDom'>;
  const probe = req('./probe-overflow.cjs') as Pick<Kit, 'probeInPage' | 'overflows'>;
  loaded = { ...tel, ...states, ...probe };
  return loaded;
}

// --- paths ------------------------------------------------------------------------------------------------------------------------

export type P5Id = keyof typeof P5_SPEC;
export type P5Route = { name: string; path: string; audience: string; expect: number; widths?: number[]; logging?: boolean; state?: StateExp };

const pathOnly = (path: string): string => path.split('#')[0].split('?')[0].replace(/\/+$/, '') || '/';

/** The `data-ds-page` id a design presentation of this path carries (also the id a 404 must NOT carry), or null (`/advanced-search` redirects). */
export function p5PathId(path: string): P5Id | null {
  const p = pathOnly(path);
  if (p === '/search') return 'search';
  if (p === '/search/qualifying-matches') return 'search-qualifying-matches';
  if (p === '/match-search') return 'match-search';
  if (p === '/players') return 'players-index';
  if (p === '/players/compare') return 'players-compare';
  if (/^\/matches\/[^/]+$/.test(p)) return 'match';
  if (/^\/venues\/[^/]+\/matches$/.test(p)) return 'venue-matches';
  if (p === '/grid-solver') return 'grid-solver';
  return null;
}

/** True for a `/search` URL the SearchBox answers with an autocomplete request on load (trimmed `q` of 2 or more characters; MIN_QUERY_LENGTH). */
export function suggestsOnLoad(path: string): boolean {
  const u = new URL(path, 'http://loopback.invalid');
  return pathOnly(u.pathname) === '/search' && (u.searchParams.get('q') ?? '').trim().length >= 2;
}

export const isSearchPath = (path: string): boolean => pathOnly(path) === '/search';
export const locationPath = (loc: string | null): string | null => {
  if (!loc) return null;
  try {
    const u = new URL(loc, 'http://loopback.invalid');
    return `${u.pathname}${u.search}`;
  } catch {
    return loc;
  }
};

export function firstDiff(got: string, want: string): string {
  let i = 0;
  while (i < got.length && i < want.length && got[i] === want[i]) i += 1;
  return `first difference at ${i} of ${got.length}/${want.length}: design "${got.slice(Math.max(0, i - 30), i + 60)}" Classic "${want.slice(Math.max(0, i - 30), i + 60)}"`;
}

// --- Classic ------------------------------------------------------------------------------------------------------------------------

/** What the Classic pass stores under the top-level `p5` key of the Classic not-recorded file (the P2, P3 and P4 keys are kept). */
export type GateRead = { anon: { status: number; location: string | null }; beta: { status: number; location: string | null }; navEntry: number };
export type ClassicP5 = {
  at: string;
  /** Classic reads by path (tables, cells, links, notices, ids, h1). */
  routes: Record<string, ClassicP4>;
  /** The normalised NL answer section by path (`/search` instances in an NL answer or unanswerable state). */
  nl: Record<string, string>;
  gate: GateRead | null;
};

const NR_DASH = '—'; // src/lib/format.ts NOT_RECORDED (the path alias does not resolve under Playwright)
const squash = (text: string): string => text.replace(/\s+/g, '');
const norm = (text: string): string => clean(text).replace(/[↑↓↕]/g, '').trim();
const cellsOf = (tr: HNode): HNode[] => tr.children.filter((c): c is HNode => typeof c !== 'string' && (c.tag === 'td' || c.tag === 'th'));
const kindOf = (text: string): StatCell['kind'] => {
  const t = clean(text);
  return t === NR_DASH ? 'null' : t === '0' ? 'zero' : 'value';
};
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
  return [...new Set(out)];
}

/** The Classic render of a P5 route (its DOM serialised by `page.content()`), reduced by `P5_SPEC`; the shape is `ClassicP4`, so `compareP4` applies. */
export function reduceClassicP5(html: string, route: P5Id): ClassicP4 {
  const root = parseHtml(html);
  const spec: P4Spec = P5_SPEC[route];
  const opts: ReadOpts = { valueKind: 'stat' };
  const main = findFirst(root, (n) => n.attrs.id === 'main') ?? root;
  const out: ClassicP4 = {
    rows: 0, cells: [], brownlow: {}, texts: {}, contains: [], links: {}, segments: {}, order: {}, positional: [],
    notices: noticesOf(root, spec),
    ids: [...new Set(findAll(main, (n) => typeof n.attrs.id === 'string' && /^[A-Za-z][A-Za-z0-9-]*$/.test(n.attrs.id)).map((n) => n.attrs.id))],
    h1: findAll(root, (n) => n.tag === 'h1').map((n) => clean(textOf(n))),
    aflDbRound: squash(textOf(main, { skipHidden: true })).includes('AFLDBRound'),
  };
  const addRow = (table: string, row: string, node: HNode | HNode[]): void => {
    (out.order[table] ??= []).push(row);
    out.links[`${table}|${row}`] = [...new Set((Array.isArray(node) ? node : [node]).flatMap(hrefsIn))].sort();
  };
  const addCell = (table: string, row: string, def: ColDef, cell: HNode): void => {
    const key = `${table}|${row}|${def.col}`;
    const text = def.read ? def.read(cell) : clean(textOf(cell));
    if (def.kind === 'stat') out.cells.push({ table, row, col: def.col, kind: kindOf(text) });
    else if (def.kind === 'brownlow') out.brownlow[key] = text;
    else {
      out.texts[key] = NORMALISE[`${table}.${def.col}`]?.(text) ?? text;
      if (def.contains) out.contains.push(key);
    }
  };

  for (const table of findAll(root, (n) => n.tag === 'table')) {
    const headers = headersOf(table);
    const found = spec.tables.find((t) => t.match(headers, panelOf(table)));
    if (!found) continue;
    const tableId = found.idOf ? found.idOf(table) : found.id;
    if (!found.key && !out.positional.includes(tableId)) out.positional.push(tableId);
    bodyRows(table).forEach((tr, i) => {
      const cells = cellsOf(tr);
      const row = found.key ? found.key(cells) : `#${i}`;
      addRow(tableId, row, tr);
      out.rows += 1;
      headers.forEach((header, c) => {
        const defs = found.rowCols ? found.rowCols(row, c, header, opts) : found.cols(c, header, opts);
        if (!defs || !cells[c]) return;
        for (const def of Array.isArray(defs) ? defs : [defs]) addCell(tableId, row, def, cells[c]);
      });
    });
  }

  for (const strip of spec.strips ?? []) {
    for (const box of findAll(root, (n) => hasClass(n, 'stat-strip'))) {
      let any = false;
      for (const item of findAll(box, (n) => hasClass(n, 'stat'))) {
        const label = clean(textOf(findFirst(item, (n) => hasClass(n, 'label')) ?? item));
        const value = findFirst(item, (n) => hasClass(n, 'value'));
        const col = strip.labels[label];
        if (!col || !value) continue;
        any = true;
        out.cells.push({ table: strip.id, row: strip.row, col, kind: kindOf(textOf(value)) });
      }
      if (any) addRow(strip.id, strip.row, box);
    }
  }

  for (const list of spec.lists ?? []) {
    for (const scope of findAll(root, (n) => n.tag === 'section' && hasClass(n, 'section')
      && clean(textOf(findFirst(n, (h) => h.tag === 'h2') ?? n)) === list.heading)) {
      for (const li of findAll(scope, (n) => n.tag === 'li')) {
        const link = findFirst(li, (n) => n.tag === 'a');
        const row = (link?.attrs.href ?? '').replace(/#.*$/, '');
        addRow(list.id, row, li);
        out.texts[`${list.id}|${row}|title`] = link ? clean(textOf(link)) : '';
        const muted = findFirst(li, (n) => n.tag === 'span' && hasClass(n, 'muted'));
        out.texts[`${list.id}|${row}|detail`] = muted ? clean(textOf(muted)).replace(/^—\s*/, '') : '';
      }
    }
  }

  for (const group of spec.groups ?? []) {
    const node = group.find(root);
    if (!node) continue;
    addRow(group.id, group.row, node);
    out.segments[`${group.id}|${group.row}`] = group.whole ? [clean(textOf(node))]
      : node.children.map((c) => (typeof c === 'string' ? clean(c) : clean(textOf(c)))).filter(Boolean);
  }
  return out;
}

// --- E9: placeholders ----------------------------------------------------------------------------------------------------------------

export type ConfiguredPlaceholders = { source: string; list: string[] };

/**
 * Every configured search placeholder string of the page (E9: not only the one displayed). Sources, in order: a design hook
 * `[data-ds-placeholders]` (a JSON array), the `placeholders` prop of the `SearchBox` in the React flight payload (the entries
 * `self.__next_f` kept and the inline `<script>` text of the streamed chunks), and the SearchBox's own default when the prop is empty.
 */
export async function readConfiguredPlaceholders(page: Page): Promise<ConfiguredPlaceholders> {
  return page.evaluate(() => {
    const found = new Set<string>();
    const sources: string[] = [];
    const take = (value: unknown, source: string): void => {
      if (!Array.isArray(value)) return;
      if (!sources.includes(source)) sources.push(source);
      for (const s of value) if (typeof s === 'string' && s.trim() !== '') found.add(s);
    };
    for (const el of Array.from(document.querySelectorAll('[data-ds-placeholders]'))) {
      try {
        take(JSON.parse(el.getAttribute('data-ds-placeholders') ?? '[]'), 'data-ds-placeholders');
      } catch {
        /* not JSON: ignored */
      }
    }
    const chunks: string[] = [];
    const flight = (self as unknown as { __next_f?: unknown[] }).__next_f;
    if (Array.isArray(flight)) for (const e of flight) if (Array.isArray(e) && typeof e[1] === 'string') chunks.push(e[1]);
    for (const s of Array.from(document.querySelectorAll('script:not([src])'))) chunks.push((s.textContent ?? '').replace(/\\"/g, '"'));
    const re = /"placeholders":(\[(?:"(?:[^"\\]|\\.)*"(?:,|(?=\])))*\])/g;
    let empty = false;
    for (const chunk of chunks) {
      for (const m of chunk.matchAll(re)) {
        try {
          const list = JSON.parse(m[1]) as unknown;
          if (Array.isArray(list) && list.length === 0) empty = true;
          take(list, 'flight-payload');
        } catch {
          /* a chunk boundary inside the array: the other chunks cover it */
        }
      }
    }
    if (found.size === 0 && empty) {
      const aflw = new URLSearchParams(location.search).get('scope') === 'aflw';
      found.add(aflw ? 'Search AFLW players and clubs…' : 'Search players, clubs, venues, seasons…'); // SearchBox.tsx default when the prop is empty
      sources.push('searchbox-default');
    }
    return { source: sources.join('+') || 'none', list: [...found] };
  });
}

export type PlaceholderFit = {
  where: 'search-box' | 'header' | 'page'; name: string; shown: boolean; text: string; textWidth: number; contentWidth: number;
  /** F-M7-01 (plan 15.13j-15.13l): the rendered text area in CSS px (the user-agent placeholder and inner-editor boxes, read through CDP,
   * the smaller of the two); NaN when it could not be read, which fails every non-transparent row (fail closed, R19-388-01). */
  textArea: number;
  /** `textArea - textWidth` in CSS px, unrounded; negative when the text is cut; NaN when the text area is unknown. */
  margin: number;
  /** `contentWidth - textWidth`: the pre-F-M7-01 reading, kept as a record only (it ignored the space Chromium keeps for the hidden clear button). */
  contentMargin: number;
  fits: boolean; transparent: boolean;
};

/** R16-388-04: the clearance, in CSS px, a placeholder string must keep between its measured text and the field's rendered text area (rendering slack). */
export const PLACEHOLDER_MIN_MARGIN = 4;

/**
 * F-M7-01 (AFLDB-ISSUE-388 P5, owner 14 Dec 2026 "Option 1", plan 15.13j-15.13l): the judgement of one placeholder string. The margin and the fit are
 * taken against the RENDERED text area, never the content box: an empty `input[type="search"]` in Chromium keeps its hidden clear button
 * (`::-webkit-search-cancel-button`, 11-12 px plus 4 px of margins) in layout, so the text area was 15-16 px narrower than the content box and
 * the content-box margin passed strings that were visibly cut (Stats Desk 360: content margin 9, text-area margin -6). An unknown text area
 * (NaN) never fits unless the placeholder is transparent.
 */
export function placeholderFit(textWidth: number, textArea: number, contentWidth: number, transparent: boolean): { margin: number; contentMargin: number; fits: boolean } {
  const known = Number.isFinite(textArea);
  return { margin: known ? textArea - textWidth : Number.NaN, contentMargin: contentWidth - textWidth, fits: transparent || (known && textWidth <= textArea) };
}

type CdpNode = { backendNodeId: number; localName?: string; nodeName?: string; attributes?: string[]; children?: CdpNode[]; shadowRoots?: CdpNode[]; shadowRootType?: string };
type CdpSession = Awaited<ReturnType<BrowserContext['newCDPSession']>>;

/** The content-quad width (CSS px) of a box-model quad `[x1,y1,x2,y2,x3,y3,x4,y4]`; never the integer `BoxModel.width` (R19-388-03). */
const quadWidth = (q: number[]): number => Math.max(q[0], q[2], q[4], q[6]) - Math.min(q[0], q[2], q[4], q[6]);

/**
 * F-M7-01: the rendered text area of the input tagged `data-p5-ph="<k>"`, read through CDP from its user-agent shadow tree (port of the kit's
 * `ph-probe.cjs` cdpRead, N1 return `128`): `DOM.describeNode` with `pierce` reaches `div#placeholder` (pseudo `-webkit-input-placeholder`) and the
 * inner editor (the element child of `div#editing-view-port`, or `#inner-editor`); the text area is the smaller content-quad width. The field must be
 * empty with a placeholder shown when this runs (the caller pins both). NaN on any failure.
 */
async function placeholderTextArea(cdp: CdpSession, k: number): Promise<number> {
  try {
    const ev = (await cdp.send('Runtime.evaluate', { expression: `document.querySelector('input[data-p5-ph="${k}"]')` })) as { result?: { objectId?: string } };
    const objectId = ev.result?.objectId;
    if (!objectId) return Number.NaN;
    const { node } = (await cdp.send('DOM.describeNode', { objectId, pierce: true, depth: -1 })) as { node: CdpNode };
    const ua: Array<{ id: number; name: string; parent: number | null; attrs: Record<string, string> }> = [];
    const walk = (n: CdpNode, shadow: string | null, parent: number | null): void => {
      const attrs: Record<string, string> = {};
      const at = n.attributes ?? [];
      for (let i = 0; i + 1 < at.length; i += 2) attrs[at[i]] = at[i + 1];
      if (shadow === 'user-agent') ua.push({ id: n.backendNodeId, name: n.localName || n.nodeName || '', parent, attrs });
      for (const r of n.shadowRoots ?? []) walk(r, r.shadowRootType ?? 'shadow', n.backendNodeId);
      for (const c of n.children ?? []) walk(c, shadow, n.backendNodeId);
    };
    walk(node, null, null);
    const view = ua.find((n) => n.attrs.id === 'editing-view-port');
    const inner = ua.find((n) => n.attrs.id === 'inner-editor') ?? (view ? ua.find((n) => n.parent === view.id && n.name !== '#text') : undefined);
    const ph = ua.find((n) => n.attrs.id === 'placeholder' || n.attrs.pseudo === '-webkit-input-placeholder');
    if (!inner || !ph) return Number.NaN;
    const width = async (id: number): Promise<number> => {
      const { model } = (await cdp.send('DOM.getBoxModel', { backendNodeId: id })) as { model: { content: number[] } };
      return quadWidth(model.content);
    };
    return Math.min(await width(ph.id), await width(inner.id));
  } catch {
    return Number.NaN;
  }
}

/**
 * Each visible placeholder input measured with its `::placeholder` font against its RENDERED TEXT AREA (F-M7-01): the page's SearchBox input once per
 * configured string (the placeholder is set and restored inside one synchronous evaluate, so React never re-renders in between), every
 * other input with its own placeholder. A fully transparent `::placeholder` (Club Archive's phone header, whose label carries the words)
 * is reported as `transparent` and counts as fitting, exactly as the P2 header check accepts it.
 *
 * How it is measured. `textArea`: per input, once, through CDP (`placeholderTextArea`) with the field momentarily empty and a non-empty placeholder
 * pinned (the value and placeholder are set without events and restored at once, so React state is untouched); the text area does not depend on
 * the placeholder string. `textWidth` is `canvas.measureText(text).width` in the computed `::placeholder` font (`font-style font-weight font-size
 * font-family`, after the computed `text-transform`) PLUS the computed `::placeholder` `letter-spacing` (Chromium resolves it to px, so `-0.02em` at
 * 12 px reads `-0.24px`) times the number of code points, because CSS adds the spacing after every character and `measureText` is called
 * without a `letterSpacing` of its own. `margin` and `fits` come from `placeholderFit` (text area); `contentMargin` (content box) is a record only.
 * Worked example (N1, Stats Desk `/search` at 360 on the Y' build, the widest AFL string 317 px): content box 326 px (content margin 9, the old
 * false pass), text area 311 px with the hidden clear button in layout (margin -6: cut, red), 326 px once the F-M7-01 rule removes it (margin 9: green).
 */
export async function measurePlaceholders(page: Page, configured: string[]): Promise<PlaceholderFit[]> {
  const count = await page.evaluate(() => {
    const inputs = Array.from(document.querySelectorAll('input[placeholder]'))
      .filter((el) => el.getClientRects().length > 0 && (el as HTMLInputElement).type !== 'hidden') as HTMLInputElement[];
    inputs.forEach((el, k) => {
      el.setAttribute('data-p5-ph', String(k));
      el.setAttribute('data-p5-ph-v', el.value);
      el.setAttribute('data-p5-ph-p', el.placeholder);
      el.value = '';
      if (!el.placeholder) el.placeholder = 'x';
    });
    return inputs.length;
  });
  const areas: number[] = [];
  let cdp: CdpSession | null = null;
  try {
    cdp = await page.context().newCDPSession(page);
    await cdp.send('DOM.enable');
    await cdp.send('DOM.getDocument', { depth: 0 });
  } catch {
    cdp = null;
  }
  for (let k = 0; k < count; k += 1) areas.push(cdp ? await placeholderTextArea(cdp, k) : Number.NaN);
  if (cdp) await cdp.detach().catch(() => undefined);
  await page.evaluate(() => {
    for (const el of Array.from(document.querySelectorAll('input[data-p5-ph]')) as HTMLInputElement[]) {
      el.value = el.getAttribute('data-p5-ph-v') ?? '';
      el.placeholder = el.getAttribute('data-p5-ph-p') ?? '';
      el.removeAttribute('data-p5-ph-v');
      el.removeAttribute('data-p5-ph-p');
    }
  });
  return page.evaluate(({ cfg, areas: textAreas }: { cfg: string[]; areas: number[] }) => {
    const canvas = document.createElement('canvas').getContext('2d');
    const alphaOf = (color: string): number | null => {
      const c = color.trim().toLowerCase();
      if (c === 'transparent') return 0;
      const slash = /\/\s*([\d.]+)(%?)\s*\)$/.exec(c);
      if (slash) return parseFloat(slash[1]) / (slash[2] ? 100 : 1);
      const legacy = /^rgba\(\s*[^,]+,[^,]+,[^,]+,\s*([\d.]+)(%?)\s*\)$/.exec(c);
      return legacy ? parseFloat(legacy[1]) / (legacy[2] ? 100 : 1) : null;
    };
    const out: Array<{ where: 'search-box' | 'header' | 'page'; name: string; shown: boolean; text: string; textWidth: number; contentWidth: number; textArea: number; margin: number; contentMargin: number; fits: boolean; transparent: boolean }> = [];
    const inputs = (Array.from(document.querySelectorAll('input[data-p5-ph]')) as HTMLInputElement[])
      .sort((a, b) => Number(a.getAttribute('data-p5-ph')) - Number(b.getAttribute('data-p5-ph')));
    for (const input of inputs) {
      const k = Number(input.getAttribute('data-p5-ph'));
      const raw = textAreas[k];
      const textArea = typeof raw === 'number' && Number.isFinite(raw) ? raw : Number.NaN;
      const original = input.placeholder;
      const box = input.name === 'q' && input.closest('main#main') !== null && input.closest('form.search-form') !== null;
      const header = input.closest('[data-ds-search]') !== null || input.closest('header') !== null;
      const strings = [...new Set([original, ...(box ? cfg : [])])];
      const cs = getComputedStyle(input);
      const contentWidth = input.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      for (const s of strings) {
        input.placeholder = s;
        const ph = getComputedStyle(input, '::placeholder');
        let text = s;
        if (ph.textTransform === 'uppercase') text = text.toUpperCase();
        else if (ph.textTransform === 'lowercase') text = text.toLowerCase();
        if (canvas) canvas.font = `${ph.fontStyle} ${ph.fontWeight} ${ph.fontSize} ${ph.fontFamily}`;
        const spacing = ph.letterSpacing === 'normal' ? 0 : parseFloat(ph.letterSpacing) || 0;
        const textWidth = (canvas?.measureText(text).width ?? 0) + spacing * Array.from(text).length;
        const transparent = alphaOf(ph.color) === 0;
        // placeholderFit, inlined (this runs in the page): margin and fit against the text area, content margin kept as a record
        const known = Number.isFinite(textArea);
        out.push({
          where: box ? 'search-box' : header ? 'header' : 'page', name: input.name, shown: s === original, text, textWidth, contentWidth, textArea,
          margin: known ? textArea - textWidth : Number.NaN, contentMargin: contentWidth - textWidth, fits: transparent || (known && textWidth <= textArea), transparent,
        });
      }
      input.placeholder = original;
      input.removeAttribute('data-p5-ph');
    }
    return out;
  }, { cfg: configured, areas });
}

/**
 * R16-388-04 (hard, I2-B), for the 360 and 390 readings: every search-box and header placeholder string keeps `PLACEHOLDER_MIN_MARGIN` px of its
 * RENDERED TEXT AREA (F-M7-01) or is fully transparent; an unknown text area (NaN margin) is a problem. Other inputs (`where: 'page'`, e.g. the
 * Home and filter forms) are read by the `fits` check, which is also taken against the text area. An empty list passes. Red on the Y' `67f42a15`
 * builds (N1, text area: Stats Desk page field -6 px at 360 and -1.59 at 501; Club Archive -4.08 at 360, -8 at 550, -6.87 at 681; Footy Record header
 * -8.11 at 360 and 1.94 at 761), green once the F-M7-01 rules are served (provisional N1: 9, 11.92 and 7.89 at 360).
 */
export function placeholderMarginProblems(fits: PlaceholderFit[], min: number = PLACEHOLDER_MIN_MARGIN): string[] {
  return fits.filter((f) => f.where !== 'page' && !f.transparent && !(f.margin >= min))
    .map((f) => `${f.where}${f.shown ? '' : ' (configured, not shown)'} "${f.text}": margin ${f.margin.toFixed(2)}px (${f.textWidth.toFixed(2)}px of a ${f.textArea.toFixed(2)}px text area; content box ${f.contentWidth.toFixed(2)}px), need ${min}px`);
}

/** The smallest margin over the search-box and header strings that are not transparent, or null when there is none (a record field, not an assertion). */
export function placeholderMinMargin(fits: PlaceholderFit[]): number | null {
  const m = fits.filter((f) => f.where !== 'page' && !f.transparent).map((f) => f.margin);
  return m.length > 0 ? Math.min(...m) : null;
}

/**
 * F-S4a-05: `compareP4` reports `<key>: Classic "<text>", no visible design text cell` for every Classic text cell the design does
 * not show as a text cell. When Classic's own text for that key is empty (an empty detail muted span), an absent, empty or hidden
 * design cell is equal, so that one message is dropped. Nothing else is: a non-empty Classic text, or a design cell that is visible
 * with different text (`Classic "", design "x"`), is still a problem.
 */
export function dropEmptyClassicTextGaps(classic: ClassicP4, problems: string[]): string[] {
  const emptyGap = new Set(Object.entries(classic.texts).filter(([, text]) => text === '').map(([key]) => `${key}: Classic "", no visible design text cell`));
  return problems.filter((p) => !emptyGap.has(p));
}

// --- E9: shell geometry ------------------------------------------------------------------------------------------------------------

export type Box = { x: number; y: number; width: number; height: number };
export type Shell = { header: Box | null; nav: Box | null; wordmark: Box | null; overlaps: string[] };
export type ShellRefFile = Record<string, Record<string, Pick<Shell, 'header' | 'nav' | 'wordmark'>>>;

/** The visible header, primary nav and wordmark boxes (document coordinates, one decimal) and any overlap between the wordmark, nav and search form. */
export async function readShell(page: Page): Promise<Shell> {
  return page.evaluate(() => {
    const vis = (el: Element): boolean => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    const first = (sel: string): Element | null => Array.from(document.querySelectorAll(sel)).find(vis) ?? null;
    const r1 = (n: number): number => Math.round(n * 10) / 10;
    const box = (el: Element | null) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r1(r.x + window.scrollX), y: r1(r.y + window.scrollY), width: r1(r.width), height: r1(r.height) };
    };
    const header = first('[data-ds-header]');
    const nav = first('[data-ds-nav="primary"]');
    const wordmark = first('.ds-fr-wordmark, .ds-sd-brand, .ds-ca-wordmark');
    const search = first('[data-ds-search]');
    const overlaps: string[] = [];
    const cross = (a: Element | null, b: Element | null, label: string): void => {
      if (!a || !b || a.contains(b) || b.contains(a)) return;
      const p = a.getBoundingClientRect();
      const q = b.getBoundingClientRect();
      const w = Math.min(p.right, q.right) - Math.max(p.left, q.left);
      const h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
      if (w > 2 && h > 2) overlaps.push(`${label} overlap ${Math.round(w)}x${Math.round(h)}px`);
    };
    cross(wordmark, nav, 'wordmark/nav');
    cross(wordmark, search, 'wordmark/search');
    cross(nav, search, 'nav/search');
    return { header: box(header), nav: box(nav), wordmark: box(wordmark), overlaps };
  });
}

type ShellBoxes = Pick<Shell, 'header' | 'nav' | 'wordmark'>;

/**
 * F-S4a-03 (R10-388-01): a nav whose reference box is taller than the viewport is a full-height column (Stats Desk at 1440), so
 * its height follows each page's own height and is not compared; every other nav height is. Structural rule: the reference nav's
 * height exceeds the viewport height. Returns the rule that applied, for the check's message.
 */
export function navHeightRule(want: ShellBoxes, viewportHeight: number): { fullHeightColumn: boolean; rule: string } {
  const nav = want.nav;
  if (nav !== null && nav.height > viewportHeight) {
    return { fullHeightColumn: true, rule: `nav height not compared: the reference nav (${nav.height}px) is taller than the ${viewportHeight}px viewport, a full-height column` };
  }
  return { fullHeightColumn: false, rule: `nav height compared: the reference nav (${nav?.height ?? 'absent'}px) is not taller than the ${viewportHeight}px viewport` };
}

/**
 * Problems between two shell reads (a box differing by more than 1 px in any of x, y, width, height; a box present on one side
 * only). The nav `height` alone is skipped when the reference nav is a full-height column (`navHeightRule`); x, y and width of
 * the nav and every dimension of the header and wordmark are compared for every design.
 */
export function shellProblems(want: ShellBoxes, got: ShellBoxes, viewportHeight: number): string[] {
  const out: string[] = [];
  const fullHeightNav = navHeightRule(want, viewportHeight).fullHeightColumn;
  for (const key of ['header', 'nav', 'wordmark'] as const) {
    const a = want[key];
    const b = got[key];
    if (a === null && b === null) continue;
    if (a === null || b === null) {
      out.push(`${key}: ${a === null ? 'absent in the reference' : 'absent on the frame'}`);
      continue;
    }
    const delta = (['x', 'y', 'width', 'height'] as const)
      .filter((k) => !(key === 'nav' && k === 'height' && fullHeightNav))
      .filter((k) => Math.abs(a[k] - b[k]) > 1).map((k) => `${k} ${a[k]} to ${b[k]}`);
    if (delta.length > 0) out.push(`${key}: ${delta.join(', ')}`);
  }
  return out;
}

// --- O-6 / O-1 (amendments 15.13, 15.13a R15-388-01 and R15-388-03): the Stats Desk pin rule at phone widths -------------------------

/**
 * The scroll regions of the page: every `[data-ds-scroll]` element and, on Stats Desk only (`withNl`), every `.ds-p5-nl .table-wrap` (the reused
 * Classic NL answer tables, R15-388-01) that neither lies inside nor holds a `[data-ds-scroll]`. Document order, `[data-ds-scroll]` first. The
 * caller owns the returned handles for the life of the page.
 */
export async function readRegionHandles(page: Page, withNl: boolean): Promise<Array<ElementHandle<Element>>> {
  const list = await page.evaluateHandle((nl: boolean) => {
    const ds = Array.from(document.querySelectorAll('[data-ds-scroll]'));
    const wraps = nl ? Array.from(document.querySelectorAll('.ds-p5-nl .table-wrap')).filter((w) => !ds.some((r) => r === w || r.contains(w) || w.contains(r))) : [];
    return [...ds, ...wraps];
  }, withNl);
  const out: Array<ElementHandle<Element>> = [];
  for (const [, handle] of await list.getProperties()) {
    const el = handle.asElement();
    if (el) out.push(el);
  }
  return out;
}

export type PinCensus = {
  kind: 'ds' | 'nl'; table: string; bodyRows: number; hasHead: boolean; headPinned: boolean; bodyPinned: number; pinned: number; expected: number;
  /** I2-B (R16-388-06): the distinct 0-based cell indexes of the identity cells (a `[data-ds-scroll]` region: 0; an NL region: where its body rows hold `td.wide`; none when no row has one). */
  identityIndexes: number[];
  /** 17 Dec 2026: the column that names a row together with its first cell (the home team beside a date, the clock beside a quarter), or null; pinned in how many body rows, and in the head. */
  second: string | null; secondPinned: number; secondHeadPinned: boolean;
};

/**
 * Runs in the page on one region. A pinned cell is sticky with a non-auto `left` (as `readPinGeometry`). `expected` is the body rows plus the head
 * corner (R15-388-03 (1): pinned count = rows + 1).
 *
 * I2-B (R16-388-06): the owner exception for the Season-first NL table is gone (the `exception` flag is removed). The identity cell of a body row is the
 * row's first cell in a `[data-ds-scroll]` region and the row's `td.wide` in an NL region (any index: the after-siren table has it third); the head cell
 * over it is the head row's cell at the same index, so a head `th` is judged at the index the body rows hold their identity, never at an assumed one.
 *
 * ISSUE-388 P6 remediation (owner, 17 Dec 2026): a date is shared by the matches of a round and a quarter by its scores, so such a row is named by two
 * cells, and `expected` counts both in every row and in the head.
 * Self-contained: Playwright serialises it.
 */
export const readPinCensus = (el: Element): PinCensus => {
  const kind = el.matches('[data-ds-scroll]') ? 'ds' : 'nl';
  const holder = el.closest('[data-ds-table]') ?? el.querySelector('[data-ds-table]');
  const table = holder?.getAttribute('data-ds-table') ?? (kind === 'nl' ? 'nl-answer' : '');
  const t = el.querySelector('table');
  const stickyLeft = (c: Element): boolean => {
    const cs = getComputedStyle(c);
    return cs.position === 'sticky' && cs.left !== 'auto';
  };
  const headRows = t && t.tHead ? Array.from(t.tHead.rows) : [];
  const head = headRows.length > 0 ? headRows[headRows.length - 1] : null;
  const body = t ? Array.from(t.tBodies).flatMap((b) => Array.from(b.rows)) : [];
  const identityOf = (r: HTMLTableRowElement): HTMLTableCellElement | null => (kind === 'nl' ? (Array.from(r.cells).find((c) => c.matches('td.wide')) ?? null) : (r.cells[0] ?? null));
  const identity = body.map(identityOf);
  const identityIndexes = Array.from(new Set(identity.filter((c): c is HTMLTableCellElement => c !== null).map((c) => c.cellIndex))).sort((a, b) => a - b);
  const headIndexes = identityIndexes.length > 0 ? identityIndexes : [0];
  const pinned = Array.from(el.querySelectorAll('th,td')).filter(stickyLeft).length;
  const pairs: Record<string, string> = { date: 'home', quarter: 'clock' };
  const firstCol = body[0]?.cells[0]?.getAttribute('data-ds-col') ?? '';
  const second = kind === 'ds' && pairs[firstCol] && body[0].querySelector(`:scope > [data-ds-col="${pairs[firstCol]}"]`) ? pairs[firstCol] : null;
  // by index: a head cell carries no column hook
  const secondIndex = second ? (body[0].querySelector(`:scope > [data-ds-col="${second}"]`) as HTMLTableCellElement).cellIndex : -1;
  const secondIn = (r: HTMLTableRowElement | null): boolean => second !== null && r !== null && r.cells[secondIndex] !== undefined && stickyLeft(r.cells[secondIndex]);
  return {
    kind, table, bodyRows: body.length, hasHead: head !== null,
    headPinned: head !== null && headIndexes.every((i) => head.cells[i] !== undefined && stickyLeft(head.cells[i])),
    bodyPinned: identity.filter((c) => c !== null && stickyLeft(c)).length, pinned, expected: (body.length + (head ? 1 : 0)) * (second ? 2 : 1), identityIndexes,
    second, secondPinned: body.filter(secondIn).length, secondHeadPinned: secondIn(head),
  };
};

/**
 * Stats Desk's hard expectation (R15-388-03 (1), R16-388-06). A region that scrolls has, at EVERY width, a pinned head cell over its identity column, a pinned
 * identity cell in every body row, and nothing else pinned; an NL table with no `td.wide` in any body row FAILS. Until 17 Dec 2026 the rule held at 760 or less
 * (owner O-1, 13 Dec) and our plan asked for no pinned cell above it. The owner's remediation brief of 17 Dec approves fixing lost row identity in the three
 * designs and accepts them at 360 to 1440, so 761 and wider now carry the same rule. A region that fits has either the whole pin or none. An empty list passes.
 */
export function pinRuleProblems(c: PinCensus, wide: boolean): string[] {
  if (!wide && c.pinned === 0) return [];
  const problems: string[] = [];
  if (c.kind === 'nl' && c.bodyRows > 0 && c.identityIndexes.length === 0) problems.push('no body row holds a td.wide identity cell, so nothing can be pinned (R16-388-06: no pinned td.wide is a failure)');
  if (c.identityIndexes.length > 1) problems.push(`the identity cells sit at more than one index (${c.identityIndexes.join(', ')}); the head cell cannot be matched to one`);
  if (c.hasHead && !c.headPinned) problems.push('the head cell over the identity column is not pinned');
  if (c.bodyPinned !== c.bodyRows) problems.push(`${c.bodyPinned} of ${c.bodyRows} body rows have a pinned identity cell (the first cell, or the td.wide of an NL table)`);
  if (c.second !== null && c.secondPinned !== c.bodyRows) problems.push(`${c.secondPinned} of ${c.bodyRows} body rows have a pinned ${c.second} cell, which names the row with its first cell`);
  if (c.second !== null && c.hasHead && !c.secondHeadPinned) problems.push(`the head cell over the ${c.second} column is not pinned`);
  if (c.pinned !== c.expected) problems.push(`${c.pinned} pinned cells, expected ${c.expected} (${c.second !== null ? 'two' : 'one'} for each body row and for the head)`);
  return problems;
}
