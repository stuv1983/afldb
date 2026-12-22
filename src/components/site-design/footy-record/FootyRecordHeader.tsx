// components | Footy Record masthead, section bar, More and mobile menu client component
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';

import { ThemeToggle } from '@/components/ThemeToggle';
import { SearchPageHeaderSearch } from '@/components/site-design/header-search-scope';
import { useCloseOnFocusAway, useCloseOnOutsidePress } from '@/components/site-design/menu-dismiss';
import { inAflw, isCurrentSection } from '@/lib/site-nav-model';

export type HeaderLink = { href: string; label: string };

export type FootyRecordHeaderProps = {
  /** Labelled `PRIMARY_NAV`, in programme order: the first `barCount` sit in the bar, the rest behind More. */
  primary: HeaderLink[];
  barCount: number;
  /** Labelled `AFLW_PRIMARY_NAV`; shown instead of `primary` under /aflw. */
  aflw: HeaderLink[];
  /** `toolNavFor(audience)`, labelled. */
  tools: HeaderLink[];
  /** Hrefs of the audience-gated tools (the Grid Solver): listed last, under "Puzzles", in the mobile menu. */
  puzzleHrefs: string[];
};

/**
 * Footy Record masthead (AFLDB-ISSUE-388 P1b, S3). A client component only
 * because it marks the current section, swaps to the AFLW list under /aflw and
 * owns two disclosures: the desktop/tablet "More" and the phone menu. Every
 * href arrives as a prop built from `src/lib/site-nav-model.ts`; nothing here
 * invents a destination. Test hooks follow plan section 2a.
 *
 * Which pieces show at which width is CSS (`footy-record.css`, one breakpoint at
 * 761px): below it the section bar and the strip's tools are hidden and the
 * menu button opens a panel with everything; above it the bar shows and the
 * menu button and panel are hidden.
 */
export function FootyRecordHeader({ primary, barCount, aflw, tools, puzzleHrefs }: FootyRecordHeaderProps) {
  const pathname = usePathname();
  const aflwMode = inAflw(pathname);
  const barItems = aflwMode ? aflw : primary.slice(0, barCount);
  const moreItems = aflwMode ? [] : primary.slice(barCount);
  const menuItems = aflwMode ? aflw : primary;
  const toolItems = tools.filter((item) => !puzzleHrefs.includes(item.href));
  const puzzleItems = tools.filter((item) => puzzleHrefs.includes(item.href));

  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  // Close both on navigation without an effect: adjust state while rendering.
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setMenuOpen(false);
    setMoreOpen(false);
  }

  const menuId = useId();
  const moreId = useId();
  const searchId = useId();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuPanelRef = useRef<HTMLDivElement>(null);
  // AFLDB-ISSUE-420 (B3-002): keyboard focus leaving the phone menu's button and panel, or a press outside them, closes it.
  const menuInside = useMemo(() => [menuButtonRef, menuPanelRef], []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  useCloseOnFocusAway(menuOpen, menuInside, closeMenu);
  useCloseOnOutsidePress(menuOpen, menuInside, closeMenu);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const moreWrapRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (!menuOpen && !moreOpen) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (menuOpen) {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
      if (moreOpen) {
        setMoreOpen(false);
        moreButtonRef.current?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (moreOpen && !moreWrapRef.current?.contains(event.target as Node)) setMoreOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [menuOpen, moreOpen]);

  const moreHasCurrent = moreItems.some((item) => isCurrentSection(pathname, item.href));

  // Under /aflw the search is the AFLW one (the same `scope=aflw` as Classic's /aflw box), field and wording together (AFLDB-ISSUE-398).
  const searchForm = (aflwSearch: boolean) => (
    <form className="ds-fr-search" role="search" action="/search" method="get" data-ds-search>
      <label className="ds-fr-search-label" htmlFor={searchId}>
        <span className="ds-fr-label-long">{aflwSearch ? 'Search AFLW players and clubs' : 'Search players, clubs, seasons or ask a question'}</span>
        <span className="ds-fr-label-short">{aflwSearch ? 'Find an AFLW player or club' : 'Find a player or ask a question'}</span>
      </label>
      <div className="ds-fr-search-row">
        <input
          id={searchId}
          name="q"
          type="search"
          autoComplete="off"
          placeholder={aflwSearch ? 'Find an AFLW player or club' : 'Find a player or ask a question'}
        />
        <button type="submit" className="ds-fr-search-go">Search</button>
      </div>
      {aflwSearch && <input type="hidden" name="scope" value="aflw" />}
    </form>
  );

  return (
    <header className="ds-fr-header" data-ds-header>
      <div className="ds-fr-strip">
        <p className="ds-fr-tagline">1897 — Present</p>
        {tools.length > 0 && (
          <nav className="ds-fr-tools" aria-label="Tools" data-ds-nav="tools">
            <ul>
              {tools.map((item) => (
                <li key={item.href}><NavLink item={item} pathname={pathname} /></li>
              ))}
            </ul>
          </nav>
        )}
        <div className="ds-fr-toggle"><ThemeToggle /></div>
      </div>

      <div className="ds-fr-mast">
        <div className="ds-fr-brand">
          <Link href="/" prefetch={false} className="ds-fr-wordmark">AFLDB</Link>
          <p className="ds-fr-motto">The record of Australian football, season by season</p>
        </div>

        <button
          ref={menuButtonRef}
          type="button"
          className="ds-fr-menu-button"
          data-ds-toggle="menu"
          aria-expanded={menuOpen}
          aria-controls={menuId}
          onClick={() => setMenuOpen((open) => !open)}
        >
          Menu
        </button>

        <div
          ref={menuPanelRef}
          id={menuId}
          className="ds-fr-menu"
          data-ds-panel="menu"
          hidden={!menuOpen}
          onClick={(event) => {
            if ((event.target as Element).closest('a')) setMenuOpen(false);
          }}
        >
          <nav aria-label="Primary menu" data-ds-nav="primary">
            <ul>
              {menuItems.map((item) => (
                <li key={item.href}><NavLink item={item} pathname={pathname} /></li>
              ))}
            </ul>
          </nav>
          {tools.length > 0 && (
            <nav aria-label="Tools menu" data-ds-nav="tools">
              {toolItems.length > 0 && (
                <>
                  <p className="ds-fr-menu-head">Tools</p>
                  <ul>
                    {toolItems.map((item) => (
                      <li key={item.href}><NavLink item={item} pathname={pathname} /></li>
                    ))}
                  </ul>
                </>
              )}
              {puzzleItems.length > 0 && (
                <>
                  <p className="ds-fr-menu-head">Puzzles</p>
                  <ul>
                    {puzzleItems.map((item) => (
                      <li key={item.href}><NavLink item={item} pathname={pathname} /></li>
                    ))}
                  </ul>
                </>
              )}
            </nav>
          )}
        </div>

        {pathname === '/search' ? <SearchPageHeaderSearch form={searchForm} /> : searchForm(aflwMode)}
      </div>

      <nav className="ds-fr-bar" aria-label="Primary" data-ds-nav="primary">
        <ul>
          {barItems.map((item) => (
            <li key={item.href}><NavLink item={item} pathname={pathname} /></li>
          ))}
          {moreItems.length > 0 && (
            <li
              ref={moreWrapRef}
              className="ds-fr-more"
              onBlur={(event) => {
                const next = event.relatedTarget as Node | null;
                if (next && !event.currentTarget.contains(next)) setMoreOpen(false);
              }}
            >
              <button
                ref={moreButtonRef}
                type="button"
                className="ds-fr-more-button"
                data-ds-toggle="more"
                data-ds-has-current={moreHasCurrent ? 'true' : undefined}
                aria-expanded={moreOpen}
                aria-controls={moreId}
                onClick={() => setMoreOpen((open) => !open)}
              >
                More
              </button>
              <ul
                id={moreId}
                className="ds-fr-more-panel"
                data-ds-panel="more"
                hidden={!moreOpen}
                onClick={(event) => {
                  if ((event.target as Element).closest('a')) setMoreOpen(false);
                }}
              >
                {moreItems.map((item) => (
                  <li key={item.href}><NavLink item={item} pathname={pathname} /></li>
                ))}
              </ul>
            </li>
          )}
        </ul>
      </nav>
    </header>
  );
}

function NavLink({ item, pathname }: { item: HeaderLink; pathname: string }) {
  return (
    <Link
      href={item.href}
      prefetch={false}
      data-ds-nav-item
      aria-current={isCurrentSection(pathname, item.href) ? 'page' : undefined}
    >
      {item.label}
    </Link>
  );
}
