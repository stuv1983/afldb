#!/usr/bin/env bash
#
# D-R2 / ISSUE-352 (c23b; revision 2, c24 stream K: AFLDB_ALARM_SUBJECT, review RB L-6) (PROPOSED, NOT INSTALLED ANYWHERE): the alarm sender for the off-host endpoint M, used as
# AFLDB_ALARM_CMD=/home/arm/afldb-ops/alarm-email.sh (QUALIFY-OFFHOST §3: the alarm hook path) and, as a root-owned copy, by root's
# restore-verification and disk checks. It keeps the existing alarm route's contract: the message arrives on stdin, delivery goes
# to the owner's mailbox through an authenticated SMTP relay, credentials live in an `alarm-smtp.env` file of mode 0600, and the
# script exits non-zero when it could not send (the callers turn that into exit 4).
#
# Why a new sender: streamanator's sender is not in the repository, and bytes or credentials taken from streamanator are not
# acceptable on M (QUALIFY-OFFHOST Q3: nothing streamanator's arm held). M's relay credential is a NEW one, created by the owner
# at the relay for M only.
#
# The env file is DATA, never sourced. It holds KEY=VALUE lines only:
#   AFLDB_SMTP_HOST=<relay host>   AFLDB_SMTP_PORT=587 (STARTTLS) or 465 (implicit TLS)
#   AFLDB_SMTP_USER=<login>        AFLDB_SMTP_PASS=<secret>
#   AFLDB_ALARM_FROM=<sender>      AFLDB_ALARM_TO=<owner mailbox>
# Its location: AFLDB_ALARM_ENV, default <this script's directory>/alarm-smtp.env. It must be a regular file owned by the caller,
# mode 0600, or nothing is sent.
#
# Subject (rev 2, review RB L-6): AFLDB_ALARM_SUBJECT, when set by the caller, replaces the default "AFLDB alarm from <host>", so
# the weekly heartbeat and the RECEIPT staleness alarm are told apart from a pull failure in the inbox. Only printable ASCII is
# kept (CR, LF and every other control character are dropped: no header injection) and it is cut to 120 characters; empty after
# that means the default subject.
#
# Test switches (disposable infrastructure only): AFLDB_ALARM_DRYRUN=1 composes and prints the message and sends nothing;
# AFLDB_ALARM_TEST_PLAINTEXT=1 allows an unencrypted session, and only to 127.0.0.1.
#
set -uo pipefail
ENVF="${AFLDB_ALARM_ENV:-$(cd "$(dirname "$0")" && pwd)/alarm-smtp.env}"
# The program is passed with -c so that stdin stays the alarm message.
PROG=$(cat <<'PY'
import os, socket, ssl, smtplib, stat, sys, time
from email.message import EmailMessage
from email.utils import formatdate, make_msgid

envf = sys.argv[1]
def die(msg, rc=1):
    print("alarm-email: NOT sent: " + msg, file=sys.stderr); sys.exit(rc)

body = sys.stdin.buffer.read(65536).decode("utf-8", "replace")
if not body.strip():
    body = "(empty alarm message)\n"
try:
    st = os.lstat(envf)
except OSError as e:
    die("cannot stat %s: %s" % (envf, e.strerror))
if not stat.S_ISREG(st.st_mode) or st.st_uid != os.getuid() or (st.st_mode & 0o777) != 0o600:
    die("%s must be a regular file owned by uid %d with mode 0600" % (envf, os.getuid()))
cfg = {}
with open(envf, encoding="utf-8") as f:
    for n, line in enumerate(f, 1):
        line = line.rstrip("\r\n")
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        k, sep, v = line.partition("=")
        if not sep or not k.strip().isidentifier():
            die("line %d of the env file is not KEY=VALUE" % n)
        cfg[k.strip()] = v
need = ["AFLDB_SMTP_HOST", "AFLDB_SMTP_PORT", "AFLDB_SMTP_USER", "AFLDB_SMTP_PASS", "AFLDB_ALARM_FROM", "AFLDB_ALARM_TO"]
missing = [k for k in need if not cfg.get(k)]
if missing:
    die("env file lacks " + ", ".join(missing))
host, user, pw = cfg["AFLDB_SMTP_HOST"], cfg["AFLDB_SMTP_USER"], cfg["AFLDB_SMTP_PASS"]
try:
    port = int(cfg["AFLDB_SMTP_PORT"])
except ValueError:
    die("AFLDB_SMTP_PORT is not a number")

me = socket.gethostname()
msg = EmailMessage()
msg["From"] = cfg["AFLDB_ALARM_FROM"]
msg["To"] = cfg["AFLDB_ALARM_TO"]
subj = "".join(ch for ch in os.environ.get("AFLDB_ALARM_SUBJECT", "") if 32 <= ord(ch) < 127)[:120].strip()
msg["Subject"] = subj or ("AFLDB alarm from %s" % me)
msg["Date"] = formatdate(localtime=False)
msg["Message-ID"] = make_msgid(domain=me if "." in me else None)
msg.set_content("Host: %s\nTime (UTC): %s\n\n%s" % (me, time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), body))

if os.environ.get("AFLDB_ALARM_DRYRUN") == "1":
    print("alarm-email: DRY RUN, nothing sent; relay %s:%d user %s; message follows" % (host, port, user))
    print(msg.as_string().replace(pw, "<redacted>"))
    sys.exit(0)

plaintext = os.environ.get("AFLDB_ALARM_TEST_PLAINTEXT") == "1"
if plaintext and host != "127.0.0.1":
    die("AFLDB_ALARM_TEST_PLAINTEXT=1 is allowed only for 127.0.0.1", 2)
ctx = ssl.create_default_context()   # certificate and host name are verified; no option turns this off outside the test switch
try:
    if port == 465 and not plaintext:
        s = smtplib.SMTP_SSL(host, port, timeout=30, context=ctx)
    else:
        s = smtplib.SMTP(host, port, timeout=30)
        s.ehlo()
        if not plaintext:
            s.starttls(context=ctx); s.ehlo()
    s.login(user, pw)
    refused = s.send_message(msg)
    s.quit()
except (OSError, smtplib.SMTPException, ssl.SSLError) as e:
    die("%s: %s" % (type(e).__name__, str(e).replace(pw, "<redacted>")))
if refused:
    die("relay refused recipients: %s" % ", ".join(refused))
print("alarm-email: sent to %s via %s:%d" % (cfg["AFLDB_ALARM_TO"], host, port))
PY
)
exec /usr/bin/python3 -I -c "$PROG" "$ENVF"
