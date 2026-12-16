// components | footy-record Privacy presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactElement } from 'react';

import type { PrivacyDesignProps } from '@/components/site-design/pages/types-p6';

/**
 * `/privacy` in Footy Record (AFLDB-ISSUE-388 P6): Classic's text, links and element order kept word for word (the normalised
 * text and the outline are compared with Classic's). The cookie table keeps Classic's four columns in its own focusable named
 * scroll region: the cookie name stays pinned while the page never scrolls sideways, and its prose cells wrap. The body cell
 * stays a `td` (Classic's outline has no row header there). It renders only from its props, so the route stays statically
 * generated (P6-R-01).
 */
export const FootyRecordPrivacy: (props: PrivacyDesignProps) => ReactElement = () => (
  <div className="ds-page ds-fr-p5-page ds-p6-page" data-ds-page="privacy">
      <header className="ds-fr-masthead ds-fr-masthead-compact">
        <h1>Privacy</h1>
        <p className="ds-fr-lede">What AFLDB stores, and what it does not.</p>
      </header>

      <section className="ds-fr-section ds-p6-prose">
        <h2>What AFLDB does not do</h2>
        <p>
          There is no third-party analytics, no advertising, no tracking pixel and no social
          embed on this site. Nothing you do here is sent to another company. The
          Content-Security-Policy blocks scripts, fonts and images from other origins outright,
          so this is enforced by the browser rather than promised.
        </p>
        <p>
          No account is needed to read anything, and reading does not create one.
        </p>
      </section>

      <section className="ds-fr-section ds-p6-prose">
        <h2>Cookies</h2>
        <div className="ds-table-block ds-fr-fit ds-p6-cookies" data-ds-table="cookies">
          <div
            className="ds-table-scroll ds-pinned-scroll"
            role="region"
            tabIndex={0}
            aria-label="Cookies"
            data-ds-scroll=""
          >
            <table className="ds-table ds-pinned-table">
              <thead>
                <tr>
                  <th scope="col" data-ds-pin="">Cookie</th>
                  <th scope="col">Purpose</th>
                  <th scope="col">Lasts</th>
                  <th scope="col">Needs consent</th>
                </tr>
              </thead>
              <tbody>
                <tr data-ds-row="nl_sid">
                  <td data-ds-pin=""><code>nl_sid</code></td>
                  <td data-ds-col="purpose" data-ds-kind="text">
                    Links the searches made in one visit, so we can tell when the search engine
                    misread a question and you had to rephrase it. A random number. Not derived from
                    your address, your device or any account.
                  </td>
                  <td data-ds-col="lasts" data-ds-kind="text">30 minutes</td>
                  <td data-ds-col="consent" data-ds-kind="text">Yes — set only if you accept</td>
                </tr>
                <tr data-ds-row="afldb_consent">
                  <td data-ds-pin=""><code>afldb_consent</code></td>
                  <td data-ds-col="purpose" data-ds-kind="text">Remembers the answer you gave the banner, so it stops asking.</td>
                  <td data-ds-col="lasts" data-ds-kind="text">1 year</td>
                  <td data-ds-col="consent" data-ds-kind="text">No — it exists to honour your choice</td>
                </tr>
                <tr data-ds-row="Session and access cookies">
                  <td data-ds-pin="">Session and access cookies</td>
                  <td data-ds-col="purpose" data-ds-kind="text">
                    Keep an administrator logged in, and remember that a beta code was accepted.
                    Only set if you use those things.
                  </td>
                  <td data-ds-col="lasts" data-ds-kind="text">Session</td>
                  <td data-ds-col="consent" data-ds-kind="text">No — the site cannot do what you asked without them</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="ds-fr-section ds-p6-prose">
        <h2>Searches</h2>
        <p>
          AFLDB records the questions typed into search, along with how the engine interpreted
          them and whether it managed to answer. This is how the search engine gets better: the
          questions it fails on are the list of what to fix next.
        </p>
        <p>
          What is stored is the question text and the engine’s own workings. No IP address, no
          browser fingerprint and no account identifier is stored against a search.
        </p>
        <p>
          If you answer <em>“Did AFLDB understand this question?”</em> under a result, that reply
          and anything you type in the box is stored too, and is linked to that one search. It is
          anonymous, so please don’t type anything personal into it.
        </p>
      </section>

      <section className="ds-fr-section ds-p6-prose">
        <h2>Changing your mind</h2>
        <p>
          Declining removes the <code>nl_sid</code> cookie immediately if one was already set, and
          it stays removed: that cookie is kept only while an acceptance is on record, so any
          later visit without one clears it again. You can also clear cookies for this site in
          your browser at any time; the banner will then ask again.
        </p>
        <p>
          <Link href="/">Back to AFLDB</Link>
        </p>
      </section>
  </div>
);
