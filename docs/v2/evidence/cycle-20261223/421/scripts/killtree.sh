# Stream P: stop chain-next and chain6 (and every descendant) by PID. Prints what it killed.
tree() { local p=$1; for c in $(ps -o pid= --ppid "$p"); do tree "$c"; done; echo "$p"; }
for pat in "bash scripts/chain-nex[t].sh" "bash scripts/chain[6].sh"; do
  for p in $(pgrep -f "$pat"); do
    pids=$(tree "$p"); echo "killing $pat: $(echo $pids | tr '\n' ' ')"; kill -TERM $pids 2>/dev/null
  done
done
sleep 3; ps -eo pid,args | grep -E "e2e\.sh|chain[0-9]|heavy\.sh P:|vitest|import_draftguru|enrich_birth" | grep -v grep || echo "none left"
