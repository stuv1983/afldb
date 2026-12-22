# R414 round 2: review of the fixes on `claude/on-414-hardening`

Subject: `git diff dd93b30d 466bf742` only (code at `a32fe011`, docs and evidence at `466bf742`; lists still `[22]`).
Read-only: no edits, no test runs. Claims about Node internals that I did not execute are marked "by reading".

## Verdict: MERGE

New findings: CRIT 0, HIGH 0, MED 0, LOW 1, INFO 3. Every round-1 finding is closed or correctly recorded. The one
new LOW is a residual of the same deliberate-code class as the rest of the documented out-of-scope list and can be a
follow-up; it does not need to hold the merge.

Checked against the committed evidence:
- Guard sha256 at `a32fe011` is `3cd1d591…c126c`, the digest printed in the `runs/r414-a32fe011/vectors-head-*`
  headers. `git diff a32fe011 466bf742 -- tools tests` is empty, so the runs apply to the head.
- `runs/r414-a32fe011/summary.txt`: `db-test-rebuild` on 22.23.2 is 1,217 passed / 0 failed / 1 skipped, exit 0; on
  24.24.0 and 26.13.1 it is 1,163 / 0 / 55, exit 0. Reproducer as committed on 22: 61/61.

## Round-1 findings

| Finding | Status | Basis |
|---|---|---|
| MED-1 wrapper untested on 22 | CLOSED | Five new tests (`tests/db-test-rebuild.test.ts:772-785`). The no-wrapper run fails exactly these five (see below). README §5 states the six translator-path tests still do not discriminate on a `[22]` branch. |
| MED-2 OpenSSL engines | CLOSED, with one residual (N-1) | `crypto.setEngine` and the native SecureContext prototype's `setEngineKey` / `setClientCertEngine` are locked to refusals and verified by name at install. Six tests plus a control. The old guard leaves E1-E3 and T1-T3 open (`vectors-dd93-nogate-*`), so the tests discriminate. Wording fixed in the test title, `docs/testing.md` and the guard comment. |
| MED-3 no end-to-end rehearsal | RECORDED correctly | `docs/testing.md` §1 and README §6 state it as a condition on the next real rehearsal, not a merge blocker, with the esbuild-per-module cost and the worker risk. |
| LOW-1 check versus use | CLOSED | `checkedNative` refuses a non-string, a non-absolute path and any path the URL round trip would rewrite, and both wrappers pass dlopen the string that was checked. N13 and its test cover it; the old guard leaves N13 open. |
| LOW-2 `require.resolve` semantics | CLOSED | Stable `code` on every refusal; both semantic changes documented in the function comment; the code is observed by a test (`:781-785`). |
| LOW-3 README cites off-branch commits | CLOSED | Mapping note at the top of the README: commit map, both guard digests, `8c6ae2f1` not merged, 24/26 not qualified here. |
| LOW-4 worker grep scope | CLOSED | README §6 now states the scope, names `next`, and says what was not traced. Settled by the MED-3 run. |
| LOW-5 reproducer gaps | CLOSED | S3, S4, F5, E1-E3 added, with tests. On 26 (`nogate`) S3 and F5 are refused, which demonstrates the translator-path `node:` requires I could only argue by reading. |
| INFO-2 unguarded Node child | CLOSED | README §6 lists it, with the deliberate-code caveat from INFO-1. |

## The specific questions

**Does the MED-1 proof show the five tests discriminate?** Yes. `nowrap-db-test-rebuild-v22.23.2.txt` reports
5 failed / 1,212 passed / 1 skipped, and the five failures are the four "CommonJS resolver wrapper refuses …" cases
and "require.resolve finds a bound dependency …". `summary.txt` records the scratch diff as two deleted lines in the
guard and nothing else. The reproducer agrees: `nowrap` on 22 opens exactly M1-M5.

One nuance: without the wrapper, the "bytes changed" case fails with `MODULE_NOT_FOUND` (exit 1), not by returning
the path. It still fails for the right reason when the wrapper is present but its hash check is not: the wrapper
would then return the changed file's path and print `reached`.

**Engine locks: is any legitimate Node 22 path refused?** None that I can find. By reading, Node's TLS setup calls
`setEngineKey` only when `privateKeyEngine` / `privateKeyIdentifier` is given and `setClientCertEngine` only when
`clientCertEngine` is a string. An ordinary `tls.connect`, `https` request or TLS server never touches them. No file
in `tools`, `src` or `packages` uses those options or `setEngine`. The control test and vector A11 pass.

**Engine locks: any fail-open path?** One, graded below as N-1. Otherwise no:
- The methods are replaced on the single native prototype that every `tls.createSecureContext` instance shares, so
  `connect`, the `https` agent and servers all reach the refusal.
- The original functions are not retained anywhere guarded code can read.
- If a property could not be redefined, `Object.defineProperty` throws and the preload fails, so the entry never
  runs.
- The install-time name check covers all three.

**`checkedNative` on Linux.** The round trip `fileURLToPath(pathToFileURL(p)) === p` holds for any absolute path
with no `.`, `..` or doubled separators, including names with spaces, `%`, `#`, `?` and backslashes. Paths from
`Module._extensions['.node']` are already resolved, so no legitimate load is refused. A direct caller passing an
un-normalised path is now refused even when it names a bound addon; that is the intended trade and N13 pins it.

**win32 `\\?\` handling.** Correct by reading: the prefix is stripped for the check and restored on the returned
string, so dlopen receives its original argument byte for byte. Drive-letter case survives the round trip. A
`\\?\UNC\…` path is refused. See N-3 for what is untested.

**New error code and `MODULE_NOT_FOUND` callers.** Nothing breaks. Every catch in the guard compares against
`MODULE_NOT_FOUND` / `ERR_MODULE_NOT_FOUND` and rethrows anything else, so a refusal still propagates. The anchor
case keeps `MODULE_NOT_FOUND`. tsx's resolver rethrows unknown codes exactly as it rethrew the earlier code-less
error. `git grep` finds no caller in `tools`, `src`, `tests` or `packages` that depends on a refusal having no code,
and the message text is unchanged.

## New findings

### N-1 (LOW): `process.binding('crypto').setEngine` is not locked
`tools/v2/rehearsal-resolution-guard.mjs:152-158` at `466bf742`.

By reading, not executed: Node 22's `process.binding` allowlist includes `crypto`, and that binding object carries
the raw native `setEngine` that `crypto.setEngine` wraps. A guarded module calling
`process.binding('crypto').setEngine(path, flags)` would reach the OpenSSL engine loader without the refusal. Its
`SecureContext` constructor shares the locked prototype, so the TLS route is covered.

This also corrects my round-1 table, which listed `process.binding` as "no file load"; the README copied that row.

It needs deliberate use of a deprecated internal API, so it sits with the other deliberate-code residuals, and
LD_AUDIT backstops it in a real policy-v3 rehearsal.

Fix, either:
- lock `setEngine` on the object `process.binding('crypto')` returns. Check first whether that call prints a
  deprecation warning on stderr in every guarded process; or
- replace `process.binding` with a wrapper that refuses `'crypto'`, add vector E4, and correct the README row.

### N-2 (INFO): the preload now builds a TLS context in every guarded process
`createSecureContext({})` at install loads `node:tls` and the default root certificates. The cost is small but is
paid by every guarded child. Include it in the MED-3 timing comparison. If it ever throws (a broken OpenSSL
configuration, for example), the guard refuses to start, which fails closed.

### N-3 (INFO): the win32 branch of `checkedNative` runs on no host
The bound-addon and N13 tests are skipped on the Windows workstation (Node 26, unqualified), and Linux never takes
the `\\?\` branch. This has no effect on a real rehearsal, which is Linux only.

### N-4 (INFO): `8c6ae2f1` is now stale
It predates `a32fe011`. If the owner takes requalification later, it must be rebased onto this head and re-run on 24
and 26, as Stream G's return already says. My round-1 conditions still apply, minus the two now met (engine refusal
and translator-path vectors).
