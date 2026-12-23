# ISSUE-351, cycle 23 Dec 2026 (Stream R): D-R2 assessment, release preparation refresh, migration 119 privileges

Branch `claude/c23-351` from `main` `8aaf8be0`. **Documents and analysis only.**
- No production contact.
- No streamanator or HomePi contact.
- No infrastructure purchase, provisioning or registration.
- No packet, verifier, migration or CAND-M byte changed. CAND-M `3439bb3f` and its tag are untouched.
- No owner decision is recorded as made.

| File | What |
|---|---|
| `D-R2-ASSESSMENT.md` | Q1–Q5 (and Q6, Q7) quoted exactly. Five endpoint kinds against them: a pass/fail/conditional matrix, storage arithmetic from recorded dump sizes, current public pricing (AUD), recovery and credential custody, timeline against 30/31 Dec. Recommendation: Option 2 confirmed and refined; an S3 Object Lock copy added after the release |
| `RELEASE-PREP-REFRESH.md` | what changed since the overnight pack; the latest date for every prerequisite for Wed 30 19:30 / Thu 31 13:30 / the Thu 31 fallback; endpoint-dependent items versus OD-1..OD-15-dependent items; the reference check at `main` and CAND-M; checklist delta |
| `MIGRATION-119-PRIVILEGES.md` | exactly what production `afldb_app` can read after 119 (every column, type, sensitivity); every application read of both tables traced to its role; the DEV/test gate need; confirmations (no write, default-privilege or role change); narrower alternatives; the OD-12 acceptance text |
| `REFERENCE-CHECK.tsv`, `REFERENCE-BLOBS.txt` | the reference resolution output (`tools/refcheck.mjs`) and blob identity between `main` and CAND-M |
| `READERS-CANDM.tsv`, `READERS-MAIN.tsv` | every same-line `FROM`/`JOIN` of `player_link_resolutions` / `data_overrides` in `src/`, with executor and enclosing function (`tools/readers.mjs`) |
| `tools/` | the three read-only Node scripts used (Git object reads only); `expand-quotes.mjs` inserted the exact quotations into `D-R2-ASSESSMENT.md` from `main` blobs |

Key findings:
1. Only a host the owner administers with root can be the G0 endpoint. Object-lock storage and restricted storage endpoints fail
   Q5–Q7 by construction. They are additions, not alternatives.
2. Option 2 is confirmed, refined: a new account at a provider other than DigitalOcean, a Melbourne region, local disk only. It
   **passes subject to the Q2 condition**: the provider must document the plan's disk as host-local, not network block storage,
   which is unverified for BinaryLane and Vultr. It costs about AUD 5.39–8.53 a month including GST (BinaryLane or Vultr).
3. Wed 30 stays achievable only with zero slips; Mon 28 evening is the last day for C2 + C3.
4. No CAND-M production path needs migration 119's grants. The new exposure is mainly `player_link_resolutions.note` (curator
   free text).
5. ISSUE-419 on `main` already depends on the `player_link_resolutions` grant through `afldb_app`.
6. CHECKLIST A19 is now DONE.
