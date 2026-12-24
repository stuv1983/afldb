# Stream J: stage the committable evidence into $J/stage426 (never the synthetic credentials file admin.json, never a
# DSN). The full DB-free JSON reports are summarised (counts, every failure, every ISSUE-426 test); the files stay here.
J=/mnt/ssd/afldb-cycle-20261224/J; E=$J/evidence; T=$J/stage426
rm -rf $T; mkdir -p $T/reports $T/ui $T/scripts $T/logs
cp $E/base.txt $E/base122.txt $E/q122.txt $E/checks.txt $E/pf.txt $E/app.txt $E/chain.txt $E/co.txt $T/
cp $E/dev/census-pre.txt $T/dev-census-pre.txt
cp $E/setup-src.txt $T/setup-src.txt; cp $E/setup-src122.txt $T/setup-src122.txt
for f in $E/reports/integration-*.json $E/reports/unit-docs-*.json; do [ -f "$f" ] && cp "$f" $T/reports/; done
cd $J/src && for f in $E/reports/unit-m1.json $E/reports/unit-s1.json; do [ -f "$f" ] || continue
  node -e '
    const r=require(process.argv[1]);const o={file:require("path").basename(process.argv[1]),success:r.success,
      total:r.numTotalTests,passed:r.numPassedTests,failed:r.numFailedTests,skipped:r.numPendingTests,todo:r.numTodoTests,
      files:r.testResults.length,failedFiles:r.testResults.filter(f=>f.status==="failed").map(f=>f.name.replace(/.*\/tests\//,"tests/")),
      failures:[],issue426:[]};
    for(const f of r.testResults)for(const a of f.assertionResults){const n=f.name.replace(/.*\/tests\//,"tests/");
      if(a.status==="failed")o.failures.push({file:n,title:a.title,message:(a.failureMessages[0]||"").split("\n")[0].slice(0,300)});
      if(/426/.test(a.fullName))o.issue426.push({file:n,title:a.title,status:a.status});}
    console.log(JSON.stringify(o,null,2));' "$f" > $T/reports/$(basename $f .json)-summary.json; done
cp $E/ui/br/*.png $E/ui/br/ui-capture-results.json $E/ui/br/ui-capture.log $E/ui/br/ui-seed.log $T/ui/ 2>/dev/null
[ -f $E/ui/br/ui-fit-results.json ] && cp $E/ui/br/ui-fit-results.json $E/ui/br/ui-fit.log $T/ui/
for f in env.sh setup.sh base.sh devro.sh j.sh j3.sh q122.mjs pgenv.mjs ui-j.cjs app.sh appfit.sh chainA.sh chainB.sh chainB2.sh chainB3.sh chainQ.sh chainApp.sh chainM2.sh chainS2.sh chainM3S3.sh stage.sh; do
  [ -f $J/scripts/$f ] && cp $J/scripts/$f $T/scripts/; done
for f in qa-probe120 qa-probe122 qb-precond qa-migrate qc-migrate qd-restore-120 b122-migrate rebuild bridge-import; do [ -f $E/logs/$f.log ] && cp $E/logs/$f.log $T/logs/; done
# privacy: nothing secret may be staged
# (one -e per pattern: the patterns name what must not appear; they hold no value)
grep -rlE -e "postgres(ql)?://" -e "PGPASSWORD[=]" -e 'password"' -e "totp_secret" -e 'secret":' $T && echo "PRIVACY HIT" || echo "privacy sweep clean"
du -sh $T; find $T -type f | wc -l
