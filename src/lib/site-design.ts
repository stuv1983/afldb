// lib | Effective site design resolver and preview claim
import { cookies, draftMode } from 'next/headers';
import { unstable_rethrow } from 'next/navigation';
import { cache } from 'react';

import { getAdminUser, sessionSecret } from '@/lib/auth/session';
import { hasCapability } from '@/lib/auth/capabilities';
import { verifyClaim } from '@/lib/auth/tokens';
import { isSiteDesign, parseSiteDesign, type SiteDesign } from '@/lib/site-settings';

/**
 * The effective site design (AFLDB-ISSUE-388, plan sections 3.1 and 3.5).
 *
 * The LIVE design is a build input: next.config.ts defines
 * `AFLDB_SITE_DESIGN_BUILT`, so every worker started from one release serves
 * one design and nothing at runtime reads the stored selection. The only
 * runtime override is an authorised Draft Mode preview, which is per-visitor,
 * never shared-cached, and ends in the live design on any doubt.
 */

/** The signed preview claim cookie. httpOnly, SameSite=Lax, path `/`. */
export const PREVIEW_COOKIE = 'afldb_design_preview';

/** Claim and cookie lifetime: two hours. */
export const PREVIEW_TTL_SECONDS = 2 * 3600;

/**
 * The epoch every preview claim is minted at (R4-388-09). `verifyClaim` is
 * called WITHOUT `minEpoch` for previews: the beta kill-switch epoch
 * (`AFLDB_BETA_EPOCH`) is a beta-door concept and a preview claim is not
 * admitted through that door. Revocation of a preview is by expiry (2 h),
 * Exit, sign-out, or the admin session / capability ending, all of which the
 * resolver re-checks on every request.
 */
export const PREVIEW_CLAIM_EPOCH = 1;

/**
 * The design this build serves. `AFLDB_SITE_DESIGN_BUILT` is defined by
 * next.config.ts at build time; absent (vitest, bare tooling) or not a known
 * design means Classic.
 */
export function builtSiteDesign(): SiteDesign {
  return parseSiteDesign(process.env.AFLDB_SITE_DESIGN_BUILT);
}

/** The preview claim's `sub`: `"<adminId>:<design>"`. */
export function previewClaimSub(adminId: number, design: SiteDesign): string {
  return `${adminId}:${design}`;
}

/** Strict inverse of `previewClaimSub`; null for anything malformed or unknown. */
export function parsePreviewClaimSub(sub: unknown): { adminId: number; design: SiteDesign } | null {
  if (typeof sub !== 'string') return null;
  const colon = sub.indexOf(':');
  if (colon <= 0) return null;
  const idText = sub.slice(0, colon);
  const design = sub.slice(colon + 1);
  if (!/^[1-9][0-9]{0,15}$/.test(idText)) return null;
  const adminId = Number(idText);
  if (!Number.isSafeInteger(adminId)) return null;
  if (!isSiteDesign(design)) return null;
  return { adminId, design };
}

/** Why a preview cannot start from this origin (shown on /admin/settings and returned by the start action). */
export const PREVIEW_INSECURE_ORIGIN_MESSAGE =
  'Preview needs HTTPS or localhost. On this plain-HTTP address the browser would drop the Draft Mode cookie '
  + '(Next always sets it Secure in a production build), so a preview would silently show the live design. '
  + 'Open the site over HTTPS, or through localhost on the host.';

function isLoopbackHostname(hostname: string): boolean {
  if (hostname === 'localhost' || hostname.endsWith('.localhost') || hostname === '[::1]') return true;
  return /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname);
}

/**
 * Whether the request came from a browser secure context, where the `Secure`
 * Draft Mode cookie Next sets in a production build is stored
 * (`next/dist/server/async-storage/draft-mode-provider.js`): `https`, or a
 * localhost/loopback host over plain HTTP. Judged from the first
 * `x-forwarded-proto` value and the first `x-forwarded-host` value, else `host`:
 * the reverse proxy sets them, and Next fills any that are absent from the socket
 * and `Host` (`next/dist/server/base-server.js`). Not a security boundary: a
 * forged value only decides whether this refusal shows; the signed claim, the
 * capability and Draft Mode remain the boundary. Pure.
 */
export function previewOriginIsSecure(headers: { get(name: string): string | null }): boolean {
  const proto = headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  if (proto === 'https') return true;
  const host = headers.get('x-forwarded-host')?.split(',')[0]?.trim() || headers.get('host')?.trim();
  if (!host) return false;
  let hostname: string;
  try {
    hostname = new URL(`http://${host}`).hostname.toLowerCase();
  } catch {
    return false;
  }
  return isLoopbackHostname(hostname);
}

/**
 * The reason a preview cannot start for this request, or null when it can. Under
 * `next dev` the Draft Mode cookie is not Secure, so any origin works there.
 */
export function previewBlockedReason(headers: { get(name: string): string | null }): string | null {
  if (process.env.NODE_ENV === 'development') return null;
  return previewOriginIsSecure(headers) ? null : PREVIEW_INSECURE_ORIGIN_MESSAGE;
}

export type SiteDesignState = {
  /** The design this build serves. */
  built: SiteDesign;
  /** The design this request renders: the preview design, else `built`. */
  effective: SiteDesign;
  /** Whether Draft Mode is on for this request (drives the banner). */
  draftMode: boolean;
  /** The authorised preview design, or null (including "Preview ended"). */
  preview: SiteDesign | null;
};

/**
 * Resolve the design for this request.
 *
 * Draft Mode off (every anonymous visitor, every ISR render): returns the
 * build constant and reads NOTHING else, so no route is opted into dynamic
 * rendering. Draft Mode on: the preview design is returned only for a signed-in
 * admin without a pending password change, holding `site.settings`, whose own
 * signed preview claim names a known design. Anything else, including any
 * thrown error, is the live design.
 */
export const getSiteDesignState = cache(async (): Promise<SiteDesignState> => {
  const built = builtSiteDesign();
  if (!(await draftMode()).isEnabled) {
    return { built, effective: built, draftMode: false, preview: null };
  }

  const live: SiteDesignState = { built, effective: built, draftMode: true, preview: null };
  try {
    const user = await getAdminUser();
    if (!user || user.mustChangePassword || !hasCapability(user, 'site.settings')) return live;

    const jar = await cookies();
    const claim = await verifyClaim(
      jar.get(PREVIEW_COOKIE)?.value,
      sessionSecret(),
      { kind: 'preview' },
    );
    const parsed = claim ? parsePreviewClaimSub(claim.sub) : null;
    if (!parsed || parsed.adminId !== user.id) return live;

    return { built, effective: parsed.design, draftMode: true, preview: parsed.design };
  } catch (error) {
    // Next's control-flow errors (redirect, notFound, dynamic bailouts) must
    // never be swallowed; anything else falls back to the live design so a
    // settings failure does not take every page down to the bare
    // global-error.tsx frame (AFLDB-ISSUE-399), which has no site chrome.
    unstable_rethrow(error);
    return live;
  }
});

export const getEffectiveSiteDesign = async (): Promise<SiteDesign> =>
  (await getSiteDesignState()).effective;
