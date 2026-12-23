// Stream V (ISSUE-407 re-check): on /search?q=Smith type "Smi" in the search box, then Tab until focus leaves the search
// component; record per step whether the list is open and whether the focused control's centre is under the listbox.
// usage: node tabout407.cjs <repo> <port> <engine> <width>
'use strict';
const path = require('path'); const { createRequire } = require('module');
const [repo, port, engine, width] = process.argv.slice(2);
if (!/^367\d$/.test(String(port))) { console.error('REFUSE port'); process.exit(4); }
const pw = createRequire(path.join(repo, 'package.json'))('@playwright/test');
(async () => {
  const b = await pw[engine].launch(); const url = `http://127.0.0.1:${port}`;
  const ctx = await b.newContext({ viewport: { width: Number(width), height: 800 } });
  await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url }]);
  const page = await ctx.newPage(); await page.goto(`${url}/search?q=Smith`, { waitUntil: 'load' });
  const input = page.locator('input[role=combobox]').first(); await input.click(); await input.fill('');
  await input.pressSequentially('Smi', { delay: 40 });
  await page.waitForSelector('[role=listbox]', { state: 'visible', timeout: 6000 }).catch(() => {});
  const st = () => page.evaluate(() => {
    const a = document.activeElement; const lb = [...document.querySelectorAll('[role=listbox]')].filter((l) => l.getClientRects().length);
    const comp = document.querySelector('input[role=combobox]').closest('form').parentElement;
    const r = a.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { tag: a.tagName.toLowerCase(), text: (a.innerText || a.getAttribute('aria-label') || a.value || '').trim().slice(0, 24),
      inComponent: comp.contains(a), listOpen: lb.length, centreUnderList: !!(h && h.closest('[role=listbox]') && !a.contains(h) && !h.contains(a)) };
  });
  const rows = [await st()];
  for (let k = 0; k < 6; k += 1) { await page.keyboard.press('Tab'); await page.waitForTimeout(250); const s = await st(); rows.push(s); if (!s.inComponent) { await page.keyboard.press('Tab'); await page.waitForTimeout(250); rows.push(await st()); break; } }
  console.log(JSON.stringify({ engine, version: b.version(), width: Number(width), rows }));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
