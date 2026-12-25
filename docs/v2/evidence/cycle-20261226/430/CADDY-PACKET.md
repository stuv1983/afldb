# ISSUE-430 owner packet: keep query values out of DEV's Caddy logs

**Status: PREPARED, NOT INSTALLED. Attended by the owner; DEV host streamanator only.** About 5 minutes, no downtime (a reload
keeps connections). It changes logging only: the adapted configuration is identical outside `logging`.

**Why:** DEV's live `/etc/caddy/Caddyfile` is not the repository's `deploy/Caddyfile`. It logs with plain `format json`, so every
search text, club filter, sign-in token (`/beta/verify?token=…`) and invite token reaches `/var/log/caddy/afldb-access.log`,
although a comment in it says otherwise. The ISSUE-362 filter was only ever installed on production.

**Diff:** `deploy/host-policy/dev-caddy-log-filter.patch` (37 lines added, 2 removed): the filter of `deploy/Caddyfile`, imported by
the site log and by the global log. It does not bring the path rules (ISSUE-357) or any other part of `deploy/Caddyfile`.

```text
bff32c85854903372a5b12ea3e1e708503f7ac0e4e851e8dd999cabaf5c9e702  Caddyfile.old
4e716618a117dfa453c72f56eb24e09e216681d48fc4ac5724670e421b6200df  Caddyfile.new
cfb117be51965543c64f7f1098f7842b6a36886b90612aedc594ffb021e7c560  dev-caddy-log-filter.patch
```

**STOP** at any result other than the expected one. Before step 3 nothing has changed; after it, run the rollback.

## 1. Prepare (root shell: `sudo -i`, on its own)

```bash
REV=<full merged commit SHA>
mkdir -m 700 /root/afldb-430 && cd /root/afldb-430
git clone --quiet --no-checkout https://github.com/stuv1983/afldb.git repo
git -C repo show "$REV:deploy/host-policy/dev-caddy-log-filter.patch" > dev-caddy-log-filter.patch
cp /etc/caddy/Caddyfile Caddyfile.old && cp Caddyfile.old Caddyfile.new
patch --fuzz=0 Caddyfile.new dev-caddy-log-filter.patch
sha256sum Caddyfile.old Caddyfile.new dev-caddy-log-filter.patch     # the three hashes above
```

## 2. Validate as the service's own user

```bash
install -m 0644 -o root -g root Caddyfile.new /etc/caddy/Caddyfile.new
runuser -u caddy -- env HOME=/var/lib/caddy caddy validate --config /etc/caddy/Caddyfile.new --adapter caddyfile; echo "exit $?"
```

Expected: `Valid configuration`, `exit 0`. Otherwise `rm /etc/caddy/Caddyfile.new` and stop.

## 3. Install and reload

```bash
mv /etc/caddy/Caddyfile.new /etc/caddy/Caddyfile && systemctl reload caddy; echo "exit $?"   # exit 0
```

A configuration Caddy refuses leaves the old one running, but the new file on disk: run the rollback.

## 4. Verify

```bash
systemctl is-active caddy                                                                    # active
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8090/api/health                    # 200
curl -s -o /dev/null -w '%{http_code}\n' 'http://127.0.0.1:8090/players?q=probe430marker'    # 307 (the beta gate)
sleep 1; tail -n 200 /var/log/caddy/afldb-access.log | grep -c '"uri":"/players"'            # 1 or more
tail -n 200 /var/log/caddy/afldb-access.log | grep -c probe430marker                         # 0
```

**Expected logging afterwards:** one JSON line per request as before (address, method, path, status, size, timing). Gone: query
strings, invite tokens, everything after the origin in `Referer`, the query in `Location`, `Refresh` and `X-Action-Redirect`, and
the `X-Nextjs-Rewritten-Query` header. Error records in `journalctl -u caddy` are filtered the same way.

## 5. Rollback

```bash
cd /root/afldb-430 && install -m 0644 -o root -g root Caddyfile.old /etc/caddy/Caddyfile && systemctl reload caddy; echo "exit $?"
sha256sum /etc/caddy/Caddyfile     # bff32c85…
```

DEV then logs query values again.

## 6. Not covered: the logs already written

Up to six files (20 MiB each, `roll_keep 5`) of unfiltered history stay in `/var/log/caddy`, readable by root and `caddy` only.
Deleting them is a separate owner decision; they otherwise roll away with traffic.
