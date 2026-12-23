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
    if area == 'smoke' and 'f * 46 * k' in a and 'f * 46 * k' not in b: return a   # the towers' ruin; its old smoke goes below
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
if 'smoke' in areas and 'towers' in areas:
    # the plume is laid before the ruin by layPlume (drawTower): the old three discs, their function and its call go
    t, n = re.subn(r"// the smoke still rising from a ruin[^\n]*\nfunction drawRuinRubble\(.*?\n\}\n", "", t, flags=re.S); assert n == 1, n
    once("    drawRuinRubble(t, x, y, k, time);\n", "")
    assert not re.search(r"\bdrawRuinRubble\(", t)
if 'banks' in areas: assert 'TERR_BANK_STYLE' not in t, 'a line of the old banks came back'
if 'citadel' in areas:
    # the owner's word, 23 December ("Keep walls broken"): the area's own code stands, the walls stay through the fall as they were
    assert t.count("  if (!fallen) fortHurt = fortHurtStage();\n") == 1
    once("The beat\n  // after the fall changes nothing: the citadel stands in it as it stood when the last defender fell\n",
         "The beat\n  // after the fall leaves it as it stood when the last defender fell (the owner's word, 23 December)\n")
open(out, 'w').write(t)
