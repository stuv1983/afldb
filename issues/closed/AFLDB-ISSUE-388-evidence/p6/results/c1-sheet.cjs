const sharp = require(require('path').resolve('node_modules/sharp'));
const fs = require('fs'); const path = require('path');
const dir = process.argv[2]; const out = path.join(dir, '..', 'compare'); fs.mkdirSync(out, { recursive: true });
const ids = ['sf', 'qf', 'ef', 'gf', 'pf', 'venue-vp', 'seasons', 'periods-4866'];
const label = (t, w) => Buffer.from(`<svg width="${w}" height="22"><rect width="100%" height="100%" fill="#222"/><text x="6" y="16" font-family="Arial" font-size="14" fill="#fff">${t}</text></svg>`);
(async () => {
  for (const id of ids) for (const s of ['light', 'dark']) {
    const b = path.join(dir, `${id}-1024-${s}-before.png`), a = path.join(dir, `${id}-1024-${s}-after.png`);
    if (!fs.existsSync(b) || !fs.existsSync(a)) { console.log('skip', id, s); continue; }
    const mb = await sharp(b).metadata(), ma = await sharp(a).metadata();
    const W = Math.max(mb.width, ma.width);
    // full: before over after
    const H = 22 + mb.height + 22 + ma.height;
    await sharp({ create: { width: W, height: H, channels: 3, background: '#888' } }).composite([
      { input: label(`${id} 1024 ${s} BEFORE (11eabb7a)`, W), top: 0, left: 0 }, { input: b, top: 22, left: 0 },
      { input: label(`${id} 1024 ${s} AFTER C1 (a557e41b)`, W), top: 22 + mb.height, left: 0 }, { input: a, top: 44 + mb.height, left: 0 }]).png().toFile(path.join(out, `${id}-1024-${s}.png`));
    // zoom: right 80 px of each, x4
    const z = async (f, m) => sharp(f).extract({ left: m.width - 80, top: 0, width: 80, height: Math.min(m.height, 160) }).resize({ width: 320, kernel: 'nearest' }).png().toBuffer();
    const zb = await z(b, mb), za = await z(a, ma); const hb = (await sharp(zb).metadata()).height, ha = (await sharp(za).metadata()).height;
    await sharp({ create: { width: 660, height: 22 + Math.max(hb, ha), channels: 3, background: '#888' } }).composite([
      { input: label(`${id} ${s} right edge x4: before | after`, 660), top: 0, left: 0 }, { input: zb, top: 22, left: 0 }, { input: za, top: 22, left: 340 }]).png().toFile(path.join(out, `${id}-1024-${s}-zoom.png`));
  }
  console.log('done', fs.readdirSync(out).length);
})();
