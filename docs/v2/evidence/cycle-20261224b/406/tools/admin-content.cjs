// ISSUE-406 LOW-1/LOW-2: /admin/content sideways page scroll, what causes it, and field states. Synthetic admin, never printed; nothing is saved.
// usage: node admin-content.cjs <repo> <base> <adminDir> <shotsDir> <prefix> [css to inject]
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{createRequire}=require('node:module');
const [repo,base,ADMIN,shots,prefix,css]=process.argv.slice(2); fs.mkdirSync(shots,{recursive:true});
if(!/^http:\/\/127\.0\.0\.1:38(2[5-9]|3\d)$/.test(base))process.exit(2);
const rd=f=>fs.readFileSync(path.join(ADMIN,f),'utf8').trim();
function totp(s){const A='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let b=0,v=0;const y=[];for(const c of s.toUpperCase().replace(/[^A-Z2-7]/g,'')){v=(v<<5)|A.indexOf(c);b+=5;if(b>=8){y.push((v>>>(b-8))&255);b-=8}}const m=Buffer.alloc(8);m.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));const d=crypto.createHmac('sha1',Buffer.from(y)).update(m).digest(),o=d[19]&15;return String((d.readUInt32BE(o)&0x7fffffff)%1000000).padStart(6,'0')}
(async()=>{const pw=createRequire(path.join(repo,'package.json'))('@playwright/test');let state;
for(const e of ['firefox','chromium']){const b=await pw[e].launch();
 if(!state){const c=await b.newContext();const p=await c.newPage();await p.goto(base+'/admin/login');for(const f of ['email','password'])await p.fill(`input[name=${f}]`,rd(f));await p.fill('input[name=totp]',totp(rd('totp')));await p.click('button[type=submit]');await p.waitForURL(u=>!u.pathname.startsWith('/admin/login'),{timeout:20000});state=await c.storageState();await c.close()}
 for(const w of [320,390,641,768,1024,1440]){const c=await b.newContext({viewport:{width:w,height:900},storageState:state,colorScheme:'light'});await c.addCookies([{name:'afldb_consent',value:'declined',url:base}]);const p=await c.newPage();const r=await p.goto(base+'/admin/content');await p.waitForTimeout(600);
  const over=()=>p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);const closed=await over();
  await p.evaluate(()=>document.querySelectorAll('main details').forEach(d=>{d.open=true}));if(css)await p.addStyleTag({content:css});await p.waitForTimeout(300);
  const off=await p.evaluate(()=>{const W=document.documentElement.clientWidth;const o={};for(const x of document.querySelectorAll('main *')){const q=x.getBoundingClientRect();if(q.width&&q.right>W+0.5&&!x.closest('pre')){const k=x.tagName.toLowerCase()+(x.type?`[${x.type}]`:'')+(x.className&&typeof x.className==='string'?'.'+x.className:'')+(x.id?'#'+x.id.replace(/\d+/g,'N'):'');const d=Math.round(q.right-W);o[k]=o[k]?[o[k][0]+1,Math.max(o[k][1],d)]:[1,d]}}return o});
  const geo=await p.evaluate(()=>{const f=[...document.querySelectorAll('main fieldset')].map(x=>{const s=x.querySelector('select'),i=x.querySelector('input:not([type])'),l=x.querySelector('input[type=file]');const g=n=>n?Math.round(n.getBoundingClientRect().width):null;return [g(x),g(s),g(i),g(l)]});return JSON.stringify(f.slice(0,2))+' n='+f.length});
  console.log(e,w,r.status(),'closed',closed,'open',await over(),'fieldset/select/alt/file',geo,JSON.stringify(off));
  await p.addStyleTag({content:'.admin-nav-who,main p:has-text("x"){} '}).catch(()=>{});await p.evaluate(()=>{for(const n of document.querySelectorAll('.admin-nav-who'))n.style.visibility='hidden'});
  if(e==='firefox'||w<400||w===1440){await p.evaluate(()=>{const f=document.querySelector('main fieldset');if(f)f.scrollIntoView({block:'center'})});await p.waitForTimeout(100);await p.screenshot({path:path.join(shots,`${prefix}-content-${w}-${e}.png`)})}
  await c.close()}
 await b.close()}})().catch(e=>{console.error(String(e).slice(0,500));process.exit(1)});
