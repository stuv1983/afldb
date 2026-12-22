// Stream O (copied from Stream F) result summariser. usage: node summ.cjs <results/*.json...>
const fs = require('node:fs');
const s = (x) => (x ? `${x.steps} steps, full ${x.full}, partial ${x.partial}, centre ${x.centreCovered}, listbox ${x.listboxCovered}, offscreen-centre ${x.offCentre || 0}` : '-');
for (const f of process.argv.slice(2)) {
  const o = JSON.parse(fs.readFileSync(f, 'utf8'));
  console.log(`== ${o.label} (${o.engine} ${o.version}) errors ${o.errors.length}${o.errors.length ? ' ' + JSON.stringify(o.errors).slice(0, 300) : ''}`);
  for (const r of o.rows) {
    if (o.mode === 'search') {
      console.log(` ${r.w}: onLoad open ${r.onLoad && r.onLoad.open} expanded ${r.onLoad && r.onLoad.expanded} | fwd ${s(r.fwd)} | rev ${s(r.rev)}`);
      console.log(`   typed open ${r.typed && r.typed.open}; after Tab open ${r.afterTab && r.afterTab.open} expanded ${r.afterTab && r.afterTab.expanded} focus "${r.afterTab && r.afterTab.focus.text}" centre ${r.afterTab && r.afterTab.focus.centre}; Tab2 open ${r.afterTab2 && r.afterTab2.open} expanded ${r.afterTab2 && r.afterTab2.expanded} focus "${r.afterTab2 && r.afterTab2.focus.text}" centre ${r.afterTab2 && r.afterTab2.focus.centre}; Down ${r.down1 && r.down1.activedescendant}; Escape open ${r.escape && r.escape.open} value "${r.escape && r.escape.value}" ad ${r.escape && r.escape.activedescendant}; Down again open ${r.reopen && r.reopen.open} ad ${r.reopen && r.reopen.activedescendant}; Enter -> ${r.enterTo}; click "${r.click && r.click.option && r.click.option.slice(0, 18)}" -> ${r.click && r.click.to}`);
      for (const d of ['fwd', 'rev']) for (const b of (r[d] ? r[d].bad : [])) console.log(`     ${d} k${b.k} ${b.tag} "${b.text}" by ${b.by} centre ${b.centre}`);
    } else if (o.mode === 'admin') {
      console.log(` ${r.w} ${r.route} ${r.status} at ${r.at} | fwd ${s(r.fwd)} | rev ${s(r.rev)} | chrome ${JSON.stringify(r.chrome)}`);
      for (const d of ['fwd', 'rev']) for (const b of (r[d] ? r[d].bad : [])) console.log(`     ${d} k${b.k} ${b.tag} "${b.text}" top ${b.top} by ${b.by} centre ${b.centre}`);
    } else if (o.mode === 'menus') {
      console.log(` ${r.w} ${r.route} ${r.toggle}: opened ${JSON.stringify(r.opened)} | tabOut ${r.tabOut ? `k${r.tabOut.k} expanded ${r.tabOut.expanded} visible ${r.tabOut.panelVisible} focus "${r.tabOut.focus && r.tabOut.focus.text}" vis ${r.tabOut.focus && r.tabOut.focus.visFrac} by ${r.tabOut.focus && r.tabOut.focus.by} centre ${r.tabOut.focus && r.tabOut.focus.centre}` : 'never left'} | revOut ${r.revOut ? `k${r.revOut.k} expanded ${r.revOut.expanded} visible ${r.revOut.panelVisible} focus "${r.revOut.focus && r.revOut.focus.text}" vis ${r.revOut.focus && r.revOut.focus.visFrac} cov ${r.revOut.focus && r.revOut.focus.covFrac} by ${r.revOut.focus && r.revOut.focus.by} centre ${r.revOut.focus && r.revOut.focus.centre}` : 'never'} | shiftBack ${JSON.stringify(r.shiftBack)} | escape ${JSON.stringify(r.escape)} | outside ${JSON.stringify(r.outsidePress)}`);
    } else if (o.mode === 'trail') {
      console.log(` ${r.w} ${r.route} ${r.status} trail "${r.trail}" gridLinks ${JSON.stringify(r.gridLinks)}`);
    }
  }
}
