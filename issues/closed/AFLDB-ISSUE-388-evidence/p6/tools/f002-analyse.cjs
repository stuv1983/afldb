const fs=require('fs');const dir=process.argv[2];const sum=(r,f)=>r.reduce((n,x)=>n+f(x),0);
const ph=['before','injected','injectedv2'];
console.log('design phase | regions pages | .focus tests fails(from0/max) [fixed-nav] | Tab inRegion fails [fixed] | ShiftTab inRegion fails [fixed] | failing regions | console | errors');
const rem={};
for(const d of ['fr','ca','sd'])for(const p of ph){const j=JSON.parse(fs.readFileSync(`${dir}/F-${d}-${p}.json`));const r=j.rows;const pages=new Set(r.map(x=>x.path+'@'+x.w)).size;
 const fr=r.filter(x=>x.fails||x.tab.fails||x.stab.fails);
 console.log(d,p.padEnd(10),'|',r.length,pages,'|',sum(r,x=>x.tested),sum(r,x=>x.fails),`(${sum(r,x=>x.fails0)}/${sum(r,x=>x.failsMax)}) [${sum(r,x=>x.fixed||0)}]`,'|',sum(r,x=>x.tab.inRegion),sum(r,x=>x.tab.fails),`[${sum(r,x=>x.tab.fixed||0)}]`,'|',sum(r,x=>x.stab.inRegion),sum(r,x=>x.stab.fails),`[${sum(r,x=>x.stab.fixed||0)}]`,'|',fr.length,'|',j.console.length,'|',j.errors.length);
 rem[d+p]=fr;}
for(const d of ['fr','ca','sd'])for(const p of ['injectedv2']){const m={};for(const x of rem[d+p]){const why=(x.bad[0]||x.tab.bad[0]||x.stab.bad[0]||{why:'?'}).why.replace(/[\d.]+px/,'Npx');const key=`${x.cls.split(' ')[0]} w${x.w} pins${x.pins} :: ${why}`;m[key]=m[key]||{n:0,f:0,t:0,s:0,ex:x.path,kind:x.kind,win:x.win,over:x.over,txt:(x.bad[0]||x.tab.bad[0]||x.stab.bad[0]||{}).text};const o=m[key];o.n++;o.f+=x.fails;o.t+=x.tab.fails;o.s+=x.stab.fails}
 console.log('\nREMAINING',d,p);for(const [k,o] of Object.entries(m).sort((a,b)=>(b[1].f+b[1].t+b[1].s)-(a[1].f+a[1].t+a[1].s)).slice(0,12))console.log(' ',k,'regions',o.n,'focus',o.f,'tab',o.t,'stab',o.s,'| e.g.',o.ex.slice(0,50),o.kind,'win',o.win,'over',o.over,JSON.stringify(o.txt))}
