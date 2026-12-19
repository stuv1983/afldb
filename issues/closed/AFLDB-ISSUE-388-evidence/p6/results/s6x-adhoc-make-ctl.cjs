'use strict';
// s6x (brief 106) negative-control copy of ph-probe.cjs: the ONLY differences are (1) the require of lib-telemetry (the copy lives one directory down) and
// (2) one inserted statement in mkCtx that, when S6X_CHURN=1, adds an init script which rewrites every input[placeholder] every 15 ms to
// "<current text without trailing U+200B><1 or 2 U+200B>", so the attribute is never equal to a configured string for 300 ms (a never-completing placeholder).
// The shipped ph-probe.cjs is not modified. Output: s6x/ph-probe-ctl.cjs
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto');
const K = '/mnt/ssd/afldb-i388-p6-kit';
const src = fs.readFileSync(path.join(K, 'ph-probe.cjs'), 'utf8');
const a1 = "require('./lib-telemetry.cjs')"; const b1 = "require('../lib-telemetry.cjs')";
const a2 = "  return ctx;\n}\nasync function open(";
const ins = "  if (process.env.S6X_CHURN === '1') await ctx.addInitScript(() => { const ZW = String.fromCharCode(0x200b); let flip = 0; setInterval(() => { flip ^= 1; document.querySelectorAll('input[placeholder]').forEach((e) => { const cur = (e.getAttribute('placeholder') || '').split(ZW).join(''); e.setAttribute('placeholder', cur + (flip ? ZW : ZW + ZW)); }); }, 15); }); // S6X CONTROL ONLY\n";
const b2 = ins + a2;
const n1 = src.split(a1).length - 1; const n2 = src.split(a2).length - 1;
if (n1 !== 1 || n2 !== 1) { console.error('anchor counts', n1, n2); process.exit(1); }
const out = src.replace(a1, b1).replace(a2, b2);
const dst = path.join(K, 's6x', 'ph-probe-ctl.cjs');
fs.writeFileSync(dst, out);
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
console.log('source sha256', sha(src)); console.log('control sha256', sha(out)); console.log('inserted line:', ins.trim()); console.log('written', dst);
