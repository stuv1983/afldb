<!-- DOC: ISSUE-388 P6 independent design-readiness assessment (afldb-reviewer), 19 Dec 2026 -->
<!-- UPDATED: 2026-12-19 -->
# ISSUE-388 P6: independent design-readiness assessment (19 December 2026)

Written by `afldb-reviewer` for the owner. Read-only review: I read the code and the records on disk. I ran no command, no
test and no build. I changed no source, test, CSS, deploy or tool file. This file is my only write.

Paths that start with `p6/` mean `issues/open/AFLDB-ISSUE-388-evidence/p6/`. "Plan" means
`documentation/plans/PLAN-issue388-p6-execution.md`. "Issue plan" means `issues/open/AFLDB-ISSUE-388.md`.

**What I could not check.** I have no Git and no shell. Statements about which commit changed which file come from the
records, not from a diff I ran. Where that matters I say so and give the command that settles it.

## 1. Verdict per design

| Design | Verdict | Short reason |
|---|---|---|
| Stats Desk | **FLIP-WITH-EXCEPTIONS** | Best evidence of the three. Measured at the C1 head on loopback and on DEV. Exceptions are LOW (RA-04 to RA-09, RA-11) plus the two findings on the change itself (RA-02, RA-03) |
| Footy Record | **FLIP-WITH-EXCEPTIONS, one of them an unaccepted MED (RA-01)** | It still carries the scroll-cue rule that Stats Desk was held for. It was never measured with the text-cut check. Rule on RA-01 before the flip |
| Club Archive | **FLIP-WITH-EXCEPTIONS, one of them an unaccepted MED (RA-01)** | Same as Footy Record |

No CRIT. No HIGH. Three MED (RA-01, RA-02, RA-03). The code does support "READY is not LIVE" (section 5).

Matching the 222 measured rows proves one thing: the Stats Desk edge shade on DEV equals the C1 loopback reference. It says
nothing about Footy Record or Club Archive, and it is not the live-path proof.

## 2. Readiness conditions (1) to (3) of issue plan 3.3, per design

The rule is at issue plan `:284-289`. Condition (4), your approval, is recorded (`p6/OWNER-DECISIONS-20261219-READINESS.md:9-28`).

### Condition (1): the manifest covers every public page, and the test passes with the design marked ready

| Design | Result | Evidence |
|---|---|---|
| All three | **Met by inspection; the "marked ready" half has never been run** | `src/lib/site-design-coverage.ts:28-77` lists all three designs on all 50 routes. `tests/site-design.test.ts:479-481` compares the keys with the pages on disk. That file passed 463 of 463 on the DEV host at `8cac2953` (issue plan 7k `:1314`) |

The test that binds a ready design is `tests/site-design.test.ts:529-533`. It only checks a design whose flag is `true`. No
design has ever been `true`, so it has never checked anything. It will run for the first time in the flip change. From the
manifest it will pass.

### Condition (2): every phase capture verdict PASS, no `VISUAL: UNVERIFIED`

| Design | Result | Evidence and code head | Exceptions |
|---|---|---|---|
| Stats Desk | **Met with exceptions** | Browser tests 14 of 14 and 38 of 38 at `a557e41b` (`p6/results/c1-summary-20261218.md:99-100`). Region audit at `a557e41b`: text cut 0 (`:69-70`). Signed-in preview on DEV `8cac2953`: 222 of 222 rows (`p6/results/c1dev-sd-preview-20261219/README.md:17`) | RA-03, RA-05, RA-06, RA-07, RA-08 |
| Footy Record | **Met with exceptions, one unaccepted MED** | Browser tests 14 of 14 and 37 of 37 at `11eabb7a` (`p6/DISPOSITIONS-20261217.md:4`). Region audit one commit earlier, at `ecb77fa4` (`p6/results/r8-coverage.md:32`). Nothing measured after `11eabb7a` | RA-01, RA-03, RA-05, RA-10 |
| Club Archive | **Met with exceptions, one unaccepted MED** | Browser tests 14 of 14 and 37 of 37 at `11eabb7a` (same source). Region audit at `ecb77fa4`. Nothing measured after `11eabb7a` | RA-01, RA-03, RA-05, RA-10 |

Is the Footy Record and Club Archive evidence stale after C1? **No, on the records.** C1 changed one Stats Desk rule. The
built stylesheets differ in one rule only (`p6/results/c1-summary-20261218.md:15-16`). On DEV, four of five sheets are
byte-equal between the two releases (`p6/results/c1dev-post-checks.txt:28-46`). I read the three cue rules on disk and they
agree with that: only Stats Desk has the new rule. So their `11eabb7a` evidence still describes today's code. The problem
is the opposite one: they did **not** get the fix (RA-01).

### Condition (3): live-path proof PASS (route table equals base, `site-design-check` with caching, anonymous captures)

| Part | Stats Desk | Footy Record | Club Archive |
|---|---|---|---|
| Route table equals base | `11eabb7a` and `a557e41b`: identical (`p6/results/r8-route-tables.txt:5-6`, `c1dev-post-checks.txt:21-26`) | `11eabb7a`: identical (`r8-route-tables.txt:3-4`) | `11eabb7a`: identical (`r8-route-tables.txt:7-8`) |
| `site-design-check --expect <design>`, four workers, caching | **Last run at `1c01a541`** (`p6/results/r3-sdcheck-sd.txt`) | **Last run at `1c01a541`** (`r3-sdcheck-fr.txt`) | **Last run at `1c01a541`** (`r3-sdcheck-ca.txt`) |
| Anonymous captures of the design build | `a557e41b` (browser suites above) | `11eabb7a` | `11eabb7a` |
| On the DEV cluster | Preview only: E8 on `3208d929` with the after-window repeat (`p6/results/e8-dev-20261218/README.md:14-16`); ISR items on `8cac2953` without it (`c1dev-sd-preview-20261219/README.md:16,31`) | **No record** of this design on the DEV cluster in P6 | **No record** |

**Result for all three: met with exception RA-04.** The per-design check with caching was not repeated at the final
remediation head or at the C1 head. I searched `p6/results/` for every `SITE DESIGN CHECK` line: design runs exist for S7
and R3 only; every later run expects Classic. The run list of the final builds has no such step
(`p6/results/r8-run-times.txt`). Plan `:522` asked for it "per design" at the final head, and plan `:177` puts the proof "at
the readiness head". The readiness head is now `8cac2953`.

The `p6/README.md` criteria table is the state of 16 December with a one-line patch (`:47-62`). No record lists E1 to E12
against the head each was run on. I rebuilt that from the result files above.

## 3. Outstanding failures, limits and unresolved findings

"Accepted" means I found your acceptance of that item by name. "In aggregate" means you approved READY with the item
disclosed or registered, but did not name it.

### New findings of this assessment

| ID | Grade | Design | Finding | Accepted? |
|---|---|---|---|---|
| RA-01 | **MED** | FR, CA | **The scroll cue in Footy Record and Club Archive is the rule that was found faulty in Stats Desk.** `src/styles/designs/footy-record.css:3049-3057` and `club-archive.css:2904-2920` still use the 1.75rem fading cover over a 0.5rem shade. The investigation showed this cover hides the shade until about 27 px are hidden: 2 px hidden gives 0 of 123, 8 px gives 8, 15 px gives 40 (`p6/SD-TARGETED-INVESTIGATION-20261218.md:47-55`). It also showed why the audit missed it: a small overflow was classed `PADONLY` even when it cut text (`:57-58`). The final audits list `PADONLY` 14 and 16 times for Footy Record and 18 and 13 times for Club Archive (`p6/results/r8-summary-gen.txt:1,9,7,21`), for example `/clubs/fitzroy` attendance records at 1024 and `/aflw/players` at 834. Those were made with the old classifier and never re-measured. **What a reader would see:** a table that hides a few pixels, possibly cutting the last figures, with no sign that it scrolls. Bound: neither design has a `CUE-R` flag, so no region hides more than its end padding plus 2 px with a weak shade. The investigation and the C1 summary do not mention the two designs beyond "keep their existing assertion" (`c1-summary-20261218.md:12`) | **No.** No record that this was put to you. Both READY approvals for these designs came without it |
| RA-02 | **MED** | the flip change | **The flip touches more tests than the plan says, and one is outside the focused test list.** Plan `:104` and `:276` say the flip is the constant plus `tests/site-design.test.ts` and `tests/site-settings.test.ts`. But `tests/admin-settings-actions.test.ts:162-174` expects `saveSiteDesign` to refuse `stats-desk`, using the real constant. It will fail when Stats Desk becomes ready. That file is not in the focused run (plan `:145-146`), so it would only show in the full run, next to 92 known failures. In `tests/site-design.test.ts` the build-resolver cases at `:593-605` (Club Archive), `:613-619` and `:667-670` (Stats Desk) and `:722-733` (Footy Record) also read the real constant and will fail. **Risk in the fix:** after three flips no real design is unready, so these refusal tests have nothing to refuse. If they are deleted, the refusal in `src/app/admin/settings/actions.ts:170-172` and in the resolver loses its only tests | Not yet put to you. Section 4 has the fix |
| RA-03 | **MED** | all three (records) | **No readiness packet exists at the final head, and the remaining exceptions were not accepted by name.** Plan `:265` asks for one packet per design (`p6/READINESS-<design>-<date>.md`); none exists. Plan `:172-177` says each exception is accepted "by name" and nothing is "carried into readiness silently". You wrote on 17 December: "List every remaining exception individually ... Do not infer acceptance of outstanding LOW findings" (`p6/OWNER-DECISIONS-20261217.md:129-135`). The 17 December packets did that (`p6/OWNER-CHECKPOINT-S7b-20261217.md:100-112`). The final checkpoint gives counts only (`p6/OWNER-CHECKPOINT-S7c-20261218.md:13-28`) and says "every check passes" (`:137`). The 50 LOW and 4 INFO marked "ACCEPTED" in `p6/DISPOSITIONS-20261217.md:6-12` were marked by the orchestrator. Your approvals name only L-C1-01 and the `/draft/2024` row heights. Also: your third-checkpoint decision (Footy Record READY, Club Archive READY, Stats Desk HOLD) is quoted in two files but has no verbatim record of its own | **In aggregate only** |
| RA-04 | LOW | all three | Per-design `site-design-check` with caching is two code heads old (section 2, condition 3). I grade it LOW because the records say both later heads changed stylesheets and tests only, and the route tables are identical. **This grade depends on that being true.** If `git diff --stat 1c01a541 11eabb7a -- src/ next.config.ts` shows any file outside `src/styles/designs/`, treat it as MED and re-run the check | No |
| RA-05 | LOW | all three | Not every changed frame was viewed. 7,320 frames changed; contact sheets of 49 page types were viewed, some from builds one or two commits before the final one (`p6/results/r8-coverage.md:34-37`). The region audit and the sweep ran one commit before the final build (`OWNER-CHECKPOINT-S7c-20261218.md:70-71`). Measurement stood in for viewing. That already failed once: the Stats Desk Semi Final cut was listed as harmless (`:72`) and was found by your own review | In aggregate (disclosed in S7c section 7) |
| RA-06 | LOW | SD | Your acceptance of L-C1-01 names five measurements on three tables (`OWNER-DECISIONS-20261219-READINESS.md:59-61`). The C1 summary's L-C1-01 also includes five `PADONLY` regions of the audit; four are other tables: `/clubs/fitzroy` players at 360, `/grid-solver` drill-down at 390, `/clubs/kangaroos` coach records at 1024, `/matches/2762` Carlton squad at 1024 (`c1-summary-20261218.md:77-80,130-133`). Two different "fives". Those four are padding only, no text cut | **Not by name** |
| RA-07 | LOW | SD | L-C1-02: the head row's background covers the shade in the head row (`c1-summary-20261218.md:134`) | Not by name |
| RA-08 | LOW | SD | C1 had no independent closure or review pass (issue plan 7k `:1313`). The full test run was not repeated at `a557e41b`; only `tests/site-design.test.ts` was (`c1-summary-20261218.md:29`). For this assessment I read the C1 rule (`stats-desk.css:2922-2930`) and its test (`tests/site-design.test.ts:3636-3658`); both match the record | C1 accepted (`OWNER-DECISIONS-20261218-CHECKPOINT4.md:7`); the missing pass not named |
| RA-09 | LOW | SD | The E8 after-window repeat (the one-hour cache check) was not run on `8cac2953` (`c1dev-sd-preview-20261219/README.md:31-32`). It passed on the release before | Declared; not named in your approval |
| RA-10 | LOW | FR, CA | Neither design has been shown by the DEV cluster at the final head in the P6 records. E8 used the Stats Desk preview (issue plan 7k `:1312`). Their evidence is from loopback builds. The plan's E8 asks for "a design", so E8 is met; this is a limit, not a failure | Not named |
| RA-11 | LOW | SD (evidence) | The DEV post-deploy check that looks for the C1 rule in the served stylesheet printed 0 for the new rule and 0 for the old rule (`c1dev-post-checks.txt:48-49`). So that line proves nothing. The fact is covered by other lines: the sheet is byte-equal to the C1 build (`:40`), and the preview measured the new behaviour. The records do not comment on the zeros | Not raised |
| RA-12 | LOW | after the flip | What the flip exposes, by design: (a) a build with `AFLDB_SITE_DESIGN=<design>` set by hand is no longer refused outright as `env-unready` (`tools/build/resolve-site-design.ts:107-116`; `deploy/release.mjs:853-856,916-918`); only the change gate remains. (b) Any account with `site.settings` can save a design; the next routine DEV deploy then stops with exit 48 until the selection is put back or accepted (`deploy/sync-dev.ps1:68-79`). Fail-closed, but it will surprise. (c) `adoptSiteDesign` has no change check (`deploy/release.mjs:869-889`); I did not trace who can call `adopt` on production | For your information |
| RA-13 | INFO | records | `p6/results/r8-e7-evidence.txt:275-276` records `I402 FAIL 10/11` ("North Melbourne"). The checkpoint and ISSUE-402 say 11 of 11 from `r8-i402.json`. Plan `:562` says a first pass was discarded. I did not reconcile the two. Not a design-readiness matter | - |
| RA-14 | INFO | DEV | Health row 73 is a page crash on `/admin/admins` on the current release, before the window (`c1dev-sd-preview-20261219/README.md:12`). Rows 71 and 72 were the same fault from a tab older than a deploy. After a flip deploy, reload `/admin/settings` before using it | - |

### Known items you asked me to account for

| Item | Grade | Design | State in the records | Accepted? | My view of the grade |
|---|---|---|---|---|---|
| ISSUE-394 (Club Archive pinned edges, two failing tests) | LOW | CA | **Resolved 18 Dec.** Tests 37 of 37, no threshold changed (`OWNER-CHECKPOINT-S7c-20261218.md:48-50`; `IssuesIndex.md:41`) | Closed | Agree |
| ISSUE-397, ISSUE-398 (OD-1), ISSUE-402 | LOW, LOW, MED | FR; all; all | Resolved (`issues.md:57183,57189,57230`). ISSUE-398 limits: an error page under `/aflw` shows the AFL header and search; `/aflw/<unknown>` offers the AFL search until JavaScript runs; a design header was never checked on the DEV cluster (`issues.md:57198-57199`) | Closed; limits in aggregate | Agree |
| ISSUE-395 (footer says "—", designs print n/r) | LOW | all | Open (`issues.md:57170`) | In aggregate (`S7c:28`) | Agree. It is a visible contradiction on every design page; wording is your call |
| ISSUE-396 (Classic row identity, placeholders) | LOW | Classic only | Open (`issues.md:57177`) | Not a design matter | Agree |
| ISSUE-399 ("Try again" cannot recover) | LOW (criterion finding MED) | all, equal to Classic | Open (`issues.md:57203`). You ruled E6 met as amended (`OWNER-DECISIONS-20261217.md:104-112`) | **Yes, by name** | Agree; same in Classic |
| ISSUE-400 (literal "null" for a missing AFLW club name) | LOW | all, equal to Classic | Open, latent: no such row on `afldb_dev` (`issues.md:57213-57214`) | In aggregate | Agree while no data triggers it |
| ISSUE-401 (dark theme and AFLW nav lost on error and 404 pages) | LOW | all, equal to Classic | Open (`issues.md:57221`) | In aggregate | Agree |
| ISSUE-403, ISSUE-404 (shared reading faults; stored data) | LOW | all, shared | Open (`issues.md:57242,57252`) | In aggregate | Agree |
| P1-P4 at 360 follow-up | was MED | all | The S7 sweep findings were fixed under your approval of 17 Dec (`OWNER-DECISIONS-20261217.md:31-52`; `OWNER-CHECKPOINT-S7b-20261217.md:20-29`). The exception "P5's DEV design `VISUAL: UNVERIFIED`" named in plan `:173-174`: **no record found** in `p6/OWNER-*.md` | Fixed; the P5 item not listed | See RA-03 |
| `/draft/2024` row heights (C3 deferred) | LOW | SD | Listed as MEDIUM until you graded it (`c1-summary-20261218.md:125-127`); you graded it LOW (`OWNER-DECISIONS-20261218-CHECKPOINT4.md:9-10`) | **Yes, by name** | Your grade. Rows of about 120 px in a 5,542 px table are a real reading cost at 1024 and 1280; it is the one item closed by a grade and not by a fix |
| L-C1-01 (five faint-shade measurements) | LOW | SD | Padding only, no text cut (`OWNER-DECISIONS-20261219-READINESS.md:59-61`) | **Yes, by name** | Agree. See RA-06 for what it does not cover |
| L-C1-02 | LOW | SD | RA-07 | Not by name | Agree |
| 2026 Semi Final at 1024: 2 px of text still cut, now with a shade | LOW | SD | `c1-summary-20261218.md:135-136` | C2 not authorised (`CHECKPOINT4.md:8`) | Agree |
| Remaining `PADONLY` cases | LOW (SD); **unknown (FR, CA)** | all | SD: RA-06. FR, CA: RA-01 | No | SD LOW. FR and CA cannot be graded until measured |
| 92 failed tests and 1 error in the full run | LOW | - | Environmental; same on the release before; checked again on Linux (`S7c:52-54`) | Disclosed | Agree. It hides a new failure easily: see RA-02 |
| No closure or review on C1 | LOW | SD | RA-08 | Partly | Agree |
| E8 after-window not run on `8cac2953` | LOW | SD | RA-09 | Declared | Agree |

## 4. The proposed code change (not applied)

**One pull request, four commits.** First a test-only commit that changes no behaviour. Then one commit per design. Plan
`:104` already rules "one commit per approved design"; approvals stay separate, each flip can be reverted alone, and you
can flip Stats Desk now and the other two after RA-01 if you choose. The first commit is new: it answers RA-02.

### Commit 0: tests no longer depend on the live constant (passes before and after any flip)

```diff
--- a/tests/site-design.test.ts
+++ b/tests/site-design.test.ts
@@ -510,2 +510,3 @@
     const { SITE_DESIGN_READINESS } = await import('@/lib/site-design-names');
-    for (const design of NON_CLASSIC) expect(SITE_DESIGN_READINESS[design], design).toBe(false);
+    // One entry per design; an entry changes only in that design's reviewed P6 flip (plan 3.3, P6-I-10).
+    expect(SITE_DESIGN_READINESS).toEqual({ classic: true, 'footy-record': false, 'stats-desk': false, 'club-archive': false });
   });
@@ -552,2 +553,4 @@
 const ALL_READY = { classic: true, 'footy-record': true, 'stats-desk': true, 'club-archive': true };
+// The refusal cases pass this map: after the P6 flips no real design is unready, and the refusals must stay tested.
+const ONLY_CLASSIC_READY = { classic: true, 'footy-record': false, 'stats-desk': false, 'club-archive': false };
 const stored = (value: unknown) => async () => value;
@@ -594,3 +597,4 @@
     await expect(resolveSiteDesign({
       env: { AFLDB_SITE_DESIGN: 'club-archive', AFLDB_SITE_DESIGN_ALLOW_UNREADY: '1' }, readStored: neverRead,
+      readiness: ONLY_CLASSIC_READY,
     })).resolves.toEqual({ design: 'club-archive', source: 'env-unready' });
@@ -600,6 +604,7 @@
-    await expect(resolveSiteDesign({ env: { AFLDB_SITE_DESIGN: 'club-archive' }, readStored: neverRead }))
-      .rejects.toThrow(/not ready to publish/);
+    await expect(resolveSiteDesign({
+      env: { AFLDB_SITE_DESIGN: 'club-archive' }, readStored: neverRead, readiness: ONLY_CLASSIC_READY,
+    })).rejects.toThrow(/not ready to publish/);
     await expect(resolveSiteDesign({
       env: { AFLDB_SITE_DESIGN: 'club-archive', AFLDB_SITE_DESIGN_ALLOW_UNREADY: 'true' }, readStored: neverRead,
+      readiness: ONLY_CLASSIC_READY,
     })).rejects.toThrow(/not ready to publish/);
@@ -614,5 +619,6 @@
-    await expect(resolveSiteDesign({ env: {}, readStored: stored('stats-desk') }))
+    await expect(resolveSiteDesign({ env: {}, readStored: stored('stats-desk'), readiness: ONLY_CLASSIC_READY }))
       .rejects.toThrow(/not ready to publish/);
     await expect(resolveSiteDesign({
       env: { AFLDB_SITE_DESIGN_ALLOW_UNREADY: '1' }, readStored: stored('stats-desk'),
+      readiness: ONLY_CLASSIC_READY,
     })).rejects.toThrow(/not ready to publish/);
@@ -668,2 +674,4 @@
-    await expect(resolveSiteDesign({ env: {}, readStored: fromText(JSON.stringify(JSON.stringify('stats-desk'))) }))
-      .rejects.toThrow(/not ready to publish/);
+    await expect(resolveSiteDesign({
+      env: {}, readStored: fromText(JSON.stringify(JSON.stringify('stats-desk'))), readiness: ONLY_CLASSIC_READY,
+    })).rejects.toThrow(/not ready to publish/);
@@ -725,3 +733,3 @@
       const code = await runResolver({
         argv: ['--check'], env: { AFLDB_SITE_DESIGN: 'footy-record', AFLDB_SITE_DESIGN_ALLOW_UNREADY: '1' },
-        cwd: dir, readStored: neverRead, stdout: (l) => out.push(l),
+        cwd: dir, readStored: neverRead, readiness: ONLY_CLASSIC_READY, stdout: (l) => out.push(l),
       });
--- a/tests/site-settings.test.ts
+++ b/tests/site-settings.test.ts
@@ -319,1 +319,1 @@
-  it('SITE_DESIGN_READINESS lists every design, with only classic ready', () => {
+  it('SITE_DESIGN_READINESS lists every design, each with its reviewed readiness', () => {
--- a/tests/admin-settings-actions.test.ts
+++ b/tests/admin-settings-actions.test.ts
@@ -7,1 +7,1 @@
-import { SETTING_KEYS } from '@/lib/site-settings';
+import { SETTING_KEYS, SITE_DESIGN_READINESS } from '@/lib/site-settings';
@@ -162,13 +162,20 @@
   it('saveSiteDesign refuses an unready design on a direct request and writes nothing', async () => {
     const formData = new FormData();
     formData.set('design', 'stats-desk');
 
-    const result = await saveSiteDesign({}, formData);
-
-    expect(result.error).toBeTruthy();
-    expect(result.message).toBeUndefined();
-    expect(designPool.upserts).toEqual([]);
-    expect(designPool.selects).toEqual([]);
-    expect(audit).not.toHaveBeenCalled();
-    expect(revalidatePath).not.toHaveBeenCalled();
+    // The refusal is the gate (actions.ts:170). Force the entry false so the case holds after the P6 flips.
+    const was = SITE_DESIGN_READINESS['stats-desk'];
+    SITE_DESIGN_READINESS['stats-desk'] = false;
+    try {
+      const result = await saveSiteDesign({}, formData);
+
+      expect(result.error).toBeTruthy();
+      expect(result.message).toBeUndefined();
+      expect(designPool.upserts).toEqual([]);
+      expect(designPool.selects).toEqual([]);
+      expect(audit).not.toHaveBeenCalled();
+      expect(revalidatePath).not.toHaveBeenCalled();
+    } finally {
+      SITE_DESIGN_READINESS['stats-desk'] = was;
+    }
   });
```

Notes for the orchestrator. Line numbers are from the files on disk today; hunk offsets are indicative. `resolveSiteDesign`
and `runResolver` already take a `readiness` option (`tools/build/resolve-site-design.ts:100,148`), so no source change is
needed. The override in `admin-settings-actions.test.ts` relies on the test and the action sharing one module object; if the
run shows otherwise, mock the readiness export in that file instead. Do not delete the case.

### Commits 1 to 3: one per approved design (shown for all three; each commit changes its own line in each file)

```diff
--- a/src/lib/site-design-names.ts
+++ b/src/lib/site-design-names.ts
@@ -35,6 +35,6 @@
 export const SITE_DESIGN_READINESS: Record<SiteDesign, boolean> = {
   classic: true,
-  'footy-record': false,
-  'stats-desk': false,
-  'club-archive': false,
+  'footy-record': true,
+  'stats-desk': true,
+  'club-archive': true,
 };
--- a/tests/site-design.test.ts
+++ b/tests/site-design.test.ts
@@ -512,1 +512,1 @@
-    expect(SITE_DESIGN_READINESS).toEqual({ classic: true, 'footy-record': false, 'stats-desk': false, 'club-archive': false });
+    expect(SITE_DESIGN_READINESS).toEqual({ classic: true, 'footy-record': true, 'stats-desk': true, 'club-archive': true });
--- a/tests/site-settings.test.ts
+++ b/tests/site-settings.test.ts
@@ -323,3 +323,3 @@
-    expect(SITE_DESIGN_READINESS['footy-record']).toBe(false);
-    expect(SITE_DESIGN_READINESS['stats-desk']).toBe(false);
-    expect(SITE_DESIGN_READINESS['club-archive']).toBe(false);
+    expect(SITE_DESIGN_READINESS['footy-record']).toBe(true);
+    expect(SITE_DESIGN_READINESS['stats-desk']).toBe(true);
+    expect(SITE_DESIGN_READINESS['club-archive']).toBe(true);
```

The comment above the constant (`src/lib/site-design-names.ts:31-34`) says the designs "stay false until their own P6
flip". It stays accurate; leave it, so the source diff is one line per design as the plan requires.

**Smallest check that shows it worked (proposed; I did not run it):**
`npx vitest run tests/site-design.test.ts tests/site-settings.test.ts tests/admin-settings-actions.test.ts` after commit 0 and
after each flip commit, then `npm run typecheck`. Add `tests/admin-settings-actions.test.ts` to the focused list of plan `:145`.

**Declared flip differences expected in a build** (plan `:104`): the admin client chunk or chunks that hold the constant,
and on `/admin/settings` the option of the flipped design: its radio button is enabled and its note reads "Ready to
publish" in place of "Preview only, not ready to publish" (`src/app/admin/settings/SiteDesignSettings.tsx:104-118`). Every
public page, the route table and every other client chunk must equal the pre-flip build; anything else is a stop. Server
bundles that include the constant's module may differ in bytes with no difference in output. I cannot confirm from the
repository how the bundler splits this; the orchestrator should state which comparison covers it.

**What the change does not do.** It does not save a selection. It does not touch the stored `site.frontend_design`
("classic" on `afldb_dev`, `c1dev-sd-preview-20261219/README.md:21`). It does not change what any build bakes. It changes no
CSS, page, route, migration, privilege or deploy file. It does not deploy. Plan R5 (`:178-180`) then needs a DEV deploy
(Classic) and a signed-in look at `/admin/settings`; both need your separate authorisation, and the second needs a
signed-in session. `CHANGELOG.md` gets its readiness entry with the flip (issue plan 7k `:1317`).

## 5. READY is not LIVE: what the code says

**The code supports the claim.** A design goes live only through all of these, each a separate human act:

| Step | Gate in code | After the flip |
|---|---|---|
| 1. The flag | `SITE_DESIGN_READINESS` (`src/lib/site-design-names.ts:35-40`) | Open for the flipped design |
| 2. Save the selection | `saveSiteDesign` needs the `site.settings` capability (`src/app/admin/settings/actions.ts:164`), refuses an unknown or unready design (`:167-172`), writes only the stored row (`:181-186`), revalidates nothing and says so (`:194-197`) | **Still required.** Nobody has saved a design: the stored value is "classic", last set 14 Dec |
| 3. The build input | The live design is a build constant: `builtSiteDesign()` reads `AFLDB_SITE_DESIGN_BUILT` (`src/lib/site-design.ts:42-44`), set by `next.config.ts:221` from the resolver's record. The resolver reads the stored row, or an explicit `AFLDB_SITE_DESIGN` (`tools/build/resolve-site-design.ts:102-134`) | **Still required.** With "classic" stored, every build bakes Classic |
| 4. DEV deploy | `sync-dev.ps1` resolves before building and refuses with exit 48 when the build would bake a design other than the one DEV serves, unless `-AcceptSiteDesign <design>` names it (`deploy/sync-dev.ps1:68-79,434-447`; `deploy/release.mjs:915-940`) | **Still required** |
| 5. Production promote | `promote` refuses a design change without `--accept-site-design <design>` (`deploy/release.mjs:895-908,1974-1985`) | **Still required.** A production switch is also blocked on your open tracing decision (issue plan `:730-734`) |

So after the flip Classic stays the only live design on DEV and in production, until someone saves a design **and** a
build is deployed with the explicit accept flag. A running release never changes design: the value is baked at build time.

Three honest limits, all LOW (RA-12): the "refused outright as unready" protection ends for a flipped design; a saved
selection blocks the next routine DEV deploy until restored or accepted; and the gates live in the release tools, so a
build run by hand in a serving checkout is outside them, as it is today for any change.

One consequence outside DEV: once the flip is on `main`, the next production release makes the designs selectable in the
production admin (plan `:281-282`). Not live, but selectable.

## 6. What to decide before authorising the flip

Each is a separate decision.

1. **RA-01, Footy Record and Club Archive scroll cue.** Choose one: (a) have both designs measured with the C1 probe and the
   updated region audit on loopback builds (no production, no DEV service change, no flag change), then decide; (b) accept
   by name that they keep the older cue with unmeasured small-overflow cases; (c) flip Stats Desk only for now. Applying
   the C1 rule to them would be new remediation, which you have not authorised.
2. **RA-03, exceptions by name.** Either ask for the three packets in the plan's form, or state that your READY approvals
   accept the registered exceptions: the rows of section 3 here and the ACCEPTED and TRACKED rows of
   `p6/DISPOSITIONS-20261217.md`.
3. **RA-04, the live-path check.** Accept the carry-forward from `1c01a541` by name (after the `git diff --stat` above
   confirms stylesheets only), or have `site-design-check --expect <design>` re-run per design on loopback builds.
4. **RA-02, the shape of the change.** Authorise commit 0, which edits a third test file the plan did not list.
5. **Which designs, and whether together.** One pull request with one commit per design, or Stats Desk first.
6. **RA-06 and RA-07.** Whether your acceptance of L-C1-01 also covers the four other padding-only tables and L-C1-02.
7. **After the merge.** Plan R5 needs a DEV deploy (Classic) and a signed-in check of `/admin/settings`. Neither is
   authorised today. Decide whether the flip is complete on merge with R5 open, or waits for both.
8. **Production.** Whether the flip may sit on `main` knowing the next production release makes the designs selectable there.
