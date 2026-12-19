"use strict";
// ISSUE-388 P6 final: fit-table (hidden < 2 px) edge paint and weak-shade tallies of a shade-probe JSON. usage: node final-ra01-fit.cjs <label> <json> [<json>...]
const fs = require("fs"); const label = process.argv[2]; const rows = []; for (const f of process.argv.slice(3)) rows.push(...JSON.parse(fs.readFileSync(f, "utf8")).rows);
const fit = rows.filter((r) => r.over < 2); const ov = rows.filter((r) => r.over >= 2); const P = ["r0", "l0", "rMax", "lMax"]; const PP = ["r0p", "l0p", "rMaxp", "lMaxp"];
const paint = fit.filter((r) => P.some((f) => r[f] > 0)); const share = fit.filter((r) => PP.some((f) => r[f] > 0)); const mx = Math.max(0, ...fit.flatMap((r) => P.map((f) => r[f] || 0)));
const weak = ov.filter((r) => r.r0 < 40); const weakCut = weak.filter((r) => r.tcut > 0.5); const big = ov.filter((r) => r.over > 40 && r.r0 < 40);
console.log(label.padEnd(10), "rows", rows.length, "| fit rows", fit.length, "with any edge paint", paint.length, "with row share > 0", share.length, "max paint level", mx, "| overflow rows", ov.length, "weak right shade (<40) at scroll 0:", weak.length, "of which text cut", weakCut.length, "| hidden > 40 px and weak", big.length);
