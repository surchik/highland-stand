# Large graphics batch: common rules (read all of it first)

PROJECT: "Highland Stand", a browser tower-defense game about Armenian history (17 battlefields, 782 BC to 2023) shipped
as ONE file, index.html (about 103,000 lines, 6.2 MB), with tools beside it. Every picture of the field is drawn by code
on a canvas: there are no image files for the art.

THE WORK: batch 3 (the large items) of a graphics improvement the owner asked for. Reviewers and skeptics examined 129
pictures; batches 1 and 2 are in your base. Blind art directors give the base 7.5 to 7.9 of 10; the bar is 9 or more.
YOUR BRIEF: /tmp/claude-0/s/522468275694/scratchpad/gfx-l/briefs/<your area>.md , with each finding, the skeptic's correction and the coordinator's scope.
The scope overrules the skeptic, the skeptic overrules the reviewer. Line numbers in it are for an older page.
YOUR WORKING COPY: /home/user/hs-wt/l-<your area>/ (a git worktree at the base commit). Edit files ONLY there.
The untouched base page: /tmp/claude-0/s/522468275694/scratchpad/gfx-l/index.base.html (its assets beside it). Scratch files: /tmp/claude-0/s/522468275694/scratchpad/gfx-l/<your area>/ .
A page needs the `assets` folder beside it, or it logs missing files: link it if you copy a page elsewhere.
Other areas work at the same time in /home/user/hs-wt/l-*/ and are merged with yours line by line: vehicles (the end
views of the modern fields' armour), slots (the 1915-18 towers of Van, Musa Dagh and Sardarapat), deaths (how a struck
foe falls and what lies there), plains (the far plains behind Van and Musa Dagh), frames (the plate's band on the
Council card and the end-page panel). Touch only what your items name.

WHAT THE BLIND ART DIRECTORS SAY OF THE BASE (do not make any of it worse; make it better where your items allow):
the ground is a flat patchwork of same-sized blobs; men, bars and towers pile up where the road passes a tower; foes sink
into the blue-grey night; modern towers' rank 3 and masteries are nearly one picture; vehicles from front and rear are
stoves: boxes without turret form, tracks or depth; foot soldiers share one squat body; the horizon is a hard line at
about y 160 with rows of tiny hedge dashes below it, and the painted skyline does not join the field. They praise: the
one ink hand, the early towers, the campaign map with its won forts, the chronicle page, the hero, the lit city of Ani.
A LESSON OF BATCH 1: a shape that was better on each single field was faulted by four of four reviewers because the SAME
shape came back on all 17. Look at your work ACROSS the fields and ages, on one contact sheet, before you call it done.
A LESSON OF BATCH 2: it moved the blind score by a tenth. What it won, it won with things a player sees at once in an
ordinary still (won forts on the map, lit windows, plots that suit their century). What reads only at zoom won nothing.
A remembered answer (a cache) must hold EVERYTHING it depends on in its key; one that did not cut words on the desktop.
A canvas transform turned back by hand leaves a rounding behind that takes all later sprites off the pixel grid: use
ctx.save() and ctx.restore().

BINDING RULES:
- No git commit, no git push, no git stash, no checkout of another commit, no branch. Leave your edits uncommitted in
  the working copy: the coordinator merges the five areas with git merge-file on index.html against the base, so keep
  every change inside the functions your items name and as small as the job allows. Do not reformat, re-indent, rename or
  reorder anything else. Where you must add a line next to code another area may touch, add it as its own line.
- No SSH, no deploy, no network writes, no requests to any server. Never print or store a secret.
- Stop only processes you started, by pid. Never pkill by pattern.
- The machine has 4 cores and up to three agents use it: ONE headless Chromium at a time; close it when done; leave no
  server or browser running. Before a test with a time budget, look at uptime; if the 1-minute load is over 3, wait.
- DRAWING ONLY. Eight replay fixtures pin the simulation. Do not change timing, cooldowns, damage, speeds, positions,
  routes, pad places, sprite extents, anchors or hit boxes, or the order and number of calls to the simulation's
  random source. A new visual effect takes its randomness from fxRnd() or from a hash of an id, never from
  Math.random, and is still or absent under the photo harness (HARNESS_ON, the photo state: see how the existing
  effects do it) so that stills stay byte-for-byte repeatable.
- ONE HAND: ink line and flat colour. Every object carries the dark ink outline; no airbrushed blobs, no blur, no
  ctx.filter, no shadowBlur, no gradient used as substance. What both art directors say must be KEPT: the one
  ink-and-flat-colour hand, the horizon set pieces, the early tower sheet, the page frames and type, the warm torch
  pools at night.
- 60 frames a second on a phone: nothing new per frame that allocates, builds a gradient or draws a full-field blend.
  Bake into sprites or canvases cached the way the page already caches (find the neighbouring cache and follow it).
  Mind bake time and memory: an iPhone's Safari is the target.
- NOT YOURS TO DECIDE (the owner's rulings; leave exactly as they are): the scale of men, towers and citadels (any
  multiplier: PHONE_UNIT_K, A6_Z, the hudBig factor and their kin); the quarter wash of ground colour while a wave
  runs (washedGround); lit windows or lights on the besieged towns of Stepanakert 1992, Shushi 2020 and Stepanakert
  2023; the defeat beat; the end pages of Shushi 2020 and Stepanakert 2023. Road geometry is pinned.
- HISTORY: nothing invented. No device, flag, insignia or costume the period did not have; the 1915 fields and the
  Artsakh fields keep a sober tone.
- House style of the page: plain ES2017-ish script in one scope, 2-space indent, long lines allowed, comments in
  plain words that say WHY, tagged "(polish 361)". No optional chaining (?.), no regex lookbehind, no syntax an
  iPhone on iOS 15 could not parse. The page must still parse:
  NODE_PATH=$(npm root -g) node <your working copy>/deploy/check-page.js <your working copy>/index.html
- ONLY the items of your brief. An item that cannot be made plainly better inside the territory is left out, with
  the reason. A small change that reads better at player size beats a large doubtful one.

PLAYER SIZE is what counts: a still at 1600x900 (desktop) and at 852x393 with a phone's density (SHOT_TOUCH=1
SHOT_DSF=3 SHOT_INSETS=59,59,21). These are the views the art directors score. A change seen only at zoom is worth
little; a change that makes the whole frame muddier, noisier or harder to read is worth less than nothing.

TOOLS: Node 22 with Playwright (NODE_PATH=$(npm root -g) node script.js; require('playwright'); chromium.launch()).
The page loads from file://. The game's photo harness takes a repeatable still:
  cd <working copy or /home/user/highland-stand> && SHOT_FILE=<page> NODE_PATH=$(npm root -g) node tools/shot.js "<query>" out.png [w h]
Scenes (query shot=...): battle (lv=<field id>, wave=N, open, nohud, zoom= cx= cy=, spell=arrows|frost|wrath, banner,
panel=1, lives=N, calm, mine= blast, horse= ride=, stores= coins, blow=, trick, unlock), units (era0=N or lv=),
towers (lv=, dmg=1, wave=N), props (lv=), menu (life=1), brief (lv=, add unlock for a locked field), daily, chapter
(ch=N), dance, victory (lv=), fall and defeat (t=), hall, council (own=, won=), town (stage=age1|age2|age3|wonder1,
noui, tz=). The hour follows the wave: night is the last third of a battle's waves, dusk a little past half. Waves
per field: erebuni 10, tushpa 12, avarayr 14, dvin 11, tashir 12, sevan 15, ani 18, mari 12, sis 20, gyumri 13,
halidzor 14, van 18, musadagh 16, sardarapat 20, stepanakert92 14, shushi 14, stepanakert23 12. The script that took
the reviewers' 129 pictures, with every query: /tmp/claude-0/s/522468275694/scratchpad/gfx/capture.sh ; the pictures themselves: /tmp/claude-0/s/522468275694/scratchpad/gfx/pack/ (the OLD page; the art directors' 21 pictures of your base: /tmp/claude-0/s/522468275694/scratchpad/gfx-l/pack21/ ; take your own BEFORE pictures from the base) and the reviewers' crops: /tmp/claude-0/s/522468275694/scratchpad/gfx/extra/ .
The art directors' scoring brief: /home/user/highland-stand/tools/review/gfx-brief.md . LOOK at pictures with the Read tool: read the
PNG files, yours and the base's, side by side.
tools/selftest.js --suite=1|2 <page> are the unit-style checks (each suite has a 150 s budget and runs at about 100
to 115 s on a quiet machine: add nothing slow there; if a suite fails only on its budget, run it again when the load
is low before you call it a failure). tools/run-fixtures.js check <page> replays eight saved battles (about 8
minutes). The scripts under tools/regress/ play the real page (README.md there says what each holds). Do NOT run
tools/regress/run-all.js, platform.js, or iphone.js at all six sizes: the coordinator runs the full regression after
the merge. If a selftest or script pins the very thing an item changes, change the pin to hold the new behaviour and
say so.

