'use strict';
// After a build: every font file the build emitted (.next/static/media) by SHA-256, matched to the committed
// self-hosted files (src/lib/fonts/site-design/**); every @font-face in the built CSS with its family, weight,
// style and file, so each design face is shown to point at a committed file and only Classic faces at others.
// Usage: node media-check.cjs <workspace-repo> <out.json>
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const [repo, out] = process.argv.slice(2);
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const fontDir = path.join(repo, 'src/lib/fonts/site-design');
const committed = {};
for (const sub of fs.readdirSync(fontDir, { withFileTypes: true })) if (sub.isDirectory())
  for (const f of fs.readdirSync(path.join(fontDir, sub.name))) if (f.endsWith('.woff2')) committed[sha(path.join(fontDir, sub.name, f))] = `${sub.name}/${f}`;
const mediaDir = path.join(repo, '.next/static/media');
const media = fs.readdirSync(mediaDir).filter((f) => /\.(woff2?|ttf|otf)$/.test(f)).map((f) => {
  const h = sha(path.join(mediaDir, f)); return { file: f, bytes: fs.statSync(path.join(mediaDir, f)).size, sha256: h, committed: committed[h] || null };
});
const byFile = Object.fromEntries(media.map((m) => [m.file, m]));
const cssDir = path.join(repo, '.next/static/css');
const faces = [];
for (const c of fs.readdirSync(cssDir).filter((f) => f.endsWith('.css'))) {
  const css = fs.readFileSync(path.join(cssDir, c), 'utf8');
  for (const m of css.matchAll(/@font-face\{([^}]*)\}/g)) {
    const body = m[1]; const g = (p) => (new RegExp(`(?:^|;)${p}:([^;]*)`).exec(body) || [])[1] || '';
    const src = g('src'); const file = (/\/media\/([^)"']+)/.exec(src) || [])[1] || null;
    faces.push({ css: c, family: g('font-family').replace(/["']/g, ''), weight: g('font-weight'), style: g('font-style'),
      file, committed: file && byFile[file] ? byFile[file].committed : null, local: /local\(/.test(src) ? src : null,
      range: g('unicode-range').slice(0, 30), sizeAdjust: g('size-adjust') });
  }
}
const uniq = [...new Map(faces.map((f) => [`${f.family}|${f.weight}|${f.style}|${f.file}|${f.local}|${f.range}`, f])).values()];
const DESIGN = ['Barlow Condensed', 'Barlow', 'Source Serif 4', 'Libre Caslon Text', 'Libre Franklin', 'Courier Prime', 'AFLDB Stats Sans', 'AFLDB Stats Mono'];
const CLASSIC = ['IBM Plex Sans', 'IBM Plex Mono', 'Newsreader'];
const designFaces = uniq.filter((f) => !f.local && DESIGN.includes(f.family));
const result = {
  repo, buildId: fs.readFileSync(path.join(repo, '.next/BUILD_ID'), 'utf8').trim(),
  media: { total: media.length, committed: media.filter((m) => m.committed).length, other: media.filter((m) => !m.committed).map((m) => m.file) },
  committedFilesEmitted: [...new Set(media.filter((m) => m.committed).map((m) => m.committed))].sort(),
  committedFilesMissing: Object.values(committed).filter((c) => !media.some((m) => m.committed === c)).sort(),
  designFacesNotOnCommittedFile: designFaces.filter((f) => !f.committed),
  // F-001: no face on a committed (design) file may carry a Classic family name, and no Classic face a committed file.
  committedFilesUnderClassicFamily: uniq.filter((f) => f.committed && CLASSIC.some((c) => f.family === c || f.family === c + ' Fallback')),
  classicFamilies: [...new Set(uniq.filter((f) => !f.local && !f.committed).map((f) => `${f.family} ${f.weight} ${f.style}`))].sort(),
  fallbackFaces: uniq.filter((f) => f.local).map((f) => `${f.family}: ${f.local} size-adjust ${f.sizeAdjust}`),
  designFaces: designFaces.map((f) => `${f.family} ${f.weight} ${f.style} -> ${f.committed} [${f.range}]`),
};
fs.writeFileSync(out, JSON.stringify({ ...result, mediaDetail: media, faces: uniq }, null, 1));
console.log(JSON.stringify(result, null, 1));
