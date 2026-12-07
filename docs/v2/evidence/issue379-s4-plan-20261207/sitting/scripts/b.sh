
CHECKSQL=$(cat <<'SQL'
BEGIN READ ONLY;
SET LOCAL TIME ZONE 'Australia/Melbourne';
SELECT 'brisbane', coalesce(club_id::text, 'NULL'), count(*) FROM draft_picks WHERE club_name_raw = 'Brisbane' GROUP BY 2 ORDER BY 2;
SELECT 'null_ids', string_agg(id::text, ',' ORDER BY id) FROM draft_picks WHERE club_name_raw = 'Brisbane' AND club_id IS NULL;
SELECT 'picks_total', count(*) FROM draft_picks;
SELECT 'protected', id, coalesce(club_id::text, 'NULL') FROM draft_picks WHERE id IN (6823, 6824, 6826) ORDER BY id;
SELECT 'max_batch', max(id) FROM import_batches;
SELECT 'batch', id, tool, coalesce(target_table, ''), status, completed_at FROM import_batches ORDER BY id DESC LIMIT 1;
ROLLBACK;
SQL
)
SNAPSQL="SELECT id, coalesce(club_id::text, 'N'), md5((to_jsonb(d) - 'club_id')::text) FROM draft_picks d ORDER BY id;"
digest() {  # digest <out>: the sealed ISSUE-348 surface digest, read-only
  ro -f "$SEAL/draftguru-surface-digest.sql" > "$1" || halt "digest query failed" 4
}
check_digest_post_only_facts_picks() {  # 0 when $1 differs from expected-post in facts_picks only (and does differ there)
  diff <(grep -v '^facts_picks|' "$SEAL/expected-post.txt") <(grep -v '^facts_picks|' "$1") >/dev/null || return 1
  ! diff <(grep '^facts_picks|' "$SEAL/expected-post.txt") <(grep '^facts_picks|' "$1") >/dev/null
}
rollback_path() {  # approved rollback after a failed post-apply check, then stop
  echo "!! POST-APPLY CHECK FAILED: $1 -> approved rollback path"
  repair rollback --expect-database afldb_prod --plan "$W/plan-sitting.json" --expect-plan-sha256 "$EXP" --dry-run; echo "rollback dry-run rc=$?"
  repair rollback --expect-database afldb_prod --plan "$W/plan-sitting.json" --expect-plan-sha256 "$EXP"; echo "rollback rc=$?"
  repair plan --expect-database afldb_prod | tee "$W/plan-after-rollback.out"; echo "plan after rollback rc=$?"
  grep -q "plan sha256      : $EXP" "$W/plan-after-rollback.out" && echo "ROLLBACK PLAN DIGEST REPEATS" || echo "ROLLBACK PLAN DIGEST DIFFERS"
  digest "$W/digest-after-rollback.txt"
  diff -u "$SEAL/expected-post.txt" "$W/digest-after-rollback.txt" && echo "ROLLBACK 348 DIGEST = expected-post" || echo "ROLLBACK 348 DIGEST DIFFERS"
  halt "post-apply check failed ($1); rollback run; report to owner" 9
}

say "S4-B gate"
window 2240
writers
batches; MAX0=$MAXB
pins
[ -d "$W" ] && [ -f "$W/backup-dir" ] || halt "no S4-A state" 3
B=$(cat "$W/backup-dir")
[ -f "$W/offhost.ok" ] || halt "off-host copy not verified" 3
[ "$(cut -d' ' -f1 "$W/offhost.ok")" = "$(cut -d' ' -f1 "$B"/afldb_prod-*.dump.sha256)" ] || halt "off-host marker does not match the backup" 3
echo "backup $B; off-host verified: $(cat "$W/offhost.ok")"
[ ! -e "$W/plan-sitting.json" ] || halt "plan-sitting.json exists (B already ran?)" 3

say "S4-B before-state (read-only)"
ro -c "BEGIN READ ONLY; $SNAPSQL ROLLBACK;" > "$W/snap-pre.txt" || halt "snap pre failed" 4
wc -l < "$W/snap-pre.txt"
digest "$W/digest-before.txt"
diff -u "$SEAL/expected-post.txt" "$W/digest-before.txt" || halt "348 digest before the repair is not expected-post (drift since the load)" 5
echo "348 digest before = expected-post"

say "S4-B plan (read-only)"
repair plan --expect-database afldb_prod --out "$W/plan-sitting.json"; rc=$?; echo "plan rc=$rc"
[ "$rc" = 0 ] || halt "plan refused rc $rc; no write" 5
sha256sum "$W/plan-sitting.json"
"$PY" - "$W/plan-sitting.json" "$EXP" <<'PY' || halt "plan differs from the approval; no write" 5
import json, sys
p = json.load(open(sys.argv[1])); exp = sys.argv[2]; bad = []
def want(name, got, expected):
    print(f"  {name}: {got!r}" + ("" if got == expected else f"  EXPECTED {expected!r}"))
    if got != expected: bad.append(name)
want("plan_sha256", p["plan_sha256"], exp)
want("rule_sha256", p["rule_sha256"], "b44d9fa04874ce0c5b330fb35a05358622a01003172b4e761b59840790f65446")
want("target db/user", (p["target"]["database"], p["target"]["user"]), ("afldb_prod", "afldb_import"))
want("population", p["population"], 425)
want("updates", len(p["updates"]), 423)
want("updates_by_target", p["updates_by_target"], {"brisbane-bears": 146, "brisbane-lions": 277})
want("already correct", len(p["unchanged_ids"]), 0)
want("kept_null", sorted((k[0], k[1].rsplit("/", 2)[-2], k[2], k[3]) for k in p["kept_null"]),
     [(1978, "rory_hilton", 1996, "national"), (2001, "tim_notting", 1996, "national")])
want("problems", p["problems"], [])
slug = {u[0]: u[4] for u in p["updates"]}
want("6823/6824/6826", [slug.get(i) for i in (6823, 6824, 6826)], ["brisbane-lions"] * 3)
want("club ids", p["clubs"], {"brisbane-bears": 2, "brisbane-lions": 3})
print("PLAN CHECK: " + ("PASS" if not bad else "FAIL " + ",".join(bad)))
sys.exit(1 if bad else 0)
PY

printf '%s\n' "$CHECKSQL" | ro > "$W/checks-pre.out" || halt "checks query failed before apply; no write" 4
cat "$W/checks-pre.out"

say "S4-B final gate before apply"
window 2240
writers
batches
[ "$MAXB" = "$MAX0" ] || halt "import_batches moved during the sitting ($MAX0 -> $MAXB)" 3

say "S4-B apply --dry-run"
repair apply --expect-database afldb_prod --expect-plan-sha256 "$EXP" --dry-run | tee "$W/apply-dry.out"; rc=${PIPESTATUS[0]}; echo "dry-run rc=$rc"
[ "$rc" = 0 ] && grep -q "^DRY RUN: 423 rows would change; after-state to update = 0, problems = 0" "$W/apply-dry.out" || halt "dry run not as expected; no write" 6

say "S4-B APPLY"
repair apply --expect-database afldb_prod --expect-plan-sha256 "$EXP" | tee "$W/apply.out"; rc=${PIPESTATUS[0]}; echo "apply rc=$rc"
if [ "$rc" != 0 ] || ! grep -q "^APPLY: COMMITTED 423 rows; import_batches.id = " "$W/apply.out"; then
  batches
  halt "APPLY did not commit as expected (rc $rc); the tool rolls back on refusal; report to owner" 7
fi
BATCH=$(sed -n 's/^APPLY: COMMITTED 423 rows; import_batches.id = //p' "$W/apply.out"); echo "batch=$BATCH"

say "S4-B verify"
repair verify --expect-database afldb_prod | tee "$W/verify.out"; rc=${PIPESTATUS[0]}; echo "verify rc=$rc"
[ "$rc" = 0 ] && grep -q "^VERIFY: RULE-CONSISTENT" "$W/verify.out" || rollback_path "verify not RULE-CONSISTENT"

say "S4-B apply again (must be a no-op)"
repair apply --expect-database afldb_prod --expect-plan-sha256 "$EXP" | tee "$W/apply-again.out"; rc=${PIPESTATUS[0]}; echo "apply-again rc=$rc"
[ "$rc" = 0 ] && grep -q "^APPLY: NOTHING TO APPLY" "$W/apply-again.out" || rollback_path "second apply not NOTHING TO APPLY"

say "S4-B read-only checks"
printf '%s\n' "$CHECKSQL" | ro > "$W/checks.out" || rollback_path "check query failed"
cat "$W/checks.out"
grep -qx 'brisbane|2|146' "$W/checks.out" && grep -qx 'brisbane|3|277' "$W/checks.out" && grep -qx 'brisbane|NULL|2' "$W/checks.out" \
  && grep -qx 'null_ids|1978,2001' "$W/checks.out" && grep -qx 'picks_total|6853' "$W/checks.out" \
  && grep -qx "max_batch|$BATCH" "$W/checks.out" && [ "$BATCH" = "$((MAX0 + 1))" ] || rollback_path "row/batch checks"
echo "row and batch checks PASS"
ro -c "BEGIN READ ONLY; $SNAPSQL ROLLBACK;" > "$W/snap-post.txt" || rollback_path "snap post failed"
"$PY" - "$W/snap-pre.txt" "$W/snap-post.txt" "$W/plan-sitting.json" <<'PY' || rollback_path "column diff"
import json, sys
def load(f):
    return {int(i): (c, m) for i, c, m in (l.rstrip("\n").split("|") for l in open(f) if l.strip())}
pre, post, plan = load(sys.argv[1]), load(sys.argv[2]), json.load(open(sys.argv[3]))
want = {u[0]: str(u[5]) for u in plan["updates"]}
added, removed = set(post) - set(pre), set(pre) - set(post)
other = [i for i in pre if i in post and pre[i][1] != post[i][1]]
club = {i: (pre[i][0], post[i][0]) for i in pre if i in post and pre[i][0] != post[i][0]}
ok_club = club == {i: ("N", c) for i, c in want.items()}
print(f"  rows pre {len(pre)} post {len(post)}; added {len(added)}; removed {len(removed)}")
print(f"  rows with any column other than club_id changed: {len(other)}")
print(f"  club_id changes: {len(club)} (NULL->2 {sum(1 for v in club.values() if v == ('N','2'))}, NULL->3 {sum(1 for v in club.values() if v == ('N','3'))}); exactly the planned ids and clubs: {ok_club}")
ok = not added and not removed and not other and ok_club
print("COLUMN DIFF: " + ("PASS" if ok else "FAIL"))
sys.exit(0 if ok else 1)
PY
digest "$W/digest-after.txt"
diff "$SEAL/expected-post.txt" "$W/digest-after.txt"
check_digest_post_only_facts_picks "$W/digest-after.txt" || rollback_path "348 digest differs outside facts_picks (or not at all)"
echo "348 digest after: differs from expected-post in facts_picks only"
sha256sum "$W"/*
say "S4-B done: PASS"
