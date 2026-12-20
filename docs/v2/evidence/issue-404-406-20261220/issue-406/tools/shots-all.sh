#!/usr/bin/env bash
# masked first-viewport capture of every build; usage: bash shots-all.sh <W>
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
W="$1"; cd "$W"
run() { rd="$1"; port="$2"; tw="$3"
  bash a11y-serve.sh start "$W" "$rd" "$port" > /dev/null
  node a11y-probe.cjs "$W/base" "$W/base/.env" "$port" "res/$rd-mshots-light.json" "$rd" --widths "$tw" --schemes light --par 4 --mode shots --mask 1 --shots "$W/mshots" | tail -n 1
  node a11y-probe.cjs "$W/base" "$W/base/.env" "$port" "res/$rd-mshots-dark.json" "$rd" --widths 390,1440 --schemes dark --par 4 --mode shots --mask 1 --shots "$W/mshots" | tail -n 1
  bash a11y-serve.sh stop "$W" "$rd" "$port" > /dev/null; }
for r in base cand; do
  if [ "$r" = base ]; then P1=3891; P2=3892; P3=3893; P4=3894; else P1=3895; P2=3896; P3=3897; P4=3898; fi
  run $r-classic $P1 360,390,430,768,1024,1440
  run $r-footy-record $P2 360,390,768,1440
  run $r-stats-desk $P3 360,390,768,1440
  run $r-club-archive $P4 360,390,768,1440
done
echo SHOTS ALL DONE
