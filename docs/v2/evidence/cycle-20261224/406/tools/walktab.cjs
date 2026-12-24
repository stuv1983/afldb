// usage: node walktab.cjs <design> [afterTag=f1] : markdown rows, before (b0) and after, per walk kind and engine
const design = process.argv[2]; const after = process.argv[3] || 'f1'; const kinds0 = { w: 'consent declined, 320/390/1024/1440 x 800', wn: 'banner unanswered, 1440x800', wn6: 'banner unanswered, 390x600', wn5: 'banner unanswered, 320x568' };
const load = (t, f, e) => { try { return require(require("path").resolve("res", `${t}-${design}-${f}-${e}.json`)); } catch { return null; } };
const kinds = design === 'adm' ? { w: 'consent declined, 390x800 (signed in)' } : kinds0;
const H = { w: 800, wn: 800, wn6: 600, wn5: 568 };
const stat = (d, f) => { if (!d) return null; const r = d.rows.filter((x) => !x.inChrome); const vh = () => H[f];
  const off = r.filter((x) => x.centre === 'offscreen'); const tall = off.filter((x) => x.bottom - x.top > vh(x) / 2).length;
  return { steps: d.rows.length, cov: r.filter((x) => x.covered).length, part: r.filter((x) => x.partChrome).length, clip: r.filter((x) => x.partClip).length, off: off.length, tall, err: d.errors.length }; };
const cell = (s) => (s ? `${s.steps} / ${s.cov} / ${s.part} / ${s.clip} / ${s.off} (${s.tall} tall)${s.err ? ` / err ${s.err}` : ''}` : 'not run');
console.log(`| ${design} walk | Engine | Before: steps / covered / partly under chrome / partly clipped / centre off-screen | After |`);
console.log('|---|---|---|---|');
for (const [f, label] of Object.entries(kinds)) for (const e of ['chromium', 'firefox', 'webkit']) {
  const b = stat(load('b0', f, e), f); const a = stat(load(after, f, e), f); if (!b && !a) continue;
  console.log(`| ${label} | ${e} | ${cell(b)} | ${cell(a)} |`);
}
