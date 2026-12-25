# What the shared part offers (batch 1, polish 363)
- Where to write: put your field's entry between its two `[land <field>]` marks and your own painters between its two `[paint <field>]` marks. Change no line outside them. Name painters after the field, for example terrPaintTushpaLava.
- The key of an entry is the name of the scene, not always of the field: tushpa is `urartu`, avarayr is `ararat`, tashir is `lori`. The other eleven use their own name. The comment above each pair gives the key. guard.js and shots.sh still take the field's own name.
- An entry needs at least tones, floor, verge, growth and masses. Everything else is optional. The comment over TERR_LAND lists all options.
- Your own painter can be given directly as the `use` of a plot, the `of` of a bank or the `of` of a thing in the belt: write the function's name without quotes. No shared table has to be touched.
- belt: a list of { of, pts, tall }. `of` is one of "poplars", "wood", "firs", "orchard", "hedge", "reeds", "scrub", "water", "wall", "posts", "roofs", "ricks", "drift". `pts` is the line it stands on, left to right, in screen units (0 to 1280 across; y 140 is the foot of the skyline, 170 the far edge of the field). `tall` is its height at y 170; it shrinks with distance.
- belt, optional for each thing: `gap` 0 to 1 (how much of the line stays open), `air` 0 to 1 (haze, otherwise set by distance), `hue` [r, g, b]. Also `rows` and `deep` for an orchard, `n` for roofs and ricks, `roof` [r, g, b] for pitched roofs.
- belt, advice: where you list nothing the plain is bare, so leave wide stretches empty. Five to nine things are enough. Let one line run from near to far, for example [[60,168],[250,154],[356,148]]. Things leave out roads, pads, plots and the lake by themselves. An empty list [] gives a wholly bare plain.
- Without `belt` the field keeps the old row of bushes, so every new entry should have one. A far or near painter that a scene already has (ani, mari, sis, van, musadagh) stays, and the belt is added over it.
- stones: a list of groups [x, y, R, how many, form of the first stone], in screen units. R is about 7 to 16. Forms: 0 hump, 1 tilted slab, 2 wedge with a plate, 3 split block, 4 stacked plates, 5 uneven heap, 6 single small stone. The other stones of a group come out smaller and in other forms. [] leaves none. Without `stones` about half as many groups gather near the level's rocks.
- stones, caution: a stone that would touch a road, pad, plot, crag, knoll or bank is left out without a word. If a group is missing, move it a little. If a large shape is missing, look for something standing in its way.
- rocks: a list of [form, size] for the level's fixed rocks, in their order, with size about 0.75 to 1.15. Without it each rock gets a form and size by its turn. Their places never change.
- Plots and pads after dark need nothing from you. To tune all fields at once, see SITE_GLEAM and siteLift; leave those to one hand.
- The furrows painter now runs its furrows across. `rows` is the number of furrows from far to near; about 15 suits a strip like Erebuni's.
- A painter of your own as the `use` of a plot must be given as { paint: fn, tall: n }, not as a bare function.
- dvin added `wallPath: [tone, how far]` for the path under garden walls.

# What the first batch learned
- Four fields went from amoeba patches to real country because each has ONE bold idea seen at thumbnail size: a black lava tongue, a sunk river bend, strips aslant, one great wheat wedge. Do the same.
- A large red patch reads as blood: no big red or dark-red masses on a battlefield.
- Foes off the road and empty plots lost a little contrast where the ground under them took their value: check each plot and each open stretch.
- Bakes: batch strokes into few paths; many single strokes doubled one bake.
- Judges of batch 1 (6.0 -> 7.5): calm is good, but a calm area must still say what it is (a few drawn marks of use or relief at its rim), or it reads as unfinished; dark ground must stay two clear steps lighter than tower bases and dark foes, by night above all; nothing in the hue of the foes' red rings near the road; strips must bend with the land and end at a margin, not run as ruled slabs; let the land answer the road where they meet (a small cut, ramp or worn shoulder).
- Judges of batch 2: no very dark shape beside the road without a visible cause (Sevan's sedge read as holes, 6.4, and was thrown out); one family of colours a field, not two palettes; forest and litter shade must end by breaking up, not in a cut outline; short loose pieces of wall or ledge look like props: join them to a step of the land; no pale winding strip that could be a second road; saturated ground swallows foes of its hue.
