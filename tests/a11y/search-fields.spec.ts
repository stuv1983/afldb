import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import AxeBuilder from '@axe-core/playwright';
import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test';

/**
 * Search and form fields stay readable in every site theme, light and dark (AFLDB-ISSUE-441; config
 * `playwright.a11y.config.ts`, project `search-fields`). White fields under near-white text reached DEV because the axe scan
 * (a11y.spec.ts) sees only the stored site theme, and axe does not measure what a reader types, a caret, a selection, an autofilled
 * value or a field's edge.
 *
 * Every site theme is put on <html> in the page (`data-site-theme` is the whole of what the stored setting changes), so one
 * build covers all five and no setting is written. Run it once per design build. Suggestions are answered by the test, so
 * nothing depends on the dataset, and every write is refused.
 *
 * Minimums: text, placeholder and suggestions 4.5:1; the field's edge and the focus ring 3:1. Colours are the browser's
 * computed ones over the composited background; typed and selected text are measured again from the pixels of a screenshot,
 * because the browser's own selection colours cannot be read any other way.
 */

const SITE_THEMES = ['classic', 'modern', 'editorial', 'data-dense', 'minimal'] as const;
const WIDTHS = [390, 834, 1440] as const;
const PAGES = ['/', '/search', '/players', '/players/compare', '/match-search', '/aflw', '/admin/login'] as const;
/** The kinds of field the signed-in staff pages add. Those pages need an account, so their markup is put on the sign-in page. */
const STAFF_FIELDS = `<div id="staff-fields"><form class="search-form"><input type="search" aria-label="Staff search" placeholder="Player name"></form>
  <div class="audit-filters"><div class="filter-grid"><div><input type="date" aria-label="From"></div><div><select aria-label="Kind"><option>Any</option></select></div></div></div>
  <textarea aria-label="Note" placeholder="Reason"></textarea><div style="background: var(--bg-raised)"><input type="number" aria-label="Round" placeholder="Round"></div></div>`;
const FIELDS = 'input:not([type=hidden], [type=checkbox], [type=radio], [type=submit], [type=button], [type=file]), select, textarea';
const EVIDENCE = process.env.AFLDB_A11Y_EVIDENCE_DIR;

const SUGGESTIONS = [
  { type: 'player', id: 1, title: 'Alex Specimen', subtitle: 'Carlton, 1990 to 1999', slug: 'alex-specimen' },
  { type: 'player', id: 2, title: 'Billie Specimen', subtitle: 'Fitzroy, 1950 to 1959', slug: 'billie-specimen' },
];

type Row = { where: string; what: string; ratio: number; min: number; colours: string };

/** The page-side measuring kit, installed once per page load. */
function installKit() {
  type C = [number, number, number, number];
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const parse = (css: string): C => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
  };
  const over = (top: C, under: C): C => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1) as C;
  /** The colour painted behind an element's content: its own fill and its ancestors', composited. */
  const fill = (start: Element | null): C => {
    const stack: C[] = [];
    for (let el = start; el; el = el.parentElement) {
      const c = parse(getComputedStyle(el).backgroundColor);
      if (c[3] > 0) stack.push(c);
      if (c[3] === 1) break;
    }
    const canvasColour = parse(getComputedStyle(document.documentElement).colorScheme.includes('dark') ? '#121212' : '#ffffff');
    return stack.reverse().reduce<C>((under, top) => over(top, under), canvasColour);
  };
  const lum = (c: number[]) => {
    const [r, g, b] = c.slice(0, 3).map((x) => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: number[], b: number[]) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const hex = (c: number[]) => `#${c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
  const pair = (css: string, opacity: number, bg: C) => {
    const c = parse(css);
    const seen = over([c[0], c[1], c[2], c[3] * opacity], bg);
    return { ratio: ratio(seen, bg), colours: `${hex(seen)} on ${hex(bg)}` };
  };
  const text = (el: Element) => pair(getComputedStyle(el).color, 1, fill(el));
  const placeholder = (el: Element) => {
    const s = getComputedStyle(el, '::placeholder');
    if (parse(s.color)[3] === 0) {
      // Club Archive on a phone hides its header placeholder on purpose: a visible label above the field says the same words
      const label = (el as HTMLInputElement).labels?.[0];
      const says = label?.textContent?.trim() === (el as HTMLInputElement).placeholder;
      if (label && says && label.getBoundingClientRect().width > 1) return text(label);
    }
    return pair(s.color, Number(s.opacity), fill(el));
  };
  const caret = (el: Element) => {
    const s = getComputedStyle(el);
    return pair(s.caretColor === 'auto' ? s.color : s.caretColor, 1, fill(el));
  };
  /** What marks the field from the page around it: its edge (or that of the box drawn round it), or its fill. */
  const edge = (el: Element) => {
    let box: Element = el;
    while (parseFloat(getComputedStyle(box).borderBottomWidth) === 0 && box.parentElement && box.tagName !== 'FORM') box = box.parentElement;
    if (parseFloat(getComputedStyle(box).borderBottomWidth) === 0) box = el;
    const outside = fill(box.parentElement);
    const border = parseFloat(getComputedStyle(box).borderBottomWidth) > 0
      ? pair(getComputedStyle(box).borderBottomColor, 1, outside)
      : { ratio: 1, colours: 'no border' };
    const inside = { ratio: ratio(fill(el), outside), colours: `fill ${hex(fill(el))} on ${hex(outside)}` };
    return inside.ratio > border.ratio ? inside : border;
  };
  /** The focus ring against what it is drawn on: outside the field, or inside it when it is inset. */
  const ring = (el: Element) => {
    const s = getComputedStyle(el);
    if (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 1) {
      const inset = parseFloat(s.outlineOffset) <= -parseFloat(s.outlineWidth);
      return pair(s.outlineColor, 1, inset ? fill(el) : fill(el.parentElement));
    }
    return pair(s.borderBottomColor, parseFloat(s.borderBottomWidth) > 0 ? 1 : 0, fill(el.parentElement));
  };
  /** Text as painted: the commonest colour of a clip is its background, its strongest 1% the glyphs. */
  const pixels = async (base64: string) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const sheet = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
    sheet.drawImage(bitmap, 0, 0);
    const { data } = sheet.getImageData(0, 0, bitmap.width, bitmap.height);
    const seen: number[][] = [];
    const counts = new Map<string, number>();
    for (let i = 0; i < data.length; i += 4) {
      const c = [data[i], data[i + 1], data[i + 2]];
      seen.push(c);
      counts.set(c.join(), (counts.get(c.join()) ?? 0) + 1);
    }
    const bg = [...counts].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number);
    const ranked = seen.map((c) => ({ c, r: ratio(c, bg) })).sort((a, b) => b.r - a.r);
    const glyph = ranked[Math.floor(ranked.length / 100)];
    return { ratio: glyph.r, colours: `${hex(glyph.c)} on ${hex(bg)} (pixels)` };
  };
  (window as unknown as { kit: unknown }).kit = { text, placeholder, caret, edge, ring, pixels };
}

type Reading = { ratio: number; colours: string };
type Kit = Record<'text' | 'placeholder' | 'caret' | 'edge' | 'ring', (el: Element) => Reading> & { pixels: (png: string) => Promise<Reading> };
type Measure = Exclude<keyof Kit, 'pixels'>;
const read = (field: Locator, what: Measure): Promise<Reading> => field.evaluate((el, name) => (window as unknown as { kit: Kit }).kit[name](el), what);

/** The first letters of a field's text, from the middle of their line, so that only glyphs and what is behind them are in the clip. */
async function readPixels(page: Page, field: Locator): Promise<Reading> {
  const clip = await field.evaluate((el) => {
    const s = getComputedStyle(el);
    const b = el.getBoundingClientRect();
    const size = parseFloat(s.fontSize);
    // one line sits in the middle of an input and at the top of a text area
    const middle = el instanceof HTMLTextAreaElement
      ? parseFloat(s.borderTopWidth) + parseFloat(s.paddingTop) + (parseFloat(s.lineHeight) || size * 1.2) / 2
      : b.height / 2;
    return { x: b.x + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft) + 1, y: b.y + middle - size * 0.3, width: size * 3, height: size * 0.6 };
  });
  const png = (await page.screenshot({ clip, caret: 'hide', animations: 'disabled' })).toString('base64');
  return page.evaluate((data) => (window as unknown as { kit: Kit }).kit.pixels(data), png);
}

/** Forces `:autofill` on the field: no page can fill itself, and the browser's own fill colours are the point. */
async function forceAutofill(cdp: CDPSession, field: Locator, on: boolean) {
  await field.evaluate((el, set) => { if (set) el.setAttribute('data-autofill-probe', ''); }, on);
  const { root } = await cdp.send('DOM.getDocument');
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-autofill-probe]' });
  await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: on ? ['autofill'] : [] });
  if (!on) await field.evaluate((el) => el.removeAttribute('data-autofill-probe'));
}

async function open(page: Page, path: string, mode: 'light' | 'dark', baseURL: string) {
  await page.route('**/api/health-event', (route) => route.abort());
  await page.route(/.*/, (route) => (['GET', 'HEAD'].includes(route.request().method()) ? route.fallback() : route.abort()));
  await page.route('**/api/search/autocomplete?**', (route) => route.fulfill({ json: { results: SUGGESTIONS } }));
  await page.context().addCookies([{ name: 'afldb_consent', value: 'declined', url: baseURL }]);
  await page.emulateMedia({ colorScheme: mode, reducedMotion: 'reduce' });
  const response = await page.goto(path, { waitUntil: 'load' });
  expect(response?.status(), path).toBe(200);
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
  await page.evaluate(installKit);
  if (path === '/admin/login') await page.locator('main').evaluate((el, html) => el.insertAdjacentHTML('beforeend', html), STAFF_FIELDS);
  await page.locator('main').evaluate((el) => el.querySelectorAll('details').forEach((d) => { d.open = true; }));
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
}

const design = (page: Page) => page.evaluate(() => document.querySelector('[data-site-design]')?.getAttribute('data-site-design') ?? 'classic');

for (const mode of ['light', 'dark'] as const) {
  for (const path of PAGES) {
    test(`fields on ${path} (${mode})`, async ({ page, baseURL }) => {
      test.setTimeout(240_000);
      await open(page, path, mode, baseURL!);
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('DOM.enable');
      await cdp.send('CSS.enable');
      const rows: Row[] = [];
      let searchFields = 0;
      for (const siteTheme of SITE_THEMES) {
        await page.evaluate((t) => { document.documentElement.dataset.siteTheme = t; }, siteTheme);
        for (const width of WIDTHS) {
          await page.setViewportSize({ width, height: 900 });
          const fields = page.locator(FIELDS);
          const seen = new Set<string>();
          for (let i = 0; i < await fields.count(); i += 1) {
            const field = fields.nth(i);
            if (!(await field.isVisible()) || !(await field.isEnabled())) continue;
            // one of each look is enough: a filter row repeats the same field many times
            const look = await field.evaluate((el) => {
              const s = getComputedStyle(el);
              const p = getComputedStyle(el, '::placeholder');
              return [el.tagName, el.getAttribute('type'), el.closest('header') !== null, s.color, s.backgroundColor, s.border, p.color, getComputedStyle(el.parentElement!).backgroundColor].join('|');
            });
            if (seen.has(look)) continue;
            seen.add(look);
            const typed = await field.evaluate((el) => el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && ['text', 'search', 'email'].includes(el.type)));
            const type = await field.evaluate((el) => el.getAttribute('type') ?? el.tagName.toLowerCase());
            if (type === 'search') searchFields += 1;
            const where = `${siteTheme} ${mode} ${width} ${path} ${type}#${i}`;
            const add = (what: string, r: Reading, min: number) => rows.push({ where, what, min, ratio: Math.round(r.ratio * 100) / 100, colours: r.colours });

            await page.mouse.move(0, 0);
            await field.evaluate((el) => (el as HTMLElement).blur());
            add('text', await read(field, 'text'), 4.5);
            if (await field.getAttribute('placeholder')) add('placeholder', await read(field, 'placeholder'), 4.5);
            add('caret', await read(field, 'caret'), 3);
            add('edge', await read(field, 'edge'), 3);
            await field.scrollIntoViewIfNeeded();
            await field.hover();
            add('hover text', await read(field, 'text'), 4.5);
            // a key press first, so that `:focus-visible` holds for selects too
            await page.keyboard.press('Shift');
            await field.focus();
            add('focus ring', await read(field, 'ring'), 3);
            add('focused text', await read(field, 'text'), 4.5);
            if (typed) {
              await field.fill('HEMlit');
              add('typed text', await readPixels(page, field), 4.5);
              await field.selectText();
              add('selected text', await readPixels(page, field), 4.5);
              await field.evaluate((el) => (el as HTMLElement).blur());
              await forceAutofill(cdp, field, true);
              expect(await field.evaluate((el) => el.matches(':autofill')), `${where}: autofill is forced`).toBe(true);
              add('autofilled text', await read(field, 'text'), 4.5);
              add('autofilled text', await readPixels(page, field), 4.5);
              await forceAutofill(cdp, field, false);
              await expect(field, `${where}: the readings above were of typed text, not a placeholder`).toHaveValue('HEMlit');
              await field.fill('');
            }
            await field.evaluate((el) => { (el as HTMLInputElement).disabled = true; });
            add('disabled text', await read(field, 'text'), 4.5);
            if (await field.getAttribute('placeholder')) add('disabled placeholder', await read(field, 'placeholder'), 4.5);
            await field.evaluate((el) => { (el as HTMLInputElement).disabled = false; });
          }

          // the suggestion list, resting and with an option chosen by the arrow keys
          const box = page.locator('input[role="combobox"]:visible').first();
          if (await box.count()) {
            const where = `${siteTheme} ${mode} ${width} ${path} suggestions`;
            await page.mouse.move(0, 0); // a pointer resting under the list would choose an option
            await box.fill('specimen');
            const list = page.getByRole('listbox');
            await expect(list, where).toBeVisible();
            for (const state of ['resting', 'chosen'] as const) {
              if (state === 'chosen') await box.press('ArrowDown');
              const option = list.getByRole('option').first();
              await expect(option).toHaveAttribute('aria-selected', String(state === 'chosen'));
              const parts = option.locator('strong, .muted, .badge, div');
              expect(await parts.count(), where).toBeGreaterThan(1);
              for (let i = 0; i < await parts.count(); i += 1) {
                const r = await read(parts.nth(i), 'text');
                rows.push({ where, what: `${state} suggestion part ${i + 1}`, min: 4.5, ratio: Math.round(r.ratio * 100) / 100, colours: r.colours });
              }
              if (state === 'chosen') {
                const r = await option.evaluate((el) => (window as unknown as { kit: Kit }).kit.ring(el));
                rows.push({ where, what: 'chosen suggestion ring', min: 3, ratio: Math.round(r.ratio * 100) / 100, colours: r.colours });
              }
            }
            await box.press('Escape');
            await expect(list).toBeHidden();
            await box.fill('');
          }
        }
      }
      const served = await design(page);
      if (EVIDENCE) {
        mkdirSync(EVIDENCE, { recursive: true });
        writeFileSync(join(EVIDENCE, `${served}-${path.replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'home'}-${mode}.json`), `${JSON.stringify(rows)}\n`);
      }
      if (path !== '/match-search') expect(searchFields, `search fields measured on ${path}`).toBeGreaterThan(0);
      expect(rows.length).toBeGreaterThan(50);
      const low = rows.filter((r) => r.ratio < r.min);
      expect(low.map((r) => `${r.where} ${r.what}: ${r.ratio} < ${r.min} (${r.colours})`), `${served}: below the minimum`).toEqual([]);
    });
  }

  // Everything else drawn on --bg-raised (cards, the phone menu, panels): axe's own text contrast rule, in every site theme.
  test(`all text in every site theme (${mode})`, async ({ page, baseURL }) => {
    test.setTimeout(240_000);
    const low: string[] = [];
    for (const path of PAGES) {
      await open(page, path, mode, baseURL!);
      for (const siteTheme of SITE_THEMES) {
        await page.evaluate((t) => { document.documentElement.dataset.siteTheme = t; }, siteTheme);
        for (const width of [390, 1440]) {
          await page.setViewportSize({ width, height: 900 });
          const more = page.locator('.tab-bar .tab-more:visible').first();
          const states = path === '/' && await more.count() ? ['page', 'phone menu'] : ['page'];
          for (const state of states) {
            if (state === 'phone menu') await more.click();
            const { violations } = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
            for (const v of violations) {
              for (const n of v.nodes) low.push(`${siteTheme} ${mode} ${width} ${path} ${state}: ${n.target.join(' ')}: ${/contrast of [\d.]+ \([^)]*\)/.exec(n.failureSummary ?? '')?.[0]}`);
            }
            if (state === 'phone menu') await page.keyboard.press('Escape');
          }
        }
      }
    }
    expect(low, await design(page)).toEqual([]);
  });
}
