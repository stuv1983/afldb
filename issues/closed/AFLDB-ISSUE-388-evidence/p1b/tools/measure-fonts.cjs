'use strict';
// ISSUE-388 (self-hosted design fonts): measure, on loopback builds only, the resolved font of representative text
// inside each design wrapper: computed family/weight/style/size of the text-bearing leaf element, the platform font
// Chromium actually used for it (CDP CSS.getPlatformFontsForNode), and the text's rendered width; plus every
// @font-face rule the page declares (family, weight, style, unicode-range, src, fallback overrides).
// Anonymous with a minted beta cookie (as the capture spec), consent unanswered, no request leaves loopback.
// Usage: node measure-fonts.cjs <repo-with-playwright> <out.json> <design>=<base-url>=<build-repo> ...
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const [repo, out, ...targets] = process.argv.slice(2);
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const ROUTES = ['/', '/seasons/1964', '/players/jack-dyer-6244', '/clubs/fitzroy', '/about'];
const VIEWPORTS = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];
const SELECTORS = ['h1', 'h2', 'h3', 'main p', 'main li', 'main th', 'main td', 'header a', 'nav a', 'footer p', 'footer a', 'button',
  // Added after the first (before) run: the faces used only in a few places (serif motto/caption, italic tagline, mono tray).
  'main caption', '.ds-fr-motto', '.ds-ca-tagline', '.ds-sd-tray-list li'];
// Optional OLD_FACES=<json>: {family: [{weight, style, unicodeRange, file}]}. Each row whose resolved face is one of these
// family/weight/style faces is ALSO measured with the old file loaded from bytes under a private name (counterfactual).
const OLD = process.env.OLD_FACES ? JSON.parse(fs.readFileSync(process.env.OLD_FACES, 'utf8')) : {};
const OLD_B64 = Object.fromEntries(Object.entries(OLD).map(([fam, faces]) => [fam, faces.map((f) => ({ ...f, b64: fs.readFileSync(f.file).toString('base64'), file: path.basename(f.file) }))]));
const PER_SELECTOR = 3;
const loopback = (u) => { try { const h = new URL(u).hostname; return h === '127.0.0.1' || h === 'localhost'; } catch { return u.startsWith('data:') || u.startsWith('blob:'); } };

function betaCookie(wsRepo) {
  const env = {};
  for (const line of fs.readFileSync(path.join(wsRepo, '.env'), 'utf8').split('\n')) {
    const s = line.trim(); if (!s || s[0] === '#' || !s.includes('=')) continue;
    const i = s.indexOf('='); let v = s.slice(i + 1).trim();
    if ((v[0] === '"' && v.endsWith('"')) || (v[0] === "'" && v.endsWith("'"))) v = v.slice(1, -1);
    env[s.slice(0, i).trim()] = v;
  }
  const claim = Buffer.from(JSON.stringify({ v: 1, kind: 'beta', sub: 'probe', exp: Math.floor(Date.now() / 1000) + 6 * 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) }));
  return `${claim.toString('base64url')}.${crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(claim).digest().toString('base64url')}`;
}

(async () => {
  // Guard: every page request is routed; anything not loopback is aborted and recorded (service workers blocked).
  const browser = await chromium.launch();
  const result = { at: new Date().toISOString(), aborted: [], designs: {} };
  try {
    for (const t of targets) {
      const [design, baseUrl, wsRepo] = t.split('=');
      const beta = betaCookie(wsRepo);
      const rows = [];
      const fontRequests = new Set();
      let fontFaces = [];
      for (const vp of VIEWPORTS) {
        const context = await browser.newContext({ viewport: vp, colorScheme: 'light', serviceWorkers: 'block' });
        await context.addCookies([{ name: 'afldb_beta', value: beta, url: baseUrl }]);
        await context.route('**/*', (route) => {
          const u = route.request().url();
          if (loopback(u)) return route.continue();
          result.aborted.push(u); return route.abort();
        });
        const page = await context.newPage();
        page.on('request', (r) => { if (r.resourceType() === 'font') fontRequests.add(new URL(r.url()).pathname); });
        const cdp = await context.newCDPSession(page);
        await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
        for (const route of ROUTES) {
          await page.goto(baseUrl + route, { waitUntil: 'networkidle' });
          // Tag each sample's text-bearing leaf, load every face it asks for (P1b-F5), then let layout settle.
          const infos = await page.evaluate(async ({ sels, per }) => {
            const root = document.querySelector('.site-design');
            if (!root) return [];
            const leafOf = (el) => {
              const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.trim() ? 1 : 3) });
              const tn = w.nextNode(); return tn ? tn.parentElement : null;
            };
            const picked = [];
            for (const sel of sels) {
              let i = 0;
              for (const el of root.querySelectorAll(sel)) {
                if (i >= per) break;
                if (!el.getClientRects().length) continue;
                const leaf = leafOf(el); if (!leaf || !leaf.getClientRects().length) continue;
                const id = `${sel}|${i}`; const tok = id.replace(/\s/g, '_');
                leaf.setAttribute('data-afldb-m', `${leaf.getAttribute('data-afldb-m') || ''} ${tok}`.trim()); picked.push([id, leaf]); i++;
              }
            }
            await Promise.all(picked.map(([, leaf]) => {
              const cs = getComputedStyle(leaf);
              return document.fonts.load(`${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, (leaf.textContent || '').trim().slice(0, 200) || 'a').catch(() => []);
            }));
            await document.fonts.ready;
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            return picked.map(([id, leaf]) => {
              const cs = getComputedStyle(leaf);
              const tn = [...leaf.childNodes].find((n) => n.nodeType === 3 && n.nodeValue.trim());
              const range = document.createRange(); range.selectNodeContents(tn || leaf);
              const width = [...range.getClientRects()].reduce((s, r) => s + r.width, 0);
              return { id, tag: leaf.tagName.toLowerCase(), family: cs.fontFamily, weight: cs.fontWeight, style: cs.fontStyle, size: cs.fontSize,
                text: ((tn && tn.nodeValue) || leaf.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60), width: Math.round(width * 100) / 100 };
            });
          }, { sels: SELECTORS, per: PER_SELECTOR });
          // Register the old faces (counterfactual) on this page, from bytes; no request is made.
          await page.evaluate(async (old) => {
            for (const [fam, faces] of Object.entries(old)) for (const f of faces) {
              const bytes = Uint8Array.from(atob(f.b64), (c) => c.charCodeAt(0));
              const ff = new FontFace(`AFLDB OLD ${fam}`, bytes.buffer, { weight: f.weight, style: f.style, unicodeRange: f.unicodeRange });
              await ff.load(); document.fonts.add(ff);
            }
          }, OLD_B64);
          const { root: doc } = await cdp.send('DOM.getDocument', { depth: 0 });
          for (const info of infos) {
            // Render the sample (below-the-fold content can be skipped by the renderer and then reports no platform font),
            // then re-measure its width where it is actually laid out with the loaded face.
            const again = await page.evaluate(async ({ id, oldMap }) => {
              const leaf = document.querySelector(`[data-afldb-m~="${CSS.escape(id.replace(/\s/g, '_'))}"]`); if (!leaf) return null;
              leaf.scrollIntoView({ block: 'center' });
              await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
              const tn = [...leaf.childNodes].find((n) => n.nodeType === 3 && n.nodeValue.trim());
              const range = document.createRange(); range.selectNodeContents(tn || leaf);
              const width = Math.round([...range.getClientRects()].reduce((s, r) => s + r.width, 0) * 100) / 100;
              // FontFaceSet view (CDP reports nothing for some uppercase/letter-spaced text): the first family in the stack
              // with a LOADED face whose weight/style/range match, else the first family that has faces at all.
              const cs = getComputedStyle(leaf); const w = Number(cs.fontWeight); const st = cs.fontStyle;
              const text = ((tn && tn.nodeValue) || '').trim();
              const inRange = (ur, cp) => ur.split(',').some((p) => { const m = p.trim().replace(/^U\+/i, '').split('-'); const a = parseInt(m[0], 16); const b = m[1] ? parseInt(m[1], 16) : a; return cp >= a && cp <= b; });
              const wOk = (fw) => { const [a, b] = String(fw).split(' ').map(Number); return b ? w >= a && w <= b : a === w; };
              let face = null; let oldWidth = null; let oldFile = null;
              for (const fam of cs.fontFamily.split(',').map((s) => s.trim().replace(/^["']|["']$/g, ''))) {
                const faces = [...document.fonts].filter((f) => f.family.replace(/^["']|["']$/g, '') === fam);
                if (!faces.length) continue;
                const hit = faces.find((f) => f.status === 'loaded' && wOk(f.weight) && f.style === st && [...text].every((ch) => inRange(f.unicodeRange, ch.codePointAt(0))));
                face = hit ? `${fam} ${hit.weight} ${hit.style} loaded` : `${fam} (no loaded ${w} ${st} face covering the text)`;
                if (hit) {
                  // Counterfactual: the same text in the OLD file for this exact family/weight/style, when one is given.
                  const old = (oldMap[fam] || []).find((o) => Number(o.weight) === w && o.style === st);
                  if (old) {
                    const prev = leaf.style.fontFamily;
                    leaf.style.fontFamily = `"AFLDB OLD ${fam}", ${cs.fontFamily}`;
                    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
                    const r2 = document.createRange(); r2.selectNodeContents(tn || leaf);
                    oldWidth = Math.round([...r2.getClientRects()].reduce((s2, r) => s2 + r.width, 0) * 100) / 100;
                    oldFile = old.file;
                    leaf.style.fontFamily = prev;
                    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
                  }
                  break;
                }
              }
              return { width, face, oldWidth, oldFile };
            }, { id: info.id, oldMap: Object.fromEntries(Object.entries(OLD_B64).map(([k, v]) => [k, v.map(({ b64, ...o }) => o)])) });
            if (again !== null) { info.width = again.width; info.face = again.face; if (again.oldFile) { info.oldWidth = again.oldWidth; info.oldFile = again.oldFile; } }
            let platform = [];
            try {
              const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: doc.nodeId, selector: `[data-afldb-m~="${info.id.replace(/\s/g, '_').replace(/"/g, '\\"')}"]` });
              if (nodeId) platform = (await cdp.send('CSS.getPlatformFontsForNode', { nodeId })).fonts;
            } catch { /* node vanished */ }
            const { id, ...rest } = info;
            rows.push({ key: `${vp.width}|${route}|${id}`, ...rest, platform: platform.map((p) => `${p.familyName}${p.postScriptName ? ` (${p.postScriptName})` : ''}${p.isCustomFont ? ' web' : ' system'} x${p.glyphCount}`) });
          }
          if (route === '/' && vp.width === 1440) {
            fontFaces = await page.evaluate(() => {
              const faces = [];
              for (const sheet of document.styleSheets) {
                let rules; try { rules = sheet.cssRules; } catch { continue; }
                for (const r of rules) if (r instanceof CSSFontFaceRule) {
                  const s = r.style; const g = (p) => s.getPropertyValue(p).trim();
                  faces.push({ family: g('font-family'), weight: g('font-weight'), style: g('font-style'), display: g('font-display'),
                    unicodeRange: g('unicode-range'), src: g('src').replace(/url\("?[^)"]*\/([^/")]+)"?\)/g, 'url($1)'),
                    ascent: g('ascent-override'), descent: g('descent-override'), lineGap: g('line-gap-override'), sizeAdjust: g('size-adjust') });
                }
              }
              return faces;
            });
          }
        }
        await context.close();
      }
      result.designs[design] = { base: baseUrl, rows, fontRequests: [...fontRequests].sort(), fontFaces };
    }
  } finally { await browser.close(); }
  fs.writeFileSync(out, JSON.stringify(result, null, 1));
  const n = Object.fromEntries(Object.entries(result.designs).map(([d, v]) => [d, [v.rows.length, v.fontFaces.length]]));
  console.log(JSON.stringify({ out, rowsAndFaces: n, aborted: result.aborted.length }));
})().catch((e) => { console.error('FAILED', e && e.stack); process.exit(1); });
