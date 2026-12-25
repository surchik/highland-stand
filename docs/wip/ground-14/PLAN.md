# The ground of the other 14 battlefields

The owner said yes on 24 December 2026 after the trial of three (docs/wip/ground-trial, polish 362). Read first: ../ground-trial/BRIEF.md (its "Must hold" rules all stand,
save that the fields named below may now change), then the comment over TERR_LAND in index.html, then the finished entries erebuni, sis, stepanakert23 with their painters.

## What the trial taught
1. FIRST the two or three great light and dark shapes, seen at thumbnail size (view a 320 px wide copy). Then their edges as real steps in the land. Details last. When you mend a
   detail, set the thumbnail beside the one before: a round of corrections that pleased the fault list lost the picture (khaki wash, a hill without form) and was thrown out.
2. Clear colour masses beat one middle tone. Patches must differ in VALUE, not only in hue.
3. Every shape has a cause: water, slope, use, wear. Fields have a straight side, a cut face, a corner reaped. No round mats, no combs or planks of equal lines, no zigzag shade,
   no hump with one hard straight edge, no concentric bands of equal breadth, no slit of a bank inside a road loop, no water or bank that stops dead.
4. Detail in clusters, calm between. No even dust of tufts; no twin stones.
5. Nothing may look like a road, pad, plot, unit or button. The road stays the lightest clear shape (on the snow and forest fields: the clearest dark one).

## One skeleton for each field; none may repeat another's
Batch 1, the dry and open plains
- tushpa: black lava and one line of water. A tongue of dark basalt land comes in from the left; pale steppe above; Menua's canal at the front is the border of life: below and beside it a deep
  green belt of vines and orchard grass, reeds toward the lake, above it dust. Bluish stone, silver wormwood.
- avarayr: a river meadow in late May. The Tghmut's flood land lies low and lush in old bends (sickle-shaped damp hollows left by the river), a dry lighter terrace above it with one long low
  grassy step; one great drift of red spring flowers, not confetti.
- dvin: a clay plain beneath a brick city. Pale baked flats, ochre fallow in large tilted strips, brickmakers' shallow clay diggings by the kiln yard, a green garden belt only by the vineyards and wells.
- sardarapat: the open wheat plain in May 1918. Very large blocks of young green wheat, fallow and pasture running toward the horizon, wind lying in the wheat in broad soft swathes, field margins with poppies.
Batch 2, green and wooded
- tashir: clearings in a dark forest. Deep shade and needle litter under the trees as the great dark mass, sunlit glades as the light one, bracken at the wood's edge, wet moss by the ravine.
- sevan: old shorelines. Long low beach ridges run beside the lake one behind the other, shingle and sedge near the water, mountain meadow higher, darker hill foot at the left.
- mari: a pass in the Cilician mountains in August. Red earth and pale limestone pavement under pines, bleached grass; dark needle shade.
- musadagh: a mountain over the sea. Old terraces with dry stone walls stepping down the slope toward the bay, mulberry and fig ground, dark scrub above.
Batch 3, snow and stone
- gyumri: a wind-swept snow plain. A few long drifts with one lit and one blue side, the wind's scour showing dark stubble on the crests, untouched white between. No lilac camouflage.
- stepanakert92: snow in a town's outskirts. Trodden and driven snow, slush by the road, snowed-over garden plots with fence lines, dark wet ground by walls; untouched slope at the right.
- ani: a high tuff plateau between two gorges. Broad stone table worn bare toward the rims, bleached grass, the trodden approach before the walls, old quarry steps in rose and black tuff.
Batch 4, the season's edge
- halidzor: the end of winter in the oak mountains. Old snow lying only in the hollows and north sides, wet dark earth and leaf litter, the first thin green on the sunny slope.
- van: the garden suburb in spring 1915. Low mud walls and water runnels part the orchard plots, fresh grass, bare trodden yards; no new damage of war.
- shushi: a limestone upland in October 2020. Pale rock pavement with grass in its joints, straw gold turf, rust-red carpets of fallen leaves under the oaks; no craters, no burnt ground, no ruins.
Check date and season against the level's own entry in LEVELS (date, history, facts, chronicle) and theme before you paint; if the text says otherwise, the text wins, and say so.

## How the files join
Each artist works in a worktree of their own and touches ONLY: the entry between the marks `// [land <field>]` and `// [/land <field>]` in TERR_LAND; painters of their own between `// [paint <field>]`
and `// [/paint <field>]` (names begin terrPaint + the field's name); that field's own pieces in TERR_RELIEF or the like that the new ground replaces. A shared painter may be CALLED freely. If one
must learn something, copy the idea into a painter of your own, or add an option that leaves every other field pixel-identical, and report it by function name.
Mark comments "(polish 363)" for batch 1, 364 for 2, 365 for 3, 366 for 4.

## Tools (G = /tmp/claude-0/s/522468275694/scratchpad/g14; `export NODE_PATH=$(npm root -g)`)
- `bash G/shots.sh <page> <out dir> "<field> <field>"`: five pictures a field: day, dusk, night, close, phone. Pictures of the page before: G/pk-base.
- `TRIAL=field,field node G/guard.js <page> G/base.json`: every other field's ground must be "same"; bake at most 1.3 times or 200 ms more. About 4 minutes. `ONLY=field,field` checks some quickly.
- One picture: see BRIEF.md. Write scratch files only under G/<field>/. Others work on this machine: never pkill, never touch another's worktree.
