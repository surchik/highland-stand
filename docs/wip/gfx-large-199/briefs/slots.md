# Area slots: item buildings-4

THE COORDINATOR'S SCOPE (overrules the rest):
All three fields: Van, Musa Dagh, Sardarapat. Goal: at player size a player tells slots 1, 2, 3 and 5 apart at a glance, and ranks 1 to 3 and the two masteries grow visibly. The skeptic's rule holds: carry the slot's colour on period things (shutters, awnings, blankets, crates, a stove-pipe, a wash line), NOT on pennants or flags (the red cross flag of Musa Dagh that is there may stay). First by proportion: Van's slot 1 tall and narrow, slot 2 broad and low under its awning; the bakery keeps chimney and gets its deep red awning at every rank. Batch 2 changed the FIELDWORKS (rank 1) of these fields: look at them as they are now and carry on from them. art.box / TOWER_BOX, fit.crown, muzzle and crew places must fit, or the bake clips or shots leave from the air: check the shots and the towers' damaged and ruined states too, and the tray pictures and the panel's mastery pictures and chronicle pictures that are taken from the same painters. Tower footprints, pads, ranges and stats stay. Sober tone: these are defenders of 1915 and 1918. Material, not decoration: what people of Van, of the mountain villages, and of a 1918 army had.

THE FINDING (line numbers and pictures of an older page):
{
 "id": "buildings-4",
 "title": "The 1915-18 kit has no slot key: Van's rifle post and marksmen's post are one house",
 "images": [
  "/tmp/claude-0/s/522468275694/scratchpad/gfx/pack/E-towers-van.png",
  "/tmp/claude-0/s/522468275694/scratchpad/gfx/pack/A12-day-van.png",
  "/tmp/claude-0/s/522468275694/scratchpad/gfx/extra/buildings/x-towers-musadagh.png",
  "/tmp/claude-0/s/522468275694/scratchpad/gfx/pack/A14-day-sardarapat.png",
  "/tmp/claude-0/s/522468275694/scratchpad/gfx/extra/buildings/van-r12-l.png"
 ],
 "where": "E-towers-van.png: row 1 (rifle post) L2 to Mastery B at (565,110), (800,105), (1030,90), (1255,100) and row 2 (marksmen) at (565,250), (800,245), (1030,245), (1255,250); row 3 and row 4 share a pale upright slab as their largest shape at (750,420) and (760,550). A12 at play scale: (410,285), (648,285), (383,455), (640,455), (1320,565), (1065,300), (728,690). x-towers-musadagh.png rows 1 to 3 at y 130, 280, 430. A14: (447,310), (715,430), (388,490), (858,270), (1085,645).",
 "what": "In Van, slots 1 and 2 are the same tan flat-roofed masonry house, about 45 px wide, with one to three men on the roof; only a timber awning tells them apart, and the bakery in slot 5 is the same box with a chimney. In A12 seven of eleven built posts are that box. Musa Dagh's slots 1 to 3 are grey crags with men on top that differ by width. None of the three fields carries the slot colour the early sets use (green roof, blue cones, ochre, red banner): measured share of saturated green plus red pixels in the tower sheet is 1.2 percent for Sevan and Sis, 0.9 Halidzor, 0.4 Erebuni, against 0.00 Van, 0.02 Sardarapat, 0.10 Musa Dagh.",
 "cause": "TOWER_ACCENT (37552) is read by the painters from 39016 to 44783 (archer, ballista, catapult, drums, javelin, musket, matchlock, rollstones) and by no painter of the 1915-18 kit: paintRiflePost (45939) dispatches to rifleVan (45953: garden wall at L1, then a house of a stone ground storey and mud brick above), rifleMusa (46054), rifleSard (46108); paintMaximPost (46342) to maximVan (46416: the old city's stone houses with a roof gallery), maximMusa (46479), maximSard (46359). Each field's painters were written from its own history, so two slots took the same building.",
 "fix": "Two things, both baked. (1) Proportion as the slot key in Van: slot 1 becomes tall and narrow at every rank (the tower house Mastery A already is at (1030,90): about W 20, H 40 units), slot 2 broad and low under a wide awning (about W 40, H 22); the bakery keeps its chimney and gets a deep red awning at every rank, as L1 has at (320,688). (2) One mark per slot in the slot's TOWER_ACCENT colour, standing above the roof line so it also changes the outline, as cycle 9 did for 2023: slot 1 a green pennant on a roof pole and green shutters; slot 2 the awning cloth in the slot blue; slot 3 an ochre signal flag over the shot pile; slot 5 red cloth (the red cross flag at Musa Dagh already serves). At Musa Dagh also vary the base: slot 1 a drystone breastwork with no crag, slot 2 the twin crags, slot 3 a timber chute of boulders on the crag.",
 "effort": "M",
 "breaks": "Sprite re-bakes only, no per-frame cost. A taller slot 1 must still fit art.box / TOWER_BOX or the bake clips it; fit.crown feeds towerVeil and the crack placement. Fixtures pin tower stats and pads, not sprite outlines. Photo sheets for van, musadagh and sardarapat change.",
 "category": "buildings",
 "gain": "silhouette_variety +0.5 and tower_design_by_age +0.25: three fields move from the weakest kit toward the level of the early sets; it also gives those fields the value and colour anchor K5 asks for.",
 "severity": "high",
 "confidence": "high",
 "prior": "Refines round 10 (modern posts are low clutter with near-twin silhouettes, rated high) and K5 with the code path and a measurement; cycle 9 gave the 2023 kinds a tall coloured mark each and stopped there. The log does not mention the accent table."
}

THE SKEPTIC'S CORRECTION:
{
 "id": "buildings-4",
 "verdict": "confirmed",
 "seen": "E-towers-van rows 1 and 2 are one tan house; A12 shows seven tan boxes with no slot colour.",
 "cause_checked": "Right. TOWER_ACCENT (37552) is used only at 39016-44783 and from 50780 on. The 1915-18 painters do not use it: rifleVan 45953, rifleMusa 46054, rifleSard 46108, maximSard 46359, maximVan 46416, maximMusa 46479.",
 "correction": "M for Van alone, L for all three fields. Carry the colour on period things (shutters, awnings, blankets, crates) rather than pennants.",
 "prior": "Round 10 flagged modern posts high/high; K5 and K9 are adjacent. Cycle 9 gave the 2023 posts tall coloured marks and set the kit's no-flags rule aside for that field, so there is precedent.",
 "severity": "high",
 "effort": "L",
 "gain": "buildings and readability +0.15 to +0.25 on three fields",
 "needs_owner": false
}
