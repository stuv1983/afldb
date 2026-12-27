import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { NextConfig } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';

// The dependency-free leaf, NOT site-settings.ts: Next's config transpiler cannot resolve `@/` imports.
import { DEFAULT_SITE_DESIGN, isSiteDesign, type SiteDesign } from './src/lib/site-design-names';

/**
 * AFLDB_ENV is the TRANSPORT SECURITY flag: HSTS and the stricter CSP here,
 * and Secure session cookies in src/lib/auth/session.ts. It does NOT decide
 * indexing — that is AFLDB_INDEXING, and src/lib/indexing.ts explains why the
 * two had to come apart. Every host reachable over public HTTPS sets this to
 * `production`, whether or not it is ready to be indexed.
 *
 * Read at BUILD time: `headers()` is evaluated when the routes manifest is
 * generated, so changing this on a server requires a rebuild, not a restart
 * (see changeLog.md).
 */
const isProduction = process.env.AFLDB_ENV === 'production';

/**
 * Security headers.
 *
 * The CSP is deliberately not maximally strict: Next.js injects inline
 * bootstrap scripts and this project uses inline styles, so 'unsafe-inline'
 * is required for the site to render. 'unsafe-eval' is now dropped in
 * production — only the dev server's React Refresh / HMR needs it — so an
 * injected string-to-code path has no CSP grant in prod. Removing
 * 'unsafe-inline' for scripts is the remaining hardening step: it needs a
 * per-request nonce plumbed through middleware and the one inline <script>
 * (the theme init in src/lib/theme.ts) and must be verified against a running
 * build, so it is tracked separately rather than changed blind.
 *
 * HSTS is only sent in production, since the development server is
 * reached over plain HTTP on the LAN and sending it would poison
 * browsers for that hostname.
 */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      isProduction
        ? "script-src 'self' 'unsafe-inline'"
        : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "font-src 'self'",
      "connect-src 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "object-src 'none'",
    ].join('; '),
  },
  ...(isProduction
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
    : []),
];

/**
 * Static-generation worker cap.
 *
 * Prerendering forks a worker per core and each one builds its own
 * PostgreSQL pool (src/db/client.ts drops that pool to 2 during a build).
 * Against a local cluster with max_connections=100 that is fine, but a
 * managed database on a small plan allows far fewer — 22 on the entry
 * tier — and a 24-core build box would ask for 48. The build then dies
 * partway through with "too many clients", after doing most of the work.
 *
 * Unset means Next's default, which is what local and dev-server builds
 * want. Production builds against the managed database set it.
 */
const buildWorkers = Number(process.env.AFLDB_BUILD_WORKERS);
const cpus = Number.isSafeInteger(buildWorkers) && buildWorkers > 0
  ? buildWorkers
  : undefined;

/**
 * Type-check placement (AFLDB-ISSUE-329).
 *
 * The type-check is the build's memory peak: on the 4 GB production host it
 * ran out of heap (2026-10-31), and measured on Linux it needs about 1 GB more
 * than the rest of the build. `deploy/release.mjs build --typecheck off-host`
 * sets AFLDB_BUILD_TYPECHECK=off-host to skip only that phase, and refuses
 * unless the operator records where this exact revision passed
 * `npm run typecheck`. Unset, `next build` type-checks as it always has.
 */
const typecheckOffHost = process.env.AFLDB_BUILD_TYPECHECK === 'off-host';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,

  ...(cpus === undefined ? {} : { experimental: { cpus } }),

  ...(typecheckOffHost ? { typescript: { ignoreBuildErrors: true } } : {}),

  // Standalone output keeps the systemd deployment self-contained.
  output: 'standalone',

  // The database driver and the SMTP client must never be bundled for the
  // browser. nodemailer additionally resolves transports by dynamic require,
  // which the bundler cannot follow.
  serverExternalPackages: ['postgres', 'nodemailer'],

  async headers() {
    // The last match wins. A page's own `referrer` metadata is read too late for the fonts, styles and scripts requested first.
    const originOnly = [{ key: 'Referrer-Policy', value: 'strict-origin' }];
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/admin/invite/:path*', headers: originOnly },
      { source: '/beta/verify', headers: originOnly },
    ];
  },

  /**
   * `/sitemap.xml` is the sitemap INDEX, and it is served by the route handler
   * at `src/app/sitemap-index.xml/route.ts`.
   *
   * It cannot live at `src/app/sitemap.xml/route.ts`, which is where it used to
   * be: `src/app/sitemap.ts` (the segments, via `generateSitemaps`) resolves to
   * the same internal route in the development server, and Turbopack refuses to
   * start with "Conflicting route and metadata at /sitemap.xml" (AFLDB-ISSUE-364;
   * `next build --webpack` accepted it, so production was never affected).
   * Rewriting before the filesystem keeps the public URL, its body and its
   * headers exactly as they were. `beforeFiles` is required: in development
   * the metadata route owns `/sitemap.xml` and would otherwise win.
   *
   * AFLDB-ISSUE-411 (owner decision A): `/seasons/<yyyy>/fixtures?club=<slug>`
   * is one club's season fixture. A request for the fixture page that carries
   * a non-empty `club` parameter (Next's `has` without a `value` matches any
   * non-empty value, including a repeated one) is served by the force-dynamic
   * `by-club` child; without it the request reaches the cached (ISR) page as
   * before. `beforeFiles` is required: the prerendered page would otherwise
   * answer first and ignore the query. The public URL and the query string
   * are unchanged, so the Caddy path shape needs nothing new.
   */
  async rewrites() {
    return {
      beforeFiles: [
        { source: '/sitemap.xml', destination: '/sitemap-index.xml' },
        {
          source: '/seasons/:year(\\d{4})/fixtures',
          has: [{ type: 'query', key: 'club' }],
          destination: '/seasons/:year/fixtures/by-club',
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

/**
 * Site design build input (AFLDB-ISSUE-388, plan 3.2).
 *
 * The live design is a BUILD constant: `env.AFLDB_SITE_DESIGN_BUILT` is defined
 * by Next for every compiler, so every worker started from one release serves
 * one design and ISR regeneration can never render another. This is the
 * repository's first use of `env`.
 *
 * In the production-build phase the design comes ONLY from
 * `site-design.build.json`, which `tools/build/resolve-site-design.ts` writes
 * (it applies the readiness rule), so a direct `next build` cannot skip that
 * gate: an absent or invalid record throws.
 *
 * `next typegen` (what `npm run typecheck` runs first) loads this config with
 * the SAME phase constant (next/dist/cli/next-typegen.js:81), and a checkout
 * has no record before its first build. So that one process, recognised by its
 * argv (`next typegen`, commander parses process.argv in-process), takes the
 * non-build path below. `next build` and its static-generation and webpack
 * workers never have `typegen` as their command, so none of them can use the
 * exemption. Every other phase, and typegen, uses AFLDB_SITE_DESIGN if it is a
 * known design, else classic.
 */
export const SITE_DESIGN_BUILD_RECORD = 'site-design.build.json';

/** True only inside the `next typegen` process (argv: node, .../next/dist/bin/next, typegen, ...). */
export function isNextTypegenProcess(argv: readonly string[]): boolean {
  const bin = (argv[1] ?? '').replace(/\\/g, '/').split('/').pop() ?? '';
  return argv[2] === 'typegen' && /^next(\.[cm]?js)?$/.test(bin);
}

export function builtSiteDesign(
  phase: string,
  opts: {
    argv?: readonly string[];
    env?: Record<string, string | undefined>;
    cwd?: string;
    readRecord?: (path: string) => string | undefined;
  } = {},
): SiteDesign {
  const argv = opts.argv ?? process.argv;
  const env = opts.env ?? process.env;
  if (phase === PHASE_PRODUCTION_BUILD && !isNextTypegenProcess(argv)) {
    const path = join(opts.cwd ?? process.cwd(), SITE_DESIGN_BUILD_RECORD);
    const readRecord = opts.readRecord ?? ((p: string) => {
      try {
        return readFileSync(p, 'utf8');
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
        throw error;
      }
    });
    const text = readRecord(path);
    if (text === undefined) {
      throw new Error(
        `${SITE_DESIGN_BUILD_RECORD} is missing. The production build takes its site design only from that record, `
          + 'which tools/build/resolve-site-design.ts writes: run `npm run build`, not `next build` directly.',
      );
    }
    let design: unknown;
    try {
      design = (JSON.parse(text) as { design?: unknown } | null)?.design;
    } catch {
      throw new Error(`${SITE_DESIGN_BUILD_RECORD} is not valid JSON. Re-run \`npm run build\`.`);
    }
    if (!isSiteDesign(design)) {
      throw new Error(`${SITE_DESIGN_BUILD_RECORD} does not name a known site design. Re-run \`npm run build\`.`);
    }
    return design;
  }
  const fromEnv = env.AFLDB_SITE_DESIGN;
  return isSiteDesign(fromEnv) ? fromEnv : DEFAULT_SITE_DESIGN;
}

// A phase function (01-next-config-js/index.md:85-88): Next calls it with (phase, { defaultConfig }).
export default function config(phase: string): NextConfig {
  return {
    ...nextConfig,
    env: { AFLDB_SITE_DESIGN_BUILT: builtSiteDesign(phase) },
  };
}
