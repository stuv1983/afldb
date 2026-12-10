<!-- DOC | Execution plan draft for AFLDB-ISSUE-388 phase P3 season club venue coach pages -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
# AFLDB-ISSUE-388 P3 execution plan (DRAFT, orchestrator, 11 Dec 2026)

**State: DRAFT. Not launched and not reviewed.** The P3 launch review (`afldb-reviewer`) comes before any P3 change. No P3 code
exists. Contract: `issues/open/AFLDB-ISSUE-388.md` (section 4 row P3; sections 3.4-3.10, 5.1-5.6 and 5.8; 6a-4 finding V-3; 7g),
plus the P2 execution plan `PLAN-issue388-p2-execution.md`. Sections 1, 3, 4 and 12 of that plan apply **unchanged unless this
file says otherwise**. They cover the early-return page branch (I-1), the resolver call (I-2), no new request reads (I-3), equal
metadata and one Classic `h1` (I-4), club by slug (I-5), one-markup phone patterns in scroll regions (I-6), `StatValue` with
Brownlow text verbatim (I-7), `LineageStrip` (I-8), the parity harness, the prop contract and the host kit. Branch
`claude/issue-388-p3`, from `origin/main` once P2's records PR has merged. Tier T3.

## 0. Scope

- **Routes (section 4 P3):** `/seasons`, `/seasons/[year]`, `/clubs`, `/clubs/[slug]` (Club Archive club and era hub),
  `/clubs/compare`, `/venues`, `/venues/[slug]`, `/coaches`, `/coaches/[slug]`, `/coaches/compare`. Each gets Footy Record (FR),
  Stats Desk (SD) and Club Archive (CA) presentations.
- **Carried finding V-3** (6a-4, INFO): CA `season__390x844__*` round accordions ("Ladder after Round N", "Round N") render as
  large serif headings that dominate the 390 view. P3 gives `/seasons/[year]` a CA body whose round headings sit in the design's
  heading scale, with a 390 capture as proof (E9 below).
- **P2 items to revisit here:**
  - The shared footer sentence ("shown as “—”", `src/lib/site-content.ts:740`) disagrees with the designs' `n/r` glyph (closure
    F-001; P2 EYEBALL). It belongs to Classic, so P3 changes it only through a design-shell override, if the review agrees. The
    Classic text stays as it is.
  - P2-F3: the design stylesheets are over the 500-line soft ceiling. P3 adds per-route styles, so S1 decides whether a shell
    change splits each design file into one stylesheet per page group (the scope tests read by name).
- **Out of scope:** P4-P6 routes, including `/venues/[slug]/matches` (P5); `src/search/**`; SQL; migrations; middleware; auth;
  readiness flips (every design stays not ready); production; the D-R1b CAND6 re-pin, ISSUE-332 G0b, ISSUE-351.

## 1. Points for the launch review (new in P3)

| ID | Point | Proposed reading |
|---|---|---|
| P3-I-1 | `/seasons/[year]` (827 lines, `revalidate = 3600`) and `/clubs/[slug]` (691 lines, `revalidate = 86400`) are the 5.4 ISR witness routes (`/seasons/1964`, `/clubs/fitzroy`) and the `site-design-check` defaults (`--season 1964 --club fitzroy`) | Converting them turns both checks into page-body checks: the design witness then appears in the body, not only the frame. The isr-proof and `site-design-check` expectations must still hold for Classic: no witness on an anonymous answer, HIT on every worker. Re-prove 5.4 items 1-5 with Stats Desk on these two routes in E8 |
| P3-I-2 | `ReorderableSections` (client) on `/seasons/[year]` and `/clubs/[slug]` | As in P2 (R6-388-10), the design bodies do not offer reader reordering. Declare this; Classic keeps it |
| P3-I-3 | `/coaches/[slug]` is `force-dynamic` with `generateStaticParams` and reads `searchParams` (opponent selector) | I-3 applies: the design gets the already-parsed opponent state as props, with no new read. Its route-table row must stay identical (E7 item 1) |
| P3-I-4 | `/clubs/compare` and `/coaches/compare` render client views (`ClubComparisonView`, `CoachComparisonView`) and a busy state from `./state` | Proposed: the design branch wraps the same client view in the design's page frame and section heading only. It does not fork the client component, and the comparison logic and URL state stay shared. The review rules whether that meets "presentation" for these two routes |
| P3-I-5 | Section 4 P3 criterion "Lineage shown; historical names by club id" | `/clubs/[slug]` shows the club's lineage with `LineageStrip`, built from the P2 helper `src/lib/club-lineage.ts` and the cached `listClubs()` map (no SQL). Season and match rows keep the club name as it was that season. Fixtures cover the P2 cases: Bears and Lions, Fitzroy, Footscray and Western Bulldogs, Kangaroos, South Melbourne and Sydney |
| P3-I-6 | CA "club and era hub" (SPEC.md section 4: entry through a club and its eras) | CA `/clubs/[slug]` is organised by era (identity ranges from the lineage helper), each era listing its seasons and records from data the page already loads. No new query; an era with no loaded data shows only its name and years |
| P3-I-7 | No reference boards for any P3 route (`reference/boards/` holds home, profile and draft only) | Every P3 frame is no-reference: "composed from the design's primitives; owner eyeball at phase exit". Contact sheets as in the P2 EYEBALL, made with the consent banner declined from the start (P2 lesson) |
| P3-I-8 | Brownlow and award text on season and club pages | Verbatim as Classic (`formatBrownlow`, award status text), never `StatValue` (R6-388-04 carried) |
| P3-I-9 | Wide tables (season ladder, club records, venue records, coach career) | Ruling I-6: a focusable named scroll region, never page-level sideways scroll. FR desktop tables are sized so the numeric columns fit at 1440, the P2-F11 lesson: `min-width: 0` plus a wrapping text column under `(min-width: 1000px)`, with a CSS test |

## 2. Files (expected; S1 confirms)

| Unit | Files touched or added |
|---|---|
| Ten `page.tsx` files | I-1 branch only (imports, the resolver call, the conditional return); Classic JSX and every data, metadata and static-params export byte-identical (static test) |
| Presentations | `src/components/site-design/<design>/pages/{SeasonsIndex,SeasonYear,ClubsIndex,ClubHub,ClubCompare,VenuesIndex,Venue,CoachesIndex,Coach,CoachCompare}.tsx` |
| Prop types | `src/components/site-design/pages/types.ts` (one type per route from the row types the page already imports) |
| Primitives | Reuse `StatValue`, `ClubIdentity` (slug form), `RoundLabel` (rounds on season pages where Classic uses it), `LineageStrip`, `PinnedColumnTable`, `StatGroupSwitcher`, `SeasonCards`; new primitives only if S1 shows the need |
| CSS | `src/styles/designs/<design>.css`, or split per P2-F3 if S1 decides so |
| Manifest | `src/lib/site-design-coverage.ts`: the ten routes for all three designs; readiness unchanged |
| Tests | `tests/site-design.test.ts` (page-diff static check, manifest, scope grammar), `tests/site-design-parity.test.ts` (parity per converted route: not-recorded cells, zero cells, Brownlow text), `tests/format.test.ts` (any new primitive), the capture spec's P3 passes |
| Host kit | `issues/open/AFLDB-ISSUE-388-evidence/p3/tools/`, copied from `p2/tools/` and adapted. Keep the P2 fixes: `run.sh` shred, `dev-deploy-host.sh` fresh-workspace check, `isr-proof.cjs` loopback guard, `search-log-cleanup.cjs` |

## 3. Instances (recorded in S4 before captures, read-only `afldb_dev`; slugs below are candidates until S4 confirms them)

- `/seasons/1964` (ISR witness) and one pre-recording-era season with not-recorded cells.
- `/clubs/fitzroy` (merged identity), `/clubs/brisbane-lions` (two predecessors), `/clubs/sydney` (relocation) and
  `/clubs/western-bulldogs` (rename).
- One venue with a long history and one with a short history.
- One coach with several clubs and one cold coach slug.
- `/clubs/compare` with two clubs; `/coaches/compare` with two coaches.

## 4. Visual evidence declaration (5.3)

- **Viewports:** 1440x900, 834x1112, 390x844.
- **Schemes:** stored light and stored dark.
- **Consent:** declined from the start, so no banner covers content. Run one consent-unanswered pass for the banner check only.
- **States:** CA season accordions at 390 (V-3); each wide table at 390 after a horizontal scroll; the coach opponent selector;
  compare with one and two subjects; the empty state of each filterable index.
- **Reference board:** none for any frame (P3-I-7).
- **Output:** `reports/ui-evidence/2026-12-<dd>-issue388-p3*/`, hashes in `p3/SHA256SUMS`. Closure runs the visual
  checklist; the owner eyeballs the contact sheets.

## 5. Steps

| Step | Owner | Scope | Acceptance |
|---|---|---|---|
| S0 | `afldb-reviewer` | Launch review of this plan | No CRIT/HIGH; dispositions in issue plan 7h |
| S1 | worker A | Prop types, manifest, the ten branches (stubs with the Classic `h1`), parity harness per route, the P2-F3 decision | focused vitest, typecheck, lint gate |
| S2 | workers B (FR), C (SD), D (CA), parallel on disjoint files | Each design's ten presentations and CSS (light and dark); CA V-3 | focused vitest, parity green per design, CSS scope test |
| S3 | worker E | Capture spec P3 passes; host kit `p3/tools/` | spec lists the new tests |
| S4a | orchestrator | DEV host loopback builds: base, cand, fr, sd, ca; E1, E3-E7, E9 | evidence `p3/` |
| S4b | orchestrator | E8 on the loopback candidate. **Needs an owner decision** on the temporary admin (admin 21 is deactivated by the owner after P2; never create an admin, never script under the owner's account) | census before and after |
| S5 | `afldb-closure` | Independent checks, applied vs intended, visual checklist | flag report |
| S6 | orchestrator | Records, push, PR, review, merge, DEV deploy (owner window), owner eyeball | trackers synchronised |

## 6. Exit criteria

| # | Criterion |
|---|---|
| E1 | Classic equals base: route tables, normalised HTML of the baseline and P3 instances, computed style, no design font request |
| E2 | Focused tests, typecheck, lint gate; one full DB-free vitest run before records |
| E3 | Captures (section 4): 0 hydration errors, 0 pages scrolling sideways |
| E4 | Lineage shown and historical names by club id (P3-I-5) in each design |
| E5 | Wide tables in scroll regions at 390 and 834 (I-6); FR desktop tables fit at 1440 (P3-I-9) |
| E6 | Not-recorded cells equal Classic by row and column on the pre-recording-era season and club; Brownlow text verbatim |
| E7 | Live-path proof 5.6 items 1-5 per design (route tables, `site-design-check` incl. on-demand slugs, captures, unmatched URL, metadata and JSON-LD equal to Classic) |
| E8 | 5.4 items 1-5 and 5.5 with Stats Desk on `/seasons/1964` and `/clubs/fitzroy` (P3-I-1), the cold slug, and after the window |
| E9 | V-3: CA round headings at 390 within the design's heading scale (measured font size and frame) |
| E10 | Closure, PR, review, merge, DEV deploy through `sync-dev.ps1` (P2 section 8 route), owner eyeball |

## 7. Records

Issue plan: state line, revision row, section 4 P3 row, 7h. Also `issues.md`, `IssuesIndex.md`, `CHANGELOG.md`, and `p3/README.md`
with `SHA256SUMS`. No staff HTML and no `@` address in evidence. Run `doc-index` and `doc-check`. Tagged search rows use the tag
`afldb-issue388-p3`; deleting them needs an owner approval. Delete the workspaces at the end of the run.
