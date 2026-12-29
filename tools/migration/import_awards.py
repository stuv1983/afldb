#!/usr/bin/env python3
"""Import awards, honours and captaincies — AFLDB Phase 3b.

    python tools/migration/import_awards.py                 # full run
    python tools/migration/import_awards.py --dry-run       # counts only
    python tools/migration/import_awards.py --groups rising_star
    python tools/migration/import_awards.py --groups under_22
    python tools/migration/import_awards.py --groups coleman
    python tools/migration/import_awards.py --rekey-coleman   # one-time, ISSUE-111
    python tools/migration/import_awards.py --list-groups

Every target table already exists (migration 005). This importer fills
them from the legacy SQLite database, which holds the scraped award data
that Phase 3 deliberately left until the core entities were proven.

Every group reloads its targets by the source's own key, so a rerun always
produces the same result *and* the target rows keep their ids. That matters
because ``player_link_resolutions.target_id`` points at those ids: the earlier
truncate-and-reload discarded every manual identity decision and left its audit
row dangling (AFLDB-ISSUE-044). Human decisions are re-applied on top of the
refreshed source facts, and a decision that cannot be carried safely stops the
run before anything is written unless ``--allow-link-loss`` is given. Nothing is
written to the legacy database.

Two rules carried over from Phase 3
-----------------------------------
* **An unlinked row is still a row.** ``player_id`` is NULL when the
  source name could not be tied to a player with confidence, and the
  source spelling is always kept. 95 Hall of Fame inductees and 65
  pre-1979 All-Australians are state-league figures with no VFL/AFL
  record; discarding them would be a worse lie than admitting the link
  is missing.
* **A club is named as it was at the time.** The award sources use
  modern club names throughout — draftguru lists a 1980 Charles Sutton
  Medal against "Western Bulldogs" — so every club reference is resolved
  through the identity that was actually trading that season.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import psycopg  # noqa: E402

from common import (  # noqa: E402
    LinkDecisionLoss,
    ReloadOwnershipCollision,
    Reporter,
    clean_text,
    connect_legacy,
    connect_pg,
    import_batch,
    load_env,
    lock_link_imports,
    lock_link_targets,
    read_link_decisions,
    refuse_new_link_decisions,
    reload_keyed,
    replay_admin_overrides,
    report_reload,
    require_env,
    safe_dsn,
    scalar,
    set_reload_scope,
    to_int,
)
from all_australian import AllAustralianSelection, load_all_australian  # noqa: E402
from award_definitions import (  # noqa: E402
    definition_for as award_definition_for,
    load_award_definitions,
)
from captaincies import Captaincy, load_captaincies  # noqa: E402
from club_best_and_fairest import (  # noqa: E402
    load_club_best_and_fairest,
    load_club_best_and_fairest_definitions,
    validate_family as validate_club_best_and_fairest_family,
)
from hall_of_fame import HallOfFameInductee, load_hall_of_fame  # noqa: E402
from honour_teams import HonourTeamMember, load_honour_teams  # noqa: E402
from player_identity import load_player_identities  # noqa: E402
from named_medals import (  # noqa: E402
    AWARD_SLUGS as NAMED_MEDAL_SLUGS,
    SOURCE_CITATIONS as NAMED_MEDAL_SOURCE_CITATIONS,
    load_named_medals,
    load_named_medals_definitions,
    validate_family as validate_named_medals_family,
)
from rising_star import (  # noqa: E402
    RisingStarNomination,
    load_rising_star,
    load_rising_star_winners,
    validate_family as validate_rising_star_family,
)
from under_22 import Under22Selection, load_under_22  # noqa: E402

# ---------------------------------------------------------------------------
# Link status
# ---------------------------------------------------------------------------
# The legacy vocabulary is wider than AFLDB's link_status enum because it
# records *how* a link was made as well as how far it is trusted. Only
# 'unique' and 'resolved' may be treated as confirmed, so anything that
# produced a player id maps into those two and everything else maps to a
# status that reads as "not trusted".
LINK_STATUS = {
    "unique": "unique",
    "resolved": "resolved",
    "from_draft": "resolved",     # resolved via the draft link, and trusted there
    "ambiguous": "ambiguous",
    "unmatched": "unmatched",
    "implausible": "implausible",
    "unevidenced": "ambiguous",   # candidates existed, none could be evidenced
}


def link_status(raw: str | None, player_id: int | None) -> str:
    """Map a legacy match status onto the AFLDB enum.

    A status is never allowed to disagree with the data: a row carrying a
    player id is a link, and a row without one is not, whatever the
    source called it.
    """
    status = LINK_STATUS.get((raw or "").strip().lower(), "unmatched")
    if player_id is None and status in ("unique", "resolved"):
        return "unmatched"
    if player_id is not None and status not in ("unique", "resolved"):
        return "resolved"
    return status


# ---------------------------------------------------------------------------
# Clubs
# ---------------------------------------------------------------------------
# Spellings the award sources use that the club_aliases table does not
# carry. Each maps to a club identity slug; the season then decides which
# identity within that club's lineage is correct.
SOURCE_CLUB_ALIASES = {
    "brisbane": "brisbane-lions",          # season-aware, see resolve_club
    "adelaide crows": "adelaide",
    "geelong cats": "geelong",
    "sydney swans": "sydney",
    "gws giants": "greater-western-sydney",
    "gws": "greater-western-sydney",
    "greater western sydney": "greater-western-sydney",
    "gold coast suns": "gold-coast",
    "west coast eagles": "west-coast",
    "kangaroos": "kangaroos",
    "footscray": "footscray",
    "south melbourne": "south-melbourne",
}


def normalise_club(value: str | None) -> str | None:
    text = clean_text(value)
    if not text:
        return None
    text = text.lower().replace(".", "").replace("'", "")
    return re.sub(r"\s+", " ", text).strip() or None


class ClubResolver:
    """Resolves a source club string and season to the identity of the era.

    Two lookups, deliberately separate. The *organization* is the club as
    a continuing entity, which is what a name identifies; the *identity*
    is the name it traded under in a given season, which is what the row
    should point at. Resolving in one step is what previously gave Sydney
    ladder rows back to 1897.
    """

    def __init__(self, pg: psycopg.Connection) -> None:
        with pg.cursor() as cur:
            cur.execute(
                """SELECT id, slug, name, organization_id, first_season, last_season
                     FROM clubs ORDER BY organization_id, first_season"""
            )
            self.clubs = {
                r[0]: {
                    "id": r[0], "slug": r[1], "name": r[2], "org": r[3],
                    "first": r[4], "last": r[5],
                }
                for r in cur.fetchall()
            }
            cur.execute("SELECT club_id, alias FROM club_aliases")
            alias_rows = cur.fetchall()

        self.by_slug = {c["slug"]: c for c in self.clubs.values()}
        # Identities grouped by organization, earliest first.
        self.by_org: dict[int, list[dict]] = {}
        for club in self.clubs.values():
            self.by_org.setdefault(club["org"], []).append(club)
        for members in self.by_org.values():
            members.sort(key=lambda c: (c["first"] or 0))

        self.alias_map: dict[str, dict] = {}
        for club_id, alias in alias_rows:
            key = normalise_club(alias)
            if key:
                self.alias_map[key] = self.clubs[club_id]
        for club in self.clubs.values():
            for text in (club["name"], club["slug"].replace("-", " ")):
                key = normalise_club(text)
                if key:
                    self.alias_map.setdefault(key, club)
        for alias, slug in SOURCE_CLUB_ALIASES.items():
            if slug in self.by_slug:
                self.alias_map[alias] = self.by_slug[slug]

        self.unresolved: dict[str, int] = {}

    def identity_for_season(self, org_id: int, season: int | None) -> dict | None:
        """The identity trading in a season, clamped to the club's span.

        Clamping matters for sources that name a club by its present
        identity outside that identity's own era — a captain list headed
        "Western Bulldogs" covering 1925 onwards. Without it the row would
        be dropped; with it the row lands on Footscray, which is correct.
        """
        members = self.by_org.get(org_id, [])
        if not members:
            return None
        if season is None:
            return members[-1]
        # The narrower, later-starting identity wins: Kangaroos sits
        # inside North Melbourne's span.
        best = None
        for club in members:
            first = club["first"]
            last = club["last"]
            if (first is None or season >= first) and (last is None or season <= last):
                if best is None or (club["first"] or 0) > (best["first"] or 0):
                    best = club
        if best is not None:
            return best
        if season < (members[0]["first"] or season):
            return members[0]
        return members[-1]

    def resolve(self, value: str | None, season: int | None) -> tuple[int | None, str | None]:
        """Return (club_id, raw_name). club_id is None for a non-AFL club."""
        raw = clean_text(value)
        key = normalise_club(value)
        if not key:
            return None, raw

        club = self.alias_map.get(key)
        if club is None:
            self.unresolved[raw or key] = self.unresolved.get(raw or key, 0) + 1
            return None, raw

        org = club["org"]
        # "Brisbane" is the Bears before 1997 and the Lions after. They
        # are separate organizations — a merger, not a rename — so the
        # season has to pick between them before the identity lookup.
        if key == "brisbane" and season is not None and season < 1997:
            bears = self.by_slug.get("brisbane-bears")
            if bears is not None:
                org = bears["org"]

        identity = self.identity_for_season(org, season)
        return (identity["id"] if identity else club["id"]), raw


class PlayerResolver:
    """Maps a manifest's bootstrap ``player_id`` onto THIS database's player.

    AFLDB-ISSUE-112 §24.5. Every awards/honours manifest carries a
    ``player_id`` taken verbatim from the legacy-loaded bootstrap source. That
    integer is **not** a target-database id: the canonical rebuild re-seeds
    ``players.id`` (AFLDB-ISSUE-108 §9.4 / AFLDB-ISSUE-111 G5), and the
    disagreement is total. Measured 2026-09-02 against a canonically rebuilt
    ``afldb_test``: **0 of 12,392** ids present in both databases denoted the
    same footballer.

    The guard these loaders used before — keep ``player_id`` when the target
    database has a row with that id — therefore protected nothing. Every id
    existed, so every link was kept, and 5,141 of 5,194 links would have been
    silently attached to a different player.

    Resolution goes through the identity the rebuild actually preserves: the
    AFL Tables profile URL in ``external_identities``, bridged by the tracked
    ``data/awards/player-identity.csv`` census. It fails closed in every
    direction and never falls back to the bootstrap id, and it never matches
    on a name.
    """

    def __init__(self, pg, identities=None):
        self._identities = (
            identities if identities is not None else load_player_identities()
        )
        by_url: dict[str, set[int]] = {}
        with pg.cursor() as cur:
            cur.execute(
                """SELECT ei.external_id, ei.player_id
                     FROM external_identities ei
                     JOIN sources s ON s.id = ei.source_id
                    WHERE s.key = 'afltables'
                      AND ei.match_method = 'afltables_profile_url'
                      AND ei.status IN ('unique', 'resolved')
                      AND ei.player_id IS NOT NULL"""
            )
            for url, player_id in cur.fetchall():
                by_url.setdefault(url, set()).add(player_id)
        self._by_url = by_url
        self.resolved = 0
        self.no_identity: set[int] = set()
        self.unresolvable: set[int] = set()

    def resolve(self, bootstrap_id: int | None) -> int | None:
        if bootstrap_id is None:
            return None

        identity = self._identities.get(bootstrap_id)
        if identity is None:
            # The census and the manifests disagree. Guessing here is exactly
            # the failure this class exists to prevent, so refuse the run.
            raise RuntimeError(
                f"player_id {bootstrap_id} is referenced by an awards manifest "
                f"but is absent from data/awards/player-identity.csv. Re-census "
                f"the manifests before loading; this loader will not guess an "
                f"identity."
            )

        url = identity.afltables_profile_url
        if url is None:
            # An enumerated, tracked exception (18 players / 33 rows). The row
            # loads unlinked and is reported, never inferred from the name.
            self.no_identity.add(bootstrap_id)
            return None

        candidates = self._by_url.get(url) or set()
        if len(candidates) != 1:
            self.unresolvable.add(bootstrap_id)
            return None

        self.resolved += 1
        return next(iter(candidates))

    def report(self, rep: Reporter, family: str) -> None:
        if self.no_identity:
            rep.warn(
                f"{family}: {len(self.no_identity)} censused player(s) carry no "
                f"AFL Tables profile identity in the bootstrap source, so their "
                f"rows load unlinked: "
                + ", ".join(
                    f"{pid} ({self._identities[pid].display_name})"
                    for pid in sorted(self.no_identity)
                )
            )
        if self.unresolvable:
            rep.warn(
                f"{family}: {len(self.unresolvable)} censused player(s) have an "
                f"AFL Tables profile identity this database does not carry "
                f"uniquely, so their rows load unlinked: "
                + ", ".join(str(pid) for pid in sorted(self.unresolvable))
            )


# ---------------------------------------------------------------------------
# Award definitions
# ---------------------------------------------------------------------------
COMPETITION_RE = re.compile(r"\(([^)]+)\)\s*$")

ALL_AUSTRALIAN_SLUG = "all-australian"
RISING_STAR_SLUG = "rising-star"
UNDER_22_SLUG = "22-under-22"
UNDER_22_SOURCE_KEY = "wikipedia_22under22"

# Transaction-scoped advisory lock serialising every writer that can change
# honour_team_members identity (AFLDB-ISSUE-080 §5.3). Migration 059's partial
# unique indexes leave the two mixed linked/unlinked same-name collisions with
# no database backstop, so the collision preflight and the write must share one
# protected transaction. The two constants are the frozen cross-language lock
# identity: they must remain byte-identical to HONOUR_TEAM_LOCK_NAMESPACE /
# HONOUR_TEAM_LOCK_KEY in src/db/queries/awards-admin.ts. Never derive them by
# hashing a string — the two implementations must contend on identical
# literals. The importer uses the blocking form (a batch job may wait); the
# admin path uses the try form.
HONOUR_TEAM_LOCK_NAMESPACE = 717275  # 0xAF1DB — AFLDB advisory-lock namespace
HONOUR_TEAM_LOCK_KEY = 1             # honour_team_members identity writers


def require_source(sources: dict[str, int], key: str) -> int:
    """Resolve a source id, failing closed when it is not configured.

    A ``sources.get(...)`` miss would make a provenance scope
    ``source_id = ANY(ARRAY[NULL])`` — a predicate that is never true — so the
    loader would reconcile nothing and INSERT every incoming row with NULL
    provenance (AFLDB-ISSUE-080 §8.1d). Raise with the source's name instead.
    """
    source_id = sources.get(key)
    if source_id is None:
        raise RuntimeError(
            f"source {key!r} is missing from the sources table; this loader "
            f"cannot establish its ownership scope without it"
        )
    return source_id


def slugify(value: str) -> str:
    text = re.sub(r"[^a-z0-9]+", "-", (value or "").lower()).strip("-")
    return text or "award"


def award_slug(category: str, legacy_slug: str, award_name: str) -> str:
    """A stable, unique slug per award.

    Club best-and-fairests are namespaced because the legacy slug is the
    club key: 'north_melbourne' would otherwise collide with anything
    else keyed on a club.
    """
    if category == "club_best_and_fairest":
        return f"bf-{slugify(legacy_slug or award_name)}"
    return slugify(legacy_slug or award_name)


def split_competition(award_name: str) -> tuple[str, str | None]:
    """'Coleman Medal (AFL)' -> ('Coleman Medal', 'AFL')."""
    match = COMPETITION_RE.search(award_name or "")
    if not match:
        return (award_name or "").strip(), None
    return COMPETITION_RE.sub("", award_name).strip(), match.group(1).strip()


AWARD_DESCRIPTIONS = {
    RISING_STAR_SLUG:
        "Awarded to the season's best young player. One player is nominated "
        "each round; the nominees then contest the award. Nominations are "
        "recorded from 1993.",
    ALL_AUSTRALIAN_SLUG:
        "The representative team of the season's best players. Selected from "
        "interstate carnivals until 1982 and from the national competition "
        "since; players from other leagues appear in the earlier teams.",
    UNDER_22_SLUG:
        "The AFL Players' Association's annual representative team recognising "
        "the best AFL players aged 22 or younger.",
    "coleman": "Awarded to the leading goalkicker of the home-and-away season.",
    "norm-smith-medal": "Awarded to the best player afield in the Grand Final.",
    "brownlow-medal":
        "Awarded to the fairest and best player of the season. AFLDB holds "
        "the full vote history separately, from 1924.",
}


def reconcile_shared_definition(pg, batch, slug: str) -> int:
    """Reconcile ONE shared award definition from the tracked manifest.

    AFLDB-ISSUE-112 §24. ``all-australian`` and ``rising-star`` were the last
    two ``awards`` rows created only by the legacy ``awards`` group reading
    ``AFLDB_LEGACY_SQLITE``; both families previously only *guarded* that the
    row existed and told the operator to "run the 'awards' group first", so
    neither could be loaded into a canonically rebuilt database at all.

    The reload is scoped to the caller's own slug and nothing else. That is
    what keeps the two families' scopes disjoint even though they read one
    shared manifest file: neither can delete or rewrite the other's row, and
    neither touches any of the 38 definitions another owner already has. The
    legacy group still co-emits both rows from the same slug key when it runs
    at all, id-preserving and in agreement — the same full-refresh
    consistency belt ``club_bf`` and ``named_medals`` already rely on.

    Keying on ``slug`` is what keeps ``awards.id`` stable, and with it every
    ``award_winners`` / ``award_nominations`` row that references it through
    an ON DELETE CASCADE foreign key.
    """
    definition = award_definition_for(slug)

    def build_definition():
        batch.records_read += 1
        yield (
            definition.slug, definition.name, definition.category,
            definition.competition, None,
            AWARD_DESCRIPTIONS.get(definition.slug),
            definition.first_season, definition.last_season,
        )

    # An award definition carries no player link of its own, so no resolution
    # is read here (link_columns=None).
    reload_keyed(
        pg, "awards", ["slug"],
        ["slug", "name", "category", "competition", "club_id",
         "description", "first_season", "last_season"],
        build_definition(), batch,
        link_columns=None,
        scope_column="slug", scope_values=[definition.slug], scope_exclude=False,
    )
    # No commit: the caller's own reload can still raise LinkDecisionLoss or
    # ReloadOwnershipCollision before writing a row, and import_batch's
    # rollback must then undo this definition too. The SELECT below sees the
    # uncommitted row — same transaction, same connection.
    with pg.cursor() as cur:
        cur.execute("SELECT id FROM awards WHERE slug = %s", (definition.slug,))
        row = cur.fetchone()
    if row is None:
        raise RuntimeError(
            f"award definition {definition.slug!r} is missing after its own "
            f"manifest reload"
        )
    return row[0]


# ---------------------------------------------------------------------------
# Group: awards and their winners
# ---------------------------------------------------------------------------
def import_awards(pg, lite, rep: Reporter, batch, clubs: ClubResolver,
                  sources: dict[str, int], person_links: dict[int, tuple],
                  allow_link_loss: bool = False) -> None:
    # Both targets are reloaded by key rather than emptied and refilled. 22
    # Under 22 is independently sourced and owns durable winner ids used by the
    # append-only player-link audit, so it stays outside this group's scope
    # entirely instead of being deleted and rebuilt; the All-Australian award's
    # winners belong to the next group and are likewise out of scope here.
    rows = lite.execute(
        """SELECT award_category, award_name, award_slug, source_category, season,
                  player, player_url, club, original_club, votes, prior_games,
                  season_games, season_goals, career_games, games, goals,
                  drafted_text, clubs_text, note, awards_text, source_url,
                  source_row, dg_person_id
             FROM awards
            ORDER BY award_category, award_slug, season, player"""
    ).fetchall()

    # 1. Definitions, one per distinct award.
    definitions: dict[str, dict] = {}
    for r in rows:
        category = r["award_category"]
        slug = award_slug(category, r["award_slug"], r["award_name"])
        name, competition = split_competition(r["award_name"])
        entry = definitions.setdefault(slug, {
            "slug": slug,
            "name": name,
            "category": category,
            "competition": competition,
            "club_key": r["club"] if category == "club_best_and_fairest" else None,
            "first": r["season"],
            "last": r["season"],
        })
        if r["season"] is not None:
            entry["first"] = min(entry["first"] or r["season"], r["season"])
            entry["last"] = max(entry["last"] or r["season"], r["season"])

    # AFLDB-ISSUE-383: the club best-and-fairest definitions are owned by the
    # tracked manifest (the club_bf group). The legacy SQLite predates the
    # Brisbane Bears / Brisbane Lions split (bf-brisbane-bears, 1987-1996), so
    # its bf-* spans and slugs no longer agree with the manifest. The awards
    # reload below is scope_exclude over every slug but 22 Under 22: an award
    # missing from this dict would be DELETED, cascading to its winners. Take
    # the bf-* entries from the manifest instead, so this compatibility group
    # agrees with club_bf by construction.
    for slug in [s for s, e in definitions.items() if e["category"] == "club_best_and_fairest"]:
        del definitions[slug]
    for d in load_club_best_and_fairest_definitions():
        definitions[d.slug] = {
            "slug": d.slug, "name": d.name, "category": d.category,
            "competition": None, "club_key": d.club,
            "first": d.first_season, "last": d.last_season,
        }

    # The All-Australian team is a separate source; its definition is
    # created here so every award lives in one table.
    definitions[ALL_AUSTRALIAN_SLUG] = {
        "slug": ALL_AUSTRALIAN_SLUG,
        "name": "All-Australian Team",
        "category": "honour_team",
        "competition": "AFL",
        "club_key": None,
        "first": None,
        "last": None,
    }
    aa_span = lite.execute(
        """SELECT min(season), max(season) FROM (
               SELECT season FROM all_australian
               UNION SELECT season FROM all_australian_history)"""
    ).fetchone()
    definitions[ALL_AUSTRALIAN_SLUG]["first"] = aa_span[0]
    definitions[ALL_AUSTRALIAN_SLUG]["last"] = aa_span[1]

    def build_definitions():
        for entry in definitions.values():
            batch.records_read += 1
            club_id = None
            if entry["club_key"]:
                # A club award belongs to the club as it is now; each
                # winner row still carries the identity of its own season.
                club_id, _ = clubs.resolve(entry["club_key"], entry["last"])
            yield (
                entry["slug"], entry["name"], entry["category"], entry["competition"],
                club_id, AWARD_DESCRIPTIONS.get(entry["slug"]),
                entry["first"], entry["last"],
            )

    # An award definition is a plain source fact with no player link of its
    # own, so no resolution is read here. Keying on the slug is what keeps
    # awards.id stable, and with it the award_winners rows that reference it
    # through an ON DELETE CASCADE foreign key.
    reload_keyed(
        pg, "awards", ["slug"],
        ["slug", "name", "category", "competition", "club_id",
         "description", "first_season", "last_season"],
        build_definitions(), batch,
        link_columns=None,
        scope_column="slug", scope_values=[UNDER_22_SLUG], scope_exclude=True,
    )

    with pg.cursor() as cur:
        cur.execute("SELECT slug, id FROM awards")
        award_ids = dict(cur.fetchall())

    # 2. Winners.
    source_id = require_source(sources, "draftguru")
    # Winners owned by another group: 22 Under 22 upserts its own rows, the
    # All-Australian team is loaded from its own two sources immediately after,
    # and the Coleman Medal is derived from canonical match facts by the
    # 'coleman' group (AFLDB-ISSUE-111). Excluding Coleman here is what stops
    # the legacy group ever inserting, updating or deleting a Coleman winner
    # again — without it the derived loader's separate ownership scope would
    # leave the legacy rows in place and duplicate the family.
    # AFLDB-ISSUE-112 §24 adds RISING_STAR_SLUG: the 33 rising-star season
    # winners are loaded by the legacy-free 'rising_star' group from
    # data/awards/rising-star-winners.csv. They were the LAST winner rows this
    # legacy reload still owned; with them excluded its winner scope matches
    # no row at all and build_winners() is a proven no-op.
    other_group_awards = [
        award_ids[slug] for slug in (UNDER_22_SLUG, ALL_AUSTRALIAN_SLUG, COLEMAN_SLUG,
                                     RISING_STAR_SLUG)
        if slug in award_ids
    ]
    # Club best-and-fairest winners are loaded by the legacy-free 'club_bf'
    # group (AFLDB-ISSUE-112 phase 6) from data/awards/club-best-and-fairest.csv,
    # so the 20 bf-* awards are out of this reload's winner scope too — exactly
    # as under_22, all_australian and coleman are. Their definitions stay in
    # build_definitions() above (reconciled on the same slug key by both
    # groups, id-stable), so nothing about the named-medal definitions here
    # changes.
    other_group_awards += [
        award_ids[entry["slug"]]
        for entry in definitions.values()
        if entry["category"] == "club_best_and_fairest" and entry["slug"] in award_ids
    ]
    # Named medals & other award/draft_pick winners are loaded by the
    # legacy-free 'named_medals' group (AFLDB-ISSUE-112 phase 7) from
    # data/awards/named-medals.csv, so their 17 awards are out of this
    # reload's winner scope too — exactly as club_bf, under_22,
    # all_australian and coleman are. Their definitions stay in
    # build_definitions() above (reconciled on the same slug key by both
    # groups, id-stable), so this legacy group keeps its remaining job —
    # creating the all-australian, rising-star and coleman definitions —
    # unchanged.
    other_group_awards += [
        award_ids[slug] for slug in NAMED_MEDAL_SLUGS if slug in award_ids
    ]

    def build_winners():
        for row_no, r in enumerate(rows, start=1):
            batch.records_read += 1
            slug = award_slug(r["award_category"], r["award_slug"], r["award_name"])
            award_id = award_ids.get(slug)
            player = clean_text(r["player"])
            if award_id is None or not player:
                batch.reject(r["source_row"], "award or player name missing", dict(r))
                continue
            if award_id in other_group_awards:
                # Out of this reload's scope, so an inserted row here could
                # never be matched again and would double on the next run.
                batch.reject(r["source_row"], f"award {slug!r} is loaded by another group", dict(r))
                continue

            linked = person_links.get(r["dg_person_id"]) if r["dg_person_id"] else None
            player_id = linked[0] if linked else None
            status = link_status(linked[1] if linked else None, player_id)
            club_id, club_raw = clubs.resolve(r["club"], r["season"])

            # Everything the source said that has no column of its own is
            # kept as a note rather than dropped.
            notes = [clean_text(r["note"]), clean_text(r["awards_text"])]
            if clean_text(r["original_club"]):
                notes.append(f"Recruited from {clean_text(r['original_club'])}")
            note = " · ".join(n for n in notes if n) or None

            # source_row is the row number on the scraped PAGE, which
            # repeats across seasons of one award. A source record id
            # must identify the record, so it is namespaced here; the
            # ordered enumerate keeps it unique even if a page listed
            # the same player twice.
            record_id = f"{slug}:{r['season']}:{row_no}"
            yield (
                award_id, r["season"], player_id, player, status,
                linked[2] if linked else 0,
                club_id, club_raw,
                r["votes"],
                None, False, False, note,
                source_id, record_id, batch.id,
            )

    winners = reload_keyed(
        pg, "award_winners", ["source_id", "source_record_id"],
        ["award_id", "season", "player_id", "player_name_raw", "link_status_value",
         "candidate_count", "club_id", "club_name_raw", "votes", "position",
         "is_captain", "is_vice_captain", "note", "source_id", "source_record_id",
         "import_batch_id"],
        build_winners(), batch,
        target_table="award_winners",
        scope_column="award_id", scope_values=other_group_awards, scope_exclude=True,
        # Ownership is domain AND provenance (AFLDB-ISSUE-080): the award-family
        # exclusion alone would still delete manual_admin_edit and
        # sports_data_lab rows whose keys this extract can never produce.
        scopes=[("source_id", [source_id], False)],
        allow_link_loss=allow_link_loss,
    )
    # AFLDB-ISSUE-165 §6.2 / R-2. IMMEDIATELY after this group's own reload and
    # INSIDE its transaction, never batched at the end of the run: the replay's
    # UPDATEs must land on the rows this reload just wrote, and a reload that
    # committed without its replay would leave a corrected or voided row
    # reverted to the source value for as long as the run took.
    replay_admin_overrides(pg, "award_winners")
    pg.commit()
    report_reload(rep, "award_winners", winners)

    rep.result("awards", scalar(pg, "SELECT count(*) FROM awards"))
    rep.result("award_winners", scalar(pg, "SELECT count(*) FROM award_winners"),
               f"({scalar(pg, 'SELECT count(*) FROM award_winners WHERE player_id IS NOT NULL')} linked)")


# ---------------------------------------------------------------------------
# Group: All-Australian
# ---------------------------------------------------------------------------
def import_all_australian(pg, rep: Reporter, batch, clubs: ClubResolver,
                          sources: dict[str, int], allow_link_loss: bool = False) -> None:
    """Load the All-Australian teams from the tracked manifest.

    AFLDB-ISSUE-112 phase 5: the checked-in ``data/awards/all-australian.csv``
    replaces the legacy SQLite ``all_australian`` + ``all_australian_history``
    tables as the sole input. Those two tables were merged at the original
    load; the manifest is the flat, already-merged result (1,158 rows), so
    there is no merge logic here — each row carries its own ``source``
    (``draftguru`` or ``wikipedia``), which selects the reload ``source_id``,
    and its preserved ``source_record_id`` (the manifest ``source_key``,
    ``aa:...`` or ``aah:...``), carried verbatim. ``club`` is the source's
    own verbatim club string, re-resolved season-aware through the same
    ``ClubResolver`` the legacy loader used, so ``club_id`` is reconstructed
    (rebuild-stable) and ``club_name_raw`` round-trips byte-for-byte; a
    state-league or interstate side with no AFLDB club resolves to NULL,
    deterministically. ``player_id`` / ``link_status`` / ``candidate_count``
    are carried verbatim; a ``player_id`` absent from this database is
    dropped by the preserved valid-player guard, exactly as in
    ``import_rising_star``. The reload key ``(source_id, source_record_id)``,
    the domain-and-provenance ownership scope and every AFLDB-ISSUE-080
    protection are unchanged; only the row source is different.
    """
    # AFLDB-ISSUE-112 §24: the definition is this group's own, reconciled from
    # data/awards/award-definitions.csv, so the family no longer needs the
    # legacy 'awards' group to have created it first.
    award_id = reconcile_shared_definition(pg, batch, ALL_AUSTRALIAN_SLUG)

    with pg.cursor() as cur:
        cur.execute("SELECT year FROM seasons")
        valid_seasons = {r[0] for r in cur.fetchall()}

    rows = load_all_australian()

    draftguru_id = require_source(sources, "draftguru")
    wikipedia_id = require_source(sources, "wikipedia")
    source_ids = {"draftguru": draftguru_id, "wikipedia": wikipedia_id}
    players = PlayerResolver(pg)

    def build():
        for r in rows:
            batch.records_read += 1
            if r.season not in valid_seasons:
                batch.reject(r.source_key, "unknown season",
                             {"season": r.season, "player": r.player})
                continue
            player_id = players.resolve(r.player_id)
            status = link_status(r.link_status, player_id)
            # The manifest's club string is exactly what the legacy loader
            # passed here; re-resolving it reproduces club_id and the stored
            # club_name_raw without freezing a surrogate id.
            club_id, club_raw = clubs.resolve(r.club, r.season)
            yield (
                award_id, r.season, player_id, r.player, status,
                r.candidate_count,
                club_id, club_raw, None,
                r.position,
                r.is_captain, r.is_vice_captain,
                r.note,
                source_ids[r.source], r.source_key, batch.id,
            )

    # Scoped to this one award AND to the two sources that supply it: the
    # legacy awards group deliberately leaves the award alone, and rows the
    # ingest pipeline promoted under sports_data_lab are not this loader's to
    # reconcile (AFLDB-ISSUE-080).
    stats = reload_keyed(
        pg, "award_winners", ["source_id", "source_record_id"],
        ["award_id", "season", "player_id", "player_name_raw", "link_status_value",
         "candidate_count", "club_id", "club_name_raw", "votes", "position",
         "is_captain", "is_vice_captain", "note", "source_id", "source_record_id",
         "import_batch_id"],
        build(), batch,
        target_table="award_winners",
        scope_column="award_id", scope_values=[award_id],
        scopes=[("source_id", [draftguru_id, wikipedia_id], False)],
        allow_link_loss=allow_link_loss,
    )
    # AFLDB-ISSUE-165 §6.2 / R-2, and BEFORE the span update below: a voided
    # selection must not be able to set this award's first or last season.
    replay_admin_overrides(pg, "award_winners")
    report_reload(rep, "all_australian", stats)
    players.report(rep, "all_australian")

    with pg.cursor() as cur:
        cur.execute(
            "UPDATE awards SET first_season = %s, last_season = %s WHERE id = %s",
            (
                # AFLDB-ISSUE-165 D-11. ACTIVE rows only, on both halves. A
                # voided row is one that never should have existed, so letting
                # it set the span an award is presented over would publish the
                # error this issue exists to retract. src/db/queries/admin-awards.ts
                # recomputes the same two values from the same predicate inside
                # every void, reinstate and replace transaction, so the importer
                # and the administrator can never disagree about the span.
                scalar(pg, "SELECT min(season) FROM award_winners "
                           "WHERE award_id = %s AND status = 'active'", (award_id,)),
                scalar(pg, "SELECT max(season) FROM award_winners "
                           "WHERE award_id = %s AND status = 'active'", (award_id,)),
                award_id,
            ),
        )
    pg.commit()

    total = scalar(pg, "SELECT count(*) FROM award_winners WHERE award_id = %s", (award_id,))
    linked = scalar(
        pg,
        "SELECT count(*) FROM award_winners WHERE award_id = %s AND player_id IS NOT NULL",
        (award_id,),
    )
    seasons = scalar(
        pg, "SELECT count(DISTINCT season) FROM award_winners WHERE award_id = %s", (award_id,)
    )
    rep.result("all_australian selections", total, f"({seasons} seasons, {linked} linked)")


# ---------------------------------------------------------------------------
# Group: club best-and-fairest
# ---------------------------------------------------------------------------
def import_club_best_and_fairest(pg, rep: Reporter, batch, clubs: ClubResolver,
                                 sources: dict[str, int],
                                 allow_link_loss: bool = False) -> None:
    """Load the club best-and-fairest awards and winners from tracked manifests.

    AFLDB-ISSUE-112 phase 6: ``data/awards/club-best-and-fairest.csv`` (752
    winner rows) and ``data/awards/club-best-and-fairest-definitions.csv``
    (the 20 ``bf-*`` award rows) replace the
    ``award_category = 'club_best_and_fairest'`` slice of the legacy SQLite
    ``awards`` table as the sole input, so this family runs with
    ``AFLDB_LEGACY_SQLITE`` unset.

    Two reloads, both keyed and id-preserving:

    * the 20 definitions on ``slug``, scoped to exactly those slugs. The
      still-legacy ``awards`` group also lists them in its own definition
      build, keyed the same way, so a full refresh has the two paths agree
      (and the named-medal definitions there are untouched);
    * the winners on ``(source_id, source_record_id)``, scoped to the 19
      ``bf-*`` awards AND to ``draftguru`` provenance (AFLDB-ISSUE-080) — the
      legacy group now excludes these ``award_id`` values from its own winner
      reload, and an admin or ingest-pipeline row on one of these awards is
      not this loader's to reconcile.

    ``club`` is the source's own verbatim string, re-resolved season-aware
    through the same ``ClubResolver`` the legacy loader used, so ``club_id``
    is reconstructed (rebuild-stable) and ``club_name_raw`` round-trips
    byte-for-byte. ``player_id`` / ``link_status`` / ``candidate_count`` are
    carried verbatim; a ``player_id`` absent from this database is dropped by
    the same valid-player guard ``import_all_australian`` uses.
    """
    definitions = load_club_best_and_fairest_definitions()
    winners = load_club_best_and_fairest()
    validate_club_best_and_fairest_family(winners, definitions)

    source_id = require_source(sources, "draftguru")

    with pg.cursor() as cur:
        cur.execute("SELECT year FROM seasons")
        valid_seasons = {r[0] for r in cur.fetchall()}

    def build_definitions():
        for d in definitions:
            batch.records_read += 1
            # A club award belongs to the club as it is now; each winner row
            # still carries the identity of its own season.
            club_id, _ = clubs.resolve(d.club, d.last_season)
            yield (
                d.slug, d.name, d.category, None, club_id,
                AWARD_DESCRIPTIONS.get(d.slug),
                d.first_season, d.last_season,
            )

    # An award definition carries no player link of its own, so no
    # resolution is read. Keying on the slug keeps awards.id stable, and with
    # it every award_winners row that references it through an ON DELETE
    # CASCADE foreign key.
    reload_keyed(
        pg, "awards", ["slug"],
        ["slug", "name", "category", "competition", "club_id",
         "description", "first_season", "last_season"],
        build_definitions(), batch,
        link_columns=None,
        scope_column="slug", scope_values=[d.slug for d in definitions],
        scope_exclude=False,
    )
    # No commit here: the winners reload below can still raise LinkDecisionLoss
    # / ReloadOwnershipCollision before it writes a row, and import_batch's
    # rollback must then undo the definitions too. The SELECT sees the
    # uncommitted rows — same transaction, same connection.
    with pg.cursor() as cur:
        cur.execute(
            "SELECT slug, id FROM awards WHERE category = 'club_best_and_fairest'"
        )
        award_ids = dict(cur.fetchall())
    missing = sorted({d.slug for d in definitions} - award_ids.keys())
    if missing:
        raise RuntimeError(
            "club best-and-fairest award definition(s) missing after reload: "
            + ", ".join(missing)
        )
    bf_award_ids = sorted(award_ids.values())
    players = PlayerResolver(pg)

    def build_winners():
        for w in winners:
            batch.records_read += 1
            if w.season not in valid_seasons:
                batch.reject(w.source_key, "unknown season",
                             {"season": w.season, "player": w.player})
                continue
            player_id = players.resolve(w.player_id)
            status = link_status(w.link_status, player_id)
            # The manifest's club string is exactly what the legacy loader
            # passed here; re-resolving it reproduces club_id and the stored
            # club_name_raw without freezing a surrogate id.
            club_id, club_raw = clubs.resolve(w.club, w.season)
            yield (
                award_ids[w.award_slug], w.season, player_id, w.player, status,
                w.candidate_count,
                club_id, club_raw, None,
                None, False, False,
                w.note,
                source_id, w.source_key, batch.id,
            )

    stats = reload_keyed(
        pg, "award_winners", ["source_id", "source_record_id"],
        ["award_id", "season", "player_id", "player_name_raw", "link_status_value",
         "candidate_count", "club_id", "club_name_raw", "votes", "position",
         "is_captain", "is_vice_captain", "note", "source_id", "source_record_id",
         "import_batch_id"],
        build_winners(), batch,
        target_table="award_winners",
        scope_column="award_id", scope_values=bf_award_ids,
        scopes=[("source_id", [source_id], False)],
        allow_link_loss=allow_link_loss,
    )
    replay_admin_overrides(pg, "award_winners")  # AFLDB-ISSUE-165 §6.2 / R-2
    pg.commit()
    report_reload(rep, "club_best_and_fairest", stats)
    players.report(rep, "club_bf")

    total = scalar(
        pg, "SELECT count(*) FROM award_winners WHERE award_id = ANY(%s)",
        (bf_award_ids,),
    )
    linked = scalar(
        pg,
        "SELECT count(*) FROM award_winners "
        "WHERE award_id = ANY(%s) AND player_id IS NOT NULL",
        (bf_award_ids,),
    )
    seasons = scalar(
        pg,
        "SELECT count(DISTINCT season) FROM award_winners WHERE award_id = ANY(%s)",
        (bf_award_ids,),
    )
    rep.result(
        "club best-and-fairest", total,
        f"({seasons} seasons, {linked} linked, {len(bf_award_ids)} awards)",
    )


# ---------------------------------------------------------------------------
# Group: named medals & other award/draft_pick winners
# ---------------------------------------------------------------------------
def import_named_medals(pg, rep: Reporter, batch, clubs: ClubResolver,
                        sources: dict[str, int],
                        allow_link_loss: bool = False) -> None:
    """Load the named-medal awards and winners from tracked manifests.

    AFLDB-ISSUE-112 phase 7 (the last family):
    ``data/awards/named-medals.csv`` (979 winner rows) and
    ``data/awards/named-medals-definitions.csv`` (the 17 award rows —
    Brownlow Medal, Norm Smith Medal, the AFLPA/AFLCA awards, the
    state-league medals and National Draft Pick #1) replace the
    ``award_category IN ('award', 'draft_pick')`` slice of the legacy
    SQLite ``awards`` table as the sole input, so this family runs with
    ``AFLDB_LEGACY_SQLITE`` unset.

    Two reloads, both keyed and id-preserving, exactly as
    ``import_club_best_and_fairest``:

    * the 17 definitions on ``slug``, scoped to exactly those slugs. The
      still-legacy ``awards`` group also lists them in its own definition
      build, keyed the same way, so a full refresh has the two paths agree
      — and the ``awards`` group keeps its own remaining job of creating
      the all-australian / rising-star / coleman definitions;
    * the winners on ``(source_id, source_record_id)``, scoped to the 17
      named-medal awards AND to ``draftguru`` provenance (AFLDB-ISSUE-080)
      — the legacy group now excludes these ``award_id`` values from its
      own winner reload, and an admin or ingest-pipeline row on one of
      these awards is not this loader's to reconcile.

    ``club`` is the source's own verbatim string (the winner's AFL club,
    or empty for the 299 winners with no AFL career), re-resolved
    season-aware through the same ``ClubResolver`` the legacy loader used,
    so ``club_id`` is reconstructed (rebuild-stable) and ``club_name_raw``
    round-trips byte-for-byte. ``player_id`` / ``link_status`` /
    ``candidate_count`` are carried verbatim; a ``player_id`` absent from
    this database is dropped by the same valid-player guard
    ``import_all_australian`` uses. ``votes`` carries the Brownlow
    medallist's winning tally (53 rows); ``position`` / captaincy flags
    are always empty for this family. The Brownlow medallist row here is
    the ``award_winners`` winner record and is distinct from
    ``brownlow_season_votes`` (AFLDB-ISSUE-113) — this loader sources no
    season vote totals.
    """
    definitions = load_named_medals_definitions()
    winners = load_named_medals()
    validate_named_medals_family(winners, definitions)
    # AFLDB-ISSUE-118 §23.20: rows carry their own provenance (draftguru for
    # the legacy extract, wikipedia for the seven transcribed medals), so each
    # is written under its own source_id and the reload scope covers both.
    source_ids = {key: require_source(sources, key)
                  for key in sorted(NAMED_MEDAL_SOURCE_CITATIONS)}

    with pg.cursor() as cur:
        cur.execute("SELECT year FROM seasons")
        valid_seasons = {r[0] for r in cur.fetchall()}

    def build_definitions():
        for d in definitions:
            batch.records_read += 1
            # Named medals are league- or competition-wide, never a club
            # award, so club_id is NULL for all 17.
            yield (
                d.slug, d.name, d.category, d.competition, None,
                AWARD_DESCRIPTIONS.get(d.slug),
                d.first_season, d.last_season,
            )

    # An award definition carries no player link of its own, so no
    # resolution is read. Keying on the slug keeps awards.id stable, and
    # with it every award_winners row that references it through an ON
    # DELETE CASCADE foreign key.
    reload_keyed(
        pg, "awards", ["slug"],
        ["slug", "name", "category", "competition", "club_id",
         "description", "first_season", "last_season"],
        build_definitions(), batch,
        link_columns=None,
        scope_column="slug", scope_values=[d.slug for d in definitions],
        scope_exclude=False,
    )
    # No commit here: the winners reload below can still raise
    # LinkDecisionLoss / ReloadOwnershipCollision before it writes a row,
    # and import_batch's rollback must then undo the definitions too. The
    # SELECT sees the uncommitted rows — same transaction, same connection.
    with pg.cursor() as cur:
        cur.execute(
            "SELECT slug, id FROM awards WHERE slug = ANY(%s)",
            ([d.slug for d in definitions],),
        )
        award_ids = dict(cur.fetchall())
    missing = sorted({d.slug for d in definitions} - award_ids.keys())
    if missing:
        raise RuntimeError(
            "named-medal award definition(s) missing after reload: "
            + ", ".join(missing)
        )
    named_medal_award_ids = sorted(award_ids.values())
    players = PlayerResolver(pg)

    def build_winners():
        for w in winners:
            batch.records_read += 1
            if w.season not in valid_seasons:
                batch.reject(w.source_key, "unknown season",
                             {"season": w.season, "player": w.player})
                continue
            player_id = players.resolve(w.player_id)
            status = link_status(w.link_status, player_id)
            # The manifest's club string is exactly what the legacy loader
            # passed here; re-resolving it reproduces club_id and the stored
            # club_name_raw without freezing a surrogate id. An empty club
            # cell resolves to NULL.
            club_id, club_raw = clubs.resolve(w.club, w.season)
            yield (
                award_ids[w.award_slug], w.season, player_id, w.player, status,
                w.candidate_count,
                club_id, club_raw, w.votes,
                None, False, False,
                w.note,
                source_ids[w.source_citation], w.source_key, batch.id,
            )

    stats = reload_keyed(
        pg, "award_winners", ["source_id", "source_record_id"],
        ["award_id", "season", "player_id", "player_name_raw", "link_status_value",
         "candidate_count", "club_id", "club_name_raw", "votes", "position",
         "is_captain", "is_vice_captain", "note", "source_id", "source_record_id",
         "import_batch_id"],
        build_winners(), batch,
        target_table="award_winners",
        scope_column="award_id", scope_values=named_medal_award_ids,
        scopes=[("source_id", sorted(source_ids.values()), False)],
        allow_link_loss=allow_link_loss,
    )
    replay_admin_overrides(pg, "award_winners")  # AFLDB-ISSUE-165 §6.2 / R-2
    pg.commit()
    report_reload(rep, "named_medals", stats)
    players.report(rep, "named_medals")

    total = scalar(
        pg, "SELECT count(*) FROM award_winners WHERE award_id = ANY(%s)",
        (named_medal_award_ids,),
    )
    linked = scalar(
        pg,
        "SELECT count(*) FROM award_winners "
        "WHERE award_id = ANY(%s) AND player_id IS NOT NULL",
        (named_medal_award_ids,),
    )
    seasons = scalar(
        pg,
        "SELECT count(DISTINCT season) FROM award_winners WHERE award_id = ANY(%s)",
        (named_medal_award_ids,),
    )
    rep.result(
        "named medals", total,
        f"({seasons} seasons, {linked} linked, {len(named_medal_award_ids)} awards)",
    )


# ---------------------------------------------------------------------------
# Group: AFLPA 22 Under 22
# ---------------------------------------------------------------------------
def under_22_candidates(
    pg: psycopg.Connection,
    requests: list[tuple[Under22Selection, int]],
) -> list[list[tuple[int, bool]]]:
    """Keep source order and deduplicate direct and alias hits for each selection."""
    groups: list[list[tuple[int, bool]]] = [[] for _ in requests]
    if not requests:
        return groups
    with pg.cursor() as cur:
        cur.execute(
            """WITH requested AS (
                 SELECT ord, afldb_normalise_name(name) AS normalised, club_id, season
                   FROM unnest(%s::text[], %s::integer[], %s::integer[])
                        WITH ORDINALITY AS input(name, club_id, season, ord)
               ), hits AS (
                 SELECT r.ord, p.id AS player_id
                   FROM requested r JOIN players p ON p.search_name = r.normalised
                 UNION
                 SELECT r.ord, a.player_id
                   FROM requested r JOIN player_name_aliases a ON a.search_alias = r.normalised
               )
               SELECT r.ord, h.player_id, EXISTS (
                 SELECT 1 FROM player_match_stats pms
                   JOIN matches m ON m.id = pms.match_id
                  WHERE pms.player_id = h.player_id
                    AND pms.club_id = r.club_id AND m.season = r.season
               )
               FROM requested r JOIN hits h ON h.ord = r.ord
               ORDER BY r.ord, h.player_id""",
            ([row.player for row, _ in requests], [club for _, club in requests],
             [row.season for row, _ in requests]),
        )
        for ordinal, player_id, corroborated in cur.fetchall():
            groups[ordinal - 1].append((player_id, corroborated))
    return groups


def resolve_under_22_player(candidates: list[tuple[int, bool]]) -> tuple[int | None, str, int]:
    """Trust only an exact name or alias with one season and club witness."""
    corroborated = [candidate[0] for candidate in candidates if candidate[1]]
    if len(corroborated) == 1:
        status = "unique" if len(candidates) == 1 else "resolved"
        return corroborated[0], status, len(candidates)
    if len(corroborated) > 1:
        return None, "ambiguous", len(candidates)
    if candidates:
        return None, "implausible", len(candidates)
    return None, "unmatched", 0


Under22Prepared = tuple[int, int | None, str, int]


def load_confirmed_under_22_unlinked(
    pg: psycopg.Connection,
    source_id: int,
) -> dict[str, tuple[str, str, int]]:
    """Rows whose LATEST admin decision is ``confirmed_unlinked`` (AFLDB-ISSUE-381).

    Same latest-decision order as ``common.reload_keyed()``. Read before any
    group writes. Maps source key -> (name, unlinked status, candidate count)
    for ``prepare_under_22``.
    """
    with pg.cursor() as cur:
        cur.execute(
            """SELECT d.source_record_id, d.player_name_raw,
                      d.link_status_value, d.candidate_count
                 FROM (SELECT DISTINCT ON (r.target_id)
                              w.source_record_id, w.player_name_raw,
                              w.link_status_value::text AS link_status_value,
                              w.candidate_count, r.action
                         FROM player_link_resolutions r
                         JOIN award_winners w ON w.id = r.target_id
                         JOIN awards a ON a.id = w.award_id
                        WHERE r.target_table = 'award_winners'
                          AND a.slug = %s
                          AND w.source_id = %s
                        ORDER BY r.target_id, r.created_at DESC, r.id DESC) d
                WHERE d.action = 'confirmed_unlinked'""",
            (UNDER_22_SLUG, source_id),
        )
        return {
            row[0]: (
                row[1],
                row[2] if row[2] in ("ambiguous", "unmatched", "implausible")
                else "unmatched",
                row[3],
            )
            for row in cur.fetchall()
        }


def hold_out_unloaded_under_22(
    pg: psycopg.Connection,
    rows: list[Under22Selection],
    source_id: int,
) -> tuple[list[Under22Selection], list[Under22Selection], int]:
    """Split the manifest at the last season with matches loaded (AFLDB-ISSUE-381 D-381-2).

    ``--hold-out-unloaded-seasons``: a row for a later season is held out. Its
    player has no ``player_match_stats`` row at that club yet, so it would
    resolve ``implausible`` and nothing re-resolves it once the season loads.
    In a rebuild the last loaded season IS the accepted baseline's last season
    (FINAL VALIDATION pins ``max(matches.season)`` to it).

    ``import_under_22`` deletes stored rows whose keys it was not given, so a
    held-out row that is already stored refuses the run: the flag is for a
    database that has never loaded one. Returns (kept, held out, last season).
    """
    with pg.cursor() as cur:
        cur.execute("SELECT max(season) FROM matches")
        last_loaded = cur.fetchone()[0]
    if last_loaded is None:
        raise RuntimeError(
            "--hold-out-unloaded-seasons: no matches are loaded, so there is "
            "no last loaded season to hold out after"
        )
    kept = [row for row in rows if row.season <= last_loaded]
    held = [row for row in rows if row.season > last_loaded]
    if not kept:
        raise RuntimeError(
            f"--hold-out-unloaded-seasons: every 22 Under 22 row is later than "
            f"{last_loaded}; refusing to load an empty family"
        )
    if held:
        with pg.cursor() as cur:
            cur.execute(
                """SELECT w.source_record_id
                     FROM award_winners w
                     JOIN awards a ON a.id = w.award_id
                    WHERE a.slug = %s
                      AND w.source_id = %s
                      AND w.source_record_id = ANY(%s)
                    ORDER BY w.source_record_id
                    LIMIT 5""",
                (UNDER_22_SLUG, source_id, [row.source_key for row in held]),
            )
            stored = [record[0] for record in cur.fetchall()]
        if stored:
            raise RuntimeError(
                "--hold-out-unloaded-seasons: held-out 22 Under 22 row(s) are "
                f"already stored ({', '.join(stored)}); holding them out would "
                "delete them. Run without the flag"
            )
    return kept, held, last_loaded


def prepare_under_22(
    pg: psycopg.Connection,
    rows: list[Under22Selection],
    clubs: ClubResolver,
    preserved_resolutions: dict[str, tuple[str, int, int]] | None = None,
    confirmed_unlinked: dict[str, tuple[str, str, int]] | None = None,
) -> dict[str, Under22Prepared]:
    """Validate every database reference and resolve every player up front.

    A full awards run is destructive and commits by group. Doing all source,
    season, club and player resolution before that loop means an invalid
    prerequisite cannot erase the previous awards family and fail only later.

    ``confirmed_unlinked`` (AFLDB-ISSUE-381) maps a source key to the row's
    name, status and candidate count when an admin's LATEST
    player_link_resolutions decision for it is ``confirmed_unlinked``. That row
    stays unlinked with its recorded status, even if the season/club evidence
    would now corroborate a candidate. Any re-run of this group (manual or a
    rebuild's awards stage) must never overrule a human "not this player".
    """
    source_seasons = {row.season for row in rows}
    with pg.cursor() as cur:
        cur.execute("SELECT year FROM seasons WHERE year = ANY(%s)", (list(source_seasons),))
        loaded_seasons = {record[0] for record in cur.fetchall()}
    missing_seasons = sorted(source_seasons - loaded_seasons)
    if missing_seasons:
        raise RuntimeError(
            "22 Under 22 source refers to seasons not loaded in AFLDB: "
            + ", ".join(map(str, missing_seasons))
        )

    preserved_resolutions = preserved_resolutions or {}
    confirmed_unlinked = confirmed_unlinked or {}
    prepared: dict[str, Under22Prepared] = {}
    trusted_player_seasons: dict[tuple[int, int], str] = {}
    requests: list[tuple[Under22Selection, int]] = []
    for row in rows:
        club_id, _ = clubs.resolve(row.club, row.season)
        club = clubs.clubs.get(club_id) if club_id is not None else None
        active = club is not None and (
            (club["first"] is None or row.season >= club["first"])
            and (club["last"] is None or row.season <= club["last"])
        )
        if not active:
            raise RuntimeError(
                f"{row.source_key}: club {row.club!r} has no AFL identity active "
                f"in {row.season}"
            )

        requests.append((row, club_id))

    for (row, club_id), candidates in zip(requests, under_22_candidates(pg, requests), strict=True):
        player_id, status, candidate_count = resolve_under_22_player(candidates)
        preserved = preserved_resolutions.get(row.source_key)
        if preserved is not None:
            prior_name, prior_player_id, prior_candidates = preserved
            if prior_name != row.player:
                raise RuntimeError(
                    f"{row.source_key}: source player changed from {prior_name!r} to "
                    f"{row.player!r}; review the preserved manual resolution first"
                )
            player_id = prior_player_id
            status = "resolved"
            candidate_count = prior_candidates
        else:
            vetted = confirmed_unlinked.get(row.source_key)
            if vetted is not None:
                vetted_name, vetted_status, vetted_candidates = vetted
                if vetted_name != row.player:
                    raise RuntimeError(
                        f"{row.source_key}: source player changed from {vetted_name!r} to "
                        f"{row.player!r}; review the confirmed-unlinked decision first"
                    )
                player_id = None
                status = vetted_status
                candidate_count = vetted_candidates

        if player_id is not None:
            identity_key = (row.season, player_id)
            prior_key = trusted_player_seasons.get(identity_key)
            if prior_key is not None:
                raise RuntimeError(
                    f"{row.source_key}: resolved player {player_id} is already selected "
                    f"for {row.season} by {prior_key}"
                )
            trusted_player_seasons[identity_key] = row.source_key

        prepared[row.source_key] = (club_id, player_id, status, candidate_count)
    return prepared


def import_under_22(
    pg: psycopg.Connection,
    rep: Reporter,
    batch,
    clubs: ClubResolver,
    sources: dict[str, int],
    source_rows: list[Under22Selection] | None = None,
    prepared_rows: dict[str, Under22Prepared] | None = None,
    allow_link_loss: bool = False,
) -> None:
    """Load the complete committed 2012-2026 annual team extract.

    This is a scoped upsert: a targeted rerun does not touch any other award.
    The legacy ``awards`` group includes this group so a full refresh also
    applies the current independently sourced manifest; its own deletes leave
    these durable Under 22 rows and IDs intact.
    """
    rows = source_rows if source_rows is not None else load_under_22()
    batch.records_read += len(rows)

    source_id = sources.get(UNDER_22_SOURCE_KEY)
    if source_id is None:
        raise RuntimeError(
            f"source {UNDER_22_SOURCE_KEY!r} is missing; run database migration 060 first"
        )

    # AFLDB-ISSUE-442: before the stored links and decisions are read, and before
    # the awards row is written (the lock order in common.py).
    lock_link_targets(pg, "award_winners")
    source_seasons = {row.season for row in rows}
    prepared_rows = prepared_rows or prepare_under_22(pg, rows, clubs)

    first_season = min(source_seasons)
    last_season = max(source_seasons)
    with pg.cursor() as cur:
        cur.execute(
            """INSERT INTO awards
                 (slug, name, category, competition, club_id, description,
                  first_season, last_season)
               VALUES (%s, %s, 'honour_team', 'AFL', NULL, %s, %s, %s)
               ON CONFLICT (slug) DO UPDATE
                 SET name = EXCLUDED.name,
                     category = EXCLUDED.category,
                     competition = EXCLUDED.competition,
                     club_id = NULL,
                     description = EXCLUDED.description,
                     first_season = EXCLUDED.first_season,
                     last_season = EXCLUDED.last_season
               RETURNING id""",
            (
                UNDER_22_SLUG,
                "22 Under 22 Team",
                AWARD_DESCRIPTIONS[UNDER_22_SLUG],
                first_season,
                last_season,
            ),
        )
        award_id = cur.fetchone()[0]

    keys = [row.source_key for row in rows]
    with pg.cursor() as cur:
        cur.execute(
            """SELECT source_record_id, id, award_id, player_name_raw,
                      link_status_value::text, player_id, candidate_count
                 FROM award_winners
                WHERE source_id = %s
                  AND source_record_id = ANY(%s)""",
            (source_id, keys),
        )
        existing = {record[0]: record[1:] for record in cur.fetchall()}
        cur.execute(
            """SELECT source_record_id
                 FROM award_winners
                WHERE award_id = %s
                  AND source_record_id = ANY(%s)
                  AND source_id IS DISTINCT FROM %s
                LIMIT 1""",
            (award_id, keys, source_id),
        )
        cross_source_collision = cur.fetchone()
        cur.execute(
            """SELECT id, source_record_id, player_name_raw FROM award_winners
                WHERE award_id = %s AND source_id = %s ORDER BY id""",
            (award_id, source_id),
        )
        stored = cur.fetchall()
        decisions = read_link_decisions(cur, "award_winners", [r[0] for r in stored])
    if cross_source_collision:
        raise RuntimeError(
            "22 Under 22 source key collides with another source: "
            + cross_source_collision[0]
        )

    # A row whose key has left the manifest is deleted below, and a human decision
    # on it with it: refuse, exactly as reload_keyed() does.
    wanted = set(keys)
    lost = [r for r in stored if r[0] in decisions and r[1] not in wanted]
    if lost and not allow_link_loss:
        raise LinkDecisionLoss(
            f"{len(lost)} human identity decision(s) cannot survive this 22 Under 22 "
            f"reload; nothing has been written: "
            + "; ".join(f"id={r[0]} key=[{r[1]}] name={r[2]!r}" for r in lost[:10])
            + ". Review them in /admin/player-links, or rerun with "
              "--allow-link-loss to discard them deliberately."
        )

    prepared: list[tuple] = []
    status_counts = {"unique": 0, "resolved": 0, "ambiguous": 0,
                     "unmatched": 0, "implausible": 0}
    restored: list[str] = []
    for row in rows:
        club_id, player_id, status, candidate_count = prepared_rows[row.source_key]
        prior = existing.get(row.source_key)
        if prior is not None:
            prior_id, prior_award_id, prior_name, prior_status, prior_player_id, prior_candidates = prior
            if prior_award_id != award_id:
                raise RuntimeError(
                    f"{row.source_key}: existing source row belongs to award {prior_award_id}, "
                    f"not {award_id}"
                )
            # The latest stored decision governs, not what the row says: an import
            # before AFLDB-ISSUE-442 could undo the row and leave the decision.
            action, decided_player = decisions.get(prior_id, (None, None))
            if action is not None:
                if prior_name != row.player:
                    raise RuntimeError(
                        f"{row.source_key}: source player changed from {prior_name!r} to "
                        f"{row.player!r}; review the {action.replace('_', '-')} decision first"
                    )
                if action == "linked":
                    player_id, status = decided_player, "resolved"
                else:
                    player_id = None
                    status = (prior_status if prior_status in ("ambiguous", "unmatched", "implausible")
                              else "unmatched")
                candidate_count = prior_candidates
                if (prior_player_id, prior_status) != (player_id, status):
                    restored.append(
                        f"22 Under 22 id={prior_id} [{row.source_key}] {prior_name!r}: the row said "
                        f"player {prior_player_id} ({prior_status}); restored the administrator's decision: "
                        + (f"player {player_id}" if player_id is not None else "confirmed unlinked"))
            elif prior_status == "resolved" and prior_player_id is not None:
                if prior_name != row.player:
                    raise RuntimeError(
                        f"{row.source_key}: source player changed from {prior_name!r} to "
                        f"{row.player!r}; review the existing manual resolution first"
                    )
                player_id = prior_player_id
                status = "resolved"
                candidate_count = prior_candidates

        status_counts[status] += 1
        prepared.append((
            award_id, row.season, player_id, row.player, status, candidate_count,
            club_id, row.club, row.position, row.sort_order,
            row.is_captain, row.is_vice_captain, source_id, row.source_key, batch.id,
        ))

    with pg.cursor() as cur:
        cur.execute(
            """DELETE FROM award_winners
                WHERE award_id = %s
                  AND source_id = %s
                  AND (source_record_id IS NULL OR source_record_id <> ALL(%s))""",
            (award_id, source_id, keys),
        )
        cur.executemany(
            """INSERT INTO award_winners
                 (award_id, season, player_id, player_name_raw, link_status_value,
                  candidate_count, club_id, club_name_raw, position,
                  sort_order, is_captain, is_vice_captain, source_id,
                  source_record_id, import_batch_id)
               VALUES (%s, %s, %s, %s, %s::link_status, %s, %s, %s, %s,
                       %s, %s, %s, %s, %s, %s)
               ON CONFLICT ON CONSTRAINT award_winners_source_uq DO UPDATE
                 SET award_id = EXCLUDED.award_id,
                     season = EXCLUDED.season,
                     player_id = EXCLUDED.player_id,
                     player_name_raw = EXCLUDED.player_name_raw,
                     link_status_value = EXCLUDED.link_status_value,
                     candidate_count = EXCLUDED.candidate_count,
                     club_id = EXCLUDED.club_id,
                     club_name_raw = EXCLUDED.club_name_raw,
                     position = EXCLUDED.position,
                     sort_order = EXCLUDED.sort_order,
                     is_captain = EXCLUDED.is_captain,
                     is_vice_captain = EXCLUDED.is_vice_captain,
                     import_batch_id = EXCLUDED.import_batch_id""",
            prepared,
        )
        refuse_new_link_decisions(cur, "award_winners", "award_winners",
                                  [r[0] for r in stored], decisions)
    batch.records_inserted += len(rows) - len(existing)
    batch.records_updated += len(existing)
    # AFLDB-ISSUE-165 §6.2 / R-2. This group upserts by hand rather than through
    # reload_keyed(), but it is an award_winners reload like any other and needs
    # the same replay in the same transaction. Its ON CONFLICT DO UPDATE list
    # deliberately does not name status, status_reason or updated_at, so an
    # ORDINARY reload leaves a lifecycle decision alone and this replay is what
    # restores one after a destructive rebuild.
    replay_admin_overrides(pg, "award_winners")
    pg.commit()

    for message in restored:
        rep.warn(message)
    linked = status_counts["unique"] + status_counts["resolved"]
    rep.result(
        "22 Under 22 selections",
        len(rows),
        f"({len(source_seasons)} seasons, {linked} linked, "
        f"{len(rows) - linked} awaiting identity review)",
    )


# ---------------------------------------------------------------------------
# Group: Coleman Medal — derived from canonical home-and-away match facts
# ---------------------------------------------------------------------------
# AFLDB-ISSUE-111. This group acquires nothing. It DERIVES the Coleman Medal
# from AFLDB's own canonical facts — player_match_stats joined to matches,
# home-and-away rounds only — and therefore needs no legacy SQLite database and
# no network. Every boundary it obeys is declared in the tracked contract
# data/reference/coleman-derivation.json, which the tests read too, so the
# loader and its gates cannot silently diverge.
COLEMAN_SLUG = "coleman"
COLEMAN_GROUP = "coleman"
COLEMAN_CONTRACT_PATH = (
    Path(__file__).resolve().parents[2] / "data" / "reference" / "coleman-derivation.json"
)
# The legacy owner of the 46 pre-transition rows. Named here only so the
# one-time rekey can recognise them; nothing in the derived path writes it.
LEGACY_COLEMAN_SOURCE_KEY = "draftguru"
LEGACY_COLEMAN_KEY_RE = re.compile(r"^coleman:\d{4}:\d+$")
DERIVED_COLEMAN_KEY_RE = re.compile(r"^coleman:\d{4}:\S+$")

_COLEMAN_REQUIRED_CONTRACT_KEYS = (
    "award_slug", "method_version", "first_season", "source_key",
    "minimum_goals", "identity_match_method", "identity_statuses",
    "key_separator", "completed_seasons_only", "legacy_transition",
)


def load_coleman_contract(path: Path | None = None) -> dict:
    """Read the tracked derivation contract, failing closed on drift.

    The span, the provenance, the identity rule and the key separator are all
    contract facts rather than constants in this file: a reader must be able to
    audit the boundary without reading Python, and the tests assert against the
    same declaration the loader obeys.
    """
    path = path or COLEMAN_CONTRACT_PATH
    try:
        contract = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError as exc:
        raise RuntimeError(
            f"the Coleman derivation contract {path} is missing; this loader "
            f"will not invent a span, a provenance or an identity rule"
        ) from exc

    missing = [key for key in _COLEMAN_REQUIRED_CONTRACT_KEYS if key not in contract]
    if missing:
        raise RuntimeError(
            f"{path}: the Coleman derivation contract is missing "
            f"{', '.join(missing)}; nothing has been read"
        )
    if contract["award_slug"] != COLEMAN_SLUG:
        raise RuntimeError(
            f"{path}: award_slug is {contract['award_slug']!r}, not {COLEMAN_SLUG!r}"
        )
    if not isinstance(contract["first_season"], int):
        raise RuntimeError(f"{path}: first_season must be an integer")
    if contract["completed_seasons_only"] is not True:
        raise RuntimeError(
            f"{path}: completed_seasons_only must be true — an undecided season "
            f"cannot have a leading goalkicker of record"
        )
    statuses = contract["identity_statuses"]
    if not isinstance(statuses, list) or not statuses:
        raise RuntimeError(f"{path}: identity_statuses must be a non-empty list")
    return contract


# The derivation. Deliberately NOT player_season_stats: that aggregate includes
# finals and backs getSeasonGoalkickers(), which is AFLDB's whole-season
# leading-goalkicker concept and a different thing from this award. `NOT
# m.is_final` is exact rather than approximate — migration 003 CHECK-constrains
# is_final = (round_type <> 'home_and_away').
COLEMAN_DERIVATION_SQL = """
WITH ha AS (
    SELECT m.season, pms.player_id, pms.club_id, pms.goals
      FROM player_match_stats pms
      JOIN matches  m ON m.id = pms.match_id
      JOIN seasons  s ON s.year = m.season
     WHERE NOT m.is_final
       AND m.season >= %(first_season)s
       AND s.status = 'complete'
),
totals AS (
    SELECT season, player_id, sum(goals) AS goals
      FROM ha
     GROUP BY season, player_id
),
best AS (
    SELECT season, player_id, goals
      FROM (SELECT season, player_id, goals,
                   max(goals) OVER (PARTITION BY season) AS top
              FROM totals) ranked
     WHERE goals = top
       AND goals >= %(minimum_goals)s
),
club AS (
    SELECT ha.season, ha.player_id,
           count(DISTINCT ha.club_id) AS club_count,
           min(ha.club_id)            AS sole_club
      FROM ha
      JOIN best b ON b.season = ha.season AND b.player_id = ha.player_id
     GROUP BY ha.season, ha.player_id
)
SELECT b.season,
       b.player_id,
       b.goals,
       p.display_name,
       -- Exactly one distinct home-and-away club that season -> that club;
       -- more than one -> NULL. No most-games/most-goals/final-club rule is
       -- invented: a multi-club season is genuinely ambiguous at this grain.
       CASE WHEN c.club_count = 1 THEN c.sole_club END AS club_id,
       c.club_count,
       ident.paths
  FROM best b
  JOIN club    c ON c.season = b.season AND c.player_id = b.player_id
  JOIN players p ON p.id = b.player_id
  LEFT JOIN LATERAL (
      SELECT array_agg(DISTINCT ei.external_id) AS paths
        FROM external_identities ei
       WHERE ei.player_id = b.player_id
         AND ei.match_method = %(match_method)s
         AND ei.status::text = ANY(%(statuses)s)
  ) ident ON TRUE
 ORDER BY b.season, b.player_id
"""

# NULL is not zero. player_match_stats.goals is nullable, and SUM() skips
# NULLs, so one unrecorded row would silently understate a season total. The
# accepted coverage claims none exist in scope; this proves it per run rather
# than trusting the claim.
COLEMAN_NULL_GOALS_SQL = """
SELECT count(*)
  FROM player_match_stats pms
  JOIN matches m ON m.id = pms.match_id
  JOIN seasons s ON s.year = m.season
 WHERE NOT m.is_final
   AND m.season >= %(first_season)s
   AND s.status = 'complete'
   AND pms.goals IS NULL
"""


def coleman_query_params(contract: dict) -> dict:
    return {
        "first_season": contract["first_season"],
        "minimum_goals": int(contract["minimum_goals"]),
        "match_method": contract["identity_match_method"],
        "statuses": list(contract["identity_statuses"]),
    }


def build_coleman_winners(rows, contract: dict) -> list[dict]:
    """Compose a durable key for every derived winner. Pure, and fail-closed.

    Kept separate from the query so the identity contract is testable without a
    database. A winner with no durable AFL Tables identity, a winner with more
    than one, and a normalised path carrying the key separator each refuse the
    whole load. ``players.id`` is never used as identity — a canonical rebuild
    re-seeds it — and neither is the fitzRoy numeric id or a name.
    """
    separator = contract["key_separator"]
    winners: list[dict] = []
    missing_identity: list[str] = []
    ambiguous_identity: list[str] = []
    unsafe_path: list[str] = []
    for season, player_id, goals, display_name, club_id, club_count, paths in rows:
        paths = [p for p in (paths or []) if p]
        if not paths:
            missing_identity.append(f"{season}: player {player_id} ({display_name})")
            continue
        if len(paths) > 1:
            ambiguous_identity.append(
                f"{season}: player {player_id} ({display_name}) holds "
                f"{len(paths)} profile identities: {', '.join(sorted(paths))}"
            )
            continue
        path = paths[0]
        if separator in path:
            unsafe_path.append(f"{season}: {path!r}")
            continue
        winners.append({
            "season": season,
            "player_id": player_id,
            "goals": int(goals),
            "display_name": display_name,
            "club_id": club_id,
            "club_count": club_count,
            "profile_path": path,
            "key": f"{COLEMAN_SLUG}{separator}{season}{separator}{path}",
        })

    if missing_identity or ambiguous_identity or unsafe_path:
        detail = []
        if missing_identity:
            detail.append(
                f"{len(missing_identity)} winner(s) hold no "
                f"{contract['identity_match_method']} identity with status in "
                f"{contract['identity_statuses']}:\n  "
                + "\n  ".join(missing_identity[:10])
            )
        if ambiguous_identity:
            detail.append(
                f"{len(ambiguous_identity)} winner(s) hold more than one:\n  "
                + "\n  ".join(ambiguous_identity[:10])
            )
        if unsafe_path:
            detail.append(
                f"{len(unsafe_path)} normalised path(s) contain the "
                f"{separator!r} key separator and are REFUSED, not sanitised:\n  "
                + "\n  ".join(unsafe_path[:10])
            )
        raise RuntimeError(
            "coleman: the derivation cannot produce a durable source_record_id "
            "for every winner, and will not fall back to players.id, to a "
            "fitzRoy numeric id or to a name.\n"
            + "\n".join(detail)
            + "\nNothing has been written."
        )

    # Deterministic emit order: season, then the durable path. Never a ranking
    # position — an ordinal would move a surviving row's key whenever a tied
    # set changed size.
    winners.sort(key=lambda w: (w["season"], w["profile_path"]))
    return winners


def derive_coleman_winners(pg: psycopg.Connection, contract: dict) -> list[dict]:
    """Every Coleman winner the canonical home-and-away facts support."""
    params = coleman_query_params(contract)
    with pg.cursor() as cur:
        cur.execute(COLEMAN_NULL_GOALS_SQL, params)
        unrecorded = cur.fetchone()[0]
        if unrecorded:
            raise RuntimeError(
                f"coleman: {unrecorded} home-and-away player_match_stats row(s) "
                f"from {params['first_season']} onwards carry goals IS NULL. A "
                f"missing statistic is not zero, so a season total derived over "
                f"them would be understated. Nothing has been written."
            )
        cur.execute(COLEMAN_DERIVATION_SQL, params)
        rows = cur.fetchall()
    return build_coleman_winners(rows, contract)


def coleman_award_id(pg: psycopg.Connection, winners: list[dict]) -> int:
    """The Coleman award definition, created only when it does not exist.

    In a legacy-loaded database the definition already comes from the legacy
    ``awards`` group and is left exactly as it is — AFLDB-ISSUE-112 owns award
    definitions. In a canonical rebuild there is no legacy group at all, so
    without this the derived winners would have no parent row and the rebuild
    stage could not run. Create-if-missing is therefore the smallest thing that
    makes both paths work without taking ownership of the definition.
    """
    with pg.cursor() as cur:
        cur.execute("SELECT id FROM awards WHERE slug = %s", (COLEMAN_SLUG,))
        row = cur.fetchone()
        if row is not None:
            return row[0]
        if not winners:
            raise RuntimeError(
                "coleman: no award definition exists and the derivation produced "
                "no winners, so there is nothing to create it from"
            )
        cur.execute(
            """INSERT INTO awards
                 (slug, name, category, competition, club_id, description,
                  first_season, last_season)
               VALUES (%s, %s, 'award', 'AFL', NULL, %s, %s, %s)
               RETURNING id""",
            (
                COLEMAN_SLUG, "Coleman Medal", AWARD_DESCRIPTIONS[COLEMAN_SLUG],
                min(w["season"] for w in winners),
                max(w["season"] for w in winners),
            ),
        )
        return cur.fetchone()[0]


def import_coleman(pg: psycopg.Connection, rep: Reporter, batch,
                   sources: dict[str, int], allow_link_loss: bool = False,
                   contract: dict | None = None) -> None:
    contract = contract or load_coleman_contract()
    # A derived row carries the underlying canonical source of the facts it was
    # derived from (the AFLDB-ISSUE-095 club_seasons convention), never a
    # synthetic "derived" source and never draftguru — the goals came from AFL
    # Tables via fitzRoy, not from DraftGuru's award scrape.
    source_id = require_source(sources, contract["source_key"])

    winners = derive_coleman_winners(pg, contract)
    award_id = coleman_award_id(pg, winners)
    method_version = contract["method_version"]

    def build():
        for winner in winners:
            batch.records_read += 1
            note = (
                f"Derived from AFLDB home-and-away match statistics: "
                f"{winner['goals']} goals "
                f"(coleman-derivation.json method_version {method_version})"
            )
            yield (
                award_id, winner["season"], winner["player_id"],
                winner["display_name"],
                # Born linked: player_id comes from player_match_stats, so the
                # identity is canonical rather than name-matched.
                "resolved", 0,
                winner["club_id"],
                # There is no source club spelling to keep: the club is a
                # canonical id derived from the winner's own match rows.
                None,
                # votes stays NULL. The UI labels that column "Votes"; a goal
                # total is not a vote total, and it is recorded in the note.
                None,
                None, False, False, note,
                source_id, winner["key"], batch.id,
            )

    # Ownership is domain AND provenance (AFLDB-ISSUE-080): the award alone
    # would still reconcile a manual_admin_edit Coleman row, and the source
    # alone would reach every other afltables-owned family.
    stats = reload_keyed(
        pg, "award_winners", ["source_id", "source_record_id"],
        ["award_id", "season", "player_id", "player_name_raw", "link_status_value",
         "candidate_count", "club_id", "club_name_raw", "votes", "position",
         "is_captain", "is_vice_captain", "note", "source_id", "source_record_id",
         "import_batch_id"],
        build(), batch,
        target_table="award_winners",
        scope_column="award_id", scope_values=[award_id],
        scopes=[("source_id", [source_id], False)],
        allow_link_loss=allow_link_loss,
    )
    replay_admin_overrides(pg, "award_winners")  # AFLDB-ISSUE-165 §6.2 / R-2
    pg.commit()
    report_reload(rep, "coleman", stats)
    rep.result(
        "coleman winners", len(winners),
        f"({len({w['season'] for w in winners})} seasons, "
        f"{stats.updated} updated, {stats.inserted} inserted, {stats.deleted} deleted)",
    )
    ties = sorted(
        season for season in {w["season"] for w in winners}
        if len([w for w in winners if w["season"] == season]) > 1
    )
    if ties:
        # Surfaced, never reconciled: a tie is a real result, and a curator
        # must be able to see which seasons produced more than one winner.
        rep.warn(
            f"coleman: {len(ties)} season(s) produced tied winners: "
            + ", ".join(str(season) for season in ties)
        )
    multi_club = [w for w in winners if w["club_count"] > 1]
    if multi_club:
        rep.warn(
            f"coleman: {len(multi_club)} winner(s) represented more than one "
            f"home-and-away club and carry club_id NULL: "
            + ", ".join(f"{w['season']} {w['display_name']}" for w in multi_club)
        )


# ---------------------------------------------------------------------------
# One-time legacy -> derived transition (AFLDB-ISSUE-111 §7.1)
# ---------------------------------------------------------------------------
# reload_keyed matches only within its ownership scope. The 46 legacy rows are
# owned by draftguru; the derived loader scopes to afltables. Left alone, the
# derived loader would see an empty scope, INSERT 46 new rows and leave the
# legacy 46 in place — 92 Coleman rows, silently duplicated, with neither
# uniqueness constraint able to stop it because the two keys differ.
#
# So this runs ONCE, before the first derived load, and it re-owns the existing
# rows rather than replacing them: no row is deleted, and every award_winners.id
# is preserved because player_link_resolutions.target_id points at those ids.
# The shape is tools/records/import-first-kick-goal.ts --rekey: an exact 1:1
# preflight that writes nothing unless every count reconciles, retry-safe by
# state (all legacy -> rekey; all transitioned -> verify and no-op; mixed ->
# abort), and one transaction of UPDATE ... WHERE id = <rowId>.
def coleman_link_decision_count(pg: psycopg.Connection, award_id: int) -> int:
    """Human identity decisions recorded against any Coleman winner row."""
    with pg.cursor() as cur:
        cur.execute(
            """SELECT count(*)
                 FROM player_link_resolutions r
                 JOIN award_winners w ON w.id = r.target_id
                WHERE r.target_table = 'award_winners'
                  AND w.award_id = %s""",
            (award_id,),
        )
        return cur.fetchone()[0]


def rekey_coleman(pg: psycopg.Connection, rep: Reporter, sources: dict[str, int],
                  contract: dict | None = None) -> int:
    """Re-own the legacy Coleman rows in place. Returns a process exit code."""
    contract = contract or load_coleman_contract()
    transition = contract["legacy_transition"]
    expected_rows = int(transition["expected_rows"])
    derived_source_id = require_source(sources, contract["source_key"])
    legacy_source_id = require_source(sources, transition["legacy_source_key"])

    with pg.cursor() as cur:
        cur.execute("SELECT id FROM awards WHERE slug = %s", (COLEMAN_SLUG,))
        row = cur.fetchone()
    if row is None:
        rep.step("coleman rekey: no coleman award definition exists; nothing to "
                 "transition. The derived load will create it.")
        return 0
    award_id = row[0]

    lock_link_targets(pg, "award_winners")   # before the decisions are counted (AFLDB-ISSUE-442)
    with pg.cursor() as cur:
        cur.execute(
            """SELECT id, season, source_id, source_record_id
                 FROM award_winners
                WHERE award_id = %s
                ORDER BY id""",
            (award_id,),
        )
        rows = cur.fetchall()

    legacy = [r for r in rows if r[2] == legacy_source_id]
    derived = [r for r in rows if r[2] == derived_source_id]
    foreign = [r for r in rows if r[2] not in (legacy_source_id, derived_source_id)]

    rep.step("coleman rekey preflight:")
    rep.result("  rows in the coleman award", len(rows))
    rep.result(f"  owned by {transition['legacy_source_key']}", len(legacy))
    rep.result(f"  owned by {contract['source_key']}", len(derived))
    rep.result("  owned by neither (left untouched)", len(foreign))

    # ---- state: already transitioned -> verify and no-op --------------------
    if derived and not legacy:
        malformed = [r for r in derived if not DERIVED_COLEMAN_KEY_RE.match(r[3] or "")]
        if malformed:
            for row_id, season, _, key in malformed[:10]:
                rep.warn(f"  id={row_id} season={season} key={key!r}")
            rep.warn(
                f"{len(malformed)} already-transitioned row(s) do not carry a "
                f"derived key. Nothing was written."
            )
            return 1
        rep.step(
            f"Already rekeyed: {len(derived)} row(s) carry derived keys and are "
            f"owned by {contract['source_key']}. Nothing to do."
        )
        return 0

    # ---- state: nothing owned -> nothing to transition ----------------------
    if not legacy and not derived:
        rep.step("coleman rekey: no legacy or derived Coleman rows exist; "
                 "nothing to transition.")
        return 0

    # ---- state: mixed -> abort ---------------------------------------------
    if legacy and derived:
        rep.warn(
            f"Mixed ownership state: {len(derived)} row(s) already owned by "
            f"{contract['source_key']} and {len(legacy)} still owned by "
            f"{transition['legacy_source_key']}. This needs manual review; "
            f"nothing was written."
        )
        return 1

    # ---- state: all legacy -> exact 1:1 rekey -------------------------------
    problems: list[str] = []
    if len(legacy) != expected_rows:
        problems.append(
            f"expected exactly {expected_rows} legacy row(s) in scope, found "
            f"{len(legacy)}"
        )

    bad_form = [r for r in legacy if not LEGACY_COLEMAN_KEY_RE.match(r[3] or "")]
    for row_id, season, _, key in bad_form[:10]:
        problems.append(f"id={row_id} season={season}: key {key!r} is not the legacy form")

    seasons = [r[1] for r in legacy]
    duplicated = sorted({s for s in seasons if seasons.count(s) > 1})
    if duplicated:
        problems.append(
            "the bridge is (award_id, season) and these season(s) carry more "
            f"than one legacy row: {', '.join(str(s) for s in duplicated)}"
        )
    if seasons and (min(seasons) != contract["first_season"]
                    or max(seasons) - min(seasons) + 1 != len(set(seasons))):
        problems.append(
            f"legacy seasons are {min(seasons)}-{max(seasons)} over "
            f"{len(set(seasons))} distinct value(s); the contract declares a "
            f"gapless span from {contract['first_season']}"
        )

    # Re-verified at run time rather than trusted from the runbook: the first
    # derived load rewrites player_name_raw to the canonical display name, which
    # is safe only while no human decision is attached to any of these rows.
    decisions = coleman_link_decision_count(pg, award_id)
    rep.result("  Coleman player_link_resolutions rows", decisions)
    if decisions:
        problems.append(
            f"{decisions} human player-link decision(s) now exist on Coleman "
            f"rows; the transition refuses rather than moving rows whose "
            f"decided identity it cannot guarantee"
        )

    winners = derive_coleman_winners(pg, contract)
    by_season: dict[int, list[dict]] = {}
    for winner in winners:
        by_season.setdefault(winner["season"], []).append(winner)

    mappings: list[tuple[int, str]] = []
    used: set[str] = set()
    for row_id, season, _, key in legacy:
        candidates = by_season.get(season, [])
        if not candidates:
            problems.append(
                f"id={row_id} season={season}: the derivation produces no winner "
                f"for this season, so the row cannot be bridged"
            )
            continue
        if len(candidates) > 1:
            problems.append(
                f"id={row_id} season={season}: the derivation produces "
                f"{len(candidates)} tied winners, so the bridge is ambiguous"
            )
            continue
        target = candidates[0]["key"]
        if target in used:
            problems.append(f"id={row_id} season={season}: target key {target!r} is not unique")
            continue
        used.add(target)
        mappings.append((row_id, target))

    if len(mappings) != len(legacy):
        problems.append(
            f"only {len(mappings)} of {len(legacy)} legacy row(s) bridge 1:1"
        )

    if mappings:
        with pg.cursor() as cur:
            cur.execute(
                """SELECT id, source_record_id
                     FROM award_winners
                    WHERE source_record_id = ANY(%s)
                      AND id <> ALL(%s)""",
                ([key for _, key in mappings], [row_id for row_id, _ in mappings]),
            )
            occupied = cur.fetchall()
        for row_id, key in occupied[:10]:
            problems.append(f"target key {key!r} is already held by row id={row_id}")

    rep.result("  exact 1:1 mappings", len(mappings))
    if problems:
        for problem in problems:
            rep.warn(f"  {problem}")
        rep.warn("The mapping is not exactly 1:1; nothing was written.")
        return 1

    # Only source_id and source_record_id change. player_id, link_status_value,
    # club_id, player_name_raw, votes and note are deliberately left to the
    # derived loader's own UPDATE, so the transition moves ownership without
    # asserting a single fact.
    with pg.cursor() as cur:
        for row_id, key in mappings:
            cur.execute(
                """UPDATE award_winners
                      SET source_id = %s, source_record_id = %s
                    WHERE id = %s""",
                (derived_source_id, key, row_id),
            )
    pg.commit()
    rep.step(f"Rekeyed {len(mappings)} Coleman row(s) in place; "
             f"every surrogate id is unchanged.")
    return 0


# ---------------------------------------------------------------------------
# Group: Rising Star nominations
# ---------------------------------------------------------------------------
def import_rising_star(pg, rep: Reporter, batch, clubs: ClubResolver,
                       sources: dict[str, int], allow_link_loss: bool = False) -> None:
    """Load every round-by-round Rising Star nomination, 1993 on.

    The award itself is already in ``awards`` from the draftguru load —
    this adds the nominees, which is the part that makes the award
    browsable rather than a list of 33 winners.

    AFLDB-ISSUE-112 phase 4: the checked-in manifest replaces the legacy
    SQLite ``rising_star_nominees`` table as the sole input.
    ``source_record_id`` is preserved verbatim (the manifest's
    ``source_key``), so the reload key ``(source_id, source_record_id)``,
    the domain-and-provenance ownership scope and the AFLDB-ISSUE-080
    protections are all unchanged; only the row source is different.
    ``club`` / ``opponent`` carry the canonical ``clubs.name`` for the era
    identity and are re-resolved through the same season-aware
    ``ClubResolver`` the legacy loader used, so ``club_id`` /
    ``opponent_club_id`` are reconstructed, not frozen; the one NULL club
    and three NULL opponents in the source stay NULL. ``stat_line`` is the
    exact FootyWire statistic object, loaded losslessly through the same
    ``jsonb`` column; the three rows without statistics stay NULL.
    """
    rows = load_rising_star()
    winner_rows = load_rising_star_winners()
    validate_rising_star_family(rows, winner_rows)

    # AFLDB-ISSUE-112 §24: the definition is this group's own, reconciled from
    # data/awards/award-definitions.csv, so the family no longer needs the
    # legacy 'awards' group to have created it first.
    award_id = reconcile_shared_definition(pg, batch, RISING_STAR_SLUG)

    with pg.cursor() as cur:
        cur.execute("SELECT year FROM seasons")
        valid_seasons = {r[0] for r in cur.fetchall()}

    source_id = require_source(sources, "footywire")
    winner_source_id = require_source(sources, "draftguru")
    players = PlayerResolver(pg)

    def build():
        for r in rows:
            batch.records_read += 1
            if r.season not in valid_seasons:
                batch.reject(r.source_key, "unknown season",
                             {"season": r.season, "player": r.player})
                continue

            player_id = players.resolve(r.player_id)
            status = link_status(r.link_status, player_id)
            club_id, _ = clubs.resolve(r.club, r.season)
            opponent_id, _ = clubs.resolve(r.opponent, r.season)

            # Statistics are kept exactly as recorded, NULL included: a
            # nomination from 1993 has no tackle count because tackles were
            # not collected, which is not the same as none being laid. The
            # parser has already refused any malformed or wrongly-shaped
            # object, so this is a straight pass-through into the jsonb
            # column.
            stat_line = json.dumps(r.stat_line) if r.stat_line else None

            yield (
                award_id, r.season, r.round_number,
                player_id, r.player, status,
                club_id, opponent_id,
                r.is_winner, r.is_ineligible,
                r.ineligible_reason,
                r.votes,
                stat_line,
                source_id, r.source_key, batch.id,
            )

    stats = reload_keyed(
        pg, "award_nominations", ["source_id", "source_record_id"],
        ["award_id", "season", "round_number", "player_id", "player_name_raw",
         "link_status_value", "club_id", "opponent_club_id", "is_winner",
         "is_ineligible", "ineligible_reason", "votes", "stat_line",
         "source_id", "source_record_id", "import_batch_id"],
        build(), batch,
        target_table="award_nominations",
        scope_column="award_id", scope_values=[award_id],
        # Domain AND provenance: rising_star rows the ingest pipeline promoted
        # under sports_data_lab share this award and must survive this reload
        # (AFLDB-ISSUE-080).
        scopes=[("source_id", [source_id], False)],
        allow_link_loss=allow_link_loss,
    )
    report_reload(rep, "award_nominations", stats)

    # The 33 season winners (AFLDB-ISSUE-112 §24). A different record from the
    # is_winner nomination above: a different table, a different reload key
    # and a different provenance — these came from the DraftGuru award scrape
    # and were the last winner rows the legacy 'awards' group still owned.
    def build_winners():
        for w in winner_rows:
            batch.records_read += 1
            if w.season not in valid_seasons:
                batch.reject(w.source_key, "unknown season",
                             {"season": w.season, "player": w.player})
                continue
            player_id = players.resolve(w.player_id)
            status = link_status(w.link_status, player_id)
            club_id, club_raw = clubs.resolve(w.club, w.season)
            yield (
                award_id, w.season, player_id, w.player, status,
                w.candidate_count,
                club_id, club_raw, w.votes,
                None, False, False, None,
                winner_source_id, w.source_key, batch.id,
            )

    winner_stats = reload_keyed(
        pg, "award_winners", ["source_id", "source_record_id"],
        ["award_id", "season", "player_id", "player_name_raw", "link_status_value",
         "candidate_count", "club_id", "club_name_raw", "votes", "position",
         "is_captain", "is_vice_captain", "note", "source_id", "source_record_id",
         "import_batch_id"],
        build_winners(), batch,
        target_table="award_winners",
        scope_column="award_id", scope_values=[award_id],
        # Domain AND provenance (AFLDB-ISSUE-080): an admin or ingest-pipeline
        # row on this award is not this loader's to reconcile.
        scopes=[("source_id", [winner_source_id], False)],
        allow_link_loss=allow_link_loss,
    )
    replay_admin_overrides(pg, "award_winners")  # AFLDB-ISSUE-165 §6.2 / R-2
    pg.commit()
    report_reload(rep, "rising_star winners", winner_stats)
    players.report(rep, "rising_star")

    total = scalar(pg, "SELECT count(*) FROM award_nominations")
    linked = scalar(pg, "SELECT count(*) FROM award_nominations WHERE player_id IS NOT NULL")
    seasons = scalar(pg, "SELECT count(DISTINCT season) FROM award_nominations")
    winners = scalar(pg, "SELECT count(*) FROM award_nominations WHERE is_winner")
    rep.result("award_nominations", total, f"({seasons} seasons, {linked} linked)")
    rep.result("  of which season winners", winners)
    rep.result(
        "rising_star winner rows",
        scalar(pg, "SELECT count(*) FROM award_winners WHERE award_id = %s",
               (award_id,)),
    )


# ---------------------------------------------------------------------------
# Group: Hall of Fame
# ---------------------------------------------------------------------------
def import_hall_of_fame(pg, rep: Reporter, batch, sources: dict[str, int],
                        allow_link_loss: bool = False) -> None:
    # AFLDB-ISSUE-112 phase 2: the checked-in manifest replaces the legacy
    # SQLite hall_of_fame table as the sole input. games_goals was folded
    # into notes at the original load, so the manifest already carries the
    # combined note verbatim; there is nothing to re-join here.
    rows: list[HallOfFameInductee] = load_hall_of_fame()

    source_id = require_source(sources, "wikipedia")
    players = PlayerResolver(pg)

    def build():
        for r in rows:
            batch.records_read += 1
            # link_status() re-checks the migration 019/053 invariant the
            # manifest parser already enforces — defence in depth, as in
            # import_honour_teams.
            player_id = players.resolve(r.player_id)
            status = link_status(r.link_status, player_id)
            yield (
                r.name, player_id, status,
                r.category, r.inducted_year,
                r.is_legend, r.legend_year,
                r.club, r.state,
                r.playing_career, r.removed_year,
                r.note,
                source_id, batch.id,
            )

    # This source carries no record id of its own, so migration 042's natural
    # key does the work. The name is therefore part of the key: a renamed
    # inductee reads as "old key gone, new key arrived", which is exactly the
    # case that must stop rather than quietly delete and reinsert a decided row.
    #
    # The reload reconciles only rows this source owns (AFLDB-ISSUE-080):
    # admin-created rows are not its to delete. (name, inducted_year) is a
    # total, globally unique natural key (hall_of_fame_name_uq), so an incoming
    # key held by a foreign-owned row is a genuine collision and the opt-in
    # out-of-scope preflight refuses it with both row identities.
    stats = reload_keyed(
        pg, "hall_of_fame", ["name", "inducted_year"],
        ["name", "player_id", "link_status_value", "category", "inducted_year",
         "is_legend", "legend_year", "club_name_raw", "state", "playing_career",
         "removed_year", "notes", "source_id", "import_batch_id"],
        build(), batch,
        target_table="hall_of_fame", name_column="name",
        scope_column="source_id", scope_values=[source_id],
        refuse_out_of_scope_key=True,
        # AFLDB-ISSUE-165. Migration 101 made this table's identity key
        # ACTIVE-ROW-ONLY, so a voided out-of-scope row no longer holds the
        # key and must not refuse the whole awards import. An ACTIVE
        # out-of-scope row still does, exactly as AFLDB-ISSUE-080 decided.
        lifecycle_column="status",
        allow_link_loss=allow_link_loss,
    )
    # AFLDB-ISSUE-165 §6.2 / R-2. Immediately after this domain's own reload and
    # inside its transaction.
    replay_admin_overrides(pg, "hall_of_fame")
    pg.commit()
    report_reload(rep, "hall_of_fame", stats)
    players.report(rep, "hall_of_fame")

    rep.result("hall_of_fame", scalar(pg, "SELECT count(*) FROM hall_of_fame"),
               f"({scalar(pg, 'SELECT count(*) FROM hall_of_fame WHERE is_legend')} legends, "
               f"{scalar(pg, 'SELECT count(*) FROM hall_of_fame WHERE player_id IS NOT NULL')} linked)")


# ---------------------------------------------------------------------------
# Group: honour teams
# ---------------------------------------------------------------------------
def _refuse_honour_team_identity_collisions(
    pg, incoming: list[tuple], source_id: int,
) -> None:
    """AFLDB-ISSUE-080 check 2: the §4.3 matrix and the §4.4 identity rule.

    A raw-name match is not automatically a collision: migration 059 stopped
    treating ``player_name_raw`` as identity (AFLDB-ISSUE-025), so two rows
    positively linked to *different* players may share a display name in one
    team. Every other same-name case is ambiguous or duplicated identity and
    refuses — and the two mixed linked/unlinked cases have no unique-index
    backstop after 059, which is why this check runs under the §5.3 advisory
    lock and inside the reload transaction.

    ``incoming`` rows are the loader's prepared tuples, whose first three
    fields are (team_name, player_id, player_name_raw); classification uses the
    raw incoming ``player_id``, because a decision replay only alters rows that
    matched an in-scope row, and those are UPDATEs that never reach this
    collision surface.
    """
    with pg.cursor() as cur:
        # IS NOT TRUE is the ownership scope's exact complement: a NULL
        # source_id makes ``= ANY`` evaluate NULL, and NULL-provenance rows
        # are precisely the foreign rows this check must see.
        # AFLDB-ISSUE-165: a VOIDED row is not a collision. Migration 101 took
        # void rows out of both identity indexes precisely so a wrongly
        # recorded member can be replaced by the right one in the same team, so
        # a voided foreign row no longer occupies the place and must not refuse
        # the whole awards import. An ACTIVE foreign row still refuses, exactly
        # as AFLDB-ISSUE-080 decided.
        cur.execute(
            """SELECT id, team_name, player_name_raw, player_id, source_id
                 FROM honour_team_members
                WHERE (source_id = ANY(%s)) IS NOT TRUE
                  AND status <> 'void'""",
            ([source_id],),
        )
        foreign = cur.fetchall()
    if not foreign:
        return

    by_name: dict[tuple[str, str], list[tuple]] = {}
    by_player: dict[tuple[str, int], list[tuple]] = {}
    for row_id, team, name, player_id, owner in foreign:
        by_name.setdefault((team, name), []).append((row_id, player_id, owner))
        if player_id is not None:
            by_player.setdefault((team, player_id), []).append((row_id, name, owner))

    problems: list[str] = []
    for row in incoming:
        team, player_id, name = row[0], row[1], row[2]
        # §4.4 — same (team_name, player_id), any raw name: always refuse.
        # Mirrors honour_team_linked_player_uq: both sides non-NULL, plain
        # equality.
        if player_id is not None:
            for row_id, existing_name, owner in by_player.get((team, player_id), []):
                problems.append(
                    f"row id={row_id} source_id={owner} team={team!r} already "
                    f"records player {player_id} as {existing_name!r}; the "
                    f"incoming row asserts the same player as {name!r}"
                )
        # §4.3 — the raw-name matrix.
        for row_id, existing_player, owner in by_name.get((team, name), []):
            if existing_player is not None and player_id is not None:
                # Identity positively known on both sides: distinct players
                # coexist by design (migration 059), and the same player is
                # already refused by the §4.4 axis above.
                continue
            if existing_player is None and player_id is None:
                why = "identity is unknown on both sides"
            elif existing_player is None:
                why = (f"the existing row is unlinked and the incoming row is "
                       f"linked to player {player_id}; review whether they are "
                       f"the same person")
            else:
                why = (f"the existing row is linked to player "
                       f"{existing_player} and the incoming row is unlinked; "
                       f"review whether they are the same person")
            problems.append(
                f"row id={row_id} source_id={owner} team={team!r} "
                f"name={name!r}: {why}"
            )

    if problems:
        shown = "\n  ".join(problems[:5])
        more = f"\n  (+{len(problems) - 5} more)" if len(problems) > 5 else ""
        raise ReloadOwnershipCollision(
            f"honour_team_members: the incoming source collides with row(s) "
            f"this loader does not own:\n  {shown}{more}\n"
            f"Nothing has been written. A curator must reconcile each pair "
            f"before this reload can run."
        )


def import_honour_teams(pg, rep: Reporter, batch, sources: dict[str, int],
                        allow_link_loss: bool = False) -> None:
    rows: list[HonourTeamMember] = load_honour_teams()

    source_id = require_source(sources, "wikipedia")
    players = PlayerResolver(pg)

    prepared: list[tuple] = []
    for row in rows:
        batch.records_read += 1
        player_id = players.resolve(row.player_id)
        status = link_status(row.link_status, player_id)
        prepared.append((
            row.team_name, player_id, row.player, status,
            row.position, row.role, row.club, row.sort_order,
            row.note, source_id, batch.id,
        ))

    # §5.3 (AFLDB-ISSUE-080): serialise every honour_team_members identity
    # writer before reading. The blocking transaction-scoped form is correct
    # for a batch job; commit or rollback releases it. Taken before the
    # collision preflight so no writer can slip between check and write.
    with pg.cursor() as cur:
        cur.execute(
            "SELECT pg_advisory_xact_lock(%s, %s)",
            (HONOUR_TEAM_LOCK_NAMESPACE, HONOUR_TEAM_LOCK_KEY),
        )
    # The player-link page locks the row but not the advisory key, and the
    # preflight reads player_id (AFLDB-ISSUE-442).
    lock_link_targets(pg, "honour_team_members")

    _refuse_honour_team_identity_collisions(pg, prepared, source_id)

    # No source record id here either. (team_name, player_name_raw) was this
    # table's original uniqueness rule and is still the only key the source
    # supplies, so — as for the Hall of Fame — a source rename cannot be
    # separated from a deletion and must stop a decided row from being lost.
    #
    # The reload reconciles only rows this source owns (AFLDB-ISSUE-080). The
    # generic out-of-scope key refusal is deliberately NOT enabled here: the
    # reload key contains player_name_raw, which is not identity (migration
    # 059), and a blanket key refusal would collapse two distinct linked
    # players sharing a display name. The §4.3/§4.4 preflight above applies
    # the correct case-by-case policy instead.
    stats = reload_keyed(
        pg, "honour_team_members", ["team_name", "player_name_raw"],
        ["team_name", "player_id", "player_name_raw", "link_status_value",
         "position", "role", "club_name_raw", "sort_order", "note",
         "source_id", "import_batch_id"],
        iter(prepared), batch,
        target_table="honour_team_members",
        scope_column="source_id", scope_values=[source_id],
        allow_link_loss=allow_link_loss,
    )
    # AFLDB-ISSUE-165 §6.2 / R-2. Immediately after this domain's own reload and
    # inside its transaction, still under the §5.3 advisory lock this function
    # took above — the replay can INSERT and UPDATE honour_team_members identity
    # rows, so it must be serialised against every other identity writer exactly
    # as the reload itself is.
    replay_admin_overrides(pg, "honour_team_members")
    pg.commit()
    report_reload(rep, "honour_team_members", stats)
    players.report(rep, "honour_teams")

    rep.result("honour_team_members", scalar(pg, "SELECT count(*) FROM honour_team_members"),
               f"({scalar(pg, 'SELECT count(DISTINCT team_name) FROM honour_team_members')} teams)")


# ---------------------------------------------------------------------------
# Group: captaincies
# ---------------------------------------------------------------------------
def _refuse_captaincy_natural_key_collisions(
    pg, incoming: list[tuple], source_id: int,
) -> None:
    """Refuse a source-blind fact collision before the scoped reload writes.

    ``captaincies_natural_uq`` makes (season, club, raw player name, role) a
    globally unique fact even though ``reload_keyed`` preserves rows by their
    stable source key. Once reconciliation is ownership-scoped, an incoming
    fact held by a foreign- or NULL-provenance row would otherwise reach INSERT
    and expose a raw uniqueness error. ISSUE-080's convention is to identify
    and refuse that collision without adopting or mutating the foreign row.
    """
    if not incoming:
        return

    seasons = [row[0] for row in incoming]
    club_ids = [row[1] for row in incoming]
    names = [row[3] for row in incoming]
    roles = [row[5] for row in incoming]
    with pg.cursor() as cur:
        cur.execute(
            """SELECT e.id, e.source_id, e.season, e.club_id,
                      e.player_name_raw, e.role
                 FROM unnest(%s::smallint[], %s::integer[], %s::text[], %s::text[])
                      AS i(season, club_id, player_name_raw, role)
                 JOIN captaincies e
                   ON e.season = i.season
                  AND e.club_id = i.club_id
                  AND e.player_name_raw = i.player_name_raw
                  AND e.role = i.role
                WHERE e.source_id IS DISTINCT FROM %s
                ORDER BY e.id
                LIMIT 5""",
            (seasons, club_ids, names, roles, source_id),
        )
        collisions = cur.fetchall()

    if collisions:
        listed = "; ".join(
            f"row id={row[0]} source_id={row[1]} "
            f"key=[{row[2]} | {row[3]} | {row[4]} | {row[5]}]"
            for row in collisions
        )
        raise ReloadOwnershipCollision(
            "captaincies: the incoming source supplies natural key(s) "
            "(season, club_id, player_name_raw, role) already held by row(s) "
            f"this loader does not own: {listed}. Nothing has been written. "
            "A curator must reconcile each pair before this reload can run."
        )


def import_captaincies(pg, rep: Reporter, batch, clubs: ClubResolver,
                       sources: dict[str, int], allow_link_loss: bool = False) -> None:
    # AFLDB-ISSUE-112 phase 3: the checked-in manifest replaces the legacy
    # SQLite `captaincies` table as the sole input. source_record_id is
    # preserved verbatim (the manifest's source_key), so the reload key
    # `(source_id, source_record_id)`, the ownership scope and the
    # natural-key collision refusal are all unchanged; only the row source
    # is different. `club` is the canonical clubs.name for the era identity
    # and is re-resolved through the same season-aware ClubResolver the
    # legacy loader used, so club_id is reconstructed, not frozen.
    rows: list[Captaincy] = load_captaincies()

    with pg.cursor() as cur:
        cur.execute("SELECT year FROM seasons")
        valid_seasons = {r[0] for r in cur.fetchall()}

    source_id = require_source(sources, "wikipedia")
    players = PlayerResolver(pg)
    prepared: list[tuple] = []
    for row in rows:
        batch.records_read += 1
        if row.season not in valid_seasons:
            batch.reject(row.source_key, "unknown season",
                         {"season": row.season, "player": row.player})
            continue
        # club_id is NOT NULL here: a captaincy with no club is not a
        # fact AFLDB can state, so it is rejected rather than guessed.
        club_id, club_raw = clubs.resolve(row.club, row.season)
        if club_id is None:
            batch.reject(row.source_key, f"club not resolved: {club_raw!r}",
                         {"club": row.club, "season": row.season})
            continue
        player_id = players.resolve(row.player_id)
        status = link_status(row.link_status, player_id)
        prepared.append((
            row.season, club_id, player_id, row.player, status,
            row.role, row.period, row.note,
            source_id, row.source_key, batch.id,
        ))

    _refuse_captaincy_natural_key_collisions(pg, prepared, source_id)

    stats = reload_keyed(
        pg, "captaincies", ["source_id", "source_record_id"],
        ["season", "club_id", "player_id", "player_name_raw", "link_status_value",
         "role", "period", "notes", "source_id", "source_record_id", "import_batch_id"],
        iter(prepared), batch,
        target_table="captaincies",
        scope_column="source_id", scope_values=[source_id],
        allow_link_loss=allow_link_loss,
    )
    pg.commit()
    report_reload(rep, "captaincies", stats)
    players.report(rep, "captaincies")

    rep.result("captaincies", scalar(pg, "SELECT count(*) FROM captaincies"),
               f"({scalar(pg, 'SELECT count(*) FROM captaincies WHERE player_id IS NOT NULL')} linked)")


# ---------------------------------------------------------------------------
# Orchestration
# ---------------------------------------------------------------------------
GROUPS = {
    # Compatibility-only since AFLDB-ISSUE-112 §24 — see LEGACY_FREE_GROUPS.
    "awards":         ("Award definitions and winners (legacy re-extract; "
                       "compatibility-only)", ["awards", "award_winners"]),
    "all_australian": ("All-Australian teams", ["award_winners"]),
    "under_22":       ("AFLPA 22 Under 22 teams", ["awards", "award_winners"]),
    COLEMAN_GROUP:    ("Coleman Medal, derived from canonical home-and-away facts",
                       ["awards", "award_winners"]),
    "rising_star":    ("Rising Star nominations", ["award_nominations"]),
    "club_bf":        ("Club best-and-fairest awards and winners",
                       ["awards", "award_winners"]),
    "named_medals":   ("Named medals and other award/draft-pick winners",
                       ["awards", "award_winners"]),
    "hall_of_fame":   ("Australian Football Hall of Fame", ["hall_of_fame"]),
    "honour_teams":   ("Teams of the century and similar", ["honour_team_members"]),
    "captaincies":    ("Club captains by season", ["captaincies"]),
}

# The link-bearing tables a group writes AFTER its awards definition. main() locks
# them before the group starts: an administrator's correction locks the winner
# row and then updates the awards row, so the import must not do the reverse
# (AFLDB-ISSUE-442). The other groups write no definition; reload_keyed() locks
# their table (honour_teams must take its advisory lock first).
LINK_TABLES_BEFORE_DEFINITION = {
    "awards": ("award_winners",),
    "all_australian": ("award_winners",),
    "under_22": ("award_winners",),
    COLEMAN_GROUP: ("award_winners",),
    "rising_star": ("award_nominations", "award_winners"),
    "club_bf": ("award_winners",),
    "named_medals": ("award_winners",),
}

# Groups that read no legacy SQLite database at all. all_australian, under_22,
# honour_teams, hall_of_fame, captaincies, rising_star, club_bf and named_medals
# each load a tracked manifest; coleman derives from AFLDB's own canonical match
# facts. Any of them can therefore run in a canonically rebuilt database with
# AFLDB_LEGACY_SQLITE unset. club_bf and named_medals track their own award
# definitions (data/awards/*-definitions.csv); all_australian and rising_star
# reconcile theirs from the shared data/awards/award-definitions.csv, each
# scoped to its own slug (AFLDB-ISSUE-112 §24). under_22 upserts its own and
# coleman creates its own if missing (AFLDB-ISSUE-111). So no group needs a
# prior legacy 'awards' run to create a definition any more.
#
# 'awards' is the ONE group still outside this set. After §24 it creates no
# definition and no winner row that another group does not own — its winner
# reload matches nothing and its definition reload is a full-refresh
# consistency belt over rows their own owners also write, id-preserving and in
# agreement. It is retained as COMPATIBILITY-ONLY for an operator running a
# full legacy re-extract; it is NOT part of the canonical rebuild or of any
# routine refresh, and it still requires AFLDB_LEGACY_SQLITE.
LEGACY_FREE_GROUPS = {
    "all_australian", "under_22", COLEMAN_GROUP, "hall_of_fame", "honour_teams",
    "captaincies", "rising_star", "club_bf", "named_medals",
}

# The provenance each group's import_batch is recorded against. Everything not
# named here is a legacy-SQLite extract, recorded as sports_data_lab.
# all_australian draws on two sources per row (draftguru + wikipedia); the
# per-row source_id is set from the manifest, and the batch is recorded
# against draftguru, its majority source.
BATCH_SOURCE_KEYS = {
    "all_australian": "draftguru",
    "under_22": UNDER_22_SOURCE_KEY,
    COLEMAN_GROUP: "afltables",
    "hall_of_fame": "wikipedia",
    "honour_teams": "wikipedia",
    "captaincies": "wikipedia",
    "rising_star": "footywire",
    "club_bf": "draftguru",
    "named_medals": "draftguru",
}

# under_22, coleman, rising_star and — since AFLDB-ISSUE-112 phase 5/6/7 —
# all_australian, club_bf and named_medals can each run alone: under_22 upserts
# only its own definition and rows, coleman owns only its own derived rows,
# all_australian / rising_star load a tracked manifest and only guard that their
# award definition already exists, and club_bf / named_medals load both their
# definitions and their winners from tracked manifests. All run after 'awards'
# when a full refresh is requested so a legacy-loaded database supplies the
# existing definitions rather than having them created underneath it.
GROUP_ORDER = ["awards", "all_australian", "under_22", COLEMAN_GROUP, "rising_star",
               "club_bf", "named_medals", "hall_of_fame", "honour_teams",
               "captaincies"]

# Groups that cannot be run without another.
#
# A full 'awards' refresh shares the award-definition/winner tables with the
# independently sourced all_australian, under_22, rising_star, club_bf and
# named_medals manifests, so it closes over all five to re-apply them, while
# their rows and durable IDs are excluded from the legacy deletes. The reverse
# is deliberately asymmetric: all_australian, under_22, rising_star, club_bf and
# named_medals may each run alone as a scoped, legacy-free manifest reload, so
# none is a GROUP_REQUIRES key.
GROUP_REQUIRES = {
    "awards": {"all_australian", "under_22", "rising_star", "club_bf", "named_medals"},
}


def expand_groups(selected: list[str]) -> tuple[list[str], set[str]]:
    """Close the selection over GROUP_REQUIRES, preserving run order."""
    chosen = set(selected)
    while True:
        grown = set(chosen)
        for key in chosen:
            grown |= GROUP_REQUIRES.get(key, set())
        if grown == chosen:
            break
        chosen = grown
    return [g for g in GROUP_ORDER if g in chosen], chosen - set(selected)


def load_person_links(lite) -> dict[int, tuple]:
    """dg_person_id -> (player_id, match_status, candidate_count).

    The draftguru award rows identify a person, not a row, so resolving
    identity once per person is what stops the same footballer being
    linked on one award and unlinked on the next.
    """
    return {
        r["dg_person_id"]: (r["player_id"], r["match_status"], r["candidate_count"] or 0)
        for r in lite.execute(
            "SELECT dg_person_id, player_id, match_status, candidate_count FROM person_links"
        )
    }


def require_offline_coleman_target(pg, args) -> None:
    """The historical bootstrap must never compete with the canonical V2 publisher."""
    if not args.offline_historical:
        raise RuntimeError("Coleman bootstrap is offline-only: use legacy/offline/coleman.py")
    port_text = os.environ.get("AFLDB_V2_ISOLATED_PORT", "55432")
    if (not re.fullmatch(r"[0-9]{4,5}", port_text)
            or not 1024 <= int(port_text) <= 65535
            or int(port_text) == 5432
            or (port_text != "55432" and os.environ.get("AFLDB_V2_ISOLATED_PG") != "1")):
        raise RuntimeError("Offline Coleman requires a valid isolated launcher port")
    if pg.info.host not in ("127.0.0.1", "localhost", "::1") or pg.info.port != int(port_text):
        raise RuntimeError("Offline Coleman requires the dedicated loopback cluster on the isolated launcher port")
    with pg.cursor() as cur:
        cur.execute("""SELECT current_database(), current_setting('cluster_name'),
            shobj_description(oid, 'pg_database') FROM pg_database WHERE datname=current_database()""")
        name, cluster, marker = cur.fetchone()
        if not name.startswith("afldb_v2_") or not name.endswith("_test") or cluster != "afldb_v2_isolated" or marker != "afldb-v2-isolated-test":
            raise RuntimeError("Offline Coleman requires a marked isolated V2 test database")
        # Same keys as the canonical publisher, but SESSION-scoped: ImportBatch
        # and individual historical groups commit before the Coleman write.
        # Transaction locks here would silently expire at that boundary. The
        # CLI owns this connection and always closes it in its finalizer.
        cur.execute("SELECT pg_advisory_lock(hashtext('derived_award_results:coleman'), year::int) FROM seasons ORDER BY year")
        cur.execute("SELECT count(*) FROM derived_award_results WHERE award_slug='coleman'")
        if cur.fetchone()[0]:
            raise RuntimeError("Coleman bootstrap refused: canonical publications exist; use the V2 publisher")


def main() -> int:
    parser = argparse.ArgumentParser(description="Import AFLDB awards and honours.")
    parser.add_argument("--groups", nargs="*", help="subset of groups to run")
    parser.add_argument("--list-groups", action="store_true")
    parser.add_argument("--dry-run", action="store_true",
                        help="report source counts without writing")
    parser.add_argument("--offline-historical", action="store_true", help="explicit isolated historical Coleman bootstrap only")
    parser.add_argument(
        "--allow-link-loss", action="store_true",
        help="proceed even when a manual player-link decision cannot survive "
             "the reload; every discarded decision is itemised",
    )
    parser.add_argument(
        "--rekey-coleman", action="store_true",
        help="one-time AFLDB-ISSUE-111 transition: re-own the legacy Coleman "
             "winner rows in place, preserving every award_winners.id. Runs a "
             "fail-closed 1:1 preflight and writes nothing unless it reconciles",
    )
    parser.add_argument(
        "--hold-out-unloaded-seasons", action="store_true",
        help="AFLDB-ISSUE-381 D-381-2 (the rebuild's awards stage): leave out "
             "22 Under 22 rows for seasons later than max(matches.season). "
             "Refuses if any such row is already stored",
    )
    parser.add_argument("--quiet", action="store_true")
    args = parser.parse_args()
    if args.hold_out_unloaded_seasons and (args.dry_run or args.rekey_coleman or args.list_groups):
        sys.exit("ERROR: --hold-out-unloaded-seasons reads the loaded seasons from "
                 "the database; it applies only to a writing run")

    if args.rekey_coleman:
        load_env()
        rep = Reporter(verbose=not args.quiet)
        contract = load_coleman_contract()
        dsn = require_env("AFLDB_IMPORT_DATABASE_URL")
        rep.step(f"target        : {safe_dsn(dsn)}")
        pg = connect_pg(dsn)
        try:
            require_offline_coleman_target(pg, args)
            with pg.cursor() as cur:
                cur.execute("SELECT key, id FROM sources")
                sources = dict(cur.fetchall())
            return rekey_coleman(pg, rep, sources, contract)
        finally:
            pg.close()

    if args.list_groups:
        for key in GROUP_ORDER:
            print(f"  {key:<16} {GROUPS[key][0]}")
        return 0

    unknown = set(args.groups or []) - set(GROUPS)
    if unknown:
        sys.exit(f"ERROR: unknown group(s): {', '.join(sorted(unknown))}")

    selected = [g for g in GROUP_ORDER if not args.groups or g in args.groups]
    selected, added = expand_groups(selected)
    if args.hold_out_unloaded_seasons and "under_22" not in selected:
        sys.exit("ERROR: --hold-out-unloaded-seasons applies to the under_22 group, "
                 "which this run does not select")

    load_env()
    rep = Reporter(verbose=not args.quiet)
    needs_legacy = any(key not in LEGACY_FREE_GROUPS for key in selected)
    legacy_path = require_env("AFLDB_LEGACY_SQLITE") if needs_legacy else None

    if legacy_path:
        rep.step(f"legacy source : {legacy_path}")
    rep.step(f"groups        : {', '.join(selected)}")
    if added:
        rep.step(f"                (+{', '.join(sorted(added))} — required by the groups you asked for)")

    lite = connect_legacy(legacy_path) if legacy_path else None

    if args.dry_run:
        rep.step("dry run — source counts only")
        if lite is not None:
            for table in ("awards", "all_australian", "all_australian_history",
                          "rising_star_nominees", "hall_of_fame", "team_selections",
                          "captaincies"):
                rep.result(table, lite.execute(f"SELECT count(*) FROM {table}").fetchone()[0])
            lite.close()
        if "all_australian" in selected:
            aa_rows = load_all_australian()
            aa_definition = award_definition_for(ALL_AUSTRALIAN_SLUG)
            rep.result(
                "All-Australian source",
                len(aa_rows),
                f"({len({row.season for row in aa_rows})} seasons, "
                f"definition {aa_definition.first_season}-"
                f"{aa_definition.last_season})",
            )
        if "under_22" in selected:
            under_22_rows = load_under_22()
            rep.result(
                "22 Under 22 source",
                len(under_22_rows),
                f"({len({row.season for row in under_22_rows})} seasons)",
            )
        if "club_bf" in selected:
            cbf_rows = load_club_best_and_fairest()
            cbf_defs = load_club_best_and_fairest_definitions()
            rep.result(
                "Club best-and-fairest source",
                len(cbf_rows),
                f"({len({row.season for row in cbf_rows})} seasons, "
                f"{len(cbf_defs)} awards)",
            )
        if "rising_star" in selected:
            rs_winners = load_rising_star_winners()
            rs_definition = award_definition_for(RISING_STAR_SLUG)
            rep.result(
                "Rising Star winners source",
                len(rs_winners),
                f"({len({row.season for row in rs_winners})} decided seasons, "
                f"definition {rs_definition.first_season}-"
                f"{rs_definition.last_season})",
            )
        if "named_medals" in selected:
            nm_rows = load_named_medals()
            nm_defs = load_named_medals_definitions()
            rep.result(
                "Named medals source",
                len(nm_rows),
                f"({len({row.season for row in nm_rows})} seasons, "
                f"{len(nm_defs)} awards)",
            )
        if COLEMAN_GROUP in selected:
            contract = load_coleman_contract()
            rep.step(
                f"coleman derivation contract: first_season "
                f"{contract['first_season']}, method_version "
                f"{contract['method_version']}, provenance {contract['source_key']}"
            )
        return 0

    dsn = require_env("AFLDB_IMPORT_DATABASE_URL")
    rep.step(f"target        : {safe_dsn(dsn)}")
    started = time.time()
    pg = connect_pg(dsn)
    lock_link_imports(pg)
    if COLEMAN_GROUP in selected:
        require_offline_coleman_target(pg, args)

    # Declare what this run rebuilds so TRUNCATE ... CASCADE cannot
    # silently empty a table no group here repopulates.
    scope: set[str] = set()
    for key in selected:
        scope.update(GROUPS[key][1])
    set_reload_scope(scope)

    try:
        with pg.cursor() as cur:
            cur.execute("SELECT key, id FROM sources")
            sources = dict(cur.fetchall())
        clubs = ClubResolver(pg)
        person_links = load_person_links(lite) if lite is not None else {}
        preserved_under_22_resolutions: dict[str, tuple[str, int, int]] = {}
        under_22_rows: list[Under22Selection] | None = None
        under_22_prepared: dict[str, Under22Prepared] | None = None
        under_22_source_id = sources.get(UNDER_22_SOURCE_KEY)
        # Validated before the first group writes, for the same reason the
        # Under 22 prerequisites are: a contract that does not parse must not
        # be discovered only after a shared awards family has been rewritten.
        coleman_contract = (
            load_coleman_contract() if COLEMAN_GROUP in selected else None
        )
        if COLEMAN_GROUP in selected:
            require_source(sources, coleman_contract["source_key"])
        if "under_22" in selected:
            # Validate every source/reference prerequisite before a requested
            # shared legacy awards rebuild deletes or rewrites its own rows.
            if under_22_source_id is None:
                raise RuntimeError(
                    f"source {UNDER_22_SOURCE_KEY!r} is missing; "
                    "run database migration 060 first"
                )
            with pg.cursor() as cur:
                cur.execute(
                    """SELECT EXISTS (
                         SELECT 1
                           FROM information_schema.columns
                          WHERE table_schema = 'public'
                            AND table_name = 'award_winners'
                            AND column_name = 'sort_order'
                       )"""
                )
                has_sort_order = cur.fetchone()[0]
            if not has_sort_order:
                raise RuntimeError(
                    "award_winners.sort_order is missing; run database migration 061 first"
                )
            under_22_rows = load_under_22()
            if args.hold_out_unloaded_seasons:
                under_22_rows, held_out, last_loaded = hold_out_unloaded_under_22(
                    pg, under_22_rows, under_22_source_id
                )
                held_seasons = sorted({row.season for row in held_out})
                rep.step(
                    f"22 Under 22 hold-out: last loaded season {last_loaded}; "
                    f"{len(held_out)} row(s) held out"
                    + (f" (seasons {', '.join(map(str, held_seasons))})" if held_seasons else "")
                )

            # Capture deliberate human links before any shared-family rebuild.
            # The legacy awards loader now preserves Under 22 rows and IDs, and
            # this preflight also prevents a changed raw name from silently
            # inheriting an earlier manual resolution.
            with pg.cursor() as cur:
                cur.execute(
                    """SELECT w.source_record_id, w.player_name_raw,
                              w.player_id, w.candidate_count
                         FROM award_winners w
                         JOIN awards a ON a.id = w.award_id
                        WHERE a.slug = %s
                          AND w.source_id = %s
                          AND w.link_status_value = 'resolved'
                          AND w.player_id IS NOT NULL""",
                    (UNDER_22_SLUG, under_22_source_id),
                )
                preserved_under_22_resolutions = {
                    row[0]: (row[1], row[2], row[3]) for row in cur.fetchall()
                }
            confirmed_under_22_unlinked = load_confirmed_under_22_unlinked(
                pg, under_22_source_id
            )
            under_22_prepared = prepare_under_22(
                pg, under_22_rows, clubs, preserved_under_22_resolutions,
                confirmed_under_22_unlinked,
            )

        for key in selected:
            rep.step(f"{key} — {GROUPS[key][0]}")
            batch_source = BATCH_SOURCE_KEYS.get(key, "sports_data_lab")
            with import_batch(pg, batch_source, "import_awards.py", key) as batch:
                for table in LINK_TABLES_BEFORE_DEFINITION.get(key, ()):
                    lock_link_targets(pg, table)
                if key == "awards":
                    import_awards(pg, lite, rep, batch, clubs, sources, person_links,
                                  allow_link_loss=args.allow_link_loss)
                elif key == "all_australian":
                    import_all_australian(pg, rep, batch, clubs, sources,
                                          allow_link_loss=args.allow_link_loss)
                elif key == "under_22":
                    import_under_22(
                        pg, rep, batch, clubs, sources,
                        source_rows=under_22_rows,
                        prepared_rows=under_22_prepared,
                        allow_link_loss=args.allow_link_loss,
                    )
                elif key == COLEMAN_GROUP:
                    import_coleman(pg, rep, batch, sources,
                                   allow_link_loss=args.allow_link_loss,
                                   contract=coleman_contract)
                elif key == "rising_star":
                    import_rising_star(pg, rep, batch, clubs, sources,
                                       allow_link_loss=args.allow_link_loss)
                elif key == "club_bf":
                    import_club_best_and_fairest(pg, rep, batch, clubs, sources,
                                                 allow_link_loss=args.allow_link_loss)
                elif key == "named_medals":
                    import_named_medals(pg, rep, batch, clubs, sources,
                                        allow_link_loss=args.allow_link_loss)
                elif key == "hall_of_fame":
                    import_hall_of_fame(pg, rep, batch, sources,
                                        allow_link_loss=args.allow_link_loss)
                elif key == "honour_teams":
                    import_honour_teams(pg, rep, batch, sources,
                                        allow_link_loss=args.allow_link_loss)
                elif key == "captaincies":
                    import_captaincies(pg, rep, batch, clubs, sources,
                                       allow_link_loss=args.allow_link_loss)

        if clubs.unresolved:
            # Expected: the pre-1979 All-Australian teams and the Hall of
            # Fame are full of state-league clubs that have no AFLDB row.
            top = sorted(clubs.unresolved.items(), key=lambda kv: -kv[1])[:10]
            rep.warn(
                f"{len(clubs.unresolved)} club names had no AFLDB club "
                f"(kept as club_name_raw): "
                + ", ".join(f"{name} x{count}" for name, count in top)
            )
    except (LinkDecisionLoss, ReloadOwnershipCollision) as loss:
        # import_batch has already rolled the group's transaction back, so its
        # targets are untouched.
        rep.warn(str(loss))
        return 1
    finally:
        pg.close()
        if lite is not None:
            lite.close()

    rep.step(f"done in {time.time() - started:.0f} s")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
