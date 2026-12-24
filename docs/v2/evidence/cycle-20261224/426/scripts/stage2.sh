# Stream J rev 2 (review RJ): stage the claude/c24-426b evidence into $J/stage426b (never admin.json, never a DSN).
J=/mnt/ssd/afldb-cycle-20261224/J; E=$J/evidence; T=$J/stage426b
rm -rf $T; mkdir -p $T/reports $T/ui-ro $T/scripts $T/logs
cp $E/checks.txt $E/pf.txt $E/chain.txt $E/co.txt $E/appro.txt $T/
cp $E/reports/integration-b1.json $E/reports/focused-b1.json $T/reports/
cd $J/src && node -e '
  const r=require(process.argv[1]);const o={file:"unit-b1.json",success:r.success,total:r.numTotalTests,passed:r.numPassedTests,
    failed:r.numFailedTests,skipped:r.numPendingTests,todo:r.numTodoTests,files:r.testResults.length,
    failedFiles:r.testResults.filter(f=>f.status==="failed").map(f=>f.name.replace(/.*\/tests\//,"tests/")),failures:[],issue426:[]};
  for(const f of r.testResults)for(const a of f.assertionResults){const n=f.name.replace(/.*\/tests\//,"tests/");
    if(a.status==="failed")o.failures.push({file:n,title:a.title,message:(a.failureMessages[0]||"").split("\n")[0].slice(0,300)});
    if(/426|unledgered/.test(a.fullName))o.issue426.push({file:n,title:a.title,status:a.status});}
  console.log(JSON.stringify(o,null,2));' $E/reports/unit-b1.json > $T/reports/unit-b1-summary.json
cp $E/ui-ro/br/*.png $E/ui-ro/br/ui-ro.log $E/ui-ro/br/ui-ro-results.json $E/ui-ro/br/ui-seed.log $T/ui-ro/
for f in appro.sh chain426b.sh ui-ro.cjs stage.sh stage2.sh; do cp $J/scripts/$f $T/scripts/; done
for f in ro-build ro-seed ro-capture pf-run-b1 focused-b1 lintgate-b1 typecheck-b1; do [ -f $E/logs/$f.log ] && sed "s/\x1b\[[0-9;]*m//g" $E/logs/$f.log > $T/logs/$f.log; done
grep -rlE -e "postgres(ql)?://[^\"' ]*:[^@\"' ]*@" -e "PGPASSWORD[=][^ ]" -e "totp_secret\"[: ]" $T && echo "PRIVACY HIT" || echo "privacy sweep clean"
ls $T/ui-ro | grep -c admin.json
cd $J && tar -czf $J/stage426b.tgz -C $J stage426b && du -sh $J/stage426b.tgz
