// components | shared footer colophon lines for design shells
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import Link from 'next/link';

import type { SiteFooter } from '@/lib/site-content';

/**
 * The colophon paragraphs every design shell renders in its footer. Same
 * content rules as the Classic footer in `src/app/layout.tsx`: the About link
 * rides on the first paragraph, and the contact line appears only when an
 * address is configured. Markup is deliberately bare (no class names) so each
 * shell wraps and styles it in its own `ds-*` footer.
 */
export function FooterLines({ footer }: { footer: SiteFooter }) {
  return (
    <>
      {footer.lines.map((line, index) => (
        <p key={index}>
          {line}
          {index === 0 && footer.aboutLinkText && (
            <>{' '}<Link href="/about">{footer.aboutLinkText}</Link></>
          )}
        </p>
      ))}
      {footer.contactEmail && (
        <p>
          Contact:{' '}
          <a href={`mailto:${footer.contactEmail}`}>{footer.contactEmail}</a>
        </p>
      )}
    </>
  );
}
