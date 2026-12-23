# Stream V ledger proposal (cycle 23 Dec 2026). The coordinator integrates the text; nothing here was written to the ledger.

No new issue is proposed, no ID is allocated and there is no CHANGELOG entry. Validation is not a retained behaviour
change.

## Proposed validation paragraph
Add it to the merge records of ISSUE-421 (and 419), ISSUE-406, ISSUE-422, ISSUE-414 and ISSUE-411, and to the cycle
record:

> **Consolidated final validation (23 Dec 2026, stream V).** The candidate is `570c90cc` (origin/main `386a89b5` +
> `claude/c23-406` @`15b6497d` + `claude/c23-421` @`c68b4591`). It ran on streamanator: Node 22.23.2, Python 3.12.3 +
> psycopg 3.3.4, PostgreSQL 16.16, a clean clone with the snapshots staged by name. Results:
> - typecheck and `lint:gate` exit 0 (ratchet 338/43 = baseline);
> - DB-free 14,795 / 0 / 22 (source root) and 14,793 / 0 / 24 (no root; B1, B2 blocked), 221 files;
> - seeded rebuild through the migration runner with migration 120: 91 checks PASSED, ledger 120;
> - integration per-file on a tier P copy: 105 files, 3,851 / 0 / 84, exit 1 for the by-design Coleman refusal only;
> - on a seeded copy: 3,848 / 3 / 84 (G-a, G-b, N7 by design), with identical skip titles;
> - release-gates 87 / 0 / 0;
> - VERIFIED: OD-5 74, bpop 4, Gridley 1,223, Brownlow 8 and 3 (root) and 5 + 3 blocked and 1 + 2 blocked (no root),
>   Coleman 28, match-lock 1, receipts 7 (base migrated at 120), lifecycle 17; Phase B 11/11;
> - ISSUE-421 replay and unledgered-resolutions gates PASS (0 / 0) on the rebuilt DB, the bridged base and the overlay.
>   The CLI phases refuse isolated names by design;
> - every new negative case passed: 421 no-transfer, fingerprint and race; migration 120 triggers; the 422 JIT-plan
>   gate; 51 ISSUE-414 refusals; the 406 sticky/fixed-ancestor case;
> - the production build resolves Classic from the db on a fresh disposable DB, and the route smoke is as expected;
> - ISSUE-407: in Firefox 153 and Chromium 151 the suggestions list never covers focus and closes when focus leaves
>   the search component;
> - ISSUE-406: admin Tab walks give 0 covered steps;
> - the repo E2E suite gives the same data-pinned failures on the cycle base build against the same DB (24 ⊂ 25).
>
> No axe suite exists in the repo, so accessibility was not verified by axe. Evidence:
> `docs/v2/evidence/cycle-20261223/validation/` (stream V return).

## Optional cycle-record note (not an issue)
`tests/e2e` (`playwright.config.ts`) pins production identities and counts, so on an isolated seeded build it fails
about 24 of 190 on any revision. Against such a build, it is meaningful only as a comparison with the base build
(ISSUE-144 Stage 10 already says "on the matching dataset").
