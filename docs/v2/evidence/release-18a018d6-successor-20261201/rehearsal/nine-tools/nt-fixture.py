#!/usr/bin/env python3
"""nt-fixture.py REPO CORE_TAR WORKDIR (ISSUE-351, 30 Dec 2026): fills the disposable rehearsal database with SYNTHETIC rows of the shape each of the nine
production write tools requires. Connection from the PG* environment (the schema owner of the isolated cluster); it refuses anything but
afldb_v2_wg_test on 127.0.0.1:559xx. Names, scores, statistics and links are invented. What is NOT invented is what the tools pin by content: the tracked
reference files, the tracked evidence and bridge files, and the hash-pinned public coach source (match keys and coach strings). No database dump is read.
"""
import json, os, sys, tempfile
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

REPO, TAR, WORK = Path(sys.argv[1]).resolve(), Path(sys.argv[2]), Path(sys.argv[3])
if os.environ.get("PGHOST") != "127.0.0.1" or not (55900 <= int(os.environ.get("PGPORT", "0")) <= 55999) or os.environ.get("PGDATABASE") != "afldb_v2_wg_test":
    sys.exit("refused: not the rehearsal database")
for d in ("tools/migration", "tools/v2", "tools/rebuild/draftguru"):
    sys.path.insert(0, str(REPO / d))
os.chdir(REPO)
import psycopg  # noqa: E402
import add_match_coaches_2026 as i333  # noqa: E402
import bridge_import_gate as gate  # noqa: E402
import family_siblings as fam  # noqa: E402
import o2_converged_findings as o2  # noqa: E402

js = lambda p: json.loads((REPO / p).read_text(encoding="utf-8"))
events = js("docs/v2/evidence/gap-029-match-event-correction-2026-11-01-r2.json")["entries"]
caps = js("docs/v2/evidence/gap-029-captaincy-additions-2026-11-03.json")["entries"]
rookies = js("docs/v2/evidence/gap-029-rookie-selections-2026-11-03.json")["entries"]
parent = js(gate.V3_PARENT_REL)
ledger = js("data/reference/draftguru-link-decisions.json")["decisions"]
siblings = fam.read_artefact(fam.DEFAULT_ARTEFACT)

i333.stage_core(TAR, WORK / "core-fixture")
src = i333.read_source(WORK / "core-fixture")

conn = psycopg.connect("", autocommit=False)
cur = conn.cursor()
cur.execute("SET TimeZone = 'UTC'")
cur.execute("SET CONSTRAINTS ALL DEFERRED")
cur.execute("SELECT count(*) FROM matches")
if cur.fetchone()[0]:
    sys.exit("refused: the database already holds matches")
cur.execute("SELECT key, id FROM sources")
S = dict(cur.fetchall())
cur.execute("SELECT legacy_club_hist, id, name FROM clubs")
hist_id, name_id = {}, {}
for h, i, n in cur.fetchall():
    hist_id[h], name_id[n] = i, i

def copy(table, cols, rows):
    with cur.copy(f"COPY {table} ({', '.join(cols)}) FROM STDIN") as cp:
        for r in rows:
            cp.write_row(r)

# ---- players: one per AFL Tables profile any tool resolves; the reviewed ids are fixed, the rest are allotted
fixed = {e["afltablesProfile"]: e["expectedPlayerId"] for e in rookies}
fixed.update({"players/J/Jeremy_McGovern.html": 6937, "players/M/Mitch_McGovern.html": 9714})
profiles = {e["afltablesProfile"] for e in caps} | set(fixed) | {b["afltables_external_id"] for b in parent["bridges"]}
profiles |= {r[f"person_{s}_profile"] for r in siblings for s in "ab" if r[f"person_{s}_profile"]}
profiles |= {d["target"]["external_id"] for d in ledger if d["target"] and d["target"]["source"] == "afltables"}
pid, nxt = dict(fixed), 20000
for p in sorted(profiles):
    if p not in pid:
        pid[p] = nxt
        nxt += 1
people = [(i, f"Synthetic Player {i}", f"Player {i}, Synthetic", f"synthetic player {i}", f"synthetic-player-{i}") for i in sorted(pid.values())]
seeded = {}
for d in ledger:                                  # a decision that names the person's own DraftGuru identity: the player already exists
    if d["target"] and d["target"]["source"] == "draftguru":
        seeded[d["player_url"]] = nxt
        people.append((nxt, f"Synthetic Player {nxt}", f"Player {nxt}, Synthetic", f"synthetic player {nxt}", f"synthetic-player-{nxt}"))
        nxt += 1
copy("players", ("id", "display_name", "sort_name", "search_name", "slug"), people)
copy("external_identities", ("source_id", "external_id", "player_id", "status", "match_method"),
     [(S["afltables"], p, i, "unique", "afltables_profile_url") for p, i in sorted(pid.items())])
# the acting account. migration 105 refuses it by its address as a test account, and it is left like that; the two values are no hash and no secret, so nobody can sign in with them
cur.execute("INSERT INTO auth_users (id, email, role, password_hash, totp_secret) OVERRIDING SYSTEM VALUE VALUES (1, 'synthetic@example.invalid', 'super_admin', 'synthetic-not-a-hash', 'synthetic-not-a-secret')")

# ---- matches: every match key of the pinned coach source; scores invented, except that the 64 labelled matches carry their evidence
cur.execute("SELECT enumlabel FROM pg_enum WHERE enumtypid = 'round_type'::regtype AND enumlabel <> 'home_and_away' ORDER BY enumsortorder LIMIT 1")
final_type = cur.fetchone()[0]
by_key = {}
for (mk, season, _h) in src["assignments"]:
    by_key[mk] = season
want = {}
for e in events:
    x = e["expect"]
    want["|".join([str(x["season"]), x["roundCode"], x["matchDate"], x["homeClub"], x["awayClub"]])] = e
missing = [k for k in want if k not in by_key]
print(f"event matches found in the source: {len(want) - len(missing)} of {len(want)}; added: {len(missing)}")
mid, n, rows = {}, 100000, []
for mk in sorted(set(by_key) | set(want)):
    season, rnd, date, home, away = mk.split("|")
    e = want.get(mk)
    hs, aw, venue = (e["expect"]["homeScore"], e["expect"]["awayScore"], e["expect"]["venueRaw"]) if e else (101, 90, "Synthetic Oval")
    i = e["matchId"] if e else n
    n += 0 if e else 1
    mid[mk] = i
    ha = rnd.isdigit()
    res = "draw" if hs == aw else "home_win" if hs > aw else "away_win"
    rows.append((i, mk, int(season), rnd, int(rnd) if ha else None, "home_and_away" if ha else final_type, not ha, date, venue, name_id[home], name_id[away], hs, aw, res,
                 None if hs == aw else name_id[home] if hs > aw else name_id[away], abs(hs - aw), "not_recorded", S["afltables"], mk))
cur.execute("SELECT enumlabel FROM pg_enum WHERE enumtypid = 'coverage_status'::regtype AND enumlabel <> 'complete' ORDER BY enumsortorder LIMIT 1")
cov = cur.fetchone()[0]
copy("matches", ("id", "match_key", "season", "round_code", "round_number", "round_type", "is_final", "match_date", "venue_raw", "home_club_id", "away_club_id", "home_score",
                 "away_score", "result", "winner_club_id", "margin", "attendance_status", "source_id", "source_record_id"), [(*r[:16], cov, *r[17:]) for r in rows])

# ---- coaches and every assignment before 2026
paths = sorted(set(src["assignments"].values()))
cid = {p: i for i, p in enumerate(paths, start=1)}
copy("coaches", ("id", "afltables_coach_path", "name_key", "display_name", "source_id", "source_record_id"),
     [(i, p, f"synthetic coach {i}", f"Synthetic Coach {i}", S["afltables"], p) for p, i in cid.items()])
copy("match_coaches", ("match_id", "club_id", "coach_id", "source_id", "source_record_id"),
     [(mid[mk], hist_id[h], cid[p], S["afltables"], f"{mk}@{h}") for (mk, season, h), p in sorted(src["assignments"].items()) if season != i333.SEASON])

# ---- the DraftGuru population the bridge child partitions: every person of the tracked parent, unlinked
urls = [b["player_url"] for b in parent["bridges"]] + [w["player_url"] for w in parent["withheld"]]
if len(set(urls)) != gate.EXPECTED_POPULATION["persons"]:
    sys.exit(f"the parent names {len(set(urls))} persons")
urls = sorted(set(urls))
dec = {d["player_url"]: d for d in ledger}
def link(u):
    if u in seeded:
        return (seeded[u], "resolved", gate.imp.LEDGER_MATCH_METHOD, "explicit human decision: linked")
    d = dec.get(u)
    if d and d["target"]:
        return (pid[d["target"]["external_id"]], "resolved", gate.imp.LEDGER_MATCH_METHOD, "explicit human decision: linked")
    if d:
        return (None, gate.imp.UNLINKED_DEFAULT, gate.imp.LEDGER_MATCH_METHOD, "explicit human decision: confirmed_unlinked")
    return (None, "unmatched", None, None)
copy("draft_persons", ("id", "source_id", "dg_person_id", "player_url", "display_name_raw", "name_key", "player_id", "link_status", "match_method", "confidence_notes"),
     [(i, S["draftguru"], i, u, f"Synthetic Person {i}", f"syntheticperson{i}", *link(u)) for i, u in enumerate(urls, start=1)])
copy("external_identities", ("source_id", "external_id", "external_url", "player_id", "status", "match_method", "notes"),
     [(S["draftguru"], u, u, link(u)[0], link(u)[1], link(u)[2], "stage_a_snapshot=synthetic-nine-tools") for u in urls])
picks, k = [], 0
extra = gate.EXPECTED_POPULATION["picks"] - len(urls)
clubs = sorted(name_id.items())
for i, u in enumerate(urls, start=1):
    for y in ([1990, 1991] if i <= extra else [1990]):
        k += 1
        picks.append((k, y, "National", "national", k, f"Synthetic Person {i}", *[link(u)[j] for j in (0, 1, 2, 3)], clubs[k % len(clubs)][1], S["draftguru"], f"synthetic#{k}", i, i, u))
copy("draft_picks", ("id", "draft_year", "draft_type", "draft_kind", "pick_number", "player_name_raw", "player_id", "link_status_value", "match_method", "confidence_notes",
                     "club_id", "source_id", "source_record_id", "draft_person_id", "dg_person_id", "player_url"), picks)

# ---- O2: 36 converged findings, 53 flagged fields, the canonical rows and the staged projections they name
cur.execute("INSERT INTO import_batches (source_id, tool, target_table, status, completed_at) VALUES (%s, 'synthetic-fixture', 'synthetic', 'completed', now()) RETURNING id", (S["afl_api"],))
batch = cur.fetchone()[0]
t0 = datetime(2026, 9, 28, tzinfo=timezone.utc)
cur.execute("INSERT INTO staging.source_payloads (source_id, family, payload_hash, hash_recipe, raw_payload) VALUES (%s, 'player_match_stats', repeat('0', 64), 'synthetic', '{}')", (S["afl_api"],))
m26 = sorted(mk for mk, s in by_key.items() if s == 2026)
players = sorted(pid.values())
for q, issue in enumerate(o2.IDS):
    mk = m26[q]
    club, player, fields = name_id[mk.split("|")[3]], players[q], ["kicks", "marks"] if q < 17 else ["kicks"]
    ext = f"SYN_M{q}|SYN_T{q}|SYN_P{q}"
    cur.execute("INSERT INTO player_match_stats (id, player_id, match_id, club_id, kicks, marks, source_id) OVERRIDING SYSTEM VALUE VALUES (%s, %s, %s, %s, 10, 5, %s)", (1000 + q, player, mid[mk], club, S["afltables"]))
    cur.execute("INSERT INTO staging.source_record_versions (source_id, family, external_record_id, version_seq, payload_hash, observed_from, opened_by_batch_id) "
                "VALUES (%s, 'player_match_stats', %s, 1, repeat('0', 64), %s, %s)", (S["afl_api"], ext, t0, batch))
    cur.execute("INSERT INTO staging.source_records (source_id, family, external_record_id, scope_key, current_version_seq, current_payload_hash, first_seen_at, last_seen_at, last_batch_id) "
                "VALUES (%s, 'player_match_stats', %s, 'synthetic', 1, repeat('0', 64), %s, %s, %s)", (S["afl_api"], ext, t0, t0, batch))
    cur.execute("INSERT INTO staging.afl_api_player_match (source_id, family, external_record_id, version_seq, provider_match_id, provider_team_id, provider_player_id, season, match_key, "
                "player_id, club_id, kicks, marks, projected_by_batch_id) VALUES (%s, 'player_match_stats', %s, 1, %s, %s, %s, 2026, %s, %s, %s, 10, 5, %s)",
                (S["afl_api"], ext, *ext.split("|"), mk, player, club, batch))
    cur.execute("INSERT INTO data_issues (id, entity_type, entity_id, issue_type, description, details, issue_key) OVERRIDING SYSTEM VALUE VALUES (%s, 'player_match_stats', %s, %s, 'synthetic', %s, %s)",
                (issue, 1000 + q, o2.ISSUE_TYPE, json.dumps({"owner": o2.OWNER, "refusal": o2.REFUSAL, "source_key": "afl_api", "target_table": "player_match_stats",
                 "family": "player_match_stats", "external_record_id": ext, "source_version_seq": 1, "fields": fields}), f"synthetic:{issue}"))

# ---- ISSUE-350: the tracked reference data already opens 2027; put the database back to the state before the opening
cur.execute("UPDATE clubs SET last_season = 2026 WHERE last_season = 2027")
cur.execute("UPDATE club_organizations SET last_season = 2026 WHERE last_season = 2027")
cur.execute("DELETE FROM seasons WHERE year = 2027")
cur.execute("""INSERT INTO club_seasons (season, club_id, played, wins, draws, losses, points_for, points_against)
  SELECT 2026, id, 0, 0, 0, 0, 0, 0 FROM clubs WHERE is_current_afl_club""")   # afldb_season_list_clubs(2026) needs them once 2027 exists

for t in ("players", "matches", "coaches", "draft_persons", "draft_picks", "player_match_stats", "data_issues", "auth_users", "external_identities"):
    cur.execute("SELECT setval(pg_get_serial_sequence(%s, 'id'), (SELECT max(id) FROM " + t + "))", (t,))
conn.commit()
for t in ("players", "matches", "coaches", "match_coaches", "draft_persons", "draft_picks", "data_issues", "seasons"):
    cur.execute(f"SELECT count(*) FROM {t}")
    print(f"  {t} {cur.fetchone()[0]}")
