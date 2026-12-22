// components | Stats Desk mobile bottom tabs and More panel
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import {
  sdCurrent,
  sdNavGroups,
  useEscapeToClose,
  useOutsideToClose,
} from '@/components/site-design/stats-desk/sd-nav';
import { useCloseOnFocusAway } from '@/components/site-design/menu-dismiss';
import { AFLW_QUICK_TABS, QUICK_TABS, inAflw, isCurrentSection, type NavItem } from '@/lib/site-nav-model';

const MORE_ID = 'ds-sd-more';

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

/** One glyph per quick-tab LABEL (the labels are the nav model's; AFLW reuses them). */
function tabIcon(label: string): ReactNode {
  switch (label) {
    case 'Home':
      return <Icon><path d="M4 11l8-7 8 7" /><path d="M6 10v10h12V10" /></Icon>;
    case 'Players':
      return <Icon><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></Icon>;
    case 'Clubs':
      return <Icon><path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z" /></Icon>;
    case 'Seasons':
      return <Icon><rect x="3" y="5" width="18" height="16" rx="1" /><path d="M3 10h18M8 3v4M16 3v4" /></Icon>;
    default:
      return <Icon><circle cx="12" cy="12" r="3" /></Icon>;
  }
}

/**
 * Stats Desk bottom tabs and the More panel (phones, 760px and narrower).
 *
 * The tabs are the nav model's `QUICK_TABS` (`AFLW_QUICK_TABS` under `/aflw`) plus
 * a More button. `[data-ds-panel="more"]` lists the FULL primary set (the same
 * groups as the desktop rail) and every tool, so nothing reachable on a desktop is
 * missing on a phone. Both are fixed to the viewport inside the wrapper (no portal).
 * Escape closes the panel and returns focus to More; a press outside it, or keyboard
 * focus moving outside it and More (AFLDB-ISSUE-420), closes it in place. A
 * tap on a link inside it closes it (even when the pathname does not change), and so
 * does any navigation. At 761px and wider the CSS hides all of it.
 */
export function BottomChrome({ tools }: { tools: NavItem[] }) {
  const pathname = usePathname() ?? '/';
  const [open, setOpen] = useState(false);
  const [openedOn, setOpenedOn] = useState(pathname);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  if (openedOn !== pathname) {
    setOpenedOn(pathname);
    setOpen(false);
  }

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) toggleRef.current?.focus();
  }, []);
  const inside = useMemo(() => [panelRef, toggleRef], []);
  useEscapeToClose(open, close);
  useOutsideToClose(open, inside, close);
  // AFLDB-ISSUE-420 (B3-002): Tab past the panel's last link closes it, so focus never sits behind the fixed panel.
  const closeOnFocusAway = useCallback(() => close(false), [close]);
  useCloseOnFocusAway(open, inside, closeOnFocusAway);

  // Taken to the panel on open, so a keyboard or screen-reader user is not left
  // on the bar behind it.
  useEffect(() => {
    if (open) panelRef.current?.querySelector<HTMLElement>('a[href]')?.focus();
  }, [open]);

  const quick = inAflw(pathname) ? AFLW_QUICK_TABS : QUICK_TABS;
  const { browse, competition } = sdNavGroups(pathname);

  return (
    <>
      <nav className="ds-sd-tabs" aria-label="Sections" data-ds-tabs data-ds-nav="primary">
        {quick.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            prefetch={false}
            className="ds-sd-tab"
            data-ds-nav-item=""
            aria-current={isCurrentSection(pathname, item.href) ? 'page' : undefined}
          >
            {tabIcon(item.label)}
            <span>{item.label}</span>
          </Link>
        ))}
        <button
          ref={toggleRef}
          type="button"
          className="ds-sd-tab ds-sd-tab-more"
          data-ds-toggle="more"
          aria-expanded={open}
          aria-controls={MORE_ID}
          onClick={() => setOpen((value) => !value)}
        >
          <Icon><circle cx="5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="19" cy="12" r="1.2" /></Icon>
          <span>More</span>
        </button>
      </nav>

      <div
        ref={panelRef}
        id={MORE_ID}
        className="ds-sd-more"
        data-ds-panel="more"
        hidden={!open}
        // A tap on any link in the panel closes it, including a link whose pathname is the current one
        // (`/search` from `/search?q=…`), where no navigation reaches the pathname check above.
        onClick={(event) => {
          if ((event.target as Element).closest('a')) setOpen(false);
        }}
      >
        <nav aria-label="All sections" data-ds-nav="primary">
          <p className="ds-sd-more-label" id="ds-sd-more-browse">Browse</p>
          <ul className="ds-sd-more-list" aria-labelledby="ds-sd-more-browse">
            {browse.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  prefetch={false}
                  className="ds-sd-more-link"
                  data-ds-nav-item=""
                  aria-current={sdCurrent(pathname, item, false)}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="ds-sd-more-label" id="ds-sd-more-competition">Competition</p>
          <ul className="ds-sd-more-list" aria-labelledby="ds-sd-more-competition">
            {competition.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  prefetch={false}
                  className="ds-sd-more-link"
                  data-ds-nav-item=""
                  aria-current={sdCurrent(pathname, item, true)}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="More tools" data-ds-nav="tools">
          <p className="ds-sd-more-label" id="ds-sd-more-tools">Tools</p>
          <ul className="ds-sd-more-list" aria-labelledby="ds-sd-more-tools">
            {tools.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  prefetch={false}
                  className="ds-sd-more-link"
                  data-ds-nav-item=""
                  aria-current={isCurrentSection(pathname, item.href) ? 'page' : undefined}
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/about" prefetch={false} className="ds-sd-more-link">How the data works</Link>
            </li>
          </ul>
        </nav>
      </div>
    </>
  );
}
