// components | stats-desk Privacy presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactElement, ReactNode } from 'react';

import type { PrivacyDesignProps } from '@/components/site-design/pages/types-p6';
import { SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';

/** One row of the cookie table: its first cell names the cookie, so the row is keyed by that text (the parity hook). */
function CookieRow({
  id, name, purpose, lasts, consent,
}: { id: string; name: ReactNode; purpose: string; lasts: string; consent: string }): ReactElement {
  return (
    <tr data-ds-row={id}>
      <td>{name}</td>
      <td data-ds-col="purpose" data-ds-kind="text">{purpose}</td>
      <td data-ds-col="lasts" data-ds-kind="text">{lasts}</td>
      <td data-ds-col="consent" data-ds-kind="text">{consent}</td>
    </tr>
  );
}

/**
 * `/privacy` in Stats Desk (AFLDB-ISSUE-388 P6): Classic's text, kept word for word in Classic's order (the page's normalised
 * text and its outline are the same), with the cookie inventory as one table in the design's focusable scroll region whose
 * prose cells wrap, so the descriptions read without sideways scrolling. Static: nothing is read at request time.
 */
export function StatsDeskPrivacy(_props: PrivacyDesignProps): ReactElement {
  return (
    <div className="ds-page" data-ds-page="privacy">
      <SdHead title="Privacy" subline="What AFLDB stores, and what it does not." />

      <div className="ds-p6-prose">
        <section className="ds-section">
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

        <section className="ds-section">
          <h2>Cookies</h2>
          <div className="ds-table-block" data-ds-table="cookies">
            <div className="ds-table-scroll" role="region" tabIndex={0} aria-label="Cookies AFLDB sets" data-ds-scroll="">
              <table className="ds-table">
                <thead>
                  <tr>
                    <th scope="col">Cookie</th>
                    <th scope="col">Purpose</th>
                    <th scope="col">Lasts</th>
                    <th scope="col">Needs consent</th>
                  </tr>
                </thead>
                <tbody>
                  <CookieRow
                    id="nl_sid"
                    name={<code>nl_sid</code>}
                    purpose="Links the searches made in one visit, so we can tell when the search engine misread a question and you had to rephrase it. A random number. Not derived from your address, your device or any account."
                    lasts="30 minutes"
                    consent="Yes — set only if you accept"
                  />
                  <CookieRow
                    id="afldb_consent"
                    name={<code>afldb_consent</code>}
                    purpose="Remembers the answer you gave the banner, so it stops asking."
                    lasts="1 year"
                    consent="No — it exists to honour your choice"
                  />
                  <CookieRow
                    id="Session and access cookies"
                    name="Session and access cookies"
                    purpose="Keep an administrator logged in, and remember that a beta code was accepted. Only set if you use those things."
                    lasts="Session"
                    consent="No — the site cannot do what you asked without them"
                  />
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="ds-section">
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

        <section className="ds-section">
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
    </div>
  );
}
