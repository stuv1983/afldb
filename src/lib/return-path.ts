/**
 * Where a visitor goes once the beta gate admits them (AFLDB-ISSUE-430).
 *
 * The value travels through places a visitor controls (`/beta?from=`, a hidden
 * form field, the emailed link), so every reader passes it through
 * `safeReturnPath` again. Edge-safe: used by middleware and by server code.
 */

/** Longest target carried; `from` percent-encodes it, so the header it lands in is up to three times this. */
export const MAX_RETURN_PATH_LENGTH = 2048;

const HOME = '/';
const BASE = 'http://internal.invalid';

/**
 * Not destinations: the gate and the auth routes would loop or replay a
 * credential, and the last two never answer with a page.
 */
const EXCLUDED_PREFIXES = ['/beta', '/admin', '/api', '/_next'];

/**
 * Credential-bearing names, never copied into a return target: the magic-link
 * token is the only one in a URL today; the rest are the auth forms' own
 * fields and the usual spellings of the same things. Compared lowercase,
 * without `_` or `-`. No public page reads a parameter with one of these names.
 */
export const SENSITIVE_PARAMS: ReadonlySet<string> = new Set([
  'token', 'code', 'accesscode', 'invite', 'preview', 'key', 'secret',
  'email', 'confirmemail', 'password', 'currentpassword', 'newpassword', 'confirmpassword',
  'totp', 'otp', 'session', 'sessionid',
]);

/** Next's own parameters: the RSC cache-buster and its internal route parameters. */
const FRAMEWORK_PARAM = /^(?:_rsc$|nxt[PI]|__next)/;

function droppedParam(name: string): boolean {
  return FRAMEWORK_PARAM.test(name)
    || SENSITIVE_PARAMS.has(name.toLowerCase().replace(/[_-]/g, ''));
}

/** Filters whole `name=value` pairs, so every kept pair stays byte-for-byte as it was encoded. */
function keptQuery(search: string): string {
  const kept = search.replace(/^\?/, '').split('&').filter((pair) => {
    if (pair === '') return false;
    const [name] = [...new URLSearchParams(pair).keys()];
    return name !== undefined && !droppedParam(name);
  });
  return kept.length > 0 ? `?${kept.join('&')}` : '';
}

/**
 * True when the path, at any level of percent-decoding, could be read as
 * another host or names an excluded route. `/%2Fevil.example` is harmless to a
 * browser, but not to every proxy that decodes before it forwards.
 */
function unsafePathname(pathname: string): boolean {
  let layer = pathname;
  for (let depth = 0; depth < 4; depth += 1) {
    if (/\/\/|\\|[\x00-\x1f\x7f]/.test(layer)) return true;
    const lower = layer.toLowerCase();
    if (EXCLUDED_PREFIXES.some((p) => lower === p || lower.startsWith(`${p}/`))) return true;

    let decoded: string;
    try {
      decoded = decodeURIComponent(layer);
    } catch {
      // Malformed as sent: Next answers 400. Malformed only after decoding: a literal '%', which is fine.
      return depth === 0;
    }
    if (decoded === layer) return false;
    layer = decoded;
  }
  // Still changing after four rounds: no real URL here is encoded that deeply.
  return true;
}

/** The internal path (query and fragment kept) that `raw` names, or `/` when it is not a safe destination. */
export function safeReturnPath(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length > MAX_RETURN_PATH_LENGTH) return HOME;
  // A leading '/' not followed by another; and no '\' in the path, which browsers fold into '/'.
  if (!/^\/(?!\/)[^\\?#]*(?:[?#]|$)/.test(raw)) return HOME;
  // The URL parser silently removes tabs and newlines, so refuse control characters before it runs.
  if (/[\x00-\x1f\x7f]/.test(raw)) return HOME;

  let url: URL;
  try {
    url = new URL(raw, BASE);
  } catch {
    return HOME;
  }
  // The pathname is checked AFTER parsing: `/x/..//evil.example` only becomes `//evil.example` there.
  if (url.origin !== BASE || unsafePathname(url.pathname)) return HOME;

  // ';' is encoded because Next's server-action redirect sends `<url>;<type>` in one header and its client
  // splits on the first ';', which would cut the target short.
  const target = `${url.pathname}${keptQuery(url.search)}${url.hash}`.replaceAll(';', '%3B');
  return target.length > MAX_RETURN_PATH_LENGTH ? HOME : target;
}

/** `?from=<target>` for a safe target other than home, else ''. Encodes exactly once. */
export function returnQuery(raw: unknown): string {
  const target = safeReturnPath(raw);
  return target === HOME ? '' : `?from=${encodeURIComponent(target)}`;
}

/** The gate's `?from=` for a refused request. A query too long to carry is given up before the page is. */
export function returnQueryForRequest(url: { pathname: string; search: string }): string {
  return returnQuery(`${url.pathname}${url.search}`) || returnQuery(url.pathname);
}
