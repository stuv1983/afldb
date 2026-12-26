# remove each part of the fix in a scratch copy; the DB-free contracts must fail
. /mnt/ssd/afldb-cycle-20261227/439/bin/env.sh
M=$W/mut; rm -rf "$M"; git clone -q $W/new $M; cd $M; git checkout -q --detach $(git -C $W/new rev-parse HEAD); P=$W/new/.venv/bin/python; F=tools/rebuild/draftguru/import_draftguru.py
t(){ for c in atomicity link_only; do n=draftguru_import_atomicity_contract; [ $c = link_only ] && n=draftguru_link_only_contract; $P tests/python/$n.py > o.txt 2>&1; echo "$1 | $c rc=$? $(grep -c FAIL o.txt) FAIL line(s)"; done; git checkout -q $F; }
t "no mutation"
for f in lock_draftguru_imports lock_draft_persons check_decisions_kept; do
  for n in $(grep -nE "^\s+$f\((pg|cur)" $F | cut -d: -f1); do sed -i "${n}s/$f(/(lambda *a: None)(/" $F; t "$f call at line $n removed"; done
done
cd $W; rm -rf "$M"
