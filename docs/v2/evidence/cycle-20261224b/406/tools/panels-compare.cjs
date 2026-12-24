// compares before/after desktop dumps and summarises phone rows
const fs=require('fs');const [a,b]=process.argv.slice(2).map(f=>JSON.parse(fs.readFileSync(f)));
const k=x=>[x.e,x.w,x.r].join(' ');const B=new Map(b.map(x=>[k(x),x]));let same=0,diff=[];
for(const x of a.filter(x=>x.desktop)){const y=B.get(k(x));const g0=JSON.stringify(x.g0)===JSON.stringify(y.g0),g1=JSON.stringify(x.g1)===JSON.stringify(y.g1),s=x.s1===y.s1;if(g0&&g1&&s)same++;else diff.push(`${k(x)} closed ${g0} open ${g1} (${x.g1.filter((v,i)=>v!==y.g1[i]).length} rects of ${x.g1.length}) shot ${s} overflow ${x.open}->${y.open}`)}
console.log('desktop identical',same,'different',diff.length);diff.forEach(d=>console.log(' ',d));
for(const [n,z] of [['before',a],['after',b]]){const m=z.filter(x=>!x.desktop);for(const e of ['firefox','chromium'])for(const w of [390,320])console.log(n,e,w,m.filter(x=>x.e===e&&x.w===w).map(x=>`${x.r.replace('/seasons/','')}:${x.closed}/${x.open} t${x.scrolled}/${x.wide}`).join('  '))}
