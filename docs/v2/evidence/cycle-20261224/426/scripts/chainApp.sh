# Stream J: the isolated-build page check (app.sh prep, build, run on 127.0.0.1:3825).
J=/mnt/ssd/afldb-cycle-20261224/J; S=$J/scripts
bash $S/app.sh prep || { echo "chainApp: prep failed" >> $J/evidence/chain.txt; exit 3; }
bash $S/app.sh build || { echo "chainApp: build failed" >> $J/evidence/chain.txt; exit 4; }
bash $S/app.sh run
echo "chainApp done $(date -u +%FT%TZ)" >> $J/evidence/chain.txt
