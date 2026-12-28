#!/usr/bin/env bash
# AFLDB-ISSUE-352: server half of the real sftp test (loopback.ps1 is the client half). Linux, not root.
# An sshd of its own on 127.0.0.1 with throw-away keys, serving an export directory written by the archive tool's own code.
# It never touches the system's sshd. Everything is below WORK; "stop" ends only the sshd started here.
#   loopback-server.sh start WORK PORT CLIENT_KEY.pub TOOL     TOOL = tools/maintenance/archive/afldb_archive.py
#   loopback-server.sh add   WORK NAME TOOL                    one more encrypted dump
#   loopback-server.sh key   WORK                              writes WORK/owner.asc (throw-away private key) and WORK/sums; prints the key id
#   loopback-server.sh taker WORK SCRIPT                       runs afldb-archive-taker.sh on what this sshd wrote to the journal
#   loopback-server.sh stop  WORK
set -euo pipefail
op=$1 work=$2
[[ $work == /*/* ]] || { echo 'WORK must be an absolute path below another directory' >&2; exit 2; }

add() {  # name tool
  [[ -d $work/gnupg ]] || {
    mkdir -m 700 "$work/gnupg"
    GNUPGHOME=$work/gnupg gpg --batch --quiet --passphrase '' --quick-gen-key 'AFLDB loopback test' rsa3072 encrypt 1d
  }
  mkdir -p "$work/dumps" "$work/export"
  { printf 'PGDMP synthetic '; head -c 3000000 /dev/urandom; } > "$work/plain-$1"
  GNUPGHOME=$work/gnupg gpg --batch --quiet --trust-model always --recipient 'AFLDB loopback test' --output "$work/dumps/$1.gpg" --encrypt "$work/plain-$1"
  python3 -B - "$2" "$work" <<'PY'
import hashlib, importlib.util, os, sys, types
spec = importlib.util.spec_from_file_location('afldb_archive', sys.argv[1])
tool = importlib.util.module_from_spec(spec); sys.modules['afldb_archive'] = tool; spec.loader.exec_module(tool)
work = sys.argv[2]
entries = {}
for stored in os.listdir(f'{work}/dumps'):
    data = open(f'{work}/dumps/{stored}', 'rb').read()
    entries[stored.removesuffix('.gpg')] = {'stored': stored, 'stored_sha256': hashlib.sha256(data).hexdigest(), 'stored_bytes': len(data)}
cfg = types.SimpleNamespace(export_dir=f'{work}/export', database='afldb_prod', export_reserve_gib=0, export_keep=30, max_export_gib=1)
fd = os.open(f'{work}/dumps', os.O_RDONLY)
archive = object.__new__(tool.Archive)  # its export code alone, without a configured destination
archive.cfg, archive.tag, archive.probe = cfg, '20261227T000000Z-1', tool.Probe()
archive.export({'dumps': fd}, entries)
PY
}

case $op in
  start)
    port=$3 pub=$4 tool=$5
    mkdir -m 700 "$work"
    for d in 20261225 20261226; do add "afldb_prod-$d-041000.dump" "$tool"; done
    ssh-keygen -q -t ed25519 -N '' -f "$work/host" -C loopback
    ssh-keygen -q -t ed25519 -N '' -f "$work/otherhost" -C loopback
    printf 'restrict,command="internal-sftp -R -l INFO -d %s" %s\n' "$work/export" "$(cat "$pub")" > "$work/authorized_keys"
    cat > "$work/sshd_config" <<CONF
ListenAddress 127.0.0.1:$port
HostKey $work/host
PidFile $work/sshd.pid
AuthorizedKeysFile $work/authorized_keys
AuthenticationMethods publickey
PasswordAuthentication no
KbdInteractiveAuthentication no
UsePAM no
StrictModes no
Subsystem sftp internal-sftp
CONF
    /usr/sbin/sshd -f "$work/sshd_config" -E "$work/sshd.log"
    for _ in 1 2 3 4 5 6 7 8 9 10; do [[ -s $work/sshd.pid ]] && break; sleep 0.3; done
    echo "sshd pid $(cat "$work/sshd.pid") on 127.0.0.1:$port"
    ;;
  add) add "$3" "$4" ;;
  key)
    export GNUPGHOME=$work/gnupg
    gpg --batch --quiet --yes --pinentry-mode loopback --passphrase '' --armor --output "$work/owner.asc" --export-secret-keys 'AFLDB loopback test'
    (cd "$work" && sha256sum plain-*.dump | sed 's/  plain-/  /') > "$work/sums"
    gpg --with-colons --list-keys 'AFLDB loopback test' | awk -F: '$12 ~ /e/ {print $5; exit}'
    ;;
  taker)
    printf '#!/bin/sh\ncat > %s/taker-alarm\n' "$work" > "$work/alarm"; chmod 755 "$work/alarm"
    code=0; TMPDIR=$work AFLDB_TEST_RUN=1 sh "$3" "$work/export" "$(id -un)" "${4:-4}" "$work/alarm" || code=$?
    echo "exit $code"
    ;;
  stop)
    pid=$(cat "$work/sshd.pid")
    [[ $(tr '\0' ' ' < "/proc/$pid/cmdline") == *"$work/sshd_config"* ]] || { echo "pid $pid is not this sshd" >&2; exit 1; }
    kill "$pid"; echo "stopped $pid"
    ;;
  *) echo "unknown: $op" >&2; exit 2 ;;
esac
