#!/usr/bin/env python3
"""The 28 December rehearsals. WORKSTATION (Git Bash):  python run.py d4p4 <REV> <RID> caps|vm   |   python run.py qbs <REV> <RID>

It runs LAST cycle's drivers (../../../cycle-20261227/351/rehearsals/{derive,d4p4-derived,qbs-derived}.py, unchanged; their header explains them) after the
exact replacements below: names, label and workspace of this cycle, and the shared queue q.sh (lane heavy for ordinary containers, lane vm for the emulated
machines). <RID>-derived.diff, written beside this file, shows every line that differs from the committed harness. The image c1228-351-qemu:1 is built from
last cycle's vm/ directory, unchanged. qbs talks to the host in many short connections, so one connection holds the vm slot for its whole length;
set DEV_SSH_TARGET (user@host) and DEV_SSH_KEY (key file) for it.
"""
import os, subprocess, sys, time, types
HERE = os.path.dirname(os.path.abspath(__file__)); OLD = os.path.join(HERE, '..', '..', '..', 'cycle-20261227', '351', 'rehearsals')
Q = '/mnt/ssd/afldb-cycle-20261228/q.sh'
def load(name):
    t = open(os.path.join(OLD, name), encoding='utf-8').read()
    for a, b in (('/mnt/ssd/afldb-cycle-20261227/heavy.sh 351:d4p4 --', f'{Q} heavy 351:d4p4 --'), ('nice -n 15 timeout 7200', f'{Q} vm 351:d4p4 -- nice -n 15 timeout 7200'),
                 ('cycle-20261227', 'cycle-20261228'), ('cycle=20261227', 'cycle=20261228'), ('c1227-351', 'c1228-351')): t = t.replace(a, b)
    return compile(t, name, 'exec')
what, sys.argv = sys.argv[1], [os.path.join(HERE, 'x')] + sys.argv[2:]
m = types.ModuleType('derive'); m.__file__ = os.path.join(HERE, 'derive.py'); exec(load('derive.py'), m.__dict__); sys.modules['derive'] = m
hold = None
if what == 'qbs':
    rid = sys.argv[2]
    if not (os.environ.get('DEV_SSH_KEY') and os.environ.get('DEV_SSH_TARGET')): sys.exit('STOP set DEV_SSH_TARGET and DEV_SSH_KEY')
    ssh = ['ssh', '-o', 'BatchMode=yes', '-i', os.environ['DEV_SSH_KEY'], os.environ['DEV_SSH_TARGET']]
    # the slot is held until this process closes the connection's input, at most 100 minutes
    hold = subprocess.Popen(ssh + [f"{Q} vm 351:{rid} -- bash -c 'echo HELD; read -r -t 6000 x; echo FREED'"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
    if hold.stdout.readline().strip() != 'HELD': sys.exit('STOP no vm slot')
    print('vm slot held', time.strftime('%FT%TZ', time.gmtime()), flush=True); time.sleep(9)
try:
    exec(load(f'{what}-derived.py'), {'__name__': '__main__', '__file__': os.path.join(HERE, f'{what}-derived.py')})
finally:
    if hold: hold.stdin.write('done\n'); hold.stdin.close(); print('vm slot', hold.stdout.read().strip(), flush=True)
