// tests | Mutable fixture state read by the parity suite module mocks
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { PlayerAfterSirenEvent } from '@/db/queries/after-siren';
import type { ComparisonOrganization } from '@/db/queries/club-comparison';
import type { CoachCareer } from '@/db/queries/coaches';
import type { DraftCategoryCount, DraftPickRow, PlayerDraftHistoryRow } from '@/db/queries/draft';
import type { HomeRecordRow } from '@/db/queries/home-records';
import type { VaultMeeting } from '@/db/queries/matches';
import type {
  PlayerClubStint,
  PlayerFamilyResult,
  PlayerMatchRow,
  PlayerProfile,
  PlayerSeasonRow,
} from '@/db/queries/players';
import type { HomeOverview, PlayerBrownlowRow, PlayerHonours } from '@/components/site-design/pages/types';
import type { SiteDesign } from '@/lib/site-design-names';
import type { SiteSettings } from '@/lib/site-settings';

/**
 * What the module mocks of `tests/site-design-parity.test.ts` answer with. The mock factories import this module
 * lazily, so the harness and the mocks share one instance. A fixture's `apply` writes every field it needs; the
 * harness resets nothing between renders because each render applies a complete fixture.
 */
export type ParityState = {
  /** What the mocked `getEffectiveSiteDesign` resolves to. */
  design: SiteDesign;
  settings: SiteSettings;
  overview: HomeOverview;
  vault: VaultMeeting[];
  homeRows: HomeRecordRow[];
  player: PlayerProfile | null;
  clubs: PlayerClubStint[];
  seasons: PlayerSeasonRow[];
  brownlow: PlayerBrownlowRow[];
  matches: { rows: PlayerMatchRow[]; total: number };
  honours: PlayerHonours;
  draftHistory: PlayerDraftHistoryRow[];
  family: PlayerFamilyResult;
  coachingCareer: CoachCareer | null;
  coachOrganizations: ComparisonOrganization[];
  afterSirenEvents: PlayerAfterSirenEvent[];
  draftYears: number[];
  draftCounts: DraftCategoryCount[];
  draftRows: DraftPickRow[];
  draftTotal: number;
};

export const state = {} as ParityState;

/** Navigation calls the mocked `next/navigation` recorded. */
export const nav = { notFound: 0, redirects: [] as string[] };
