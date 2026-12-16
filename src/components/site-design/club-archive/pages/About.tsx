// components | club-archive About presentation: the colophon page, Classic's text verbatim
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import type { AboutDesignProps } from '@/components/site-design/pages/types-p6';

/**
 * `/about` in Club Archive (AFLDB-ISSUE-388 P6). Classic's trail (with its `BreadcrumbList` JSON-LD, emitted by the same
 * component), then Classic's words unchanged, in Classic's order: the `h1` and its one line, then three sections. The
 * text and the outline (headings, paragraphs, list items, links with their `target` and `rel`) are Classic's exactly; the
 * design only sets them as a catalogue colophon. No extra kicker, key or note is added (the parity test compares the
 * whole text), and the page takes no data, so it stays statically generated (owner P6-R-01).
 */
export function ClubArchiveAbout({ breadcrumbs }: AboutDesignProps) {
  return (
    <div className="ds-page" data-ds-page="about">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <header className="ds-ca-head">
        <h1>About AFLDB</h1>
        <p className="ds-ca-lede">
          Australian Football statistics, 1897 to present.
        </p>
      </header>

      <div className="ds-p6-prose">
        <CaSection id="what-this-is" title="What this is">
          <p>
            AFLDB is an independent hobby project: a historical statistics database for
            the VFL/AFL and, in time, the AFLW. Players, clubs, seasons, matches, venues,
            records, awards and Brownlow history are collected in one place and made
            searchable.
          </p>
        </CaSection>

        <CaSection id="where-the-data-comes-from" title="Where the data comes from">
          <p>
            The core historical dataset — match results, player statistics and club
            records back to 1897 — was assembled from{' '}
            <a href="https://afltables.com/" rel="noopener noreferrer" target="_blank">AFL Tables</a>
            {' '}through{' '}
            <a href="https://jimmyday12.github.io/fitzRoy/" rel="noopener noreferrer" target="_blank">
              fitzRoy
            </a>
            , an R package that collects and tidies published AFL data. The bulk of
            AFLDB&apos;s historical statistics exist because of that project; its license
            terms are published at{' '}
            <a
              href="https://jimmyday12.github.io/fitzRoy/LICENSE.html"
              rel="noopener noreferrer"
              target="_blank"
            >
              jimmyday12.github.io/fitzRoy/LICENSE.html
            </a>.
          </p>
          <p>Additional source material fills in what fitzRoy does not cover:</p>
          <ul className="ds-ca-list">
            <li><strong>Wikipedia</strong> — biographical detail, including birth dates.</li>
            <li>
              <strong>DraftGuru</strong> — national and rookie draft history from 1981,
              recruitment records and All-Australian selections.
            </li>
          </ul>
          <p>
            Source provenance and known data-quality issues are recorded row by row in
            the database itself, not hidden: a player or club a source could not be
            confidently linked to appears with its original wording rather than being
            silently dropped or guessed at.
          </p>
        </CaSection>

        <CaSection id="get-in-touch" title="Get in touch">
          <p>
            Questions, corrections or access requests: <a href="mailto:admin@afldb.com">admin@afldb.com</a>.
          </p>
        </CaSection>
      </div>
    </div>
  );
}
