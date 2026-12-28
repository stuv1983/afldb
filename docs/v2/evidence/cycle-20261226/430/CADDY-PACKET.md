# ISSUE-430 owner packet: keep query values out of DEV's Caddy logs

**SUPERSEDED on 28 December 2026 by [PACKET-DEV.md](../../cycle-20261228/430/PACKET-DEV.md), which also carries the header rule. Do not use this one: the patch file has changed, so its step 1 stops.**

**Status: PREPARED, NOT INSTALLED. Attended by the owner; DEV host streamanator only.** About 5 minutes, no downtime (a reload
keeps connections). It changes logging only: the adapted configuration is identical outside `logging`.

**Why:** DEV's live `/etc/caddy/Caddyfile` is not the repository's `deploy/Caddyfile`. It logs with plain `format json`, so every
search text, club filter, sign-in token (`/beta/verify?token=…`) and invite token reaches `/var/log/caddy/afldb-access.log`,
although a comment in it says otherwise.

**Diff:** `deploy/host-policy/dev-caddy-log-filter.patch` (38 lines added, 2 removed): the filter of `deploy/Caddyfile`, imported by
the site log and by the global log. It does not bring the path rules (ISSUE-357) or any other part of `deploy/Caddyfile`.

The hashes of the old file, the new file and the patch are in step 1.

**STOP** at any result other than the expected one. Before step 3 nothing has changed; after it, run the rollback.

Each block of steps 1 to 3 and 5 stops at its first error; **only its last word in capitals means it finished**. All can be pasted again: a
step that was already done, or a file that differs, stops the block before it changes anything.

## 1. Prepare (root shell: `sudo -i`, on its own)

```bash
REV=PUT-THE-FULL-MERGED-COMMIT-SHA-HERE
( set -eu
  [ ! -e /root/afldb-430 ] || { echo "STOP: /root/afldb-430 already exists"; exit 1; }
  mkdir -m 700 /root/afldb-430; cd /root/afldb-430
  git clone --quiet --no-checkout https://github.com/stuv1983/afldb.git repo
  git -C repo show "$REV:deploy/host-policy/dev-caddy-log-filter.patch" > dev-caddy-log-filter.patch
  cp /etc/caddy/Caddyfile Caddyfile.old; cp Caddyfile.old Caddyfile.new
  patch --fuzz=0 Caddyfile.new dev-caddy-log-filter.patch
  cat > SHA256SUMS <<'SUMS'
bff32c85854903372a5b12ea3e1e708503f7ac0e4e851e8dd999cabaf5c9e702  Caddyfile.old
442ffbeadcd375aa12b2712096f56483e823e5ea8c7707579bfa15b97cefc712  Caddyfile.new
e3633d7322ed537d6159d016518c6d98c6c5f58d2f44346b7db51e984c54773d  dev-caddy-log-filter.patch
SUMS
  sha256sum -c SHA256SUMS; echo PREPARED )
```

Expected: three `OK` lines, then `PREPARED`. If the directory exists from an attempt that never reached step 3, move it aside
(`mv /root/afldb-430 /root/afldb-430.old`) and repeat.

## 2. Validate as the service's own user

```bash
( set -eu; cd /root/afldb-430; rm -f validated; sha256sum -c --quiet SHA256SUMS; cmp Caddyfile.old /etc/caddy/Caddyfile
  install -m 0644 -o root -g root Caddyfile.new /etc/caddy/Caddyfile.new
  runuser -u caddy -- env HOME=/var/lib/caddy caddy validate --config /etc/caddy/Caddyfile.new --adapter caddyfile
  sha256sum Caddyfile.new > validated; echo VALIDATED )
```

Expected: `Valid configuration`, `VALIDATED`. Otherwise `rm -f /etc/caddy/Caddyfile.new` and stop.

## 3. Install and reload

```bash
( set -eu; cd /root/afldb-430; sha256sum -c validated; cmp Caddyfile.old /etc/caddy/Caddyfile; cmp Caddyfile.new /etc/caddy/Caddyfile.new
  mv /etc/caddy/Caddyfile.new /etc/caddy/Caddyfile; systemctl reload caddy; echo RELOADED )
```

Expected: `RELOADED`. If the block stopped at `sha256sum` (step 2 did not finish) or `cmp`, nothing changed. If the reload failed, Caddy still runs the old configuration but the new
file is on disk: run the rollback.

## 4. Verify

```bash
systemctl is-active caddy                                                                    # active
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8090/api/health                    # 200
curl -s -o /dev/null -w '%{http_code}\n' 'http://127.0.0.1:8090/players?q=probe430marker'    # 307 (the beta gate)
sleep 1; tail -n 200 /var/log/caddy/afldb-access.log | grep -c '"uri":"/players"'            # 1 or more
tail -n 200 /var/log/caddy/afldb-access.log | grep -c probe430marker                         # 0
```

**Expected logging afterwards:** one JSON line per request as before (address, method, path, status, size, timing).

- Removed: the query of the request, of `Location`, `Refresh` and `X-Action-Redirect`; the invite token in those and in the path;
  everything after the origin in `Referer`; the router headers `Next-Router-State-Tree` and `Next-Url`, which repeat the page address.
- Still logged: the path of every page; whatever a visitor's own client puts in a path, so also text behind an encoded `%3F`; a
  fragment (`#...`) in `Location`; every other header (Caddy itself hides cookies and `Authorization`).

Error records in `journalctl -u caddy` are filtered the same way.

## 5. Rollback

```bash
( set -eu; cd /root/afldb-430; sha256sum -c --quiet SHA256SUMS
  cmp -s Caddyfile.new /etc/caddy/Caddyfile || cmp -s Caddyfile.old /etc/caddy/Caddyfile || { echo "STOP: the live file is neither of the two packet files"; exit 1; }
  install -m 0644 -o root -g root Caddyfile.old /etc/caddy/Caddyfile; systemctl reload caddy; echo ROLLED-BACK )
```

Expected: `ROLLED-BACK`. `STOP` means someone changed the live file after step 3: nothing was overwritten; compare the files by hand.
After a rollback DEV logs query values again.

## 6. Not covered: the logs already written

Up to six files (20 MiB each, `roll_keep 5`) of unfiltered history stay in `/var/log/caddy`, readable by root and `caddy` only.
Deleting them is a separate owner decision; they otherwise roll away with traffic.
