# ISSUE-388 P6: untagged app_health_events rows 63-68 (F-S4a-09), evidence and recommendation

Worker brief 102, read-only, 16 Dec 2026 (host snapshot 2026-12-15T23:44Z = 16 Dec 10:44 AEDT). Method: one owner-role connection from
the cand workspace `.env` (never printed), `SET default_transaction_read_only = on`, `current_database()` asserted `afldb_dev`, SELECT only,
script piped on ssh stdin (no file written on the host). Not selected: session_id, navigation_id, request_id values, detail text.
Nothing was deleted, updated or inserted. Supersedes nothing in `s4a-health-census.txt`; confirms it.

## 1. Origin

Table: 68 rows, ids 1..68 contiguous (no row has ever been deleted), min at 2026-08-22, max at 2026-12-14T23:34:22.834Z. Rows with id > 68: 0.
Rows 1-62: 62 older DEV rows (22 Aug to 13 Dec, hydration, page-crash and client-error events from sweeps and admin sessions; ids 61, 62 are
10 Dec and 13 Dec DEV builds `pyExLe7a...`, `59UkLIDV...`). None are from this run.

| id | created_at UTC | AEDT (15 Dec) | type | route | build | time since nav | detail |
|---|---|---|---|---|---|---|---|
| 63 | 2026-12-14 23:01:07.930 | 10:01:07.930 | RECOVERABLE_HYDRATION_ERROR | /aflw/zz-not-a-page | jcnHgVdu6V_N98zmuyYLQ | 186 ms | 191 chars |
| 64 | 2026-12-14 23:08:14.388 | 10:08:14.388 | same | same | same | 175 ms | 191 |
| 65 | 2026-12-14 23:15:00.171 | 10:15:00.171 | same | same | same | 179 ms | 191 |
| 66 | 2026-12-14 23:21:47.450 | 10:21:47.450 | same | same | same | 193 ms | 191 |
| 67 | 2026-12-14 23:28:04.977 | 10:28:04.977 | same | same | same | 183 ms | 191 |
| 68 | 2026-12-14 23:34:22.834 | 10:34:22.834 | same | same | same | 175 ms | 191 |

Common to all six: `react_error_code` 418, `recovered` true, `worker_id` NULL, `related_search_id` NULL, `session_id` NULL (no `nl_sid` cookie),
`request_id` NULL, six distinct `navigation_id`s (one page load each), detail shape `Minified React error #N; vis...` (the React #418 text;
no personal data). **No IP and no user-agent column exists** (columns: id, at, event_type, route, build_version, session_id, navigation_id,
react_error_code, recovered, related_search_id, worker_id, request_id, time_since_navigation_ms, detail), and the handler stores neither
(`src/app/api/health-event/route.ts:68` uses the IP only for an in-memory rate limit; no `user-agent` read). **User-agent class is therefore not
recoverable from the database**; it is inferred below from the build and route.

Which run: the **first `pw-classic` run** (`results/s4a-pw-classic.txt`: START 2026-12-14T22:53:57Z, ended 23:34:25Z, six capture tests failing
on `/aflw/zz-not-a-page <html data-theme>`, 7.1/7.1/6.7/6.8 min and two 390 px tests). The rows land at the end of each test (22:53:57 + 7.1 min =
23:01:03, row 63 at 23:01:07.9; row 68 is 2.2 s before the run ended). The second run (`s4a-pw-classic2.txt`, START 23:35:39Z, after the
`routes.cjs` fix) wrote none; the id sequence has not moved since (max id 68 at 23:44Z on 15 Dec, after every later S4a, S4v and S6a pass).
Build `jcnHgVdu6V_N98zmuyYLQ` is the BUILD_ID of host workspace `/mnt/ssd/afldb-i388-p6-cand-20261214T2148Z/repo/.next/BUILD_ID` (read, confirmed;
no other workspace carries it; the DEV release is `758OdT0rsI-9Lkq81Mgil`). `worker_id` NULL means the server had no `AFLDB_WORKER_ID`, which the
DEV cluster workers always have (rows 58-62 carry worker 2, 3 or 4), so the rows came from the loopback kit server, not the cluster.

Why untagged: **`app_health_events` has no tag column and the beacon path has no tag mechanism.** The kit tags only `nl_search_log` rows:
`x-afldb-run-tag` header read at `src/lib/nl-run-tag.ts:11`, honoured only when `AFLDB_NL_RUN_TAG=accept` (`:34`), written to
`nl_search_log.run_tag` (`src/db/migrations/051_nl_search_run_tag.sql:20`, `src/db/queries/nl/log.ts:146`). The health writer
(`route.ts:95-116`, `src/db/queries/app-health.ts:75-95`) never reads that header; migration 052 (`:30-58`) has no such column. The kit's only
control for health rows is to **swallow the beacon in the browser** (`lib-telemetry.cjs` beacon sink; spec `installHealthSink`,
`tests/admin-nav/site-design-capture.spec.ts:315-328`) and assert a windowed count of 0 (`search-log-count.cjs:99`).
**Root cause of the six rows:** the generic route captures of the spec skip that sink in Classic mode: `newCtx` has
`if (MODE !== 'classic') await installHealthSink(context);` (`site-design-capture.spec.ts:384`), and only `p2Ctx` re-installs it for Classic
(`:1408`, comment "newCtx installs it only outside classic mode"). The not-found `/aflw` segment in the generic route list therefore hydrated
(declared #418 on unmatched not-found pages) and the page's own `sendBeacon` (`src/lib/health-init-script.ts:58`) reached the loopback server.
Inference, not proven from the table: the client was the kit's Playwright Chromium (loopback :3891 is not reachable off-host; build and route
are the kit's).

## 2. Monitoring impact (readers of `app_health_events`; set enumerated by semble, completed by Grep over src, tools, deploy, tests)

| Reader | Reads these rows? | Window or filter | Effect of keep or delete |
|---|---|---|---|
| `src/app/admin/app-health/page.tsx:67-71` via `getAppHealthOverview`, `getRecentAppHealthEvents`, `getAppHealthByBuild` (`src/db/queries/app-health.ts:127-205`) | Yes (the only reader) | `at > now() - days`, days in {1, 7, 30, 90}, default 1; capability `operations.appHealth` (super admin); admin 21 is disabled | Rows are 24.2 to 24.7 h old now, so outside the default 24 h view since about 23:34Z and inside the 7/30/90-day views until 21 Dec / 13 Jan / 14 Mar. Kept: hydration count +6, one by-build row `jcnHgVdu6V_N98zmuyYLQ` 6 of 6, six lines in the recent list; `impactTotal` (IMPACT_TYPES) unchanged, notice stays "all recoverable". Deleted: those lines vanish. Display only |
| ISSUE-357 alarm (`deploy/afldb-disk-status.sh`, `afldb-disk-check.sh`, `alarm-email.sh`, prune units; `issues.md` 357, `IssuesIndex.md`) | **No.** Disk and ISR-prune alarm; no SQL, no reference to the table | none | none, now or later |
| `deploy/` (settle failure status, health checks, cluster supervisor) | No (`/api/health` is an HTTP check, `src/app/api/health/route.ts`, no table read) | none | none |
| `src/db/queries/nl-search-telemetry-clear.ts:94`, migration 081 `:44,117,127,169` | Locks and counts only; "app_health_events rows are never deleted" | FK `related_search_id` `ON DELETE SET NULL`; these rows have `related_search_id` NULL | none |
| `tools/db/promotion-inventory.ts:889-896`, `tools/maintenance/privileges.sql:549,614` | Inventory and grants, no row read | productionOnly, `reinstate` | DEV rows never promote to production; none |
| Kit `search-log-count.cjs:91,99`, `dev-deploy-host.sh:165` (census) | Count only: total, and `at >= since` | before/after delta must be 0 | Baseline total is now 68 (62 before P6). Keep: deltas stay 0. Delete between a before and an after read would show a false -6; an absolute "health 62" check (s0b) would need re-baselining |
| `tests/` (`nl-search-telemetry-clear` integration and `admin-nl-search-clear` seed; `db-promotion-check`; `privileges`; `reference-data`) | Test database only (`AFLDB_TEST_DATABASE_URL`, `_test` guard) | none | none |

No metric, alert, dashboard or health check outside the admin page consumes the table. Per-build rate views on that page would carry a
non-release build (`jcnHgVdu...`) in the 7/30/90-day views; this is cosmetic and DEV only.

## 3. Retention requirements

- **Code:** no purge job, no retention constant, no TTL for `app_health_events` anywhere in `src/`, `tools/`, `deploy/`. `afldb_auth` holds
  SELECT and INSERT only (migration 052 `:74-80`; live grants confirmed: afldb_auth INSERT, SELECT; afldb_owner is table owner with DELETE). No
  trigger, no inbound FK (confirmed). Only the owner role can delete, and no repo tool does (`search-log-cleanup.cjs` deletes `nl_search_log`
  tagged rows only; `nl_search_telemetry_clear()` never deletes health rows).
- **Docs:** `docs/production-promotion.md:79` ("Conscious retention; FK is ON DELETE SET NULL"), `tools/db/promotion-inventory.ts:894-897`
  ("Preserved as a conscious retention decision"), `issues.md:15357` (the ISSUE-125 `reinstate` set: "consciously retained telemetry"),
  `docs/search.md:526` and `issues/closed/AFLDB-ISSUE-119.md:356` (app-health rows are retained by the telemetry clear). Migration 052 `:14-20`
  is the design intent: one row per technical failure, no volume counter.
- **Policy:** `src/app/privacy/page.tsx` has no sentence on client-error or health telemetry (only search text, feedback and cookies, `:91-107`);
  nothing there promises deletion or a retention period for these rows, and the rows hold no IP, user agent or account id.
- **Owner decisions:** none on untagged health rows. P5 had none to decide (health delta 0 around every pass; `P5-S6` row: "0 health
  references"; its cleanup deleted tagged `nl_search_log` rows only). The kit's standing rule for untagged search rows is "reported to the owner
  as a count and NEVER deleted" (`search-log-count.cjs:7-8`). Plan 6 E4 forbids any DB write by P6 code; F-S4a-09 is already routed to the owner
  (`issues/open/AFLDB-ISSUE-388.md`, rulings row "F-S4a rulings (orchestrator 4)" and the S7 batch).

## 4. Recommendation: KEEP (record as declared, attributed rows), unless the owner prefers a clean slate

Reasons: (1) every repo document treats these rows as consciously retained; no row has ever been removed from this table on DEV (ids 1-68
contiguous, including ids 1-31 from the 22-24 Aug sweeps), so deletion would be a first and an untagged owner-role write outside P6 authority. (2) Nothing
consumes the rows except a display page on a disabled admin account; no alarm, gate or check changes either way. (3) The rows are fully
attributed (build, route, run window, the fixed cause), so they mislead nobody, and they are the only record that the Classic generic capture
ran without the sink. (4) The risk is bounded: DEV only, none reach production (`productionOnly`, `reinstate`). (5) A deletion needs a hand-written
statement, no tooling exists, and it leaves an id gap (the sequence is not reset). For S6b/S7: state the health baseline as 68 (6 attributed),
not 62, in every later before/after census.

If the owner chooses deletion, the exact single guarded transaction (TEXT ONLY, never run; owner role; DEV; run only with the kit idle):

```sql
BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE public.app_health_events IN SHARE ROW EXCLUSIVE MODE;
DO $$
DECLARE n_all int; n_match int; n_del int;
BEGIN
  IF current_database() <> 'afldb_dev' THEN RAISE EXCEPTION 'refuse: database is %', current_database(); END IF;
  SELECT count(*) INTO n_all FROM public.app_health_events;
  IF n_all <> 68 OR (SELECT max(id) FROM public.app_health_events) <> 68 THEN RAISE EXCEPTION 'refuse: table changed (count %)', n_all; END IF;
  SELECT count(*) INTO n_match FROM public.app_health_events
   WHERE id BETWEEN 63 AND 68 AND event_type = 'RECOVERABLE_HYDRATION_ERROR' AND route = '/aflw/zz-not-a-page'
     AND build_version = 'jcnHgVdu6V_N98zmuyYLQ' AND react_error_code = '418' AND worker_id IS NULL AND session_id IS NULL
     AND related_search_id IS NULL AND at >= '2026-12-14T23:00:00Z' AND at < '2026-12-14T23:36:00Z';
  IF n_match <> 6 THEN RAISE EXCEPTION 'refuse: % of 6 rows match', n_match; END IF;
  DELETE FROM public.app_health_events WHERE id BETWEEN 63 AND 68 AND build_version = 'jcnHgVdu6V_N98zmuyYLQ';
  GET DIAGNOSTICS n_del = ROW_COUNT;
  IF n_del <> 6 OR (SELECT count(*) FROM public.app_health_events) <> 62 THEN RAISE EXCEPTION 'refuse: deleted % (expected 6)', n_del; END IF;
END $$;
COMMIT;
```

Afterwards: recount 62, max id 62, sequence untouched (next id 69). Record the deletion and the retained text above in the issue ledger.

Optional hardening (LOW, not required): install the health sink in Classic generic captures (`site-design-capture.spec.ts:384`) or keep the
`routes.cjs` fix as the only guard. Today the only guard is the route-list fix plus the windowed census (0 rows since); a future Classic
generic route that hydrates with an error would again write untagged rows.
