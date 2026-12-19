'use strict';
// fontkit verification of the Stats Desk Plex files against the Google files the previous build served for the same
// weight: name table, version, weight class, italic angle, hinting tables, code points served before but not now
// (under IBM's declared ranges), and advance width of a fixed sample (em). Usage: node plex-verify.cjs <repo> <fontdir> <scratch>
const fs = require('node:fs');
const path = require('node:path');
const [repo, dir, scratch] = process.argv.slice(2);
const fkm = require(path.join(repo, 'node_modules/next/dist/compiled/@next/font/dist/fontkit'));
const fk = fkm.default || fkm; const open = fk.create || (fk.default && fk.default.create) || fk;
const SAMPLE = 'Matches Ladder after Round 1 Browse the record Most Finals Hosted 0123456789 Pos P W L D %';
const parse = (r) => r.split(',').map((x) => x.trim().replace(/^U\+/i, '')).flatMap((x) => { const [a, b] = x.split('-'); const lo = parseInt(a, 16); const hi = b ? parseInt(b, 16) : lo; const o = []; for (let c = lo; c <= hi; c++) o.push(c); return o; });
const SANS_L1 = 'U+0000, U+000D, U+0020-007E, U+00A0-00A3, U+00A4-00FF, U+0131, U+0152-0153, U+02C6, U+02DA, U+02DC, U+2013-2014, U+2018-201A, U+201C-201E, U+2020-2022, U+2026, U+2030, U+2039-203A, U+2044, U+2074, U+20AC, U+2122, U+2212, U+FB01-FB02';
const SANS_PI = 'U+0E3F, U+2032-2033, U+2070, U+2075-2079, U+2080-2081, U+2083, U+2085-2089, U+2113, U+2116, U+2126, U+212E, U+2150-2151, U+2153-215E, U+2190-2199, U+21A9-21AA, U+21B0-21B3, U+21B6-21B7, U+21BA-21BB, U+21C4, U+21C6, U+2202, U+2206, U+220F, U+2211, U+221A, U+221E, U+222B, U+2248, U+2260, U+2264-2265, U+25CA, U+2713, U+274C, U+2B0E-2B11, U+EBE1-EBE7, U+ECE0, U+EFCC';
const MONO_L1 = 'U+0020-007E, U+00A0-00FF, U+0131, U+0152-0153, U+02C6, U+02DA, U+02DC, U+2013-2014, U+2018-201A, U+201C-201E, U+2020-2022, U+2026, U+2030, U+2039-203A, U+2044, U+20AC, U+2122, U+2212, U+FB01-FB02';
const MONO_PI = 'U+03C0, U+0E3F, U+2000-200D, U+2010-2012, U+2015, U+2028-2029, U+202F, U+2032-2033, U+203E, U+205F, U+2070, U+2074-2079, U+2080-2089, U+2113, U+2116, U+2126, U+212E, U+2150-2151, U+2153-215E, U+2190-2199, U+21A9-21AA, U+21B0-21B3, U+21B6-21B7, U+21BA-21BB, U+21C4, U+21C6, U+2202, U+2206, U+220F, U+2211, U+2215, U+2219-221A, U+221E, U+222B, U+2236, U+2248, U+2260, U+2264-2265, U+2400-2421, U+2500-259F, U+25CA, U+2713, U+274C, U+2B0E-2B11, U+3000, U+FEFF, U+FFFD';
const G = (f) => path.join(scratch, f);
// Previous build: Classic's latin Google files (sans variable 400-600, mono 400 and 500) and the design's Google 700 / 600.
const rows = [
  ['Sans', 400, 'Regular', G('classic-google/26d4368bf94c0ec4-s.p.woff2')],
  ['Sans', 500, 'Medium', G('classic-google/26d4368bf94c0ec4-s.p.woff2')],
  ['Sans', 600, 'SemiBold', G('classic-google/26d4368bf94c0ec4-s.p.woff2')],
  ['Sans', 700, 'Bold', G('google/666245a38dc13cf3-s.woff2')],
  ['Mono', 400, 'Regular', G('classic-google/cdec7fa3927eb560-s.p.woff2')],
  ['Mono', 500, 'Medium', G('classic-google/af5dd2b5d3f396f3-s.p.woff2')],
  ['Mono', 600, 'SemiBold', G('google/d9a2293b6b8212a5-s.woff2')],
];
const adv = (font, wght) => { const ids = font.glyphsForString(SAMPLE).map((g) => g.id); if (font.variationAxes && font.variationAxes.wght) return null; const f = font; const sum = ids.reduce((t, id) => t + f.getGlyph(id).advanceWidth, 0); return Math.round(sum / font.unitsPerEm * 1000) / 1000; }; // unkerned advances
const out = [];
for (const [kind, w, name, oldFile] of rows) {
  const l1 = path.join(dir, `ibm-plex-${kind.toLowerCase()}`, `IBMPlex${kind}-${name}-Latin1.woff2`);
  const pi = path.join(dir, `ibm-plex-${kind.toLowerCase()}`, `IBMPlex${kind}-${name}-Pi.woff2`);
  const fl1 = open(fs.readFileSync(l1)); const fpi = open(fs.readFileSync(pi)); const old = open(fs.readFileSync(oldFile));
  const ranges = new Set([...parse(kind === 'Sans' ? SANS_L1 : MONO_L1), ...parse(kind === 'Sans' ? SANS_PI : MONO_PI)]);
  const servedNow = new Set([...fl1.characterSet.filter((c) => parse(kind === 'Sans' ? SANS_L1 : MONO_L1).includes(c)), ...fpi.characterSet.filter((c) => parse(kind === 'Sans' ? SANS_PI : MONO_PI).includes(c))]);
  const lost = old.characterSet.filter((c) => !servedNow.has(c)).map((c) => `U+${c.toString(16).toUpperCase().padStart(4, '0')}`);
  const tables = (f) => Object.keys(f.directory.tables);
  out.push({
    file: `IBMPlex${kind}-${name}-{Latin1,Pi}`, weight: w,
    name: `${fl1.familyName} / ${fl1.subfamilyName}`, version: fl1.version, usWeightClass: fl1['OS/2'].usWeightClass, italicAngle: fl1.italicAngle,
    hinted: ['fpgm', 'prep', 'cvt '].every((t) => tables(fl1).includes(t)), axes: Object.keys(fl1.variationAxes || {}).join(',') || 'none',
    previous: `${path.basename(oldFile)} (${old.familyName}, ${old.version}${old.variationAxes && old.variationAxes.wght ? `, variable wght ${old.variationAxes.wght.min}-${old.variationAxes.wght.max}` : ''})`,
    previousHinted: ['fpgm', 'prep'].every((t) => tables(old).includes(t)),
    codepointsPreviousNotNow: lost, advanceEm: { now: adv(fl1, w), previous: adv(old, w) }, rangesListed: ranges.size,
  });
}
console.log(JSON.stringify(out, null, 1));
