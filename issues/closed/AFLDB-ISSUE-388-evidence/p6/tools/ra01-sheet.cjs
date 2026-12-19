// deploy | ISSUE-388 P6 RA-01 before-over-after comparison sheets for scroll-cue frames
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P6 RA-01 (19 Dec 2026), shape of c1-sheet.cjs. Run from a workspace repo dir (so node_modules/sharp resolves).
// usage: node ra01-sheet.cjs <out-dir> <before-shots-dir> <after-shots-dir> <name.png> [<name.png> ...]
// For each frame name (a region clip written by ra01-probe.cjs --shots, "...__start.png" or "...__max.png"): one sheet, BEFORE over AFTER, plus an x4 zoom of the edge
// that matters (right 80 px for a __start frame, left 80 px for a __max frame), before | after.
const fs = require('node:fs'); const path = require('node:path'); const sharp = require(path.resolve('node_modules/sharp'));
const [out, bd, ad, ...names] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const label = (t, w) => Buffer.from(`<svg width="${w}" height="22"><rect width="100%" height="100%" fill="#222"/><text x="6" y="16" font-family="Arial" font-size="13" fill="#fff">${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></svg>`);
(async () => {
  let n = 0;
  for (const name of names) {
    const b = path.join(bd, name); const a = path.join(ad, name); if (!fs.existsSync(b) || !fs.existsSync(a)) { console.log('skip', name); continue; }
    const mb = await sharp(b).metadata(); const ma = await sharp(a).metadata(); const W = Math.max(mb.width, ma.width); const base = name.replace(/\.png$/, '');
    await sharp({ create: { width: W, height: 22 + mb.height + 22 + ma.height, channels: 3, background: '#888' } }).composite([
      { input: label(`${base} BEFORE`, W), top: 0, left: 0 }, { input: b, top: 22, left: 0 }, { input: label(`${base} AFTER (injected)`, W), top: 22 + mb.height, left: 0 }, { input: a, top: 44 + mb.height, left: 0 }]).png().toFile(path.join(out, `${base}.png`));
    const right = /__start\.png$/.test(name); const z = async (f, m) => sharp(f).extract({ left: right ? Math.max(0, m.width - 80) : 0, top: 0, width: Math.min(80, m.width), height: Math.min(m.height, 160) }).resize({ width: 320, kernel: 'nearest' }).png().toBuffer();
    const zb = await z(b, mb); const za = await z(a, ma); const hb = (await sharp(zb).metadata()).height; const ha = (await sharp(za).metadata()).height;
    await sharp({ create: { width: 660, height: 22 + Math.max(hb, ha), channels: 3, background: '#888' } }).composite([
      { input: label(`${base.slice(-60)} ${right ? 'right' : 'left'} edge x4: before | after`, 660), top: 0, left: 0 }, { input: zb, top: 22, left: 0 }, { input: za, top: 22, left: 340 }]).png().toFile(path.join(out, `${base}-zoom.png`));
    n += 1;
  }
  console.log('sheets', n);
})();
