# Stream Q: deterministic (Q_DET=1) read-only fingerprints of DEV and of the migrated rehearsal copy, then the comparison.
source /mnt/ssd/afldb-cycle-20261223b/Q/scripts/env.sh
cd $Q/co
O=$E/detfp.txt
echo "== detfp $(date -u +%FT%TZ)" >> $O
Q_DET=1 bash $Q/scripts/devro.sh fp pre-det >> $O 2>&1
Q_DET=1 bash $Q/scripts/devro.sh admins pre-det > /dev/null 2>&1
node --import tsx tools/v2/isolated-pg.ts run afldb_v2_q120reh_test -- env Q_DET=1 Q_ISO=1 bash $Q/scripts/devro.sh fp m120-det >> $O 2>&1
node --import tsx tools/v2/isolated-pg.ts run afldb_v2_q120reh_test -- env Q_DET=1 Q_ISO=1 bash $Q/scripts/devro.sh admins m120-det > /dev/null 2>&1
node -e '
  const fs=require("fs"); const rd=(f)=>new Map(fs.readFileSync(f,"utf8").trim().split("\n").filter(l=>l.includes("|")).map(l=>{const p=l.split("|");return [p[0],p.slice(1).join("|")];}));
  const [a,b]=[rd(process.argv[1]),rd(process.argv[2])]; let same=0, diff=[];
  for (const k of new Set([...a.keys(),...b.keys()])) { if (a.get(k)===b.get(k)) same++; else diff.push(`${k}: ${a.get(k)??"ABSENT"} -> ${b.get(k)??"ABSENT"}`); }
  console.log(`fp-compare (Q_DET) DEV-now(119) vs rehearsal copy (restored 06:59 dump, migrated 120): ${same} equal, ${diff.length} different`); for (const d of diff) console.log("  DIFF "+d);' \
  $E/dev/fp-pre-det.txt $E/iso/afldb_v2_q120reh_test/fp-m120-det.txt >> $O
echo "admins (Q_DET) DEV vs copy: $(diff <(tail -n +1 $E/dev/admins-pre-det.txt) $E/iso/afldb_v2_q120reh_test/admins-m120-det.txt > /dev/null && echo IDENTICAL || echo DIFFERENT)" >> $O
cat $O
