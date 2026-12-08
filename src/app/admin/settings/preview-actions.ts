'use server';

import { cookies, draftMode, headers } from 'next/headers';

import { audit, requireCapability, sessionSecret } from '@/lib/auth/session';
import { signClaim } from '@/lib/auth/tokens';
import { secureCookies } from '@/lib/cookie-security';
import {
  PREVIEW_CLAIM_EPOCH,
  PREVIEW_COOKIE,
  PREVIEW_TTL_SECONDS,
  previewBlockedReason,
  previewClaimSub,
} from '@/lib/site-design';
import { isSiteDesign } from '@/lib/site-settings';

import type { SettingsState } from '@/app/admin/settings/actions';

/**
 * Start a site-design preview (AFLDB-ISSUE-388, plan 3.5).
 *
 * Super admin only (`site.settings`), checked FIRST. Any KNOWN design may be
 * previewed, ready or not; that is what a preview is for. Sets a signed,
 * httpOnly, 2-hour claim cookie naming the admin and the design, then enables
 * Draft Mode. No redirect: the client ends with a full document load, because
 * the root layout is reused across soft navigations.
 *
 * Exit is a separate action (`../preview-exit-action.ts`) with no guard, since
 * it must work after the session or claim has ended.
 *
 * On an origin that is not a secure context (plain HTTP to a non-loopback host,
 * e.g. DEV's LAN address) it refuses with no claim, no Draft Mode and no audit
 * row: the browser would drop Next's Secure Draft Mode cookie and the preview
 * would silently show the live design (PR #41 review).
 */
export async function startSiteDesignPreview(
  _previous: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const admin = await requireCapability('site.settings');

  const blocked = previewBlockedReason(await headers());
  if (blocked !== null) return { error: blocked };

  const design = formData.get('design');
  if (!isSiteDesign(design)) {
    return { error: 'Choose a known design to preview.' };
  }

  const claim = await signClaim({
    v: 1,
    kind: 'preview',
    sub: previewClaimSub(admin.id, design),
    exp: Math.floor(Date.now() / 1000) + PREVIEW_TTL_SECONDS,
    epoch: PREVIEW_CLAIM_EPOCH,
  }, sessionSecret());

  const jar = await cookies();
  jar.set(PREVIEW_COOKIE, claim, {
    httpOnly: true,
    sameSite: 'lax',
    secure: secureCookies(),
    path: '/',
    maxAge: PREVIEW_TTL_SECONDS,
  });
  (await draftMode()).enable();

  await audit('settings.design_preview_started', { design }, {
    userId: admin.id, label: admin.email,
  });

  return { message: `Preview of ${design} started.` };
}
