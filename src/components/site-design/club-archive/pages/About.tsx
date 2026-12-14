// components | club-archive About presentation stub for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { AboutDesignProps } from '@/components/site-design/pages/types-p6';

/**
 * `/about` in Club Archive (AFLDB-ISSUE-388 P6, S1a stub): Classic's trail (with its `BreadcrumbList` JSON-LD,
 * emitted by the same component) and one `h1`, in Classic's order. Classic renders `Breadcrumbs` here, so the root
 * carries no `data-ds-shell-trail`. The text is written at S2.
 */
export function ClubArchiveAbout({ breadcrumbs }: AboutDesignProps) {
  return (
    <div className="ds-page" data-ds-page="about">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <h1>About AFLDB</h1>
    </div>
  );
}
