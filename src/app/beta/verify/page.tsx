import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { VerifyForm } from '@/app/beta/verify/VerifyForm';
import { firstValue } from '@/lib/params';
import { returnQuery, safeReturnPath } from '@/lib/return-path';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Confirm sign-in | AFLDB Beta',
  robots: { index: false, follow: false },
  // The URL carries a live credential: a referrer holds the site's origin only. Why not 'no-referrer': see the admin invite page.
  referrer: 'strict-origin',
};

/**
 * Magic-link landing (AFLDB-ISSUE-280). A GET reads no table and spends
 * nothing: a mail scanner's pre-fetch must leave the token usable. The token
 * is burned by the form's POST (`confirmMagicLink`).
 */
export default async function BetaVerifyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const token = firstValue(params.token) ?? '';
  const from = safeReturnPath(firstValue(params.from));

  if (token.length < 20 || token.length > 100) {
    redirect(`/beta${returnQuery(from)}`);
  }

  return (
    <div className="gate">
      <div className="page-header">
        <h1>Confirm sign-in</h1>
        <p className="subtitle">
          Press the button to sign in to the AFLDB beta. This link works once and
          expires 30 minutes after it was sent.
        </p>
        <div className="rule" />
      </div>

      <VerifyForm token={token} from={from} />
    </div>
  );
}
