// app | ISSUE-388 staff catch-all answering notFound for unmatched admin URLs
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { notFound } from 'next/navigation';

/**
 * Any `/admin/**` URL no other route matches (AFLDB-ISSUE-388 plan 3.4).
 *
 * Without this, an unmatched staff URL is answered by the static `/_not-found`
 * document, which is built for the route `/_not-found` and so could be framed
 * by a design meant only for public pages. Answering it here keeps the 404 a
 * dynamic render whose pathname is the real staff URL, inside the Classic
 * staff frame. It reads nothing and writes nothing; middleware still sends a
 * signed-out visitor to the sign-in page first.
 */
export default function MissingAdminPage(): never {
  notFound();
}
