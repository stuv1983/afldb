// components | footy record shell placeholder implementing contract
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import Link from 'next/link';

import { FooterLines } from '@/components/site-design/footer-lines';
import type { ShellInput, ShellParts } from '@/components/site-design/shell-types';
import '@/styles/designs/footy-record.css';

/**
 * Footy Record shell. PLACEHOLDER (AFLDB-ISSUE-388 P1b step S2, R5-388-10): it
 * satisfies the shell contract so the frame, registry and CSS-scope tests
 * typecheck and run; the S3 worker for this design replaces the internals and
 * keeps the signature. Skip link first, then the preview banner, then the
 * header; the footer carries the colophon lines.
 */
export function FootyRecordShell(input: ShellInput): ShellParts {
  return {
    before: (
      <>
        <a className="skip-link ds-skip-link" href="#main">Skip to content</a>
        {input.banner}
        <header className="ds-header">
          <Link href="/" className="ds-brand">AFLDB</Link>
        </header>
      </>
    ),
    after: (
      <footer className="ds-footer">
        <FooterLines footer={input.footer} />
      </footer>
    ),
  };
}
