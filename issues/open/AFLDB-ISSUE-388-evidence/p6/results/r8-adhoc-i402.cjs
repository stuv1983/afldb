'use strict';
// ISSUE-402 on the DEV cluster (Classic, anonymous): AFLW club names through /search?scope=aflw and the suggestions. Reads only; a scoped search is never an nl_search_log write.
// Usage: node r8-adhoc-i402.cjs <kit> <repo> <out.json>   (AFLDB_P5_TELEMETRY_DIR required)
const path=require('node:path'),fs=require('node:fs');const [K,repo,out]=process.argv.slice(2);
const {makeTarget,readEnv,betaCookie}=require(path.join(K,'lib-telemetry.cjs'));
const WANT=[['Adelaide','ade'],['Melbourne','mel'],['St Kilda','stk'],['Fremantle','fre'],['Port Adelaide','pta'],['West Coast','wce'],['Kuwarna','ade'],['Narrm','mel'],['Crows','ade'],['Carlton','car'],['North Melbourne','kan']];
(async()=>{const env=readEnv(path.join(repo,'.env'));const cookie=`afldb_beta=${betaCookie(env)}; afldb_consent=declined`;
const t=makeTarget({cls:'cluster',base:'http://localhost:3100',build:'dev-r8',tool:'r8-i402',telemetryDir:process.env.AFLDB_P5_TELEMETRY_DIR});const txt=r=>Buffer.from(r.body||'').toString('utf8');const res=[];
for(const [q,code] of WANT){const r=await t.get('/search?q='+encodeURIComponent(q)+'&scope=aflw',{cookie});const h=txt(r);const links=[...h.matchAll(/href="\/aflw\/clubs\/([a-z0-9-]+)"/g)].map(m=>m[1]);const uniq=[...new Set(links)];
const a=await t.get('/api/search/autocomplete?q='+encodeURIComponent(q)+'&scope=aflw',{cookie});const j=JSON.parse(txt(a));const rows=Array.isArray(j)?j:(j.results||j.items||j.suggestions||[]);const clubs=rows.filter(x=>x.type==='aflw_club');
const ok=r.status===200&&uniq[0]===code&&a.status===200&&clubs[0]&&clubs[0].slug===code&&!/data-ds-page/.test(h);res.push({q,code,ok:!!ok,page:uniq,suggestions:clubs.map(c=>[c.slug,c.title,c.subtitle])});console.log((ok?'PASS':'FAIL')+` "${q}" page: ${uniq.join(', ')}; suggestions: ${clubs.map(c=>c.slug+' '+c.title+' ('+c.subtitle+')').join('; ')}`);}
const rep=t.report();const ok=res.every(x=>x.ok)&&rep.logging===0;fs.writeFileSync(out,JSON.stringify({at:new Date().toISOString(),results:res,logging:rep.logging,verdict:ok?'PASS':'FAIL'},null,1));console.log('I402 '+(ok?'PASS ':'FAIL ')+res.filter(x=>x.ok).length+'/'+res.length+' logging '+rep.logging);process.exit(ok?0:1);})().catch(e=>{console.error('FAILED',e.message);process.exit(3)});
