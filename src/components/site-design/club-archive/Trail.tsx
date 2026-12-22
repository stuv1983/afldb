// components | Club Archive client section trail landmark under header
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { sectionTrail } from '@/components/site-design/club-archive/nav';
import type { NavItem } from '@/lib/site-nav-model';

/**
 * Section-level trail (AFLDB-ISSUE-388 plan I-6, R5-388-08): "Home > section".
 * Plain markup, no JSON-LD (the pages' own breadcrumb data stays equal to
 * Classic's). It is NOT named "Breadcrumb": pages keep that landmark name, so
 * a page that renders its own trail sits below this one until its phase.
 * Renders nothing on `/` or on a path no nav item claims. `tools` is the
 * audience-filtered tool list (AFLDB-ISSUE-420, B3-001).
 */
export function ClubArchiveTrail({ tools }: { tools: NavItem[] }) {
  const pathname = usePathname() ?? '/';
  const trail = sectionTrail(pathname, tools);
  if (trail.length === 0) return null;

  return (
    <nav className="ds-ca-trail" aria-label="Section" data-ds-trail>
      <div className="ds-ca-inner">
        <ol className="ds-ca-trail-list">
          {trail.map((item, index) => (
            <li key={item.href}>
              {index > 0 && <span className="ds-ca-trail-sep" aria-hidden="true">&rsaquo;</span>}
              {item.current
                ? <span aria-current="page">{item.label}</span>
                : <Link href={item.href}>{item.label}</Link>}
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}
