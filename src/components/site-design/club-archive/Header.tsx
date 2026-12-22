// components | Club Archive client header with search and Tools drawer
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';

import { archiveNav, type ArchiveNavItem } from '@/components/site-design/club-archive/nav';
import { SearchPageHeaderSearch } from '@/components/site-design/header-search-scope';
import { useCloseOnFocusAway, useCloseOnOutsidePress } from '@/components/site-design/menu-dismiss';
import { ThemeToggle } from '@/components/ThemeToggle';
import { inAflw, isCurrentSection, type NavItem } from '@/lib/site-nav-model';

const PANEL_ID = 'ds-ca-panel-tools';
const SEARCH_ID = 'ds-ca-q';

/**
 * The Club Archive header (AFLDB-ISSUE-388 plan 3.7, P1b plan section 2a).
 *
 * The wordmark, the search form (GET /search, `q`, with a submit button that
 * is visible on narrow screens), the existing theme toggle
 * and the "Tools" button sit in one bar. The Tools button opens a drawer
 * inside the wrapper (never a portal) holding the tool links; Escape closes it
 * and returns focus to the button. The archive nav sits under the bar on wide
 * screens; on narrow screens (CSS, about 760px) the same links appear inside
 * the drawer instead, so every PRIMARY_NAV item (the AFLW list under `/aflw`)
 * and every visible tool is reachable at every width.
 *
 * The drawer is "open" only for the pathname it was opened on, and any route
 * change clears it (so Back to that page does not reopen it), without an effect.
 */
export function ClubArchiveHeader({ tools }: { tools: NavItem[] }) {
  const pathname = usePathname() ?? '/';
  const [openAt, setOpenAt] = useState<string | null>(null);
  const [seenPath, setSeenPath] = useState(pathname);
  // Any pathname change clears the drawer, so going Back to the page it was opened on does not reopen it
  // (adjust state while rendering, as FootyRecordHeader and TopChrome do; no effect).
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setOpenAt(null);
  }
  const open = openAt === pathname;
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // AFLDB-ISSUE-420 (B3-002): keyboard focus leaving the toggle and the drawer, or a press outside them, closes it.
  const inside = useMemo(() => [toggleRef, panelRef], []);
  const closeDrawer = useCallback(() => setOpenAt(null), []);
  useCloseOnFocusAway(open, inside, closeDrawer);
  useCloseOnOutsidePress(open, inside, closeDrawer);
  const items = archiveNav(pathname);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setOpenAt(null);
      toggleRef.current?.focus();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // A tap on a link inside the drawer closes it, including a link to the page the reader is already on.
  function closeOnLink(event: MouseEvent<HTMLElement>) {
    if ((event.target as HTMLElement).closest('a')) setOpenAt(null);
  }

  // Under /aflw the search is the AFLW one (the same `scope=aflw` as Classic's /aflw box), field and wording together (AFLDB-ISSUE-398).
  const searchForm = (aflw: boolean) => (
    <form
      className="ds-ca-search"
      role="search"
      aria-label="Site search"
      action="/search"
      method="get"
      data-ds-search
    >
      <label className="ds-ca-search-label" htmlFor={SEARCH_ID}>
        {aflw ? 'Find an AFLW club or player' : 'Find a club, person or season'}
      </label>
      <div className="ds-ca-search-field">
        <input
          id={SEARCH_ID}
          className="ds-ca-search-input"
          type="search"
          name="q"
          autoComplete="off"
          placeholder={aflw ? 'Find an AFLW club or player' : 'Find a club, person or season'}
        />
        {/* Visible on narrow screens only (CSS): a native submit, so it works without JavaScript; Enter submits at every width. */}
        <button type="submit" className="ds-ca-search-submit">Search</button>
      </div>
      {aflw && <input type="hidden" name="scope" value="aflw" />}
    </form>
  );

  return (
    <header className="ds-ca-header" data-ds-header>
      <div className="ds-ca-inner">
        <div className="ds-ca-bar">
          <Link href="/" className="ds-ca-brand">
            <span className="ds-ca-wordmark">AFLDB</span>
            <span className="ds-ca-tagline">The Football Archive</span>
          </Link>
          <div className="ds-ca-actions">
            {pathname === '/search' ? <SearchPageHeaderSearch form={searchForm} /> : searchForm(inAflw(pathname))}
            <ThemeToggle />
            <button
              ref={toggleRef}
              type="button"
              className="ds-ca-toggle"
              data-ds-toggle="tools"
              aria-expanded={open}
              aria-controls={PANEL_ID}
              onClick={() => setOpenAt(open ? null : pathname)}
            >
              <span className="ds-ca-toggle-wide">Tools</span>
              <span className="ds-ca-toggle-narrow">Menu</span>
              <span className="ds-ca-caret" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div ref={panelRef} id={PANEL_ID} className="ds-ca-panel" data-ds-panel="tools" hidden={!open} onClick={closeOnLink}>
        <div className="ds-ca-panel-inner">
          <nav className="ds-ca-drawer-archive" aria-label="Archive menu" data-ds-nav="primary">
            <p className="ds-ca-label">Archive</p>
            <ul className="ds-ca-drawer-list">
              {items.map((item) => <ArchiveLink key={item.href} item={item} />)}
            </ul>
          </nav>
          <nav className="ds-ca-tools" aria-label="Tools" data-ds-nav="tools">
            <p className="ds-ca-label">Tools</p>
            <ul className="ds-ca-drawer-list">
              {tools.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    data-ds-nav-item
                    aria-current={isCurrentSection(pathname, item.href) ? 'page' : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>

      <div className="ds-ca-inner">
        <nav className="ds-ca-nav" aria-label="Archive" data-ds-nav="primary">
          <ul className="ds-ca-nav-list">
            {items.map((item) => <ArchiveLink key={item.href} item={item} />)}
          </ul>
        </nav>
      </div>
    </header>
  );
}

function ArchiveLink({ item }: { item: ArchiveNavItem }) {
  return (
    <li>
      <Link href={item.href} data-ds-nav-item aria-current={item.current ? 'page' : undefined}>
        {item.label}
      </Link>
    </li>
  );
}
