# ISSUE-348 production load, 7 Dec 2026: COMMITTED, `digest post` MATCHES, post-load compare PASS; pages verified; CLOSED

**Closure (7 Dec 2026, about 21:15 AEDT).** The beta-authenticated page check passed for all three seasons (section "Page check"
below), the owner's disposal decision is RETAIN (section "Retained"), and the ledger's resolution conditions ("loaded with origin
paths reviewed"; "the load is applied and `digest post` matches") are met. ISSUE-348 is resolved.

**Authority.** Owner approval of 7 Dec 2026 (in chat, verbatim in the session): the reload of `annual-html-20261122` on
`afldb-prod` / `afldb_prod` (write role `afldb_import`), attended evening window **Mon 7 Dec 2026 20:00–22:30 AEDT**, `load` to start
by 21:45; runner `2a702f55…eb61` from a `git archive` of `f4e6c909` (tar `ab780939…`); expected effect digest `ff8ef1b8…6452`; the
digests of `LOAD-WINDOW-PROPOSAL.md` §1; groups (a)–(k) as rehearsed; staging writes under `/home/arm/ops/i348`; a fresh
`backup.sh --dir <new> --keep 1000` backup copied off-host to streamanator and verified before `load`. The ISSUE-379 S4 repair
was **not** included.

## Before the window (read-only, owner-authorised)

`raw/i348-probe-20261207.out` (script `scripts/i348-probe-20261207.sh`): one SSH session at 2026-12-07 08:18:22Z (19:18 AEDT), as
`arm`; SQL as `afldb_backup` in READ ONLY transactions. The sealed `draftguru-surface-digest.sql` returned exactly `expected-pre.txt`;
no `draft_picks` row with `draft_year` 2026; python 3.12.3 / psycopg 3.3.4; no writer unit active; `/home/arm/ops/i348` absent.
A trailing context query failed on a column name (`draft_picks` has no `created_at`) after the digest; the digest covers those tables.

## The sitting (all times AEDT, 7 Dec 2026)

| Step | Time | Result | Raw |
|---|---|---|---|
| A1 pre-check, staging dirs | 20:00:42 | window OK; afldb writer units all inactive; 0 running import batches (newest 118, completed); `/home/arm/ops/i348/{in,seal,upload}` created 0700 | `raw/a1.out` |
| Upload (one `scp`) | 20:01 | transfer tar, `f4e6c909` archive, seal bundle (`git archive HEAD` of `sealed/*` + `i348-postload-check.sh`, tar `c6a3c280…`) | — |
| A3 arrival checks | 20:02:25 | 3 upload hashes OK; 7 seal files + post-load checker equal their pins; 5 `TOOLS` pins OK in `cand/` | `raw/a3.out` |
| A3 fresh backup | 20:02:30 | `backup.sh --dir /home/arm/backups/afldb-i348-preload-20261207T090230Z --keep 1000` rc 0, 29M in 10 s, "archive readable, 1651 objects"; `afldb_prod-20261207-200230.dump` sha256 `8d933520fb49d977795b1cb026d515e919b6b35a56cb95d54d59fe661c2ae5b0` (sidecar beside it) | `raw/a3.out` |
| Off-host copy | 20:02–20:03 | streamanator `/mnt/ssd/afldb-i348-preload-20261207T090230Z/` (0700, files 0600): `sha256sum -c` OK; `pg_restore --list` rc 0, `dbname: afldb_prod`, created 20:02:30 AEDT, 1,655 TOC entries. Workstation staging copy deleted | — |
| `verify` | 20:03:14 | `VERIFY OK` (offline `--validate-only`: 6,845 picks, 5,088 persons) | `raw/b.out` |
| `digest pre` | 20:03:19 | `DIGEST pre MATCHES` | `raw/digest-pre.txt` |
| `snap pre` | 20:03:20 | `SNAP pre OK` (picks 6,845, persons 5,088, idents 5,057, non-DG 8, batches 111) | `raw/b.out` |
| Final gate | 20:03:21 | window OK (< 21:45); writers inactive; 0 running batches | `raw/b.out` |
| **`load`** | 20:03:21–20:03:55 | **import rc 0**; guard: 0 deletions, 35 audited pick rewrites, 35 audited person rewrites, 191 `original_club_raw` changes (174 INSERT_SCHOOL, 11 INSERT_CLUB, 3 RENAME_EXPAND, 3 REPLACE_CLUB); **effect digest `ff8ef1b8ef900d9ab5b17c89b2f0f85d5b3091e9493456a45b2a5f67cf766452`**; guard report byte-equal to the sealed one (`91d1da0e…`); import batch **119** (read 6,845 / inserted 0 / updated 11,933 / rejected 0) | `raw/load.log`, `raw/guard-load.json` |
| **`digest post`** | 20:03:55 | **`DIGEST post MATCHES`** (`raw/digest-post.txt` = `expected-post.txt`, `454b67e5…`) | `raw/digest-post.txt` |
| `snap post`, `compare` | 20:03:56–59 | **`POSTLOAD RESULT PASS`**: 146 PASS, 0 FAIL (groups (a)–(k), the three rulings 5961/6784/6626 byte-equal, link state unchanged, +31 unmatched identities, `import_batches` +1 completed, `player_link_resolutions` unchanged) | `raw/compare.out` |
| Public pages | 20:05 | `/draft/2020`, `/draft/2024`, `/draft/2025` on `beta.afldb.com`: anonymous 307 to `/beta` (beta gate); `afldb.com` 404. rendering not verified at 20:05; **verified at 21:12 in a beta-authenticated session** (section "Page check") | — |

Production SSH: five connections across about 20:00–20:05 (A1, upload, A3, backup download, B), plus one evidence `scp` afterwards.
None was retried.

## Page check (beta-authenticated, 7 Dec 2026, 21:12 AEDT)

The owner signed in to the beta in the Playwright MCP browser; the agent then opened each page in that session and read the rendered
table from the DOM. Each checked value is the post-load `after` value of an `origin_changes` entry in the sealed guard report
(`raw/guard-load.json`, byte-equal to the sealed report), i.e. a pick the load changed. No page showed a pre-load value, so no cache
revalidation or recheck was needed.

| Page (final URL) | Season and table | Checked pick (guard id, change) | Rendered "Drafted from" | Result |
|---|---|---|---|---|
| `https://beta.afldb.com/draft/2020` | h1 "2020 AFL Draft & Trade Period"; draft table rendered (National view, 51 rows on page 1) | 5961 Finlay Macrae, National pick 19, Collingwood (REPLACE_CLUB, owner ruling; before "Surrey Park/…") | "Kew Rovers/Xavier College/Oakleigh U18" | PASS |
| `https://beta.afldb.com/draft/2024` → `?view=rookie` (Rookie tab) | h1 "2024 AFL Draft & Trade Period"; 160 selections in 8 categories; Rookie Draft 11 rows | 6626 Blake Leidler, Rookie pick 14, Sydney (REPLACE_CLUB, owner ruling; before "Collegians/…") | "Surrey Park/Wesley College/Oakleigh U18" | PASS |
| `https://beta.afldb.com/draft/2025` | h1 "2025 AFL Draft & Trade Period"; draft table rendered (51 rows on page 1) | 6704 Willem Duursma, National pick 1, West Coast (INSERT_SCHOOL; before "Foster/Gippsland U18") | "Foster/Foster SC/Gippsland U18" | PASS |

Also seen with their post-load values: 2020 Reef McInnes (5965), 2024 National Ben Camporeale (6590, "Brighton Districts & Old
Scholars/…"), 2025 Zeke Uwland (6705), Daniel Annable (6709), Sam Grlj (6711). Full-page screenshots (not committed; no account
data on them; the cookie banner overlaps the Leidler row in the 2024 capture, so the DOM read is the primary evidence for that row):
`D:\tmp\afldb-i348-closeout-20261207\ui\` — `i348-draft-2020.png` `38680da6…`, `i348-draft-2024-rookie.png` `dbb4602f…`,
`i348-draft-2025.png` `0bf19364…`.

## Retained (owner disposal decision: RETAIN, 7 Dec 2026)

The owner's decision: "My disposal decision is RETAIN. Keep /home/arm/ops/i348 on production, including its snapshots and load.done
marker, the pre-load backup in /home/arm/backups/afldb-i348-preload-20261207T090230Z/, and its copy on streamanator. Revisit
retention after S4 verification."

- Production: `/home/arm/ops/i348/` (staging, `cand/`, `stage/`, `postcheck/pre|post` row snapshots: public draft data, 0700; the
  checker's header suggests deleting them when the sitting closes, superseded by the owner's RETAIN), `load.done` (blocks any
  re-run), and the pre-load backup `/home/arm/backups/afldb-i348-preload-20261207T090230Z/`.
- streamanator: the off-host copy `/mnt/ssd/afldb-i348-preload-20261207T090230Z/`.
- **Revisit:** after the ISSUE-379 S4 production repair is verified.

**What the backup evidence shows, exactly:** the off-host copy's sha256 matched the production sidecar (`sha256sum -c` OK) and
`pg_restore --list` on the copy exited 0 (`dbname: afldb_prod`, 1,655 TOC entries). A full restore of this dump was **not**
demonstrated.

## Recovery

Recovery is the owner's decision to restore `afldb_prod-20261207-200230.dump`, which would discard every write since 20:02:30 AEDT. No
recovery is indicated: every check passed. The dump's archive listing is verified; its restore is not (above).

## Not done here

The ISSUE-379 S4 repair (separate approval). Its read-only production plan ran after this load at 20:38 AEDT and matched
`f3f120ef…` ([record](../issue379-s4-plan-20261207/README.md)). The next scheduled `afldb-backup` (02:23 AEDT) and its off-host pull
will be the first scheduled copies of the post-load state.
