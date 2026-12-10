// components | Stats Desk nav grouping helpers and dismiss hook
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { useEffect, type RefObject } from 'react';

import {
  AFLW_PRIMARY_NAV,
  PRIMARY_NAV,
  designNavLabel,
  inAflw,
  isCurrentSection,
  type NavItem,
} from '@/lib/site-nav-model';

/**
 * SPEC section 3 order for the BROWSE group. These strings are ORDERING KEYS
 * only: every href a link renders still comes from the items in
 * `PRIMARY_NAV` / `AFLW_PRIMARY_NAV`. An item the list does not name keeps its
 * model position after the named ones, so a route added to the model later is
 * listed, never dropped.
 */
const BROWSE_ORDER = ['/players', '/clubs', '/seasons', '/draft', '/records', '/coaches', '/venues', '/awards'];

function browseRank(href: string): number {
  const index = BROWSE_ORDER.indexOf(href);
  return index === -1 ? BROWSE_ORDER.length : index;
}

export type SdNavGroups = {
  /** The rail's BROWSE group: every section of the current competition except its own home. */
  browse: NavItem[];
  /** The rail's COMPETITION group: VFL/AFL (the site root) and AFLW. */
  competition: NavItem[];
};

/**
 * The Stats Desk rail's two groups for a pathname. Under `/aflw` the list is
 * `AFLW_PRIMARY_NAV`, otherwise `PRIMARY_NAV` (AFLW moves to COMPETITION). Every
 * `PRIMARY_NAV` / `AFLW_PRIMARY_NAV` href lands in exactly one group, so the
 * nav parity rule (plan 2a) holds by construction.
 */
export function sdNavGroups(pathname: string): SdNavGroups {
  const aflw = inAflw(pathname);
  const source = aflw ? AFLW_PRIMARY_NAV : PRIMARY_NAV;
  const browse = source
    .filter((item) => (aflw ? inAflw(item.href) : !inAflw(item.href)))
    .sort((a, b) => browseRank(a.href) - browseRank(b.href));

  // The competition roots come from the model too: the AFL root is the AFLW
  // list's "AFL" entry (relabelled VFL/AFL by DESIGN_NAV_LABELS), the AFLW root
  // is the AFLW entry of `PRIMARY_NAV`.
  const roots = [
    AFLW_PRIMARY_NAV.find((item) => !inAflw(item.href)),
    PRIMARY_NAV.find((item) => inAflw(item.href)),
  ];
  const competition = roots
    .filter((item): item is NavItem => item !== undefined)
    .map((item) => ({ href: item.href, label: designNavLabel('stats-desk', item) }));

  return { browse, competition };
}

/**
 * `aria-current` for a rail or More-panel item. `page` comes from the model's
 * own `isCurrentSection`; a COMPETITION root additionally reads `true` while
 * the reader is anywhere inside that competition.
 */
export function sdCurrent(pathname: string, item: NavItem, competition: boolean): 'page' | 'true' | undefined {
  if (isCurrentSection(pathname, item.href)) return 'page';
  if (competition && inAflw(item.href) === inAflw(pathname)) return 'true';
  return undefined;
}

/** Escape calls `close(true)` while `open`; the caller decides what returning focus means. */
export function useEscapeToClose(open: boolean, close: (restoreFocus: boolean) => void): void {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(true);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close]);
}

/** A pointer press outside every given element calls `close(false)` while `open`. */
export function useOutsideToClose(
  open: boolean,
  inside: ReadonlyArray<RefObject<HTMLElement | null>>,
  close: (restoreFocus: boolean) => void,
): void {
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (inside.some((ref) => ref.current?.contains(target))) return;
      close(false);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open, inside, close]);
}
