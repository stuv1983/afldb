'use strict';
// S6a R5 (worker, brief 114; host scratch): for frames whose height differs old vs new (privacy 834/1440), compare the rows above the first differing row (top-aligned)
// and the rows below the last differing row (bottom-aligned) to show the page differs only in one vertical band (the cookie table).
// Usage: node s6ar5-adhoc-sizediff.cjs <repo-with-sharp> <oldDir> <newDir> <rel>...
const path = require('node:path'); const { createRequire } = require('node:module');
const [repo, oldDir, newDir, ...rels] = process.argv.slice(2);
const sharp = createRequire(path.join(repo, 'package.json'))('sharp');
(async () => {
  for (const rel of rels) {
    const a = await sharp(path.join(newDir, rel)).raw().toBuffer({ resolveWithObject: true });
    const b = await sharp(path.join(oldDir, rel)).raw().toBuffer({ resolveWithObject: true });
    const w = a.info.width, ch = a.info.channels, ha = a.info.height, hb = b.info.height; const rowBytes = w * ch;
    const rowEq = (ya, yb) => Buffer.compare(a.data.subarray(ya * rowBytes, (ya + 1) * rowBytes), b.data.subarray(yb * rowBytes, (yb + 1) * rowBytes)) === 0;
    let top = 0; while (top < Math.min(ha, hb) && rowEq(top, top)) top++;
    let bot = 0; while (bot < Math.min(ha, hb) - top && rowEq(ha - 1 - bot, hb - 1 - bot)) bot++;
    console.log(`${rel} new ${w}x${ha} old ${w}x${hb} equalTopRows ${top} equalBottomRows ${bot} differingBand new y${top}-${ha - bot - 1} (${ha - bot - top} rows) old y${top}-${hb - bot - 1} (${hb - bot - top} rows)`);
  }
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
