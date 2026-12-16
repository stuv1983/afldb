// components | footy-record About presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { AboutDesignProps } from '@/components/site-design/pages/types-p6';

/**
 * `/about` in Footy Record (AFLDB-ISSUE-388 P6): Classic's text, links and element order kept word for word (the normalised
 * text and the outline of headings, paragraphs, list items and links are compared with Classic's), set as a programme page:
 * a masthead, then three ruled sections. It renders only from its props, so the route stays statically generated (P6-R-01).
 * Classic's trail (with its `BreadcrumbList` JSON-LD) comes from the same `Breadcrumbs` component.
 */
export function FootyRecordAbout({ breadcrumbs }: AboutDesignProps) {
  return (
    <div className="ds-page ds-fr-p5-page ds-p6-page" data-ds-page="about">
      <Breadcrumbs items={breadcrumbs} />

      <header className="ds-fr-masthead ds-fr-masthead-compact">
        <h1>About AFLDB</h1>
        <p className="ds-fr-lede">
          Australian Football statistics, 1897 to present.
        </p>
      </header>

      <section className="ds-fr-section ds-p6-prose">
        <h2>What this is</h2>
        <p>
          AFLDB is an independent hobby project: a historical statistics database for
          the VFL/AFL and, in time, the AFLW. Players, clubs, seasons, matches, venues,
          records, awards and Brownlow history are collected in one place and made
          searchable.
        </p>
      </section>

      <section className="ds-fr-section ds-p6-prose">
        <h2>Where the data comes from</h2>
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
        <ul className="ds-p6-list">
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
      </section>

      <section className="ds-fr-section ds-p6-prose">
        <h2>Get in touch</h2>
        <p>
          Questions, corrections or access requests: <a href="mailto:admin@afldb.com">admin@afldb.com</a>.
        </p>
      </section>
    </div>
  );
}
