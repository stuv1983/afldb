#!/usr/bin/env bash
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
W="$1"; cd "$W"
run() { d="$1"; port="$2"; tw="$3"
  bash a11y-serve.sh start "$W" "base-$d" "$port" > /dev/null
  rm -rf "mshots-noise/$d"; mkdir -p "mshots-noise/$d"; cp mshots/base-$d-*.png "mshots-noise/$d/"
  node a11y-probe.cjs "$W/base" "$W/base/.env" "$port" "res/noise-$d-light.json" "cand-$d" --widths "$tw" --schemes light --par 4 --mode shots --mask 1 --shots "$W/mshots-noise/$d" | tail -n 1
  node a11y-probe.cjs "$W/base" "$W/base/.env" "$port" "res/noise-$d-dark.json" "cand-$d" --widths 390,1440 --schemes dark --par 4 --mode shots --mask 1 --shots "$W/mshots-noise/$d" | tail -n 1
  bash a11y-serve.sh stop "$W" "base-$d" "$port" > /dev/null
  echo "== $d (base vs base, same build captured twice)"; node pngdiff.cjs "$W/base" "$W/mshots-noise/$d" | cut -c1-170; }
run classic 3891 360,390,430,768,1024,1440
run stats-desk 3893 360,390,768,1440
run club-archive 3894 360,390,768,1440
echo NOISE DONE
