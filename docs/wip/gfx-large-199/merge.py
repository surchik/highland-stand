#!/usr/bin/env python3
"""Merge the five areas of the large batch. usage: merge.py <base> <worktrees folder> <out> area..."""
import subprocess, sys, shutil, tempfile, os
base, wt, out, areas = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
cur = os.path.join(tempfile.mkdtemp(), 'cur.html'); shutil.copy(base, cur)
for a in areas:
    r = subprocess.run(['git', 'merge-file', '-p', cur, base, f'{wt}/l-{a}/index.html'], capture_output=True)
    print(a, 'conflicts:', r.returncode); assert r.returncode == 0
    open(cur, 'wb').write(r.stdout)
t = open(cur).read()
old = """// (polish 359) Stepanakert 1992 by night is held as it was to the last pixel: its clouds and birds pass the moon as they
// did, its machines keep the old smoke and the old box (e6Held). This is the one switch: return false here to give that
"""
new = """// (polish 359) Stepanakert 1992 by night is held as it was: its clouds and birds pass the moon as they did, its machines
// keep the old smoke and the old box (e6Held); not held since polish 361 is how a machine looks from ahead and from
// behind, which is one drawing on every field. This is the one switch: return false here to give that
"""
assert t.count(old) == 1; t = t.replace(old, new); open(out, 'w').write(t)
