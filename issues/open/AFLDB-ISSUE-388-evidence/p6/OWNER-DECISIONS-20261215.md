# ISSUE-388 P6 — owner decisions at the S2 entry (15 Dec 2026), verbatim, binding

Recorded by the main session on 15 Dec 2026 from the owner's message continuing P6 from the S2 entry (7k "Resume point"
at `bf074ca0`). The text between the rules is the owner's, unedited. It answers OD-1 (plan 9.5), OD-2 (F-E1e-01) and
P6-R-01 (F-S1a-01), grants a preflight exception, and adds findings, housekeeping and continuation authority. Where it
differs from `OWNER-LAUNCH-20261215.md`, this later instruction governs.

---

Continue AFLDB-ISSUE-388 P6 from milestone 2.

OWNER DECISIONS

OD-1 — Option C approved.

Retain the existing AFL search behaviour during P6
implementation.

Create or update a dedicated tracked issue covering
competition-aware search on AFLW pages.

Document:
- Current search behaviour.
- User expectations and potential confusion.
- Existing AFLW search capabilities and limitations.
- Options for competition-aware search or explicit
  AFL-only labelling.
- Implementation dependencies and regression risks.

Include this issue in each design's readiness approval
request for an explicit owner decision.

Do not modify shared search behaviour, src/search/ or
database queries under this approval.

This decision unblocks S2.

OD-2 — Both A and B approved.

Amend E6 to require:
- Keyboard accessibility of Try again.
- Correct keyboard and pointer activation.
- Equivalent behaviour to Classic under identical
  forced-error conditions.

Document precisely what recovery was demonstrated.

Create a separate tracked issue to investigate reliable
error recovery, including transient server failures.

Do not prescribe a full reload as the only solution
until the recovery behaviour has been investigated.

Preserve Classic behaviour during P6.

P6-R-01 — Confirmed.

I approve the minimal /about and /privacy design-selection
changes, conditional on retaining static generation,
identical Classic HTML and the existing parity checks
through subsequent builds.

PREFLIGHT EXCEPTION

I approve a narrowly scoped exception for the five
pre-existing untracked .codex/ files only.

- Leave them untouched.
- Do not stage, commit, delete or modify them.
- Do not change .gitignore to conceal the condition.
- Record the original failed check and this owner-approved
  exception accurately.
- Verify there are no additional unexpected changes before
  push, merge or deployment.

ADDITIONAL FINDINGS

Create or update tracked issues for:

1. Literal "null" AFLW club names appearing in match labels.
2. Loss of saved dark-theme preference and AFLW navigation
   context on error and not-found pages, where reproducible
   and not already tracked.

Preserve missing-data semantics. Do not perform unrelated
Classic remediation during P6.

HOUSEKEEPING

Inspect the remaining running shell and establish its
purpose. Close it safely if no longer required.

Remove the two redundant test builds after verifying
ownership and independence from retained evidence.

Retain the test kit and untouched baseline required for
the next Classic comparison.

Remove and verify the ten tagged test search entries
during the approved cleanup. Preserve unrelated records.

CONTINUATION AUTHORITY

Proceed with S2 and the remaining approved P6 execution
stages through implementation, verification, remediation,
independent closure review, push, merge and DEV deployment
with Classic remaining active.

Maintain all established P6 safeguards, including:

- 360px minimum supported width.
- All 38 nullable AFLW fields checked against Classic.
- Competition and historical data integrity.
- Responsive and dark-mode verification.
- Classic parity.
- Targeted recaptures with documented evidence validity.
- Accurate issue, index, changelog and evidence records.
- Verified backup and rollback capability.

Continue independent authorised work without repeated
approval requests for routine implementation decisions.

Admin 21 remains owner-controlled.

Readiness and DEV live switches require separate explicit
owner approval for each design.

Keep /beta Classic.

Do not touch production.

Report the next meaningful milestone, any genuine blockers
and outstanding owner decisions.

---

## Main-session actions on receipt (15 Dec 2026)

- **Housekeeping, running shell (done).** Workstation process census: the one shell not owned by the current Claude
  Code session was an interactive `ssh arm@10.0.40.100` (Windows Terminal tab, local PID 9012, opened 14 Dec 21:54
  local). On the DEV host it was `pts/0`, a login `-bash` (PID 3873783, `Ss+`, started 14 Dec 21:55, idle 10 h 13 min,
  no child process, no job). No loopback server was listening on 3890-3899. Not required by any P6 stage; closed with
  `SIGHUP` to the login shell (bash saves history on hangup). Verified: the host process is gone, `who` lists no session,
  and the local `ssh.exe` exited. An idle harness-owned Git Bash wrapper of the Claude Code session (no child process) is
  infrastructure and was left alone.
- Host workspaces at receipt: `afldb-i388-p6-kit`, `-base-20261214T1959Z` (retain), `-cand-20261214T2012Z`,
  `-sd-20261214T2020Z` (the two redundant builds; deletion delegated to the successor orchestrator after the ownership
  and evidence-independence checks).
