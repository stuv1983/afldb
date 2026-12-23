# Stream P: chain6 (bases, E2E, compare, focused integration, receipts, checks), then chain8 (mutation), then
# chain7 (UI banner), sequentially, at the checked-out head.
cd /mnt/ssd/afldb-cycle-20261223/P
mkdir -p evidence-r3
bash scripts/chain6.sh > evidence-r3/chain6.out 2>&1
bash scripts/chain8.sh > evidence-r3/chain8.out 2>&1
bash scripts/chain7.sh > evidence-r3/chain7.out 2>&1
echo "chain-all done $(date -u +%FT%TZ)" >> evidence-r3/chain.txt
