# Reading the installed update unit of the droplet agent (for the owner; NOT RUN)

ISSUE-351, finding A09. RUNBOOK §4c describes the timer from the **public** source of the package. What is installed on production was never read. This block reads it. It changes nothing, starts and stops
nothing, and needs a separate approval, because it contacts production. Run it in an owner `[ADM-ROOT]` session, not at minute 16 to 18 of an hour.

```bash
# BLOCK agent-read [ADM-ROOT] (read-only)
for u in droplet-agent-update.timer droplet-agent-update.service droplet-agent.service; do echo "== $u"; systemctl cat --no-pager "$u"; systemctl show -p LoadState,ActiveState,UnitFileState,FragmentPath,DropInPaths,Result,NextElapseUSecRealtime,LastTriggerUSec "$u"; done
f=$(systemctl show -p ExecStart --value droplet-agent-update.service | grep -oE "/[^ ;]+" | while read -r p; do [ -f "$p" ] && case $p in *sh|*update*) echo "$p";; esac; done | grep -vE "/(ba|da)?sh$" | head -n 1); echo "== ${f:-no script found: read the unit text above}"
[ -n "$f" ] && [ -f "$f" ] && { ls -l -- "$f"; sha256sum -- "$f"; head -c 20000 -- "$f"; }
dpkg-query -W -f='${Package} ${Version} ${Status}\n' droplet-agent; echo "== end"
```

If no script is found, read the file that the unit text names by hand: `ls -l`, `sha256sum`, `cat`.

**What to compare with §4c:** the timer's calendar, `Persistent` and random delay; that stopping the timer does not stop a running update; whether the script restarts other services or asks for a reboot;
whether a package update starts the timer again. Any difference: correct §4c before the first pause. Keep the output private: it describes the host.
