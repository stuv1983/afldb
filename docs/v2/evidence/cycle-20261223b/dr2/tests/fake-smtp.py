#!/usr/bin/env python3
# TEST-ONLY fake SMTP relay for t-dr2-components.sh (c23b, stream B). It listens on 127.0.0.1 only, offers AUTH but no STARTTLS,
# accepts everything, and appends each message (and the login name, never the password) to <capture-file>.
#   fake-smtp.py <port> <capture-file>
import base64, socketserver, sys

PORT, OUT = int(sys.argv[1]), sys.argv[2]


class Handler(socketserver.StreamRequestHandler):
    def say(self, text):
        self.wfile.write((text + "\r\n").encode()); self.wfile.flush()

    def handle(self):
        self.say("220 fake-smtp ready")
        in_data, buf = False, []
        while True:
            raw = self.rfile.readline()
            if not raw:
                return
            line = raw.decode("utf-8", "replace").rstrip("\r\n")
            if in_data:
                if line == ".":
                    in_data = False
                    with open(OUT, "a", encoding="utf-8") as f:
                        f.write("\n".join(buf) + "\n=====END\n")
                    buf = []
                    self.say("250 queued")
                else:
                    buf.append(line[1:] if line.startswith("..") else line)
                continue
            up = line.upper()
            if up.startswith("EHLO") or up.startswith("HELO"):
                self.wfile.write(b"250-fake-smtp\r\n250 AUTH PLAIN LOGIN\r\n"); self.wfile.flush()
            elif up.startswith("AUTH PLAIN"):
                parts = line.split()
                who = base64.b64decode(parts[2]).split(b"\0")[1].decode() if len(parts) > 2 else "?"
                with open(OUT, "a", encoding="utf-8") as f:
                    f.write("AUTH user=%s\n" % who)
                self.say("235 accepted")
            elif up.startswith("MAIL") or up.startswith("RCPT") or up.startswith("RSET") or up == "NOOP":
                self.say("250 ok")
            elif up == "DATA":
                in_data = True; self.say("354 end with <CRLF>.<CRLF>")
            elif up == "QUIT":
                self.say("221 bye"); return
            else:
                self.say("502 not implemented")


socketserver.ThreadingTCPServer.allow_reuse_address = True
with socketserver.ThreadingTCPServer(("127.0.0.1", PORT), Handler) as server:
    server.serve_forever()
