# Merges of PRs #15–#18 (6 December 2026)

Records only. Nothing was installed, re-sealed, loaded, released or deployed, and production was not contacted. None of
the nine open issues is closed. Production release and R6 stay NO-GO.

## 1. Pre-merge check (6 Dec, before 11:46 AEDT)

Live GitHub state, read through the REST API:

- `main` was `f66286c3f1f061a2c5230ad9fe9a9c68614f562f`.
- `main` has no branch protection and no rulesets. The repository has no CI, no status checks and no GitHub reviews on
  any of the four PRs. The review verdicts exist only in the PR descriptions and these records.
- `delete_branch_on_merge` is off, so a stacked PR is not retargeted automatically.

| PR | Reviewed head | Base before merge | Review evidence |
|---|---|---|---|
| #15 | `5e341f9a5b6319776a4bdf316661590826ed8d6d` | `main` `f66286c3` | Independent re-review (third round): PASS, no findings |
| #17 | `7b0f7e920854a203c425ee9fc06c06f82577ba12` | `main` `f66286c3` | Independent re-review: PASS (6 Dec), with four non-blocking notes |
| #16 | `c2dc18b9f5b1827cf6215f8c3be9c8cc17ff6787` | `main` `f66286c3` | Astra PASS; no change since |
| #18 | `cc8eb6971be5170703e7d2e9942b167b6cce1011` | `claude/owner-decisions-20261205` `5e341f9a` | See §2 |

**#17, fresh test run at PR #17 head `7b0f7e92`.** The tested files at `7b0f7e92` are byte-identical to `3f3b8da0`, where the
retained 39/39 transcript was taken (`raw/fourthreview-vitest.log` in PR #17); only records changed since. The suite was
re-run at `7b0f7e92` on streamanator as `arm` (uid 1000, non-root), in the fresh disposable workspace
`/mnt/ssd/afldb-i357-verify-20261206`, which was removed afterwards. The workspace held a `git archive` of the commit,
with `node_modules` symlinked to an existing DEV install. Result: `tests/prune-not-found.test.ts` **39/39 passed,
vitest exit 0**, 7.71 s (Node v22.23.2, Vitest 4.1.10). Pinned hashes: prune `f4ebfb73…540eb`, wrapper `b86b185b…`,
status `c8b4a021…`, check `e6aa676a…`, tests `55487b67…`. Transcript: `raw/pr17-head-vitest-20261206.log` (sha256
`3c8b2ea1c6e5196542c6783c4aa384b602d870b21c9890a297d1a1d05f6202dd`).

**Merge simulation, without changing any ref (`git merge-tree --write-tree`).**

- `main` + #15 + #18, with merge commits, gives exactly #18's head tree (`01b92b4c`).
- The order #15, #17, #16, #18 merges with no conflicts. The predicted trees are `7de7af2c`, `3e4345d1`, `327ac28a`
  and `be7ceaee`.
- A squashed #15 would make #18 conflict in `issues.md` and `IssuesIndex.md`.

## 2. Review of #18's last commit

The independent re-review of `c96921d4` failed with 1 MED and 4 LOW. The fixes, in commit `cc8eb697`, had not yet been
reviewed. An independent Claude reviewer (model Fable; read-only; not Astra) reviewed the one-commit delta
`c96921d4..cc8eb697`.

**Verdict: PASS.** The MED and three of the four LOWs are fixed. The commit replaces lines in place and adds or removes
none; `git diff --check` is clean. Two new LOWs were found:

- **LOW-1.** `issues.md` (ISSUE-352 entry) still cited `ISSUE-352-R7-PREPARATION.md` as `:94` and `:95-97`, the
  `f66286c3` numbering. At PR #15's tree the `stats_reset` rule is at `:97` and the resolution text at `:98-100`.
- **LOW-2.** `docs/v2/evidence/followon-20261205/README.md` gave #17's current head as `95eec11f`; it is `7b0f7e92`.

Both LOWs are fixed by in-place edits in this records change. The owner chose to merge #18 at the reviewed `cc8eb697`
and carry these fixes here.

## 3. Merges (6 Dec, 11:46–11:49 AEDT)

The owner instructed Claude to perform the merges. Each used **Create a merge commit**, through the GitHub web UI. #18's
base was changed to `main` through the REST API (HTTP 200), because the PR page offered no base-branch control. Its head,
its 13 commits and its 144-file diff (+23,537/−15) were unchanged by the retarget.

| Order | PR | Merge commit | Parents | Tree (equals the simulation) |
|---|---|---|---|---|
| 1 | #15 | `015611f1f6a6e6a8dffa0e0d17f2064fd1805dec` | `f66286c3` + `5e341f9a` | `7de7af2c` |
| 2 | #17 | `c1d9a29c47a5f8419c8c33923eeb7bbeed6f3d41` | `015611f1` + `7b0f7e92` | `3e4345d1` |
| 3 | #16 | `94d52dc6bec1c202932495c83b79904612a6eeba` | `c1d9a29c` + `c2dc18b9` | `327ac28a` |
| 4 | #18 | `172925c3ff0f30ac067273d3e98c2b4f2ac072bc` | `94d52dc6` + `cc8eb697` | `be7ceaee` |

After the merges, `git ls-remote` gives `main` = `172925c3`. GitHub reports all four PRs closed and merged. At `main`,
`tools/maintenance/prune-not-found.sh` hashes to `f4ebfb73…`, the accepted P3 hash.

The merged branches were not deleted, and the tag `afldb-gate-reviewed` was not moved; both are the owner's decisions.

## 4. What the merges do not approve

- **ISSUE-357:** installation of the prune job and the disk-status alarm still needs the owner's installation approval
  and the install-time acceptance steps (`docs/v2/evidence/issue357-impl-20261205/INSTALL-KIT.md`). The beta gate stays
  on. Notes from #17's re-review that do not block, carried forward:
  - The dated round records in the evidence README (§6, §7) still say "hash acceptance still required" with no forward
    pointer.
  - The swap window opens at `prune-not-found.sh:84`, before the first prefix is opened; the owner's acceptance wording
    already covers it.
  - A symlink at a prefix name is skipped with exit 0, not refused with exit 3.
  - Hash the unit files at installation, as the kit already asks.
- **ISSUE-348:** the re-seal candidate is on `main`. The production re-seal and the load still need the owner's approval
  and an attended date.
- **Other open issues:** none of 332, 350, 351, 352, 362, 367 and 376 changes. Each still waits on an owner decision, a
  dated condition (on or after 7 Jan 2027) or the successor release.
