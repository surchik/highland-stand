#!/usr/bin/env python3
"""Merge the finished areas of the medium batch onto the base page.
usage: merge.py <base index.html> <folder with the areas' pages, m-<area>/index.html> <out.html> area...
Conflicts are settled by the hand-made table below; anything else stops the script."""
import subprocess, sys, re, shutil, tempfile, os
base, wt, out, areas = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
tmp = tempfile.mkdtemp(); cur = os.path.join(tmp, 'cur.html'); shutil.copy(base, cur)
CON = re.compile(r'^<<<<<<< [^\n]*\n(.*?)^=======\n(.*?)^>>>>>>> [^\n]*\n', re.S | re.M)
WASH = "  if (timeOfDay().dusk > 0.02) { const wash = duskSkyWash(timeOfDay(), time); ctx.drawImage(wash, 0, 0, VW, wash.height * VH / LIGHT_H); }\n"
def settle(area, a, b):
    if area == 'far' and 'hourPass.washOn' in a and WASH in b: return a + b.replace(WASH, '')
    if area == 'far' and 'H.veil' in a and 'lampsOn' in b: return a + b
    if area == 'far' and 'hourPass.lake.cv' in a and 'light.y' in b:
        return a.replace('hourPass.lake.cv, S.box.x0, S.box.y0', 'hourPass.lake.cv, S.box.x0, hourPass.lake.y').replace('light.cv, S.box.x0, S.box.y0', 'light.cv, S.box.x0, light.y')
    if area == 'hits' and 'hourPass.washOn' in a and 'drawGroundMarks' in b: return marks(a, b)
    if area == 'hits' and 'sp.y - bob, bz)' in a and 'recoil' in b: return b.replace('unitBlit(sprite, m, sp.x, sp.y - bob);', 'unitBlit(sprite, m, sp.x, sp.y - bob, bz);')
    raise SystemExit('unknown conflict in %s:\n%s=======\n%s' % (area, a, b))
def marks(a, b):
    # the marks lie on the ground, under the boats and the reeds
    line = [l for l in b.splitlines(True) if 'drawGroundMarks' in l]
    assert len(line) == 1
    if 'drawFieldLife(time);' in a: return a.replace('  drawFieldLife(time);\n', line[0] + '  drawFieldLife(time);\n')
    return a + line[0]
for area in areas:
    r = subprocess.run(['git', 'merge-file', '-p', cur, base, f'{wt}/m-{area}/index.html'], capture_output=True)
    t = r.stdout.decode(); n = r.returncode
    t2 = CON.sub(lambda m: settle(area, m.group(1), m.group(2)), t)
    assert not re.search(r'^(<{7}|>{7}|={7})', t2, re.M), area
    open(cur, 'w').write(t2); print(area, 'conflicts settled:', n)
t = open(cur).read()
def once(old, new):
    global t
    assert t.count(old) == 1, (t.count(old), old); t = t.replace(old, new)
if 'far' in areas and 'dusk' in areas:
    # the lit windows on the horizon come up with the passing hour, not at once
    once("function skylineLampsOn(tod) { return tod.lit && bgBaked && bgBaked.lamps && !(photo && photo.plain) ? unit01(tod.dark + tod.dusk * 0.4) : 0; }",
         "function skylineLampsOn(tod) {\n  if (!bgBaked || !bgBaked.lamps || (photo && photo.plain)) return 0;\n  const at = h => (h.lit ? unit01(h.dark + h.dusk * 0.4) : 0);\n  return hourPass.on ? mix(at(hourPass.from), at(tod), hourPass.k) : at(tod);   // (they come up with the passing hour)\n}")
if 'citadel' in areas:
    # the owner's ruling: the beat after the fall stays as it was, whole walls and the fires' old places
    once("  if (!fallen) fortHurt = fortHurtStage();\n", "  fortHurt = fallen ? 0 : fortHurtStage();\n")
    i = t.index("The beat\n  // after the fall changes nothing: the citadel stands in it as it stood when the last defender fell\n")
    once("The beat\n  // after the fall changes nothing: the citadel stands in it as it stood when the last defender fell\n",
         "The beat\n  // after the fall keeps the picture it always had (the owner's ruling, 22 December)\n")
open(out, 'w').write(t)
