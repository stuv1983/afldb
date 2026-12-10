# AFLDB-ISSUE-393 build site-design resolver: verification evidence (10 Dec 2026)

Candidate `2c9792026edc3917832899d595aac22b5b5c18e2` (branch `claude/issue-393-resolver-jsonb`), tested on the DEV host
in a fresh disposable workspace (`/mnt/ssd/afldb-i393-test-20261210T063426Z`: bare clone through the deploy key,
`git archive` of the pushed commit, `npm ci`, Node v22.23.2), under `flock /mnt/ssd/afldb-claude-heavy.lock`.
Live DEV was not changed.

| Check | Result |
|---|---|
| `npx vitest run tests/site-design.test.ts` | **114/114 passed** (7 new ISSUE-393 cases: single-, double- and triple-encoded, every design single/double invariant, double-encoded unready, unknown, malformed, absent) |
| `npx tsc --noEmit` | exit 0 |
| Candidate `tools/build/resolve-site-design.ts --check` against `afldb_dev` (live `.env` copied 0600 into the workspace, removed after; read only) | `{"design":"classic","source":"db"}` |
| Negative control: the live checkout's resolver (`f9fe2837`) against the same row | `resolve-site-design: REFUSED. The stored site.frontend_design value is not a known site design.` |
| Row provenance (read only) | `site.frontend_design` `value::text` = `"\"classic\""` (jsonb type `string`), `updated_at` 2026-12-10T04:57:09.230Z, `updated_by` 4 (not the temporary admin id 21); all 18 `site_settings` rows are jsonb strings |

Root cause confirmed from `node_modules/postgres` 3.4.9 source: `inferType` gives a string parameter type 0
(`src/types.js:220-230`), the server describes the `::jsonb` parameter as 3802, and the default `json` type registers
`serializers[3802] = JSON.stringify` and `parsers[3802] = JSON.parse` (`src/types.js:16-21, 201-210`); the
`connection.js:958-960` bind applies the serializer. So `${JSON.stringify(v)}::jsonb` is stored double-encoded.
