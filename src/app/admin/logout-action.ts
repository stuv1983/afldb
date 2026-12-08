'use server';

import { cookies, draftMode } from 'next/headers';
import { redirect } from 'next/navigation';

import { audit, destroyAdminSession, getAdminUser } from '@/lib/auth/session';
import { PREVIEW_COOKIE } from '@/lib/site-design';

/**
 * End the session and any site-design preview (AFLDB-ISSUE-388): Draft Mode is
 * disabled and the preview claim cookie deleted (same path it was set on), so
 * a signed-out browser is never left on the uncached preview path.
 */
export async function adminLogoutWithoutRedirect(): Promise<void> {
  const admin = await getAdminUser();
  if (admin) {
    await audit('admin.logout', null, { userId: admin.id, label: admin.email });
  }
  await destroyAdminSession();
  (await draftMode()).disable();
  (await cookies()).delete({ name: PREVIEW_COOKIE, path: '/' });
}

export async function adminLogout(): Promise<void> {
  await adminLogoutWithoutRedirect();
  redirect('/admin/login');
}
