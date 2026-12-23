const { createRequire } = require("node:module"); const rq = createRequire("/mnt/ssd/afldb-cycle-20261223b/A/fix/src/package.json");
(async () => { const { chromium } = rq("@playwright/test"); const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  await ctx.addCookies([{ name: "afldb_consent", value: "declined", url: "http://127.0.0.1:3752" }]); await ctx.addInitScript(() => localStorage.setItem("afldb-theme", "dark"));
  const p = await ctx.newPage(); await p.goto("http://127.0.0.1:3752/search?q=Marcus%20Bontempelli"); await p.waitForTimeout(800);
  console.log(JSON.stringify(await p.evaluate(() => [...document.querySelectorAll(".btn")].map(e => { const c = getComputedStyle(e); let a = e, path = []; while (a && a !== document.body && path.length < 6) { path.push(a.tagName.toLowerCase() + (a.className && typeof a.className === "string" ? "." + a.className.trim().split(/\s+/).join(".") : "")); a = a.parentElement; } return { html: e.outerHTML.slice(0, 200), color: c.color, bg: c.backgroundColor, path: path.join(" < ") }; })), null, 1));
  await b.close(); })();
