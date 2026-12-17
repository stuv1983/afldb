// components | Stats Desk tool bar and browse rail client component
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';

import { ThemeToggle } from '@/components/ThemeToggle';
import { SearchPageHeaderSearch } from '@/components/site-design/header-search-scope';
import { sdCurrent, sdNavGroups, useEscapeToClose } from '@/components/site-design/stats-desk/sd-nav';
import { inAflw, isCurrentSection, type NavItem } from '@/lib/site-nav-model';

const RAIL_ID = 'ds-sd-rail';

/**
 * The Stats Desk tool bar and left rail (AFLDB-ISSUE-388 plan 3.7; SPEC section 3).
 *
 * ONE client component renders both because the tablet "Browse" button (in the
 * bar) and the rail panel it opens share one open state; the two come out as
 * siblings in the wrapper's grid (a fragment), never inside `<main>`.
 *
 * `[data-ds-panel="rail"]` is `hidden` while closed. At 1024px and wider the CSS
 * keeps the rail on screen regardless (and hides the toggle); at tablet width the
 * toggle opens it; on a phone it is gone and the bottom tabs' More panel carries
 * the same list. A tap on a rail link, Escape or any navigation closes it. Server
 * markup is the closed state, so there is nothing to mismatch on hydration.
 */
export function TopChrome({ tools }: { tools: NavItem[] }) {
  const pathname = usePathname() ?? '/';
  const [open, setOpen] = useState(false);
  const [openedOn, setOpenedOn] = useState(pathname);
  const toggleRef = useRef<HTMLButtonElement>(null);

  // A navigation closes the panel (adjust state while rendering, React's own
  // pattern for state that must reset when an input changes).
  if (openedOn !== pathname) {
    setOpenedOn(pathname);
    setOpen(false);
  }

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) toggleRef.current?.focus();
  }, []);
  useEscapeToClose(open, close);

  const { browse, competition } = sdNavGroups(pathname);

  // Under /aflw the search is the AFLW one (the same `scope=aflw` as Classic's /aflw box), field and wording together (AFLDB-ISSUE-398).
  const searchForm = (aflw: boolean) => (
    <form className="ds-sd-search" role="search" action="/search" method="get" data-ds-search>
      <label htmlFor="ds-sd-q" className="visually-hidden">
        {aflw ? 'Search AFLW players and clubs' : 'Search players, clubs, seasons or ask a question'}
      </label>
      <input
        id="ds-sd-q"
        name="q"
        type="search"
        autoComplete="off"
        placeholder={aflw ? 'AFLW players and clubs' : 'Search or ask a question'}
      />
      <button type="submit" className="ds-sd-search-submit">Search</button>
      {aflw && <input type="hidden" name="scope" value="aflw" />}
    </form>
  );

  return (
    <>
      <header className="ds-sd-header" data-ds-header>
        <Link href="/" prefetch={false} className="ds-sd-brand">
          <svg aria-hidden="true" width="34" height="24" viewBox="0 0 34 24" fill="none" stroke="currentColor" strokeWidth="2">
            <ellipse cx="17" cy="12" rx="15" ry="10" />
            <rect x="12" y="8" width="10" height="8" />
          </svg>
          <span>AFLDB</span>
        </Link>

        <button
          ref={toggleRef}
          type="button"
          className="ds-sd-bar-button ds-sd-rail-toggle"
          data-ds-toggle="rail"
          aria-expanded={open}
          aria-controls={RAIL_ID}
          onClick={() => setOpen((value) => !value)}
        >
          Browse
        </button>

        <nav className="ds-sd-tools" aria-label="Tools" data-ds-nav="tools">
          {tools.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              className="ds-sd-tool"
              data-ds-nav-item=""
              aria-current={isCurrentSection(pathname, item.href) ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {pathname === '/search' ? <SearchPageHeaderSearch form={searchForm} /> : searchForm(inAflw(pathname))}

        {/* "How the data works" is the About page (declared R5-388-08); it is not a
            model item, so it carries no data-ds-nav-item. */}
        <Link href="/about" prefetch={false} className="ds-sd-about">How the data works</Link>

        <div className="ds-sd-theme">
          <ThemeToggle />
        </div>
      </header>

      <nav
        id={RAIL_ID}
        className="ds-sd-rail"
        aria-label="Browse"
        data-ds-nav="primary"
        data-ds-panel="rail"
        hidden={!open}
        // A tap on a rail link closes the tablet panel even when the pathname does not change (the
        // current section's own link); at 1024px and wider the CSS shows the rail regardless.
        onClick={(event) => {
          if ((event.target as Element).closest('a')) setOpen(false);
        }}
      >
        <p className="ds-sd-rail-label" id="ds-sd-rail-browse">Browse</p>
        <ul className="ds-sd-rail-list" aria-labelledby="ds-sd-rail-browse">
          {browse.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                prefetch={false}
                className="ds-sd-rail-link"
                data-ds-nav-item=""
                aria-current={sdCurrent(pathname, item, false)}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
        <p className="ds-sd-rail-label" id="ds-sd-rail-competition">Competition</p>
        <ul className="ds-sd-rail-list" aria-labelledby="ds-sd-rail-competition">
          {competition.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                prefetch={false}
                className="ds-sd-rail-link"
                data-ds-nav-item=""
                aria-current={sdCurrent(pathname, item, true)}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
