// components | club-archive Privacy presentation: the inventory page, Classic's text verbatim
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactElement } from 'react';

import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import type { PrivacyDesignProps } from '@/components/site-design/pages/types-p6';
import { DS_TABLE_CLASSES } from '@/components/site-design/primitives/table-model';

/**
 * `/privacy` in Club Archive (AFLDB-ISSUE-388 P6). Classic renders no `Breadcrumbs` here, so the root carries
 * `data-ds-shell-trail` (R7-388-11), although the shell renders no trail on this route (declared exception, P6-I-6).
 * Classic's words and outline are unchanged, in Classic's order (the parity test compares the whole text, so no kicker,
 * key or note is added). The cookie table scrolls inside its own named, focusable region (never the page), its prose
 * cells wrap, and its first cell is a plain `td` as Classic's is. Each cookie is a hooked row keyed by its name, and its
 * purpose, lifetime and consent cells are Classic's own text. The page takes no props that vary, so it stays statically
 * generated (owner P6-R-01).
 */
export const ClubArchivePrivacy: (props: PrivacyDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="privacy" data-ds-shell-trail="">
    <header className="ds-ca-head">
      <h1>Privacy</h1>
      <p className="ds-ca-lede">What AFLDB stores, and what it does not.</p>
    </header>

    <div className="ds-p6-prose">
      <CaSection id="what-afldb-does-not-do" title="What AFLDB does not do">
        <p>
          There is no third-party analytics, no advertising, no tracking pixel and no social
          embed on this site. Nothing you do here is sent to another company. The
          Content-Security-Policy blocks scripts, fonts and images from other origins outright,
          so this is enforced by the browser rather than promised.
        </p>
        <p>
          No account is needed to read anything, and reading does not create one.
        </p>
      </CaSection>

      <CaSection id="cookies" title="Cookies">
        <div data-ds-table="cookies">
          <div className="ds-table-block">
            <div className={DS_TABLE_CLASSES.scroll} role="region" tabIndex={0} aria-label="Cookies" data-ds-scroll="">
              <table className={`${DS_TABLE_CLASSES.table} ds-p6-cookies`}>
                <thead>
                  <tr>
                    <th scope="col">Cookie</th>
                    <th scope="col">Purpose</th>
                    <th scope="col">Lasts</th>
                    <th scope="col">Needs consent</th>
                  </tr>
                </thead>
                <tbody>
                  <tr data-ds-row="nl_sid">
                    <td><code>nl_sid</code></td>
                    <td className="ds-p6-wrap" data-ds-col="purpose" data-ds-kind="text">
                      Links the searches made in one visit, so we can tell when the search engine
                      misread a question and you had to rephrase it. A random number. Not derived from
                      your address, your device or any account.
                    </td>
                    <td data-ds-col="lasts" data-ds-kind="text">30 minutes</td>
                    <td className="ds-p6-wrap" data-ds-col="consent" data-ds-kind="text">Yes — set only if you accept</td>
                  </tr>
                  <tr data-ds-row="afldb_consent">
                    <td><code>afldb_consent</code></td>
                    <td className="ds-p6-wrap" data-ds-col="purpose" data-ds-kind="text">Remembers the answer you gave the banner, so it stops asking.</td>
                    <td data-ds-col="lasts" data-ds-kind="text">1 year</td>
                    <td className="ds-p6-wrap" data-ds-col="consent" data-ds-kind="text">No — it exists to honour your choice</td>
                  </tr>
                  <tr data-ds-row="Session and access cookies">
                    <td>Session and access cookies</td>
                    <td className="ds-p6-wrap" data-ds-col="purpose" data-ds-kind="text">
                      Keep an administrator logged in, and remember that a beta code was accepted.
                      Only set if you use those things.
                    </td>
                    <td data-ds-col="lasts" data-ds-kind="text">Session</td>
                    <td className="ds-p6-wrap" data-ds-col="consent" data-ds-kind="text">No — the site cannot do what you asked without them</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </CaSection>

      <CaSection id="searches" title="Searches">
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
      </CaSection>

      <CaSection id="changing-your-mind" title="Changing your mind">
        <p>
          Declining removes the <code>nl_sid</code> cookie immediately if one was already set, and
          it stays removed: that cookie is kept only while an acceptance is on record, so any
          later visit without one clears it again. You can also clear cookies for this site in
          your browser at any time; the banner will then ask again.
        </p>
        <p>
          <Link href="/">Back to AFLDB</Link>
        </p>
      </CaSection>
    </div>
  </div>
);
