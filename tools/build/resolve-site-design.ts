/**
 * AFLDB-ISSUE-388 (plan 3.2.1): the build INPUT for the site design.
 *
 * The live design is a build-time constant, not a runtime read: `next.config.ts`
 * sets `env.AFLDB_SITE_DESIGN_BUILT` from the record this tool writes
 * (`site-design.build.json`, gitignored, project root), and Next defines it for
 * every compiler. `npm run build` runs this tool first and refuses to build if
 * it fails, so a release can never bake a design nobody resolved.
 *
 * Sources of the design, in order:
 *   - `env`          an explicit AFLDB_SITE_DESIGN (the database is NOT read);
 *   - `env-unready`  the same, for a design that is not ready, which needs
 *                    AFLDB_SITE_DESIGN_ALLOW_UNREADY=1 (live-path proof only;
 *                    the release and DEV gates refuse this source outright);
 *   - `db`           the stored `site.frontend_design` selection; an absent row
 *                    resolves `classic`.
 * Readiness (SITE_DESIGN_READINESS) applies to `db` and `env` alike.
 *
 * It FAILS, never falls back, on: a database read error, a stored value that is
 * not a known design, an AFLDB_SITE_DESIGN that is not a known design, or an
 * unready design without the unready switch. A failure writes nothing.
 *
 * `--check` resolves the same way but writes nothing and prints exactly one
 * line of JSON, `{"design":"<d>","source":"<s>"}`, to stdout (the DEV gate
 * parses it). The DSN is never printed.
 *
 * The tool opens its OWN postgres connection from DATABASE_URL: it cannot import
 * `src/db/client.ts`, which is `server-only`. It loads `.env` with `@next/env`
 * `loadEnvConfig(dir, false)`, the loader `next build` itself uses, so it reads
 * the database the build will prerender from. `@next/env` is not a declared
 * dependency of this repository; it is present because `next` depends on it
 * (AFLDB-ISSUE-388 R4-388-12), so a Next upgrade that stops shipping it breaks
 * this tool loudly rather than silently.
 *
 * The logic is the exported `resolveSiteDesign` / `runResolver` pair with every
 * side effect injected (tests/site-design.test.ts); `main()` runs only when this
 * file is the script being executed, never when a test imports it.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  DEFAULT_SITE_DESIGN,
  SETTING_KEYS,
  SITE_DESIGN_READINESS,
  fromStore,
  isSiteDesign,
  type SiteDesign,
} from '../../src/lib/site-settings';

export const SITE_DESIGN_BUILD_RECORD = 'site-design.build.json';

export type SiteDesignSource = 'db' | 'env' | 'env-unready';

export interface SiteDesignResolution {
  design: SiteDesign;
  source: SiteDesignSource;
}

export interface SiteDesignBuildRecord extends SiteDesignResolution {
  readAt: string;
}

/** Reads the stored selection: the parsed JSON value, or `undefined` for an absent row. */
export type ReadStoredDesign = () => Promise<unknown>;

/** A refusal the build must stop on. Its message is safe to print (never carries the DSN). */
export class SiteDesignResolutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SiteDesignResolutionError';
  }
}

function assertReady(
  design: SiteDesign,
  where: string,
  readiness: Record<SiteDesign, boolean>,
  allowUnready: boolean,
): boolean {
  if (readiness[design]) return false;
  if (!allowUnready) {
    throw new SiteDesignResolutionError(
      `Site design "${design}" (${where}) is not ready to publish. A design becomes ready only through its reviewed `
        + 'P6 readiness commit of SITE_DESIGN_READINESS in src/lib/site-design-names.ts.',
    );
  }
  return true;
}

/**
 * Pure resolution. `readStored` is called only when AFLDB_SITE_DESIGN is unset
 * (an explicit design means the database is not read). Throws
 * SiteDesignResolutionError on every refusal; a `readStored` rejection is
 * rethrown as a refusal too, so a database error can never fall back.
 */
export async function resolveSiteDesign(opts: {
  env: Record<string, string | undefined>;
  readStored: ReadStoredDesign;
  readiness?: Record<SiteDesign, boolean>;
}): Promise<SiteDesignResolution> {
  const readiness = opts.readiness ?? SITE_DESIGN_READINESS;
  const allowUnready = opts.env.AFLDB_SITE_DESIGN_ALLOW_UNREADY === '1';
  // An empty value is "not set" (`AFLDB_SITE_DESIGN=` in a shell or .env); anything else must be exact.
  const explicit = opts.env.AFLDB_SITE_DESIGN;

  if (explicit !== undefined && explicit !== '') {
    if (!isSiteDesign(explicit)) {
      throw new SiteDesignResolutionError(
        `AFLDB_SITE_DESIGN="${explicit}" is not a known site design.`,
      );
    }
    // The unready switch only matters for a design that is actually unready.
    const unready = assertReady(explicit, 'AFLDB_SITE_DESIGN', readiness, allowUnready);
    return { design: explicit, source: unready ? 'env-unready' : 'env' };
  }

  let stored: unknown;
  try {
    stored = await opts.readStored();
  } catch (error) {
    if (error instanceof SiteDesignResolutionError) throw error;
    const detail = error instanceof Error ? error.message : String(error);
    throw new SiteDesignResolutionError(`Could not read ${SETTING_KEYS.frontendDesign} from the database: ${detail}`);
  }
  if (stored === undefined) return { design: DEFAULT_SITE_DESIGN, source: 'db' };
  if (!isSiteDesign(stored)) {
    throw new SiteDesignResolutionError(
      `The stored ${SETTING_KEYS.frontendDesign} value is not a known site design.`,
    );
  }
  // The switch is for an explicit AFLDB_SITE_DESIGN only: an unready STORED selection is always refused.
  assertReady(stored, SETTING_KEYS.frontendDesign, readiness, false);
  return { design: stored, source: 'db' };
}

/** Removes every occurrence of `secret` from `text` (the DSN must never reach a log). */
export function redactSecret(text: string, secret: string | undefined): string {
  if (!secret) return text;
  return text.split(secret).join('[redacted]');
}

export interface RunResolverOptions {
  argv: readonly string[];
  env: Record<string, string | undefined>;
  cwd: string;
  readStored: ReadStoredDesign;
  readiness?: Record<SiteDesign, boolean>;
  now?: () => Date;
  writeRecord?: (path: string, text: string) => void;
  stdout?: (line: string) => void;
  stderr?: (line: string) => void;
}

/** Runs one resolution. Returns the process exit code: 0 on success, 1 on any refusal (nothing written). */
export async function runResolver(opts: RunResolverOptions): Promise<number> {
  const stdout = opts.stdout ?? ((line: string) => process.stdout.write(`${line}\n`));
  const stderr = opts.stderr ?? ((line: string) => process.stderr.write(`${line}\n`));
  const writeRecord = opts.writeRecord ?? ((path: string, text: string) => writeFileSync(path, text, 'utf8'));
  const check = opts.argv.includes('--check');

  let resolution: SiteDesignResolution;
  try {
    resolution = await resolveSiteDesign({
      env: opts.env,
      readStored: opts.readStored,
      readiness: opts.readiness,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    stderr(`resolve-site-design: REFUSED. ${message}`);
    return 1;
  }

  if (check) {
    stdout(JSON.stringify({ design: resolution.design, source: resolution.source }));
    return 0;
  }

  const record: SiteDesignBuildRecord = {
    design: resolution.design,
    source: resolution.source,
    readAt: (opts.now ?? (() => new Date()))().toISOString(),
  };
  try {
    writeRecord(join(opts.cwd, SITE_DESIGN_BUILD_RECORD), `${JSON.stringify(record, null, 2)}\n`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    stderr(`resolve-site-design: REFUSED. Could not write ${SITE_DESIGN_BUILD_RECORD}: ${message}`);
    return 1;
  }
  stdout(`resolve-site-design: design=${record.design} source=${record.source} -> ${SITE_DESIGN_BUILD_RECORD}`);
  return 0;
}

/**
 * Decodes the stored row's `value::text` exactly as the app's read path does (AFLDB-ISSUE-393): the
 * driver's one jsonb parse (here JSON.parse of the text), then `fromStore` from src/lib/site-settings.ts.
 * The admin writers store the selection double-encoded (`"\"classic\""`), so a single parse yields the
 * string `"classic"` with its quotes; `fromStore` takes that second step, and leaves a single-encoded
 * value as it is. Malformed text throws (a refusal upstream); anything that decodes to a non-design is
 * refused by `resolveSiteDesign`.
 */
export function decodeStoredSiteDesign(text: string): unknown {
  return fromStore(JSON.parse(text) as unknown);
}

/** The real reader: its own read-only, single-connection query against DATABASE_URL. */
async function readStoredFromDatabase(dsn: string | undefined): Promise<unknown> {
  if (!dsn) {
    throw new SiteDesignResolutionError(
      'DATABASE_URL is not set, so the stored site design cannot be read. Set it, or set AFLDB_SITE_DESIGN explicitly.',
    );
  }
  const { default: postgres } = await import('postgres');
  const sql = postgres(dsn, { max: 1, connect_timeout: 10, onnotice: () => {} });
  try {
    // ::text so the value arrives as JSON text whatever the client's jsonb parser does, then decode it
    // the way the app does (AFLDB-ISSUE-393: the stored row is double-encoded; see decodeStoredSiteDesign).
    const rows = await sql<{ value: string }[]>`
      SELECT value::text AS value FROM site_settings WHERE key = ${SETTING_KEYS.frontendDesign}
    `;
    if (rows.length === 0) return undefined;
    return decodeStoredSiteDesign(rows[0].value);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(redactSecret(message, dsn));
  } finally {
    await sql.end({ timeout: 5 });
  }
}

async function loadProjectEnv(projectDir: string): Promise<void> {
  const mod = (await import('@next/env')) as typeof import('@next/env')
    & { default?: typeof import('@next/env') };
  const load = mod.loadEnvConfig ?? mod.default?.loadEnvConfig;
  if (!load) throw new Error('@next/env does not export loadEnvConfig');
  load(projectDir, false);
}

async function main(): Promise<void> {
  const cwd = process.cwd();
  await loadProjectEnv(cwd);
  const code = await runResolver({
    argv: process.argv.slice(2),
    env: process.env,
    cwd,
    readStored: () => readStoredFromDatabase(process.env.DATABASE_URL),
  });
  process.exit(code);
}

// Run only as the executed script (tsx tools/build/resolve-site-design.ts), never on import.
const entry = (process.argv[1] ?? '').replace(/\\/g, '/');
if (/\/resolve-site-design\.[cm]?[jt]s$/.test(entry)) {
  main().catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`resolve-site-design: REFUSED. ${redactSecret(message, process.env.DATABASE_URL)}\n`);
    process.exit(1);
  });
}
