'use strict';
// r12-pause.cjs (R6 r12, 29 Nov 2026). REHEARSAL ONLY: loaded with `node --require` by the Phase 4 harness (p4-scen.sh) inside a
// disposable container, never on production. It pauses the REAL deploy/release.mjs, synchronously, at one chosen point, and waits
// there on a FIFO handshake, so a scenario can end the access hold exactly where Astra paused promotion (r11 verdict, case 3):
//   R12_PAUSE=final   before the SECOND read of /run/afldb-access/hold, i.e. the final access-hold check inside the links lock,
//                     after the deadline check and immediately before the two renames (the first read is the check before validation)
//   R12_PAUSE=rename  before the first rename onto <root>/previous or <root>/current, i.e. AFTER the final check
// R12_PAUSE_DIR holds two FIFOs made by the harness: `at` (this process writes `AT-POINT <what> pid <pid>`) and `go` (it reads one
// line; `resume` continues, anything else exits 99 with nothing switched). Only node:fs is patched, then the ESM named exports of
// node:fs are re-synchronised so `import { readFileSync, renameSync } from 'node:fs'` in release.mjs sees the patched functions.
const fs = require('node:fs');
const path = require('node:path');
const { syncBuiltinESMExports } = require('node:module');

const mode = process.env.R12_PAUSE;
const dir = process.env.R12_PAUSE_DIR;
if ((mode === 'final' || mode === 'rename') && dir) {
  const readFileSync = fs.readFileSync;
  const writeFileSync = fs.writeFileSync;
  const renameSync = fs.renameSync;
  let reads = 0;
  let paused = false;
  const pause = (what) => {
    if (paused) return;
    paused = true;
    writeFileSync(path.join(dir, 'at'), `AT-POINT ${what} pid ${process.pid}\n`);
    const reply = readFileSync(path.join(dir, 'go'), 'utf8').trim();
    if (reply !== 'resume') process.exit(99);
  };
  fs.readFileSync = function patchedReadFileSync(file, ...rest) {
    if (mode === 'final' && file === '/run/afldb-access/hold') {
      reads += 1;
      if (reads === 2) pause('final-hold-check');
    }
    return readFileSync.call(this, file, ...rest);
  };
  fs.renameSync = function patchedRenameSync(from, to) {
    if (mode === 'rename' && /\/(previous|current)$/.test(String(to))) pause('first-rename');
    return renameSync.call(this, from, to);
  };
  syncBuiltinESMExports();
}
