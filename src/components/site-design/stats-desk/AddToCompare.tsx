// components | Stats Desk add to compare button writing the shared tray store
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use client';

import { useMemo, useSyncExternalStore } from 'react';

import { parseCompareTray } from '@/lib/site-nav-model';

import {
  addToCompare,
  getCompareServerSnapshot,
  getCompareSnapshot,
  subscribeCompare,
} from './compare-store';

/**
 * The Stats Desk profile's "Add to compare" control (AFLDB-ISSUE-388 D-388-4, plan
 * I-9). `playerId` is the numeric player id, never a name. It writes the tray's
 * shared store (`afldb-compare`), at most two ids: a third add replaces the OLDER
 * player, which the button's description says. Server render and first paint are the
 * not-added state (no storage read); once hydrated, a player already in the tray
 * shows "In compare tray" and a repeat click changes nothing.
 *
 * Hook: `[data-ds-compare-add]` on the button (with `data-ds-player-id`). Class
 * `ds-compare-add`.
 */
export function AddToCompare({ playerId, playerName }: { playerId: number; playerName: string }) {
  const raw = useSyncExternalStore(subscribeCompare, getCompareSnapshot, getCompareServerSnapshot);
  const added = useMemo(() => parseCompareTray(raw).includes(playerId), [raw, playerId]);

  return (
    <>
      <button
        type="button"
        className="ds-compare-add"
        data-ds-compare-add=""
        data-ds-player-id={playerId}
        aria-label={`${added ? 'In compare tray' : 'Add to compare'}: ${playerName}`}
        aria-description="Adding a third player replaces the older player in the compare tray."
        aria-disabled={added ? 'true' : undefined}
        onClick={() => {
          if (!added) addToCompare(playerId);
        }}
      >
        {added ? 'In compare tray' : 'Add to compare'}
      </button>
      <span className="visually-hidden" role="status">
        {added ? `${playerName} is in the compare tray` : ''}
      </span>
    </>
  );
}
