# CAND-M release blockers, refreshed Wed 23 Dec 2026 about 18:40 AEDT (cycle c23b)

Stream R. **PROVISIONAL; NOT APPROVED; no owner decision recorded as made.** Targets: Wed 30 Dec 19:30 AEDT (W30), fallback Thu
31 Dec 13:30 (T31); deadline CAND-M serving before 11:00 Fri 1 Jan 2027 (ISSUE-410). The per-prerequisite latest-date table is
still `../../cycle-20261223/351/RELEASE-PREP-REFRESH.md` §2. This file records only what changed today and what the owner's 23 Dec
evening instruction does and does not decide.

## 1. What the evening instruction decides for the release (quoted from its §1, §7, §8)

- **Decided:** CAND-M stays frozen; release preparation continues without production access; OD-12 is **not** to be recorded as
  accepted; "Acceptance of backup independence risks" is **prohibited**; D-R2: "Continue assessment of the independent VPS
  option", with a provider enquiry "that I can send myself".
- **Not decided:** OD-1 (the endpoint), OD-2 (date and fallback form), OD-3, OD-4, OD-6 (Astra start), OD-7/7a, OD-12, OD-14,
  OD-15. So rows 1 and 2 of the latest-date table (D-R2 decided and Astra asked, both **"Wed 23 (today)"** for W30; row 2 is Wed 23 for T31 too) are **not met
  as of this reading**.
- **Consequence of the prohibition:** E1 (streamanator) cannot be accepted as the G0 endpoint. G0 needs a newly provisioned,
  qualified endpoint M. Its plan needs the provider's written confirmation that the disk is host-local (Q2 condition), and the
  owner has not yet sent that enquiry. A reply over the 24-28 Dec holidays is an unverified external dependency.

## 2. New since this morning

| # | Item | Severity | Latest date | Owner |
|---|---|---|---|---|
| N1 | **Migration 120 on `main` makes row 5a STOP** (`MIGRATION-120-VS-CANDM.md` §1, reproduced). Fix A′ must be in the dated revision C8, with three new harness cases, a read-only pre-freeze ref check (before C11 and at §0a) and no migration ≥ 121 merged between C8 and row N, and in Astra's C10 scope | HIGH, BLOCKER | with C8: Mon 28 (W30) / Tue 29 (T31) | coordinator prepares; **OD-R1** owner approves the approach |
| N2 | Astra's scope grows. Item 8b on `bb6bcb24` plus new packet logic (N1), not only dated literals. Asking Astra to start on 8b now and adding N1 as a known follow-up is still the fastest route | schedule | Astra start: **today (Wed 23) for both windows**, as `RELEASE-PREP-REFRESH.md` §2 row 2 (not revised here; any later start eats into Astra's now larger review) | OD-6 |
| N3 | OD-12 document ready: `OD-12-DECISION.md` (Option 1, or Options 1 + 2; decline = no release before 1 Jan) | BLOCKER (A18) | Wed 30 15:00 / Thu 31 11:00 | OD-12 |
| N4 | D-R4 post-release records commit must also cut `main`'s pending list to `120_…` only (profile at `main` lists `119_… 120_…`) | post-release | after row N | coordinator |

## 3. The chain now (unchanged in order; overnight SCHEDULE §3.1, refresh §2)

1. **Owner decisions:** OD-1 (as refined, with the Q2 written confirmation), OD-2, OD-3, OD-4, OD-6, OD-7/7a, OD-12, OD-14,
   OD-15, and **new OD-R1**.
2. **Endpoint:** provider enquiry sent and answered; account with MFA; VM in Melbourne, local disk only (C3a); M §2 at its
   console; production Phases 0–3 with the E1 switch (C2) and the M §3 pull install (C3). **Last day: Sat 26 evening (W30) /
   Mon 28 evening (T31).**
3. First 03:10 night (C4), `candidate-version`/`candidate-g0` (C5), qualification record and pin (C6).
4. **C8 dated revision, now including fix A′ (N1)**, then Astra (C10), Phase 4 (C7), OD-12 recorded, approval/merge/tag move and
   `main` freeze (C11), the sitting, row N.
5. After the release: D-R4 (with N4), the 383/384/408 data steps (OD-9), and OD-12's follow-up if Option 2 is chosen.

## 4. Reading

- **W30 is now unlikely.** It needed D-R2 decided and Astra started today, the account opened by Thu 24 evening (row 3; "open it today" was advice), and C2 + C3 by Sat 26
  evening, over public holidays and with a provider reply outstanding. It also needs C8 to carry new logic (N1) and still pass
  Astra first time on Tue 29.
- **T31 remains possible** with OD-6 today (Wed 23, row 2, unchanged) and OD-1 by Thu 24, the provider's written Q2 confirmation and the account by Sun 27, C2 + C3
  by Mon 28 evening, and C8 with N1 by Tue 29.
- **If C2 + C3 slip past Mon 28 evening, no window meets 1 Jan** (refresh §2 reading). ISSUE-410 then needs OD-11's display
  change. Q1–Q5 are not to be weakened, and backup-independence risk cannot be accepted (§1).
- **Nothing here needs a new candidate.** N1 is a packet fix. OD-12 Options 1 and 2 keep CAND-M.
