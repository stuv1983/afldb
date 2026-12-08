// app | ISSUE-388 staff catch-all answering notFound for unmatched beta URLs
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { notFound } from 'next/navigation';

/**
 * Any `/beta/**` URL no other route matches (AFLDB-ISSUE-388 plan 3.4): a
 * dynamic 404 inside the Classic staff frame rather than the static
 * `/_not-found` document. Reads nothing.
 */
export default function MissingBetaPage(): never {
  notFound();
}
