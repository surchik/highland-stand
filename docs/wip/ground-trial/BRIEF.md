# Ground repaint, a trial on three battlefields

Highland Stand is a tower defence game about Armenian history in ONE file, index.html (about 109,000 lines, canvas 2D, no libraries). The view is a
field seen from above at a slant (VW x VH = 1280 x 720 virtual units, sky above HORIZON). The ground is baked once into the canvas `bg` by
buildBackground() (line ~30627): bgGroundBase, bgGroundDetail, bgScarps, bgBiomeFeatures, bgLake, bgRoad, bgForecourt, bgHorizonFringe, bgProps.

## What is wrong (every judge of five blind rounds, unprompted; the first fault that holds the score at 7.5)
"A flat sheet of overlapping amoeba-shaped patches in two or three tones, dusted evenly with the same tufts, cracks and pebbles. No relief, no clearing,
no focal area. The eye finds pattern instead of place. It looks like camouflage, and it is the same on every field but for the tint." terrPlanPatches
strews ovals until half the field is covered; every mark of the detail pass is spread evenly.
What they ask for: two or three LARGE value masses a field that follow the landform (a lit plateau, a shaded hollow, a worn verge); patches that have a CAUSE
(slope, water, road wear, field edge, yard); half the edges soft or broken with grass; detail in CLUSTERS by roads, walls, rocks and water, with calm
ground between; one ground motif of its own for each place.

## The trial
Only three fields: erebuni (782 BC, the dry Ararat plain with Urartian canals, vineyards, barley), sis (1375, the green Cilician plain below the rock of
Sis, in blossom), stepanakert23 (2023, the dry foothills of Artsakh, late summer). The repaint must be a SYSTEM: shared code with a short authored
description per field, so that the other 14 fields could be given theirs later in the same way. Do not touch the other 14.

## Must hold
- `node S/guard.js <your index.html> S/base.json` must say GUARD PASS: the other 14 fields' baked ground stays identical to the pixel. It also prints the time to bake:
  no trial field may bake more than 1.3 times as long as before, or 200 ms more.
- The picture only: no change to roads, pads, plots, props' places, the citadel, foes, rules, LEVELS, or anything update() reads. Never Math.random in the
  painting (use mulberry32 with a seed of the field). Never a cost per frame: all of it goes into the bake.
- plan.kindAt / roadGap / siteAt and terrPatchPlan are asked by the detail pass, by bgScarps and others: find every reader before you change what they return.
- Play comes first. The road stays the lightest, clearest shape on the ground, at least as clear as now; foes, towers, pads and plots stand out at least as well as now, by
  day, dusk and night. Nothing on the ground may look like a road, a pad, a plot, a unit or something to press. Quiet beats rich under the fight.
- The game's own look: flat cut shapes, warm dark ink, light from the upper left. No photo texture, no noise, no blur, no airbrushed gradients over small shapes.
- Phones: a field 393 px high must read as clearly as at a desk. Bakes run at up to 3 pixels a unit.
- True to the place and time: nothing out of its age. On stepanakert23 no new damage of war: no craters, ruins or burnt ground. It is a living town's outskirts.
- Do not touch: TERR_RELIEF pieces' code for other fields (you may move, drop or replace the pieces of the three trial fields), the lake shore's wave wash,
  the citadels, the night windows. The skyline and the horizon fringe are not part of the trial.
- Comments in the file explain why, in plain words, as those around them do; mark yours "(polish 362)". No model names anywhere.

## Tools (S = /tmp/claude-0/s/522468275694/scratchpad/ground; run `export NODE_PATH=$(npm root -g)` first)
- `node /home/user/highland-stand/deploy/check-page.js index.html`: the scripts parse.
- `bash S/shots.sh $PWD/index.html <out dir>`: the 15 pictures (three fields: day, dusk, night, close-up, phone), about a minute. The same of today's page: S/pk-base.
- One picture: `SHOT_FILE=$PWD/index.html node /home/user/highland-stand/tools/shot.js "shot=battle&nohud&open&lv=sis&wave=5" out.png 1600 900` (zoom=2.3&cx=..&cy=.. for a close-up).
- `node S/guard.js $PWD/index.html S/base.json` (4 minutes; run it in the background with a long timeout).
- Other people work on this machine at the same time: never pkill, never touch another folder under /home/user/hs-wt, write scratch files only under S/<your name>/.

## How to work
Look first (Read the PNGs in S/pk-base), then build, take pictures and LOOK at them; go round at least four times. Compare with today's at the same size side by side. Judge as a
hard art director would: is there a place here, or a pattern? Where does the eye go? Can I find every foe in a second? Be ready to throw a version away.
Do not commit, do not push. Leave your work as an edited index.html in your own worktree.
