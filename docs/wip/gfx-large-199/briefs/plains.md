# Area plains: item terrain-9

THE COORDINATOR'S SCOPE (overrules the rest):
Two fields only: Van (1915) and Musa Dagh (1915). Do NOT touch the shared painter's result on any other field (byte-identical stills prove it). Give each its own TERR_SCENERY[...].far painter, as ani, mari and sis have. Read what stands there today first: batch 1 and 2 changed Van's lake edge and Musa Dagh's shore (a curved beach). Van: between the rock and citadel skyline and the field the garden suburb of Aygestan (walled gardens, poplar rows, flat mud-brick roofs) with the old city under the rock and the lake: as the true view would have it from the defenders' side; say in your report which side you look from and why. Musa Dagh: the mountain's own slopes and ridges falling to the sea, terraces, scrub oak and pine, no plain and no hedged fields. The aim is also the art directors' standing complaint: the skyline and the field must JOIN: no ruler-straight line at y about 160, no rows of tiny hedge dashes, a middle distance that recedes in size, tone and detail. It must stay quieter than the field: no foe, tower or bar may be harder to read against it. Bake only. Day, dusk and night, desktop and phone. If your way of joining far and near is plainly better, describe in forCoordinator how the shared painter could take it over; do not do it.

THE FINDING (line numbers and pictures of an older page):
{
 "id": "terrain-9",
 "title": "The far plain is the same hedgerow farmland on 14 of 17 fields, including in front of apartment blocks and steppe",
 "images": [
  "/tmp/claude-0/s/522468275694/scratchpad/gfx/extra/terrain/horizon1.png",
  "/tmp/claude-0/s/522468275694/scratchpad/gfx/extra/terrain/horizon2.png",
  "A15-day-stepanakert92.png",
  "A17-day-stepanakert23.png",
  "A14-day-sardarapat.png",
  "A10-day-gyumri.png",
  "A01-day-erebuni.png"
 ],
 "where": "The band at y 165-205 across the full width, on every field except Ani, Mari and Sis.",
 "what": "Between a skyline that is specific to its place and century and the field below it lies one generic strip: lozenge plots, hedgerows, tree clumps and a bush fringe. An Urartian citadel, a 1918 railway plain and a 1992 city all stand behind the same English-looking field pattern.",
 "cause": "bgFarPlain's generic branch (PAGE 28970-29073) and bgHorizonFringe (29088-29114). The hook for a field's own painter exists, own = TERR_SCENERY[T.name].far (28918), but only ani (71264), mari (71587) and sis (72096) define one.",
 "fix": "Add 'far' painters for four groups, about 30 lines each from existing pieces: antiquity (Erebuni, Tushpa: ochre plots cut by irrigation lines, no hedges); Sardarapat (the rail line, telegraph poles, a halt); Stepanakert 1992 and 2023 (garden walls, low roofs, pylons, the road in); snow fields (fence lines, chimney smoke, dark copses). Lake fields are covered by terrain-5.",
 "effort": "L",
 "breaks": "Bake only; no fixture.",
 "category": "identity",
 "gain": "variety_between_fields +0.5, depth +0.25.",
 "severity": "medium",
 "confidence": "high",
 "prior": "K2 names 'a shared ground band'; this gives the function, the unused hook and which three fields already use it."
}

THE SKEPTIC'S CORRECTION:
{
 "id": "terrain-9",
 "verdict": "partly",
 "seen": "My far-band sheet own_far_sheet.png and the terrain lens's horizon1.png/horizon2.png: the same hedgerow-and-field far band on about 13-14 of 17 fields. Visible only when fields are put side by side; in play nobody sees two fields at once.",
 "cause_checked": "Accurate: bgFarPlain 28890-29083 is one painter; the own-painter hook TERR_SCENERY[T.name].far (28918) is defined only for ani (71264), mari (71587) and sis (72096). Writing a far painter per field is about a dozen new painters.",
 "correction": "This is K2 ('shared ground band') with the code location added; it adds a route (the far hook) but no new fault.",
 "severity": "low",
 "effort": "L",
 "gain": "identity about +0.1 to +0.2 for a dozen painters; poor gain per effort. Do the two that terrain-5 needs (Van, Musa Dagh) and stop.",
 "needs_owner": false,
 "prior": "K2 names the shared ground band. Three fields already got far painters in the graphics phase."
}
