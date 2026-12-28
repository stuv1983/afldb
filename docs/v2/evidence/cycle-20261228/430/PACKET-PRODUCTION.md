# ISSUE-430 packet, production proxy: log rules and the Referrer-Policy rule

**Status: PREPARED FROM THE REPOSITORY ONLY, NOT INSTALLED. Production was not contacted.** Attended by the owner, on the production host, with
its own approval. About 10 minutes, no downtime (a reload keeps connections). Replaces the logging-only packet of 27 December.
DEV has its own packet: [PACKET-DEV.md](PACKET-DEV.md). Do DEV first.

**What changes**, by `deploy/host-policy/prod-caddy-log-filter.patch` (15 lines added, 2 removed), and nothing else:

1. **Logging:** the three rules that `deploy/Caddyfile.production` gained after November: two router request headers and one redirect response header,
   each of which repeats a page address.
2. **One header:** `Referrer-Policy` becomes `?Referrer-Policy` in the beta and the apex site: set only when the response has none, so a stricter
   value of the application reaches the browser. **The release candidate `3439bb3f` does not send a stricter value yet**, so this part shows no effect on
   production until a later release does. It is safe to install before.

It does not bring the fixtures path (ISSUE-411): a release that carries ISSUE-411 still installs the whole `deploy/Caddyfile.production`, which
has all of this too. If that release comes first, this packet is not needed.

**The live file is assumed, not known.** Step 1 expects `f00859d5...`, the version recorded as installed in November 2026 and the one in `3439bb3f`.
**If it differs, STOP**: nothing has changed; compare the live file with `git log -- deploy/Caddyfile.production` and have the patch remade for it.
Checked on Caddy 2.11.9 and on 2.11.4, the last version recorded on production. Step 2 validates with the installed one.

**Who must re-pin after an installation:** the kernel sitting's `r6-pre-verify.sh` and `r6-post-verify.sh` expect `f00859d5...` and would report the new
file, `23af2d5b...`, as a failure. Whoever prepares that sitting updates both and has them reviewed. No pin was changed here, and none in `3439bb3f`.

**STOP** at any result other than the expected one. Before step 3 nothing has changed; after it, run the rollback. Each block stops at its first
error; **only its last word in capitals means it finished**. Do not run it during a release, a backup or the settle.

## 1. Prepare (root shell: `sudo -i`, on its own)

```bash
REV=PUT-THE-FULL-MERGED-COMMIT-SHA-HERE
( set -eu
  [ ! -e /root/afldb-430-prod ] || { echo "STOP: /root/afldb-430-prod already exists"; exit 1; }
  mkdir -m 700 /root/afldb-430-prod; cd /root/afldb-430-prod
  git clone --quiet --no-checkout https://github.com/stuv1983/afldb.git repo
  git -C repo show "$REV:deploy/host-policy/prod-caddy-log-filter.patch" > prod-caddy-log-filter.patch
  cp /etc/caddy/Caddyfile Caddyfile.old; cp Caddyfile.old Caddyfile.new
  patch --fuzz=0 Caddyfile.new prod-caddy-log-filter.patch
  cat > SHA256SUMS <<'SUMS'
f00859d5c834be09f064d516ea4fa12612da379e377128e784b3523016a6086d  Caddyfile.old
23af2d5bc534644be6c86d9066795b5138f2015ca5d819a5e74b0a63a47c8cec  Caddyfile.new
8bd5ec9d436abdaa2b44da94590a0c1ad5e37bdf70e881c18b5115bb9ea2b535  prod-caddy-log-filter.patch
SUMS
  sha256sum -c SHA256SUMS; echo PREPARED )
```

Expected: three `OK` lines, then `PREPARED`. If the directory exists from an attempt that never reached step 3, move it aside
(`mv /root/afldb-430-prod /root/afldb-430-prod.old`) and repeat.

## 2. Validate as the service's own user

```bash
( set -eu; cd /root/afldb-430-prod; rm -f validated; sha256sum -c --quiet SHA256SUMS; cmp Caddyfile.old /etc/caddy/Caddyfile
  install -m 0644 -o root -g root Caddyfile.new /etc/caddy/Caddyfile.new
  runuser -u caddy -- env HOME=/var/lib/caddy caddy validate --config /etc/caddy/Caddyfile.new --adapter caddyfile
  sha256sum Caddyfile.new > validated; echo VALIDATED )
```

Expected: `Valid configuration`, `VALIDATED`; a line `HTTP request failed ... validation complete` among them is harmless (the validation starts and
ends a health check). Otherwise `rm -f /etc/caddy/Caddyfile.new` and stop.

## 3. Install and reload

```bash
( set -eu; cd /root/afldb-430-prod; sha256sum -c validated; cmp Caddyfile.old /etc/caddy/Caddyfile; cmp Caddyfile.new /etc/caddy/Caddyfile.new
  mv /etc/caddy/Caddyfile.new /etc/caddy/Caddyfile; systemctl reload caddy; echo RELOADED )
```

Expected: `RELOADED`. If the block stopped at `sha256sum` (step 2 did not finish) or `cmp`, nothing changed. If the reload failed, Caddy still runs the old configuration but the new
file is on disk: run the rollback.

## 4. Verify

```bash
at() { curl -s -o /dev/null -w '%{http_code}\n' --resolve beta.afldb.com:443:127.0.0.1 "$@"; }
systemctl is-active caddy                                                                    # active
at https://beta.afldb.com/api/health                                                         # 200
at -H 'Next-Url: /probe430marker' -H 'Next-Router-State-Tree: probe430marker' 'https://beta.afldb.com/players?q=probe430marker'   # 307 (the beta gate)
sleep 1; tail -n 200 /var/log/caddy/afldb-access.log | grep -c '"uri":"/players"'            # 1 or more
tail -n 200 /var/log/caddy/afldb-access.log | grep -c probe430marker                         # 0
policy() { curl -s -o /dev/null -D - --resolve "$1:443:127.0.0.1" "https://$1$2" | tr -d '\r' | grep -i '^referrer-policy'; }
policy beta.afldb.com /beta; policy afldb.com /                                              # one line each: strict-origin-when-cross-origin
policy beta.afldb.com "/beta/verify?token=$(printf 'probe430%.0s' 1 2 3 4)"                   # one line: what the application sends (see "One header")
ls -l /var/log/caddy                                                                         # every file still caddy:caddy, mode 0600
```

The token above is made up; opening that page reads and changes nothing in the database. Then open the site in a browser and sign in. Routing,
the other headers and certificates are untouched: `caddy adapt` of the old and the new file differs only under `logging` and in that one header.

## 5. Rollback

```bash
( set -eu; cd /root/afldb-430-prod; sha256sum -c --quiet SHA256SUMS
  cmp -s Caddyfile.new /etc/caddy/Caddyfile || cmp -s Caddyfile.old /etc/caddy/Caddyfile || { echo "STOP: the live file is neither of the two packet files"; exit 1; }
  install -m 0644 -o root -g root Caddyfile.old /etc/caddy/Caddyfile; systemctl reload caddy; echo ROLLED-BACK )
```

Expected: `ROLLED-BACK`. `STOP` means someone changed the live file after step 3: nothing was overwritten; compare the files by hand.
After a rollback the three log rules and the header rule are gone again.

## 6. Not covered

The logs already written are not changed or deleted by this packet. Retention is a separate owner decision (ISSUE-362 O-1).
