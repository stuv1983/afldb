cd /mnt/ssd/afldb-cycle-20261227/439
while kill -0 319604 2>/dev/null; do sleep 3; done
sed -i 's/ -t "AFLDB-ISSUE-439"$/ -t "keeps a link made after"/; s/old red tests/old redb tests/' bin/red.sh
bash bin/red.sh > red2.log 2>&1
bash bin/it.sh new old g3 tests/integration/draftguru-import.test.ts > g3.log 2>&1
bash bin/it.sh new old dob tests/integration/dob-enrichment-issues.test.ts tests/integration/player-link-concurrency.test.ts tests/integration/draft-linkage.test.ts > dob.log 2>&1
bash bin/it.sh new old rel tests/integration/release-gates.test.ts tests/integration/admin-draft.test.ts > rel.log 2>&1
echo CHAIN2 DONE
