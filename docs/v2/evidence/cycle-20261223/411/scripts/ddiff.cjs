const fs=require('fs');const [a,b]=process.argv.slice(2).map(f=>JSON.parse(fs.readFileSync(f,'utf8')));
const diff=(x,y)=>Object.keys({...x,...y}).filter(k=>x[k]!==y[k]).map(k=>`${k}: ${x[k]} -> ${y[k]}`);
console.log(JSON.stringify({tables:Object.keys(a.tableDigest).length, appReaders:Object.keys(a.app).length, tableChanges:diff(a.tableDigest,b.tableDigest), appChanges:diff(a.app,b.app)},null,1));
