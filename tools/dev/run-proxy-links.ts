/**
 * One-time links behind the real reverse proxy (AFLDB-ISSUE-430): `npm run test:proxy-links`, docs/testing.md section 10.
 *
 *   npm run test:proxy-links -- [--config name=Caddyfile ...] [--caddy caddy] [--port-base 3910] [--out DIR] [--standalone DIR]
 *
 * Serves the production build on loopback, directly and then behind a private Caddy for each configuration (default: both
 * repository Caddyfiles), and opens and submits the admin invite and the e-mailed beta sign-in link in Chromium with scripts off
 * and on. Then: response headers, redirects, the Back button, a link to another site, and every log line of the proxy and the
 * application. Synthetic rows only, so it refuses to run outside `tools/v2/isolated-pg.ts run <disposable migrated database> --`.
 * No system service is touched: the private Caddy has no admin endpoint, no certificates and its own log folder.
 *
 * Exit 0: every check ran and passed. 1: a check failed or did not run. 2: usage error or refused target. 129, 130, 143: ended by a
 * signal; its server, Caddy and browser are stopped first.
 */
import { spawnSync, type ChildProcess } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { closeSync, mkdirSync, openSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as createTcpServer } from 'node:net';
import { join, resolve } from 'node:path';

import { markTestRun } from '../../tests/test-run';
import { OwnChildren } from './own-children.mjs';
import { startedDirectly } from '../started-directly.mjs';

export const STRICT = 'strict-origin';
export const DEFAULT_POLICY = 'strict-origin-when-cross-origin';
const REPOSITORY_CONFIGS = ['dev=deploy/Caddyfile', 'production=deploy/Caddyfile.production'];

type CaddyConfig = { admin?: unknown; apps: { http: { servers: Record<string, Record<string, unknown>> } } };

/**
 * An adapted Caddyfile of this project as a private one: loopback listener, no certificates, no admin endpoint, own upstream and
 * log folder. Routes, headers and log rules are not touched. Throws when anything would still reach a live address or log.
 */
export function isolateCaddyConfig(adapted: string, to: { listen: number; upstream: number; logs: string }): CaddyConfig {
  const text = adapted.replaceAll('/var/log/caddy/', `${to.logs}/`).replaceAll('"127.0.0.1:3100"', `"127.0.0.1:${to.upstream}"`)
    .replaceAll('"beta.afldb.com"', '"127.0.0.1"').replaceAll('"www.afldb.com"', '"www.example.invalid"').replaceAll('"afldb.com"', '"apex.example.invalid"');
  const config = JSON.parse(text) as CaddyConfig;
  const servers = Object.values(config.apps.http.servers);
  if (servers.length !== 1) throw new Error(`expected one server, found ${servers.length}`);
  Object.assign(servers[0], { listen: [`127.0.0.1:${to.listen}`], automatic_https: { disable: true } });
  config.admin = { disabled: true };
  const walk = (value: unknown, key = ''): void => {
    if (Array.isArray(value)) value.forEach((v) => walk(v, key));
    else if (value && typeof value === 'object') Object.entries(value).forEach(([k, v]) => walk(v, k));
    else if (key === 'dial' && value !== `127.0.0.1:${to.upstream}`) throw new Error(`an upstream is left: ${String(value)}`);
    else if (key === 'filename' && !String(value).startsWith(`${to.logs}/`)) throw new Error(`a log file is left: ${String(value)}`);
    else if (key === 'host' && /(^|\.)afldb\.com$/i.test(String(value))) throw new Error(`a real host name is left: ${String(value)}`);
  };
  walk(config);
  return config;
}

/** The lines that hold one of the secrets, plain or in base64. */
export function linesHolding(text: string, secrets: readonly string[]): string[] {
  const forms = secrets.flatMap((s) => [s, Buffer.from(s).toString('base64').replace(/=+$/, ''), Buffer.from(s).toString('base64url')]);
  return text.split('\n').filter((line) => forms.some((f) => line.includes(f)));
}

export type Check = { target: string; name: string; ok: boolean; detail: string };

/** Checks per target: the four forms, then the rest. A check that never ran is a failure, not a smaller total. */
export const FORMS_PER_TARGET = 4;
export const OTHERS_PER_TARGET = { direct: 22, proxy: 26 };

export function verdict(checks: readonly Check[], proxies: number): { ok: boolean; lines: string[] } {
  const forms = checks.filter((c) => c.name.startsWith('form | '));
  const wantedForms = FORMS_PER_TARGET * (1 + proxies);
  const wanted = wantedForms + OTHERS_PER_TARGET.direct + OTHERS_PER_TARGET.proxy * proxies;
  const passed = checks.filter((c) => c.ok).length;
  return {
    ok: proxies > 0 && forms.length === wantedForms && checks.length === wanted && passed === wanted,
    lines: [
      `FORMS ${forms.length} of ${wantedForms} run, ${forms.filter((c) => c.ok).length} as wanted`,
      `TOTAL ${checks.length} of ${wanted} checks run, ${passed} passed, ${checks.length - passed} failed`,
    ],
  };
}

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');
const pause = (ms: number) => new Promise((done) => { setTimeout(done, ms); });

class Refusal extends Error {}

function parseArgs(argv: string[]) {
  const options = { configs: [] as string[], caddy: 'caddy', portBase: 3910, out: 'test-results/proxy-links', standalone: '.next/standalone' };
  for (let i = 0; i < argv.length; i += 2) {
    const value = argv[i + 1];
    if (value === undefined) throw new Refusal(`${argv[i]} needs a value`);
    if (argv[i] === '--config' && /^[a-z0-9-]+=./.test(value)) options.configs.push(value);
    else if (argv[i] === '--caddy') options.caddy = value;
    else if (argv[i] === '--port-base' && /^\d{4,5}$/.test(value)) options.portBase = Number(value);
    else if (argv[i] === '--out') options.out = value;
    else if (argv[i] === '--standalone') options.standalone = value;
    else throw new Refusal(`unknown option or value: ${argv[i]} ${value}`);
  }
  if (options.configs.length === 0) options.configs = REPOSITORY_CONFIGS;
  const names = options.configs.map((c) => c.split('=')[0]);
  if (new Set([...names, 'direct']).size !== names.length + 1) throw new Refusal('configuration names must differ, and not be "direct"');
  return options;
}

async function portIsFree(port: number): Promise<boolean> {
  return new Promise((done) => {
    const probe = createTcpServer().once('error', () => done(false)).once('listening', () => probe.close(() => done(true)));
    probe.listen(port, '127.0.0.1');
  });
}

async function main(): Promise<number> {
  const options = parseArgs(process.argv.slice(2));
  if (process.env.AFLDB_V2_ISOLATED_PG !== '1') throw new Refusal('not under tools/v2/isolated-pg.ts run');
  markTestRun(process.env);
  const [app, proxy, outside] = [options.portBase, options.portBase + 1, options.portBase + 2];
  for (const port of [app, proxy, outside]) if (!await portIsFree(port)) throw new Refusal(`port ${port} is in use`);
  const out = resolve(options.out);
  mkdirSync(out, { recursive: true, mode: 0o700 });
  if (readdirSync(out).length > 0) throw new Refusal(`${options.out} is not empty`);

  const { default: postgres } = await import('postgres');
  const { chromium } = await import('@playwright/test');
  const sql = postgres(process.env.AFLDB_OWNER_DATABASE_URL ?? process.env.AFLDB_TEST_DATABASE_URL ?? '', { max: 1, onnotice: () => {} });
  const [{ db }] = await sql<{ db: string }[]>`SELECT current_database() AS db`;
  if (!/^afldb_v2_.*_test$/.test(db)) throw new Refusal(`database ${db}`);

  // Another site: the same machine under another name, so another origin.
  const outsideReferers: (string | undefined)[] = [];
  const outsideServer = createServer((request, response) => {
    if (request.url === '/seen') outsideReferers.push(request.headers.referer);
    response.end('outside');
  });
  await new Promise<void>((done) => { outsideServer.listen(outside, '127.0.0.1', done); });

  const checks: Check[] = [], secrets: string[] = [], own = new OwnChildren();
  const newToken = () => { const t = randomBytes(24).toString('hex'); secrets.push(t); return t; };
  const hide = (text: string) => secrets.reduce((t, s) => t.replaceAll(s, 'TOKEN'), text);
  const start = (command: string, args: string[], cwd: string, log: string, env: NodeJS.ProcessEnv) => {
    const fd = openSync(log, 'a', 0o600);
    const child = own.start(command, args, { cwd, env, stdio: ['ignore', fd, fd] });
    closeSync(fd);
    child.on('error', (e) => console.log(`${command}: ${e.message}`));
    return child;
  };
  const stop = (child: ChildProcess) => own.stop(child, 15_000);

  // Playwright's own handlers would end this process on SIGINT and swallow SIGTERM. The browser ends when its pipe to this process closes.
  const browser = await chromium.launch({ handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
  own.stopOnSignals((line) => console.log(line));
  try {
    const [{ id: issuer }] = await sql<{ id: number }[]>`INSERT INTO auth_users (email, role, disabled_at)
      VALUES (${`zqby-${randomBytes(4).toString('hex')}@example.invalid`}, 'super_admin', now()) RETURNING id`;

    for (const target of ['direct', ...options.configs]) {
      const [name, file] = target.split('=');
      const base = `http://127.0.0.1:${file ? proxy : app}`, dir = join(out, name), logs = join(dir, 'logs');
      mkdirSync(logs, { recursive: true, mode: 0o700 });
      const check = async (label: string, run: () => Promise<[boolean, string]>) => {
        let timer: NodeJS.Timeout | undefined;
        const late = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error('no result in 90 s')), 90_000); });
        const [ok, detail] = await Promise.race([run(), late])
          .catch((e: unknown): [boolean, string] => [false, String(e instanceof Error ? e.message : e).split('\n')[0]]).finally(() => clearTimeout(timer));
        checks.push({ target: name, name: label, ok, detail: hide(detail) });
        console.log(`${ok ? 'PASS' : 'FAIL'} | ${name} | ${label} | ${hide(detail)}`);
      };

      // A fresh application each time: its own public address, and empty rate limiters. No mail settings reach it.
      const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/SMTP|MAIL/i.test(key))) as NodeJS.ProcessEnv;
      const server = start(process.execPath, ['server.js'], resolve(options.standalone), join(dir, 'app.log'), {
        ...env, NODE_ENV: 'production', HOSTNAME: '127.0.0.1', PORT: String(app), AFLDB_WORKERS: '1', AFLDB_POOL_MAX: '3', AFLDB_ENV: 'development',
        AFLDB_BETA_GATE: 'on', AFLDB_BETA_EPOCH: '1', AFLDB_BASE_URL: base, AFLDB_SESSION_SECRET: env.AFLDB_SESSION_SECRET ?? randomBytes(32).toString('hex'),
      });
      let caddy: ChildProcess | undefined;
      if (file) {
        const caddyEnv = { PATH: process.env.PATH, HOME: dir, XDG_DATA_HOME: join(dir, 'xdg'), XDG_CONFIG_HOME: join(dir, 'xdg') } as unknown as NodeJS.ProcessEnv;
        const adapted = spawnSync(options.caddy, ['adapt', '--config', file, '--adapter', 'caddyfile'], { encoding: 'utf8', env: caddyEnv });
        if (adapted.status !== 0) throw new Error(`caddy adapt ${file}: ${adapted.stderr || adapted.error}`);
        writeFileSync(join(dir, 'caddy.json'), JSON.stringify(isolateCaddyConfig(adapted.stdout, { listen: proxy, upstream: app, logs })));
        caddy = start(options.caddy, ['run', '--config', join(dir, 'caddy.json')], dir, join(dir, 'caddy.err'), caddyEnv);
        console.log(`${name}: ${file} sha256 ${sha256(readFileSync(file, 'utf8'))}, Caddy ${spawnSync(options.caddy, ['version'], { encoding: 'utf8' }).stdout.split(' ')[0]}`);
      }
      let up = false;
      for (let i = 0; i < 240 && !up; i += 1) {
        up = await fetch(`${base}/api/health`).then((r) => r.status === 200, () => false);
        if (!up) await pause(500);
      }
      if (!up) throw new Error(`${name}: the application did not answer`);

      const invite = async () => {
        const token = newToken();
        await sql`INSERT INTO admin_invites (email, role, token_hash, invited_by, expires_at)
          VALUES (${`zq-${randomBytes(6).toString('hex')}@example.invalid`}, 'admin', ${sha256(token)}, ${issuer}, now() + interval '1 hour')`;
        return token;
      };
      const signIn = async () => {
        const token = newToken(), email = `zq-${randomBytes(6).toString('hex')}@example.invalid`;
        await sql`INSERT INTO beta_allowed_emails (email) VALUES (${email})`;
        await sql`INSERT INTO beta_login_tokens (email, token_hash, expires_at) VALUES (${email}, ${sha256(token)}, now() + interval '30 minutes')`;
        return token;
      };
      const pages = {
        invite: { issue: invite, path: (token: string) => `/admin/invite/${token}` },
        'sign-in': { issue: signIn, path: (token: string) => `/beta/verify?token=${token}` },
      };
      /** A page with every request header it sends, as sent (request.allHeaders() can wait for ever on an abandoned request). */
      const open = async (javaScriptEnabled: boolean) => {
        const context = await browser.newContext({ javaScriptEnabled });
        context.setDefaultTimeout(20_000);
        const tab = await context.newPage(), sent: Record<string, string>[] = [], documents: { url: string; cached: boolean }[] = [];
        const cdp = await context.newCDPSession(tab);
        cdp.on('Network.requestWillBeSentExtraInfo', (e) => {
          sent.push(Object.fromEntries(Object.entries(e.headers).map(([k, v]) => [k.toLowerCase(), v])));
        });
        cdp.on('Network.responseReceived', (e) => {
          if (e.type === 'Document') documents.push({ url: e.response.url, cached: Boolean(e.response.fromDiskCache || e.response.fromPrefetchCache) });
        });
        await cdp.send('Network.enable');
        return { context, tab, sent, documents };
      };

      let usedSignIn = '';
      for (const page of ['invite', 'sign-in'] as const) {
        for (const scripts of [false, true]) {
          await check(`form | ${page}, scripts ${scripts ? 'on' : 'off'}`, async () => {
            const token = await pages[page].issue();
            const { context, tab, sent } = await open(scripts);
            try {
              const first = await tab.goto(base + pages[page].path(token), { waitUntil: 'load' });
              await tab.waitForTimeout(1500);
              if (page === 'invite') {
                const password = `zqpass-${newToken()}`;
                await tab.fill('input[name=password]', password);
                await tab.fill('input[name=confirmPassword]', password);
              }
              const [post] = await Promise.all([
                tab.waitForResponse((r) => r.request().method() === 'POST'), tab.click('form button[type=submit]')]);
              await tab.waitForLoadState('load');
              await tab.waitForTimeout(1500);
              const [{ ran }] = page === 'invite'
                ? await sql<{ ran: boolean }[]>`SELECT pending_password_hash IS NOT NULL AS ran FROM admin_invites WHERE token_hash = ${sha256(token)}`
                : await sql<{ ran: boolean }[]>`SELECT used_at IS NOT NULL AS ran FROM beta_login_tokens WHERE token_hash = ${sha256(token)}`;
              const leaks = sent.filter((h) => h.referer?.includes(token)).length, policy = first?.headers()['referrer-policy'];
              if (page === 'sign-in') usedSignIn = token;
              return [ran && leaks === 0 && sent.length > 0 && policy === STRICT,
                `header ${policy}, POST ${post.status()}, action ${ran ? 'ran' : 'DID NOT RUN'}, ${leaks} of ${sent.length} requests with the token in Referer`];
            } finally { await context.close(); }
          });
        }

        await check(`${page}: Back asks the server again, no stored copy`, async () => {
          const token = await pages[page].issue(), { context, tab, documents } = await open(true);
          try {
            await tab.goto(base + pages[page].path(token), { waitUntil: 'load' });
            await tab.goto(`${base}/beta`, { waitUntil: 'load' });
            // goBack() can return before the page's response is reported, so wait for that: none in 10 s is a failure.
            await tab.goBack({ waitUntil: 'load' });
            const loads = () => documents.filter((d) => d.url.includes(token));
            for (let i = 0; i < 40 && loads().length < 2; i += 1) await pause(250);
            const seen = loads();
            return [tab.url().includes(token) && seen.length === 2 && !seen.some((d) => d.cached), `${seen.length} loads, ${seen.filter((d) => d.cached).length} from a cache`];
          } finally { await context.close(); }
        });

        await check(`${page}: a link to another site carries the origin only`, async () => {
          const { context, tab } = await open(true);
          try {
            await tab.goto(base + pages[page].path(await pages[page].issue()), { waitUntil: 'load' });
            const before = outsideReferers.length;
            await tab.evaluate((href) => { const a = document.createElement('a'); a.href = href; a.id = 'zq-out'; a.textContent = 'out'; document.body.prepend(a); }, `http://localhost:${outside}/seen`);
            await Promise.all([tab.waitForURL(/localhost/), tab.evaluate(() => document.getElementById('zq-out')?.click())]);
            const got = outsideReferers.slice(before);
            return [got.length === 1 && got[0] === `${base}/`, `Referer ${String(got[0])}`];
          } finally { await context.close(); }
        });
      }

      await check('sign-in: a used link admits nobody', async () => {
        const { context, tab } = await open(true);
        try {
          await tab.goto(base + pages['sign-in'].path(usedSignIn), { waitUntil: 'load' });
          await Promise.all([tab.waitForURL(`${base}/beta`), tab.click('form button[type=submit]')]);
          const cookies = (await context.cookies()).map((c) => c.name);
          return [usedSignIn !== '' && !cookies.includes('afldb_beta'), `landed on ${new URL(tab.url()).pathname}, beta cookie ${cookies.includes('afldb_beta') ? 'SET' : 'absent'}`];
        } finally { await context.close(); }
      });

      const get = async (path: string, headers: Record<string, string> = {}) => {
        const response = await fetch(base + path, { redirect: 'manual', headers });
        await response.arrayBuffer();
        return { status: response.status, policy: response.headers.get('referrer-policy'), cache: response.headers.get('cache-control') ?? '', location: response.headers.get('location') ?? '' };
      };
      for (const [label, path] of [['invite', pages.invite.path(await invite())], ['invite, unknown token', pages.invite.path(newToken())],
        ['sign-in', pages['sign-in'].path(newToken())]] as const) {
        await check(`headers | ${label}`, async () => {
          const r = await get(path);
          return [r.status === 200 && r.policy === STRICT && /\bno-store\b/.test(r.cache), `${r.status}, ${r.policy}, ${r.cache}`];
        });
      }
      const asset = (await (await fetch(`${base}/beta`)).text()).match(/\/_next\/static\/[^"\\]+\.(?:css|js)/)?.[0] ?? '/no-asset-found';
      for (const [label, path, status] of [['gate', '/beta', 200], ['admin sign-in', '/admin/login', 200], ['static file', asset, 200],
        ['robots.txt', '/robots.txt', 200], ['gated page', '/players', 307]] as const) {
        await check(`headers | ${label} keeps the default policy, once`, async () => {
          const r = await get(path);
          return [r.status === status && r.policy === DEFAULT_POLICY, `${r.status}, ${r.policy}`];
        });
      }

      // A redirect may keep a token only on the way to the same page of this site.
      for (const [label, path] of [['invite', (t: string) => `/admin/invite/${t}/`], ['sign-in', (t: string) => `/beta/verify/?token=${t}`]] as const) {
        await check(`redirect | ${label} with a trailing slash stays on this site`, async () => {
          const token = newToken(), r = await get(path(token)), to = new URL(r.location, base);
          return [r.status === 308 && to.origin === base && to.href === `${base}${path(token).replace(/\/(?=\?|$)/, '')}`, `${r.status} to ${r.location}`];
        });
      }
      await check('redirect | the gate drops a token from the address asked for', async () => {
        const token = newToken(), r = await get(`/players?token=${token}&q=smith`), to = new URL(r.location, base);
        return [r.status === 307 && to.origin === base && to.pathname === '/beta' && to.searchParams.get('from') === '/players?q=smith', `${r.status} to ${r.location}`];
      });
      const bad = ['https://evil.example/', '//evil.example', '/\\evil.example', '/x/..//evil.example', '/%2Fevil.example'];
      await check('redirect | an unusable link goes to the gate, never to another site', async () => {
        const got = [];
        for (const from of bad) got.push(await get(`/beta/verify?token=short&from=${encodeURIComponent(from)}`));
        return [got.every((r) => r.status === 307 && new URL(r.location, base).href === `${base}/beta`), got.map((r) => `${r.status} ${r.location}`).join(', ')];
      });
      await check('redirect | a forged host header does not move the gate', async () => {
        const r = await get('/players', { 'x-forwarded-host': 'evil.example', forwarded: 'host=evil.example' });
        return [r.status === 307 && new URL(r.location, base).origin === base, `${r.status} to ${r.location}`];
      });
      await check('redirect | a good link with a bad destination lands on the home page', async () => {
        const { context, tab } = await open(true);
        try {
          await tab.goto(`${base}${pages['sign-in'].path(await signIn())}&from=${encodeURIComponent('//evil.example')}`, { waitUntil: 'load' });
          await Promise.all([tab.waitForURL(`${base}/`), tab.click('form button[type=submit]')]);
          const cookies = (await context.cookies()).map((c) => c.name);
          return [cookies.includes('afldb_beta'), `landed on ${tab.url()}`];
        } finally { await context.close(); }
      });

      await check('error report | the stored address and detail hold no token', async () => {
        const [a, b] = [newToken(), newToken()], navigationId = randomUUID();
        const r = await fetch(`${base}/api/health-event`, { method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ eventType: 'PAGE_CRASH', route: `/admin/invite/${a}`, detail: `at ${base}/beta/verify?token=${b}`, navigationId }) });
        // The row is written after the answer; on a busy disk the first one took longer than 1.5 s (30 December 2026).
        let rows: { row: string }[] = [], text = '';
        for (let i = 0; i < 40 && !text.includes(navigationId); i += 1) {
          await pause(500);
          rows = await sql<{ row: string }[]>`SELECT to_jsonb(e)::text AS row FROM app_health_events e`;
          text = rows.map((x) => x.row).join('\n');
        }
        return [r.status === 204 && text.includes(navigationId) && text.includes('REDACTED') && linesHolding(text, secrets).length === 0, `${r.status}, ${rows.length} rows, ${linesHolding(text, secrets).length} with a token`];
      });
      await check('search log | holds what was typed, no token from the address', async () => {
        const marker = `zq${randomBytes(6).toString('hex')}`, { context, tab } = await open(true);
        try {
          await tab.goto(base + pages['sign-in'].path(await signIn()), { waitUntil: 'load' });
          await Promise.all([tab.waitForURL(`${base}/`), tab.click('form button[type=submit]')]);
          await tab.goto(`${base}/search?q=${marker}+most+goals&token=${newToken()}`, { waitUntil: 'load' });
          await tab.waitForTimeout(1500);
        } finally { await context.close(); }
        let rows: { row: string }[] = [], text = '';
        for (let i = 0; i < 40 && !text.includes(marker); i += 1) {
          if (i) await pause(500);
          rows = await sql<{ row: string }[]>`SELECT to_jsonb(l)::text AS row FROM nl_search_log l`;
          text = rows.map((x) => x.row).join('\n');
        }
        const hits = linesHolding(text, secrets).length;
        return [text.includes(marker) && hits === 0, `${rows.length} rows, this search ${text.includes(marker) ? 'logged' : 'NOT LOGGED'}, ${hits} with a token`];
      });

      if (file) {
        await check('proxy | an address with a doubled slash gets the default policy', async () => {
          // fetch() would clean the doubled slash, which is what the proxy refuses.
          const { request } = await import('node:http');
          const r = await new Promise<{ status?: number; policy?: string }>((done, no) => {
            request({ host: '127.0.0.1', port: proxy, path: '//zq' }, (m) => { m.resume(); done({ status: m.statusCode, policy: String(m.headers['referrer-policy']) }); }).on('error', no).end();
          });
          // The proxy's own 404. DEV's live file has no path rules: there the application redirects.
          return [[404, 307, 308].includes(r.status ?? 0) && r.policy === DEFAULT_POLICY, `${r.status}, ${r.policy}`];
        });
      }
      await stop(server);
      if (file && caddy) {
        await check('proxy | with the application down, a link gets an error page', async () => {
          const got = [(await get(pages.invite.path(newToken()))).status, (await get(pages['sign-in'].path(newToken()))).status];
          return [got.every((s) => s === 502 || s === 503), got.join(', ')];
        });
        await pause(500);
        await stop(caddy);
        await check('proxy log | no line holds a token or password', async () => {
          const files = readdirSync(logs).filter((f) => f.endsWith('.log'));
          const text = files.map((f) => readFileSync(join(logs, f), 'utf8')).join('\n'), hits = linesHolding(text, secrets).length;
          // The control: the requests above were logged at all.
          const logged = text.split('\n').filter((l) => /"uri":"[^"]*invite\/REDACTED/.test(l)).length;
          return [hits === 0 && logged >= 6, `${text.split('\n').filter(Boolean).length} lines, ${logged} for an invite, ${hits} with a secret`];
        });
        await check('proxy error output | no line holds a token or password', async () => {
          const text = readFileSync(join(dir, 'caddy.err'), 'utf8'), hits = linesHolding(text, secrets).length;
          const errors = text.split('\n').filter((l) => l.includes('"level":"error"') && l.includes('"request"')).length;
          return [hits === 0 && errors >= 2, `${errors} failed requests recorded, ${hits} lines with a secret`];
        });
      }
      await check('application output | no line holds a token or password', async () => {
        const text = readFileSync(join(dir, 'app.log'), 'utf8'), hits = linesHolding(text, secrets).length;
        return [text.length > 0 && hits === 0, `${text.split('\n').filter(Boolean).length} lines, ${hits} with a secret`];
      });
    }
  } finally {
    await browser.close();
    await own.stopAll();
    outsideServer.close();
    await sql.end({ timeout: 5 });
  }
  const result = verdict(checks, options.configs.length);
  writeFileSync(join(out, 'summary.json'), `${JSON.stringify({ ok: result.ok, checks }, null, 1)}\n`);
  for (const line of result.lines) console.log(line);
  console.log(`RESULT ${result.ok ? 'PASS' : 'FAIL'}`);
  return result.ok ? 0 : 1;
}

if (startedDirectly(import.meta.url)) {
  main().then((code) => process.exit(code), (error: unknown) => {
    console.error(error instanceof Refusal ? `REFUSED: ${error.message}` : error);
    process.exit(error instanceof Refusal ? 2 : 1);
  });
}
