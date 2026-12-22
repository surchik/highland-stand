#!/usr/bin/env python3
# Builds the medium graphics batch's per-area briefs from the full review JSON.
# usage: build-briefs.py <offset note>   (the note says how far the base's line numbers have moved)
import json, sys, os
S = "/tmp/claude-0/s/522468275694/scratchpad"
J = json.load(open(S + "/gfx/gfx-areas-full.json"))
OFFSET = sys.argv[1] if len(sys.argv) > 1 else "later; find the code by function name or by the quoted text"

AREAS = {
 "dusk":    ["terrain-1", "night-11", "terrain-6"],
 "far":     ["terrain-5", "effects-13", "night-3"],
 "foes":    ["figures-10", "figures-12", "figures-7", "night-12"],
 "armour":  ["figures-8", "figures-9"],
 "towers":  ["buildings-5", "buildings-8", "buildings-11", "buildings-12"],
 "citadel": ["buildings-10", "buildings-9"],
 "hits":    ["effects-5", "effects-11", "effects-12", "effects-14"],
 "smoke":   ["effects-7", "effects-4"],
 "map":     ["pages-2", "pages-3", "pages-13"],
 "book":    ["pages-4", "pages-8", "pages-6"],
 "kit":     ["pages-7", "phone-6", "pages-12", "phone-7"],
}

# The coordinator's scope for each item: this overrules reviewer and skeptic where they differ.
SCOPE = {
 "terrain-1": "Both parts: the horizon glow centred on the sun (one radial term baked into the dusk sky wash per battlefield) and the sun sinking behind the skyline as dusk goes on. The small batch gave the moon a skyline and cloud mask (moonSprite, moonBehindClouds): use the same mask for the sun, do not build a second one. Day and night frames must not change.",
 "night-11": "Only part (a): the hour's change as a crossfade between two baked grounds instead of a hard cut. Part (b) (the sun does not move) is terrain-1, in this same area. Hold at most two bakes; no per-frame gradients; a still photo at a given wave must stay byte-steady (the fade is driven by the game clock, and the photo harness freezes it).",
 "terrain-6": "The dusk split belongs baked into the ground (a warm side toward the sun, a cool side away), never as a per-frame spill. The dusk tones have been moved four times with reviewers swinging between 'too flat' and 'mud': change little, prove it on at least four fields of different ground colour (snow, sand, green, modern), and withdraw it if your own before/after does not clearly read better. The quarter wash of ground colour during a wave (washedGround) is the owner's and stays as it is.",
 "terrain-5": "Van and Musa Dagh only. Sevan does not need the work. The large batch may later repaint the far plain of these two fields (terrain-9): leave the far plain's farmland alone here, fix only where the water meets the horizon.",
 "effects-13": "A handful of prebaked sprite stamps over the baked ground, moved by the game clock (never Math.random, never a per-frame gradient). Still under the photo harness. Birds: more than two strokes, and none at night (that is night-3's part, in this same area).",
 "night-3": "ONLY the parts that need no ruling: hearth-lit windows on the skylines of the older towns (not one lit window on Stepanakert 1992, Shushi 2020 or Stepanakert 2023: that is the owner's ruling and stays dark), a fire glow under Van's smoke, and no birds at night. Gyumri is the field of 1579 with low snow-roofed houses and a church, not apartment blocks. The small batch already lit village windows (night-6): match its colour, size and bake, do not add a second system.",
 "figures-10": "One or two fight frames per kit, draw-only: the fight's timing, damage and hold are pinned by replay fixtures. Frames multiply bakes: UNIT_SPRITE_CAP is 1400, and figures-12 in this same area also adds bakes, so budget the two together and state the measured sprite count on the heaviest wave before and after.",
 "figures-12": "Two variants per foot kit at most, chosen by a hash of the foe's id (never Math.random). Variants are small costume differences that exist in the kit's period (headgear, shield face, cloak), nothing invented. Sprite extents and anchors unchanged. Budget bakes with figures-10.",
 "figures-7": "Only the safe piece: under large foes (bosses, vehicles) scale the disc's fill alpha down with size and keep the ring. Do not thin the rim or the keyline of ordinary foes. Show night numbers (contrast of foe against ground) before and after.",
 "night-12": "The cheap form only: one extra warm-rim bucket, chosen by which side the nearest light pool lies, only for units standing inside a pool. No per-unit gradients. If the bake count or frame time rises measurably on the heaviest night wave, withdraw.",
 "figures-8": "Tank and armoured car only (the other four vehicles are the large batch). Front and rear views get a deck and a barrel with length. Sprite extents and anchors stay exactly as they are: hit boxes are pinned by eight replay fixtures.",
 "figures-9": "The commander's figure differs by age across the fields of 782 BC to 1579. Do not reuse foe era parts where those foes march on the same field (friend/foe confusion). No invented device, crest or flag: plain period shapes only. Gyumri's fur cap (hfFurcap) is the easy one.",
 "buildings-5": "A ruin in the tower's own material, crew gone, broken on an irregular line. The smoke discs over a ruin belong to the 'smoke' area (effects-7): do not touch them.",
 "buildings-8": "The 1915-18 fieldworks' footing. Tamped earth failed once for the modern pads: test on all three fields, day and night and under snow, that posts do not sink into the ground and that the pad still reads as buildable.",
 "buildings-11": "The 1992 radio post gets its own silhouette, not the citadel block in miniature. Nothing invented: a period mast, a hut, sandbags.",
 "buildings-12": "Two prop sets for the buyable plot by era, with snow and compact variants; the sign's clearance and the plot's keep-clear box unchanged (padplace and plots suites pin them).",
 "buildings-10": "One generic pass clipped to the citadel sprite's alpha (soot streaks, notched parapet), baked in two stages before the night-light bake. Keep the counts the selftest reads. On the citadels of 1915 and of the three Artsakh fields keep to soot and a broken parapet, nothing more. The citadel's size is the owner's ruling: extents unchanged.",
 "buildings-9": "Four citadels, not seven. Sardarapat's station needs mass more than a new base. Extents and the keep-clear boxes unchanged.",
 "effects-5": "Pooled prebaked stamps with a capped count: many hits a second in late waves on a phone held to 60 fps. A mark on the target and a small recoil of the drawn sprite only: positions, hit boxes and timing unchanged. fxRnd only.",
 "effects-11": "Draw-only: a lower drawn arc or a streak for gun kinds. The shot's duration and the moment damage lands must not move (replay fixtures).",
 "effects-12": "The hand-fired Powder Mine's blast in the inked hand of the Rain of Arrows (VOLLEY): a body of smoke, thrown earth, a mark left behind. Blast radius, damage and timing unchanged.",
 "effects-14": "Marks stay on the ground only off the road and away from pads and plots. One layer, bounded memory on phones (prefer stamping into an existing baked ground copy over a second field-sized canvas), cleared on restart and on a new battle, and taking the same wave wash as the ground. If dark marks lower foe-to-ground contrast anywhere, withdraw.",
 "effects-7": "About four looks become one: three or four prebaked inked puff sprites, used by e5Puff, a6Wisp, drawCultureSmoke and the ruin's smoke discs. The smoke over a ruined tower is yours; the ruin's masonry is the 'towers' area's.",
 "effects-4": "Build, upgrade, mastery and sell each get a short answer on the field (dust at the foot, a flash of the new part, coins for a sale), in the inked hand, from pooled stamps, with fxRnd. The tower is active from the first frame exactly as now: no build time, no change to any rule.",
 "pages-2": "Four markers: Musa Dagh, Sardarapat and both Stepanakerts. Van and Shushi stay. Three new kinds (a camp on a mountain, a plain with a belfry, a town). Nothing invented.",
 "pages-3": "Earlier chapters' forts stay on later sheets as quiet, won markers. The phone chart has little room: names must clear town labels and plates (the selftest checks plate overlap), and the march animation and hit-testing must skip the markers. If the phone chart cannot take it legibly, do it on desktop only and say so.",
 "pages-13": "A picture behind the head of the chosen-field card or a re-laid column: the column at 1600x900 is already full from y 160 to 865. If no layout holds on desktop and phone without dropping content, withdraw: the skeptic calls this a nicety.",
 "pages-4": "Each plate's hour and weather come from the chronicle's own text for that battle: quote the line you took each from in your report. Nothing invented. The plates of Shushi 2020 and Stepanakert 2023 keep their present mood (the owner's ruling is pending); the end and defeat pages reuse the plate and so change with it, which is fine for the other fifteen.",
 "pages-8": "A drawn versal block and a headpiece in the manuscript's hand. The letterform waits on a typeface the project does not have (K4): ornament the block, do not fake a face. Phone leaf pages are cut by measured fit and the 1366 leaf is tight: re-check paging at every size the iPhone suite walks.",
 "pages-6": "A baked hero token per battlefield in the manner of renderTowerPortrait, used wherever the sword glyph stands for the hero. Be straight in your report about what it is: the field figure's head is the shared face, so this is a helm-and-kit token, not a portrait. If at 56 px it does not tell the heroes of different ages apart, withdraw.",
 "pages-7": "Town mode's HUD in the game's own kit (the battle HUD's plaques and buttons). Bake the building glyphs through the painters only if it holds on age-up; otherwise restyle the bands and buttons and keep the glyphs. This area also has phone-6's town chrome: do them as one design.",
 "phone-6": "ONLY the medium part: on a phone, town mode's chrome comes down to one row. The collision part was the small batch's. One design with pages-7.",
 "pages-12": "Redraw the flat icons that sit beside inked ones, in the inked hand. Flat icons carry state through currentColor (grey, red, gold): every redrawn icon keeps a rule for each state it is shown in. List every icon changed and every state checked.",
 "phone-7": "The mastery choice plate and the chronicle's tower list each show the tower (renderTowerPortrait). The plate is 535 px wide with a price line of about 460 px: re-lay it with the portrait as a left column. The desktop brief's chips take the same portrait.",
}

by_id, lens_of = {}, {}
for lens, L in J["lenses"].items():
    for f in L["findings"]:
        by_id[f["id"]] = f; lens_of[f["id"]] = lens
verdict = {}
for g, G in J["skeptics"].items():
    for v in G["verdicts"]:
        verdict[v["id"]] = v
    for f in G.get("own_findings", []):
        by_id[f["id"]] = f; lens_of[f["id"]] = "skeptic-" + g

def imgs(f):
    v = f.get("images") or []
    if isinstance(v, str): v = [v]
    return "; ".join(v)

out = S + "/gfx-m/briefs"
os.makedirs(out, exist_ok=True)
total = 0
for area, ids in AREAS.items():
    t = ['# Medium graphics batch, area "%s": %d items\n' % (area, len(ids))]
    t.append("Line numbers below are for the page r324 as reviewed. Your base is %s.\n"
             "Picture names (A01.., B.., P-.., G-.., D-.., E-.., F-.., H-..) in the findings are the review's pictures of the OLD page, in %s/gfx/pack/ ; reviewers' crops are under %s/gfx/extra/ . Pictures of YOUR base are in %s/gfx-m/pack/ under the same names.\n"
             "Each item ends with THE COORDINATOR'S SCOPE. Where it differs from the reviewer or the skeptic, the scope wins.\n" % (OFFSET, S, S, S))
    for i in ids:
        f = by_id[i]; v = verdict.get(i)
        t.append("## %s: %s\n" % (i, f["title"]))
        t.append("- reviewer: severity %s, effort %s, category %s, confidence %s" % (f.get("severity"), f.get("effort"), f.get("category"), f.get("confidence")))
        t.append("- pictures: %s" % imgs(f))
        t.append("- where: %s\n" % f.get("where"))
        t.append("WHAT: %s\n" % f.get("what"))
        t.append("CAUSE (reviewer): %s\n" % f.get("cause"))
        t.append("FIX PROPOSED (reviewer): %s\n" % f.get("fix"))
        t.append("WHAT IT COULD BREAK (reviewer): %s\n" % f.get("breaks"))
        t.append("PRIOR WORK (reviewer): %s\n" % f.get("prior"))
        if v:
            t.append("SKEPTIC: verdict %s, severity %s, effort %s, needs owner: %s\n" % (v.get("verdict"), v.get("severity"), v.get("effort"), v.get("needs_owner")))
            t.append("SKEPTIC SAW: %s\n" % v.get("seen"))
            t.append("SKEPTIC ON THE CAUSE: %s\n" % v.get("cause_checked"))
            if v.get("correction"): t.append("SKEPTIC'S CORRECTION (this overrules the reviewer): %s\n" % v.get("correction"))
            t.append("SKEPTIC ON PRIOR WORK: %s\n" % v.get("prior"))
            t.append("GAIN (skeptic): %s\n" % v.get("gain"))
        t.append("THE COORDINATOR'S SCOPE (this overrules both): %s\n" % SCOPE[i])
        total += 1
    open("%s/%s.md" % (out, area), "w").write("\n".join(t))
    print(area, len(ids), os.path.getsize("%s/%s.md" % (out, area)))
print("items", total, "missing scope", [i for a in AREAS.values() for i in a if i not in SCOPE])
