// Stream O (copied from Stream F) ISSUE-406: per run and width, totals over the 8 admin routes x 2 directions.
// covered = steps with any sample point under another element (full or partial), split by what covered it;
// offscreen = steps whose focus-rect centre was outside the viewport (exact counter).
const path = require('path');
for (const f of process.argv.slice(2)) {
  const o = require(path.resolve(f)); const tot = {};
  for (const r of o.rows) for (const d of ['fwd', 'rev']) {
    const x = r[d]; if (!x) continue; const t = (tot[r.w] = tot[r.w] || { walks: 0, steps: 0, full: 0, partial: 0, centre: 0, off: 0, railOff: 0, railCovered: 0, railFull: 0, railClip: 0, railClipMax: 0, ringSteps: 0, ringL: 0, ringR: 0, ringT: 0, ringB: 0, ringLmax: 0, ringRmax: 0, ringTmax: 0, ringBmax: 0, accentClipped: 0, accentWalks: 0, by: {} });
    t.walks += 1; t.steps += x.steps; t.full += x.full; t.partial += x.partial; t.centre += x.centreCovered; t.off += x.offCentre || 0; t.railOff += x.railOff || 0; t.railCovered += x.railCovered || 0; t.railFull += x.railFull || 0; t.railClip += x.railClip || 0; t.railClipMax = Math.max(t.railClipMax, x.railClipMax || 0); for (const k of ['L','R','T','B']) { t['ring'+k] += x['ring'+k] || 0; t['ring'+k+'max'] = Math.max(t['ring'+k+'max'], x['ring'+k+'max'] || 0); } t.ringSteps += x.ringSteps || 0; if (x.current) { t.accentWalks += 1; if (x.current.accentClipped) t.accentClipped += 1; }
    for (const b of x.bad) if (b.cov > 0) t.by[b.by] = (t.by[b.by] || 0) + 1;
  }
  for (const [w, t] of Object.entries(tot)) console.log(`${path.basename(f, '.json')} ${w}: walks ${t.walks} steps ${t.steps} full ${t.full} partial ${t.partial} centre-covered ${t.centre} offscreen-centre ${t.off} | RAIL: offscreen ${t.railOff}, covered ${t.railCovered} (wholly ${t.railFull}), partly clipped ${t.railClip} (max ${t.railClipMax}px) | RING (rail steps ${t.ringSteps}): clipped L ${t.ringL} (max ${t.ringLmax}px) R ${t.ringR} T ${t.ringT} (max ${t.ringTmax}px) B ${t.ringB} (max ${t.ringBmax}px) | ACCENT clipped ${t.accentClipped}/${t.accentWalks} walks | covered-by ${JSON.stringify(t.by)}`);
}
