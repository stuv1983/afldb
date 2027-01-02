# ISSUE-447: correcting a used link for a person without an AFL Tables page (proposal, 2 January 2027)

**Status: PROPOSAL. Nothing is changed.** It alters rule O-2, which the owner approved under ISSUE-238, so it needs the owner's own statement (end of this page). The [independent review](REVIEW-PART6.md) recommends allowing its **development**, with four more conditions; they are included below.

**Two different things.** ISSUE-454, the promotion check that refuses registered people, is a defect and is needed because of ISSUE-332 whatever is decided here. ISSUE-447, this amendment, is optional.

## The problem

An AFL API player id was linked to the wrong person and the 05:00 run has used it: the statistics lie on the wrong player. The attended command that moves them (`tools/migration/correct_afl_api_identity.ts`) refuses when either person is known only by AFLDB's own identity (`manual_admin_edit:<token>`), because of O-2. A person registered from the AFL API list has only that one, and a person who never played never gets an AFL Tables page.

## What O-2 protects, and what has changed since

O-2's reason, in its own words: refuse "rather than create state that blocks every later promotion". A promotion replaces the production database with a rebuilt one.

| Point | Today, read in the code |
|---|---|
| Rebuild of the test database | Registered people and their tokens are carried through it, and put back **before** the identity decisions are replayed (ISSUE-245, later than O-2). That part of the reason is gone |
| Promotion | **The obstacle already exists without any correction.** The promotion check refuses every *ordinary* confirmed link whose recorded identity is a token (grade `UNEVALUABLE`, `classifyAflApiG2`; tested in `tests/db-promotion-check.test.ts`). The record is append-only, so attaching a page later does not lift it |
| So a correction away from a registered person | replaces one refusal by another: nothing gets worse |
| A correction **towards** a registered person, from someone with a page | adds one new refusal |

**This also concerns ISSUE-332.** Each player whom an administrator registers in 2027 and links adds such an entry. The first promotion after that needs the work in step 4 below, whatever is decided here.

## Proposed amendment (O-2a)

> O-2 stands, with one exception. The attended correction may accept a `manual_admin_edit` identity for P or P′ when **all** of these hold; otherwise it stops as today:
>
> 1. The token has exactly one active registration record, and resolves to exactly one player. That player has no AFL Tables identity. (With one, that page is used, as today.)
> 2. The operator gives `--accept-manual-identity P`, `P'` or both, naming exactly the sides that need it. An unneeded flag is refused.
> 3. An evidence file is given (already required), and the note names the source outside AFLDB.
> 4. Players with the same or a near name, the same birth date, or a registration for the same club and season are listed. If there is any, the operator must name the one meant with its AFLDB number. A name alone never selects anybody.
> 5. Every other stop of ISSUE-238 is unchanged: P′ holds another AFL API id, an id corrected before, ambiguous statistics, Brownlow votes, manual authority over a row, dry run and matching fingerprint, one provider per run, locks, an enabled super admin.
> 6. The result says in plain words that this entry blocks a database promotion until ISSUE-454 is done.
> 7. No real correction with a `manual_admin_edit` identity before ISSUE-454 is built and independently verified.
> 8. Before the first one, a complete rebuild and a promotion rehearsal have shown that the original and the corrected identity are both preserved.
> 9. Missing or ambiguous evidence of the registration stops the operation.
> 10. Approval to develop and test is not approval to correct production data. That is given for each case.

**Unchanged:** nothing is offered on a page; no identity is invented; the token is not presented as an AFL Tables identity; the wrong link, its author and the old identity stay in the append-only record; `external_identities` keeps its row; promotion keeps refusing what it cannot evaluate.

**If the right person is not in AFLDB at all:** the administrator first registers them on the existing page, with a reason and audit, then corrects. Taking a used id away from everybody stays out of scope.

## Plan

| Step | What | Files | Proof |
|---|---|---|---|
| 1 | The rule as one pure function, next to `evaluateWholePlanStops`; the flag; the list of similar people | `src/lib/acquisition/afl-api-identity-correction.ts`, `tools/migration/correct_afl_api_identity.ts` | each condition alone refuses; without the flag every result is as today |
| 2 | The rebuild accepts a corrected entry with a token, by the same lookup it uses for links | `tools/migration/rebuild_afl_api_adjudications.ts`, `replay_afl_api_adjudications.ts` | capture, rebuild, check in both directions on a disposable database |
| 3 | The three simulated cases of 28 December, with and without a page, on a replayed season copy: statistics moved, nothing lost, a second run changes nothing, two runs at once, failure rolls back | `docs/v2/evidence/cycle-20261228/332/undo-after-settle.mts` as the base | all rows of both players compared before and after |
| 4 | **ISSUE-454: separate, and needed because of ISSUE-332 anyway before the next promotion.** It changes a gate approved with ISSUE-237, so it needs approval too, of its own: put registrations into the rebuilt database before the promotion check, as the rebuild already does, so that links and corrections to tokens can be evaluated. **Two paths:** a linked entry with a token is graded `UNEVALUABLE`; a *corrected* entry is graded before that check, by whether the correction step has classified it (`classifyAflApiG2`). Each needs its own proof | `tools/db/promotion-check.ts`, `docs/production-promotion.md` | the existing refusal tests stay; new ones for a registered person, linked and corrected, and for one whose continuity cannot be shown: still refused |
| 5 | Independent review, then documents | – | – |

No migration. No production access to build or test it. Use on production: a release, and each correction attended.

**Risks.** A wrong correction moves real statistics; conditions 3 to 5 and the dry run are the guard. Rows with Brownlow votes stay refused, so late in the season some cases remain manual work. Steps 1 to 3 change a tool that has never been used on a real case.

## What works today without the change

- **Before the 05:00 run** a wrong link is taken back on a page.
- **After it**, if both people have a real AFL Tables page: attach it in the player editor (audited, since 29 December), then the attended command.
- Otherwise: stop, keep the evidence, and wait for the page or for this amendment. Nothing may be forced.

## Options

| | Gives | Cost |
|---|---|---|
| **A (recommended)** approve O-2a and steps 1 to 3; step 4 as work of its own | a way back in more cases, also without an AFL Tables page. Not in every case: Brownlow votes, ambiguous statistics and the other stops of ISSUE-238 stay | the largest of the three: design, disposable rebuilds, review |
| B keep O-2, do only step 4 | promotions stay possible after 2027's links | a wrong link to someone without a page stays wrong |
| C change nothing | – | both problems stay |

**Statement** (nothing counts until the owner sends it):

> "ISSUE-447: I approve the amendment O-2a of ISSUE-238 as worded in `docs/v2/evidence/cycle-20270102/447-RULE-AMENDMENT.md` at revision [REV], and building and testing steps 1 to 3 on disposable databases. It approves no merge, no release and no correction of real data."

ISSUE-454 (step 4) has a statement of its own in [OWNER-DECISIONS.md](OWNER-DECISIONS.md).
