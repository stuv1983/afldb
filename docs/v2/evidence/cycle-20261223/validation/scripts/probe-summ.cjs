// Stream V: one line per probe row. usage: node probe-summ.cjs <probe.json>...
'use strict';
const fs = require('fs');
const w = (r) => r ? `steps ${r.steps} full ${r.full} partial ${r.partial} centreCovered ${r.centreCovered} listboxCovered ${r.listboxCovered} offCentre ${r.offCentre || 0}${r.railCovered ? ` railCovered ${r.railCovered}` : ''}${r.railClip ? ` railClip ${r.railClip}` : ''}${r.bad && r.bad.length ? ` bad[0] ${JSON.stringify(r.bad[0])}` : ''}` : 'n/a';
for (const f of process.argv.slice(2)) {
  const o = JSON.parse(fs.readFileSync(f, 'utf8'));
  console.log(`== ${o.label} ${o.engine} ${o.version} mode ${o.mode} rows ${o.rows.length} errors ${o.errors.length}${o.login ? ` login->${o.login}` : ''}`);
  for (const e of o.errors) console.log(`   ERROR ${JSON.stringify(e)}`);
  for (const r of o.rows) {
    if (o.mode === 'search') {
      const at = r.afterTab || {}; const f1 = at.focus || {};
      console.log(`   w${r.w} ${r.path} onLoad.open ${r.onLoad && r.onLoad.open} | typed open ${r.typed && r.typed.open} options ${r.typed && r.typed.options} | afterTab open ${at.open} expanded ${at.expanded} focus ${f1.tag}:${f1.text} centre ${f1.centre} byListbox ${f1.byListbox} | escape open ${r.escape && r.escape.open} | enterTo ${r.enterTo} | click ${r.click && r.click.to}`);
      console.log(`      fwd ${w(r.fwd)}`); console.log(`      rev ${w(r.rev)}`);
    } else {
      console.log(`   w${r.w} ${r.route} status ${r.status ?? ''}`); console.log(`      fwd ${w(r.fwd)}`); console.log(`      rev ${w(r.rev)}`);
    }
  }
}
