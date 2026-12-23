const { createRequire } = require("node:module"); const rq = createRequire("/mnt/ssd/afldb-cycle-20261223b/A/fix/src/package.json");
(async () => { const { chromium } = rq("@playwright/test"); const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addCookies([{ name: "afldb_consent", value: "declined", url: "http://127.0.0.1:3752" }]);
  const p = await ctx.newPage(); await p.goto("http://127.0.0.1:3752/clubs/footscray"); await p.waitForTimeout(800);
  console.log(JSON.stringify(await p.evaluate(() => { const a = document.querySelector("td[data-ds-col=player] > a[href$=\"don-ross-3906\"]"); const td = a.closest("td"); const tbl = a.closest("[data-ds-table]") || a.closest("table"); const c = getComputedStyle(a);
    const all = [...document.querySelectorAll("td[data-ds-col=player]")]; const multi = all.filter(t => t.querySelectorAll("a").length > 1 || (t.textContent.trim() !== (t.querySelector("a")?.textContent.trim() ?? "")));
    return { td: td.outerHTML.slice(0, 400), table: tbl.getAttribute("data-ds-table") || tbl.className, section: a.closest("section")?.id, deco: c.textDecorationLine, color: c.color, playerCells: all.length, mixedCells: multi.length, mixedSample: multi.slice(0, 3).map(t => t.innerHTML.slice(0, 160)) }; }), null, 1));
  await b.close(); })();
