"""Shared by d4p4-derived.py and qbs-derived.py: take harness bytes from git, apply exact-count replacements, write the difference beside the run file."""
import difflib, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)).replace('\\', '/')
WS = '/mnt/ssd/afldb-cycle-20261227/351'
def show(rev, path): return subprocess.run(['git', '-C', HERE, 'show', f'{rev}:{path}'], check=True, capture_output=True).stdout.decode().replace('\r', '')
def sub(text, reps):
    for old, new, n in reps:
        if text.count(old) != n: sys.exit(f'STOP expected {n} of: {old[:140]!r}, found {text.count(old)}')
        text = text.replace(old, new)
    return text
def diff(rid, rev, files):
    with open(f'{HERE}/{rid}-derived.diff', 'w', encoding='utf-8', newline='\n') as f:
        for n, a, b in files:
            f.writelines(l if l.endswith('\n') else l + '\n' for l in difflib.unified_diff(a.splitlines(True), b.splitlines(True), f'{rev[:12]}/{n}', f'derived/{n}', n=0))
def write(path, text): open(path, 'w', encoding='utf-8', newline='\n').write(text)
def top(): return subprocess.run(['git', '-C', HERE, 'rev-parse', '--show-toplevel'], check=True, capture_output=True, text=True).stdout.strip()
def bash(script, args, env): return subprocess.run([os.environ.get('BASH_EXE', 'bash'), script.replace('\\', '/'), *args], env=env).returncode
