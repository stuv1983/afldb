'use server';

import { cookies, draftMode } from 'next/headers';

import { audit, getAdminUser } from '@/lib/auth/session';
import { PREVIEW_COOKIE } from '@/lib/site-design';

/**
 * End a site-design preview (AFLDB-ISSUE-388, plan 3.5).
 *
 * Deliberately NO guard (listed in PRE_AUTH_BOUNDARIES in tests/auth.test.ts):
 * it removes only the caller's own preview cookies, and it must work after the
 * admin session or the claim has already ended. Disables Draft Mode, deletes
 * the claim cookie (same path it was set on), and audits when a session still
 * exists. No redirect: the caller does a full document load.
 */
export async function exitSiteDesignPreview(): Promise<void> {
  (await draftMode()).disable();
  (await cookies()).delete({ name: PREVIEW_COOKIE, path: '/' });

  try {
    const admin = await getAdminUser();
    if (admin) {
      await audit('settings.design_preview_ended', null, {
        userId: admin.id, label: admin.email,
      });
    }
  } catch {
    // Exit must succeed even when the session read or the audit write fails.
  }
}
