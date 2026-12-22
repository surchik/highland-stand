export const meta = {
  name: 'gfx-small-197-rest',
  description: 'Small graphics batch, the stages a usage limit cut off: phone judge, four revisers, second judges for all seven areas',
  phases: [
    { title: 'Group 1', detail: 'judge phone; revise night, effects, figures' },
    { title: 'Group 2', detail: 'revise phone and pages; second judges for night, effects, figures' },
    { title: 'Group 3', detail: 'second judges for phone, pages, ground, sky' },
  ],
}

const MAIN = '/home/user/highland-stand'
const WT = '/home/user/hs-wt'
const SCR = '/tmp/claude-0/s/522468275694/scratchpad/gfx-s'
const GFX = '/tmp/claude-0/s/522468275694/scratchpad/gfx'
const BASE = SCR + '/index.base.html'
const A = args || {}

// Stages cut off by a usage limit on 21 December, run again by a fresh agent: what the stopped one left behind.
const CUT = SCR + '/backup/cutoff-'
const RESUME = {
  'judge:phone': `

RESUMED STAGE. An earlier judge of this area was stopped by a usage limit before it could report. Its scratch folder
${SCR}/phone-judge1/ holds its pictures, probes and logs, and ${CUT}judge-phone.md lists its steps. You may
reuse its probes; look at every picture yourself and trust no conclusion you did not check. The working copy was not
touched since the implementer (page md5 must begin 9c14d238).`,
  'revise:night': `

RESUMED STAGE. An earlier reviser was stopped by a usage limit before it did anything: the working copy is exactly the
page the judge saw (md5 begins 272c32d5).`,
  'revise:figures': `

RESUMED STAGE. An earlier reviser was stopped by a usage limit when its edits were made and its last suites were
running. The working copy (md5 begins 3099cb0a) ALREADY HOLDS its changes; the page the judge saw is
${SCR}/figures/rev/index.impl.html (md5 begins 56eea8b0), so diff the two to see exactly what it did. Its steps are in
${CUT}revise-figures.md, its probes and pictures under ${SCR}/figures/. Check each of its changes against
the faults below with your own pictures: keep what is right, correct what is not, finish what is missing, run the
tests again, and report the revision as a whole (its changes and yours). It is new work: newWork is true.`,
  'revise:pages': `

RESUMED STAGE. An earlier reviser was stopped by a usage limit when its work was finished and only its report was
missing. The working copy (md5 begins 3a7bcdbc) ALREADY HOLDS its changes; the page the judge saw is
${SCR}/pages/index.impl.html (md5 begins 18da155a), so diff the two to see exactly what it did. Its steps are in
${CUT}revise-pages.md, its pictures under ${SCR}/pages/. Check each of its changes against the faults
below with your own pictures: keep what is right, correct what is not, run the tests again, and report the revision as
a whole (its changes and yours). It is new work: newWork is true.`,
  'revise:effects': `

RESUMED STAGE. An earlier reviser was stopped by a usage limit in the MIDDLE of its work. The working copy (md5 begins
563afb76) holds part of its changes, perhaps half-finished; the diff as it stood is ${SCR}/backup/effects.patch, its
steps are in ${CUT}revise-effects.md, and its trials (sizes and places for the gold and the gate's figure) are under
${SCR}/effects/rev1/. The page the judge saw had md5 fe4e0d57. Read the whole diff first, decide what to
keep, finish or undo the rest, run every test again, and report the revision as a whole (its changes and yours). It is
new work: newWork is true.`,
}
// an earlier stage's result: a path (finished before the limit) or an object (made in this run)
const ref = x => typeof x === 'string' ? 'It is the JSON file ' + x + ' : read ALL of it before you start.' : JSON.stringify(x, null, 1)
const st = (key, what) => SCR + '/state/' + key + '-' + what + '.json'
const resumed = label => RESUME[label] || ''

const run = (prompt, opts) => agent(prompt, opts)

const COMMON = (a) => `
PROJECT: "Highland Stand", a browser tower-defense game about Armenian history (17 battlefields, 782 BC to 2023) shipped
as ONE file, index.html (about 103,150 lines, 6.2 MB), with tools beside it. Every picture of the field is drawn by
code on a canvas: there are no image files for the art. Base for this work: commit ${A.base} (page md5 ${A.md5}).

THE WORK: batch 1 (the small items) of a graphics improvement the owner asked for. Seven art reviewers and three
skeptics examined 129 pictures of the game on 20 December; two art directors score it 8 of 10 against a bar of 9.5.
Your area is "${a.key}" with ${a.n} verified items. YOUR BRIEF, with each reviewer's finding (what, cause, proposed
fix, what it could break, prior work) and the skeptic's verdict, correction and expected gain:
  ${SCR}/briefs/${a.key}.md
READ ALL OF IT FIRST. Where the skeptic corrects the reviewer, the skeptic is right. Line numbers in the brief are for
an older page (${GFX}/../sf/index.base.html); in your base the same code sits about 170 to 390 lines lower: find it by
function name (${SCR}/functions-index.txt lists every top-level function and constant of the base with its line) or by
the quoted text.

YOUR WORKING COPY: ${WT}/g-${a.key}/ (a git worktree of the repository at the base commit). Edit files ONLY there.
The untouched base page for before-and-after pictures: ${BASE} (its assets beside it). Scratch files (probes, logs,
pictures): ${SCR}/${a.key}/ . Never edit ${MAIN}, the base page or another area's working copy (six other areas are
being worked on at the same time in ${WT}/g-*/).

BINDING RULES:
- No git commit, no git push, no git stash, no checkout of another commit, no branch. Leave your edits uncommitted in
  the working copy: the coordinator merges the seven areas with git merge-file on index.html against the base, so keep
  every change inside YOUR TERRITORY below and as small as the job allows. Do not reformat, re-indent, rename or
  reorder anything else. Where you must add a line next to code another area may touch, add it as its own line.
- No SSH, no deploy, no network writes, no requests to any server. Never print or store a secret.
- Stop only processes you started, by pid. Never pkill by pattern.
- The machine has 4 cores and up to four agents use it: ONE headless Chromium at a time; close it when done; leave no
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
  plain words that say WHY, tagged "(polish 359)". No optional chaining (?.), no regex lookbehind, no syntax an
  iPhone on iOS 15 could not parse. The page must still parse:
  NODE_PATH=$(npm root -g) node ${WT}/g-${a.key}/deploy/check-page.js ${WT}/g-${a.key}/index.html
- ONLY the items of your brief. An item that cannot be made plainly better inside the territory is left out, with
  the reason. A small change that reads better at player size beats a large doubtful one.

PLAYER SIZE is what counts: a still at 1600x900 (desktop) and at 852x393 with a phone's density (SHOT_TOUCH=1
SHOT_DSF=3 SHOT_INSETS=59,59,21). These are the views the art directors score. A change seen only at zoom is worth
little; a change that makes the whole frame muddier, noisier or harder to read is worth less than nothing.

TOOLS: Node 22 with Playwright (NODE_PATH=$(npm root -g) node script.js; require('playwright'); chromium.launch()).
The page loads from file://. The game's photo harness takes a repeatable still:
  cd <working copy or ${MAIN}> && SHOT_FILE=<page> NODE_PATH=$(npm root -g) node tools/shot.js "<query>" out.png [w h]
Scenes (query shot=...): battle (lv=<field id>, wave=N, open, nohud, zoom= cx= cy=, spell=arrows|frost|wrath, banner,
panel=1, lives=N, calm, mine= blast, horse= ride=, stores= coins, blow=, trick, unlock), units (era0=N or lv=),
towers (lv=, dmg=1, wave=N), props (lv=), menu (life=1), brief (lv=, add unlock for a locked field), daily, chapter
(ch=N), dance, victory (lv=), fall and defeat (t=), hall, council (own=, won=), town (stage=age1|age2|age3|wonder1,
noui, tz=). The hour follows the wave: night is the last third of a battle's waves, dusk a little past half. Waves
per field: erebuni 10, tushpa 12, avarayr 14, dvin 11, tashir 12, sevan 15, ani 18, mari 12, sis 20, gyumri 13,
halidzor 14, van 18, musadagh 16, sardarapat 20, stepanakert92 14, shushi 14, stepanakert23 12. The script that took
the reviewers' 129 pictures, with every query: ${GFX}/capture.sh ; the pictures themselves: ${GFX}/pack/ (field art
there is byte-identical to your base, so they are true BEFORE pictures) and the reviewers' crops: ${GFX}/extra/ .
The art directors' scoring brief: ${MAIN}/tools/review/gfx-brief.md . LOOK at pictures with the Read tool: read the
PNG files, yours and the base's, side by side.
tools/selftest.js --suite=1|2 <page> are the unit-style checks (each suite has a 150 s budget and runs at about 100
to 115 s on a quiet machine: add nothing slow there; if a suite fails only on its budget, run it again when the load
is low before you call it a failure). tools/run-fixtures.js check <page> replays eight saved battles (about 8
minutes). The scripts under tools/regress/ play the real page (README.md there says what each holds). Do NOT run
tools/regress/run-all.js, platform.js, or iphone.js at all six sizes: the coordinator runs the full regression after
the merge. If a selftest or script pins the very thing an item changes, change the pin to hold the new behaviour and
say so.

YOUR TERRITORY and ITEMS:
${a.job}
`

const AREAS = [
  { key: 'sky', n: 6, job: `TERRITORY (index.html only): the sky's own painters and their order in the frame: duskSkyWash, the MOON constant
and the moon's sprite, nightStars, drawSkyLife (sun disc, clouds, birds), drawDayNight's horizon wash and where draw()
calls it, the fill of the canvas above the field at the top of draw() (the flat #191410 band), and ONE new helper that
gives the skyline's silhouette of the current battlefield as a mask (see night-1). Nothing else: not timeOfDay's tone
arrays, gradedGround, duskVeil, the light pools or drawNightLights (the "night" area has those), not what any ground
or backdrop painter paints (read them to build the mask; do not change what they draw), not drawParticles.
ITEMS (6): night-1, night-8, night-9, terrain-7 (ONLY the sun disc drawn over the clouds; the cloud kit is not in
this batch), field-own-1, phone-4.
NOTES:
- night-1 and night-8 belong together: the moon and the stars get a place, a phase and a star seed per battlefield
  (from a hash of the battlefield's id, never Math.random) and sit BEHIND mountains, town skylines and clouds. Build
  the skyline mask as a cached function a later job can reuse (the sun sinking behind the skyline at dusk is in the
  next batch). Follow the skeptic on night-8: move the moon (left half of the sky, where a crescent stands after
  sunset) rather than flip rims and shadows; where a lake shows the moon's path (Sevan, Van, Tushpa, Avarayr) the
  path's x follows the moon. Look at ALL 17 night frames before and after.
- field-own-1 (a skeptic's own finding: check it yourself first): at dusk the orange horizon wash is painted over
  the far-row towers, foes and the hero and halves their dark-to-ground gap. Move the wash under the sprites as the
  brief says, and keep the SKY's dusk colour as it is now: measure the sky's rgb before and after at three points
  on Sardarapat, Mari, Van and Halidzor at dusk (each within 3 of 255), and measure the far-row gap the skeptic
  measured, before and after.
- phone-4: on a small phone (667x375 at density 2) and an iPad (1024x768 at density 2) a flat near-black band lies
  between the HUD and the sky. Paint that band as sky (the hour's own top colour, deepening upward) by day, dusk and
  night; at night the stars must not stop at a seam. Stills for this need the HUD on (no nohud) with SHOT_TOUCH=1 at
  those two sizes; check 852x393 and 1600x900 stay as they are.
- The "night" area is changing the night ground's tones and the light pools at the same time, and the "effects" area
  edits drawParticles, the function just below nightStars. Stay out of both.
TESTS: selftest suites 1 and 2; tools/regress/iphone.js <page> --sizes=ses,i15h --only=battle .` },

  { key: 'night', n: 7, job: `TERRITORY (index.html only): the night's light and tone: timeOfDay's GROUND tone arrays for dusk and night,
the dusk and night branches of gradedGround and duskVeil, gatherLightPools, bakeStructLights, drawNightLights and the
pools' glow sprites, the tint of water at dusk and at night, the road's value at night, the night colour of the
burning citadel's smoke and its hearth light (in drawFortDamage: night colour and one pool only), the night entry of
an EMPTY pad (beside the plot sign's night entry in paintGroundWorks / drawPads), and, inside house painters, single
added lines that register a lamp beside the existing chimney-smoke registration. Nothing else: not the sky, moon,
stars, sun, clouds or the horizon wash (the "sky" area), not drawFort, not what any house, prop or tower painter
draws.
ITEMS (7): night-7, night-2, night-6, night-4, night-5, terrain-4, phone-8.
NOTES:
- night-7 first: the skeptic rates it the largest single night gain, and both art directors named the blanket warm
  tint. Follow the skeptic: change the two tone arrays before you think of a veil. Then RE-MEASURE what the brief
  names: the night gap between towers and ground (10.1 before), the road gaps of night-4, and foes against ground on
  three fields. Readability at night must not fall. The snow fields (Gyumri, Stepanakert 1992) are already cool and
  are the two best night frames: do not harm them. Look at all 17 night frames before and after.
- night-2: a pool colour and size per age through the cached glow sprite (smaller, cooler, lamp-white from 1915
  on); the old fields KEEP their warm torch pools (an art director named them as something to keep). Do not remove
  pools.
- night-6: a lit window or hearth glow for village houses by reusing the existing lamp item where smoke is
  registered. NOT on Stepanakert 1992, Shushi 2020 or Stepanakert 2023: whether a besieged town shows a light at
  night is the owner's ruling, so those three fields stay exactly as they are.
- night-5: only the hearth pool and the smoke's night colour (the flames already replay after the multiply).
- night-4: the value gap of the dark-earth roads on Tashir and Halidzor at night; the skeptic says "vanish" is
  overstated: a small lift is all it needs.
- terrain-4: small for the lake and canal of Tushpa; bring the other water kinds along only if it is one treatment.
- phone-8: a cool, moonlit night entry for the empty pad's mark so "build here" is not the dimmest sign; no change
  of the pad's size.
- The "sky" area is moving the horizon wash under the sprites and giving the moon a place per battlefield; the
  "ground" area edits ground painters (scarp bands, Halidzor, Mari's track, the huts of Stepanakert 1992). Keep your
  lines in house painters to single added registrations.
TESTS: selftest suites 1 and 2; tools/run-fixtures.js check <page> .` },

  { key: 'ground', n: 7, job: `TERRITORY (index.html only): ground and prop painters for four named faults: the scarp (cliff step) bands
(terrain-2), Halidzor's ground and groves (terrain-3), the paint of Mari's goat track (terrain-10: paint only, the
route is pinned), the village huts of Stepanakert 1992 (buildings-1); and three building faults: the damage cracks
drawn over a damaged tower (buildings-2), the sentries and lamp standards in the citadel painters of Stepanakert
1992 and Stepanakert 2023 (buildings-3: the two call sites, NOT the constant A6_Z, which the tower crews share), and
the see-through state of a tower that has foes behind it (buildings-7, in drawTower). Nothing else: not pads or
plots, not drawRangeGhosts, not drawFort or drawFortDamage, not any tower's own painter, not the scale of anything.
ITEMS (7): terrain-2, terrain-3, terrain-10, buildings-1, buildings-2, buildings-3, buildings-7.
NOTES:
- terrain-2: both art directors named the floating scarps. Strengthen the lit and shade bands and taper the ends;
  NO filled faces (filled quads were tried in an earlier cycle and removed as "pale boxes"). Where a wall, house or
  bank stands across a step, the step should read as passing behind it or stopping at it.
- terrain-3: Halidzor reads as two seasons at once; the skeptic rates it low and notes it would become the one
  late-winter field: decide by the picture, and check the field's chronicle text for the season before you choose.
- buildings-2: cracks clipped to the tower sprite's own alpha, cached per tower kind and damage stage (a bake, not
  a composite per frame). It shows only when tower hunters damage towers: stage it with shot=towers&dmg=1.
- buildings-7: fade only the upper part of a veiling tower (two drawImage calls with a source split); foes behind
  it are always above the pad line.
- buildings-1: the three huts on Stepanakert 1992 only; Gyumri's huts are right for 1579 and stay.
- buildings-3: inside one sprite; this is not the owner's scale ruling, which is about men, towers and citadels
  against each other.
- The "night" area adds single lamp-registration lines beside chimney-smoke registrations in house painters and
  changes night tones: do not reformat those painters; check your changes by day AND at night.
TESTS: selftest suites 1 and 2; tools/run-fixtures.js check <page> .` },

  { key: 'figures', n: 9, job: `TERRITORY (index.html only): drawFoeMarks and the layout of the foes' bars (figures-1); the commander's ground ring
and his sword arm AS DRAWN (figures-2 and effects-3: drawHero, unitPaintHeroSwordArm, and the swing of the Garrison
Post's men as drawn); the Horse Lines riders as drawn (figures-3: drawHorseFigure and its callers); the colours of
four unit kits (figures-4 the Checkpoint Patrol's gunner, figures-5 the Stepanakert 2023 commander's jacket,
figures-6 the Ottoman gendarme's cap, figures-13 the Caliphate spearman against the Mamluk footman) and the beards
within an age (figures-11). Nothing else.
ITEMS (9): figures-1, figures-2, effects-3, figures-3, figures-4, figures-5, figures-6, figures-11, figures-13.
NOTES:
- DRAW ONLY, strictly: hero.cd, the swing's timing, damage, the riders' places and speed, sprite extents, anchors
  and hit boxes are pinned by the replay fixtures. effects-3 is a wind-up read off the cooldown and a later fall of
  the arm, NOT a moved hit. figures-3 changes the size the riders are drawn at and gives them the allied ring, not
  where they are.
- figures-1 is the highest-rated item here and has two traps the skeptic names (the early exit for a single bar,
  and the cap on the lift): read them in the brief, and prove the bar no longer crosses the commander's head on
  four fields, on a phone too, without bars piling on each other.
- figures-2: the ring (a dark under-stroke, a fuller gold). His sword arm is drawn live each frame, so no baked rim
  that would leave it bare.
- Costume: nothing invented. figures-5 keeps a civilian jacket (a civil-defence volunteer), brown or olive.
  figures-6: check 1915 headgear against the history notes (grep the repository's docs and the unit's own
  comments) before you change a cap. figures-11 shows only in close views: do the least.
- Unit sprites are baked and cached (UNIT_SPRITE_CAP 1400): no new frames and no new variants in this batch.
- Not yours: the foe's outline stack and red disc, any scale factor.
TESTS: selftest suites 1 and 2; tools/run-fixtures.js check <page> (8 of 8 must pass).` },

  { key: 'effects', n: 4, job: `TERRITORY (index.html only): the wave toast against the wave ribbon on a DESKTOP (effects-1: where the toast
stands or whether it is raised at a wave's start; drawWaveBanner's place is read, not moved); what the field shows
when a foe reaches the gate (effects-2: leakFoe may push ONE visual entry; a new small draw beside drawFort; a tint
of the fort sprite cached once); the lettering of the text particles in drawParticles and of the cast label in
drawCastPreview (effects-9); the Frost's ice sheet on snow (effects-10: drawFrostGround and its sheet sprite).
Nothing else: not drawFortDamage, not the phone's toast path, not the interest note in endWaveIfClear, not Settings.
ITEMS (4): effects-1, effects-2, effects-9, effects-10.
NOTES:
- effects-1: desktop only. The page already lowers the toast under the ribbon on a phone: read that code first, and
  leave the phone's path as it is (the iPhone HUD suite pins it). Check the tools for anything that reads the
  desktop toast's place. A toast that carries news of its own (an early call, a level line, a smoke party) must
  still be read; the once-only interest note at a wave's clear (two lines, added in polish 358) must stay readable.
- effects-2: on the game clock; randomness from fxRnd or an id hash; absent under the photo harness's fall and
  defeat scenes (they leak every foe) unless you stage it for a still; inked dust and stone chips in the game's own
  hand, no soft blobs; lives, the leak itself and its sound untouched. File it under finish, as the skeptic says.
- effects-9: UI_FONT at weight 700 in both places; check text widths after.
- effects-10: where backdropSnowy() holds; a darker blue rim and deeper cracks in normal blend.
- The "sky" area edits nightStars, the function just above drawParticles; the "night" area edits the night colour
  inside drawFortDamage. Keep clear of both.
TESTS: selftest suites 1 and 2; tools/run-fixtures.js check <page>; tools/regress/waves.js <page> --quick;
tools/regress/iphone.js <page> --sizes=ses,i15h --only=battle .` },

  { key: 'pages', n: 5, job: `TERRITORY (index.html only): NEW symbols in the icon sprite (never a changed one); the War Council's medallions in
renderCouncil (pages-1); the three foe medallions named in pages-5 (the 1915 governor, the 1915 infantry, the 2020
infantry: the small three-symbol step only); Ararat on the campaign map (pages-9: a path of its own beside mapPeak;
mapPeak itself unchanged for every other peak); the victory crest (pages-10: a new symbol and crestIconName); the
discs of the chapter card (skeptic-pages-1). Nothing else: not the page frames, the type, the plates, the
chronicle's layout, the map's forts (a later batch redraws the modern ones), not the symbol i-trophy.
ITEMS (5): pages-1, pages-5, pages-9, pages-10, skeptic-pages-1.
NOTES:
- pages-10: the victory pages of Shushi 2020 and Stepanakert 2023 stay EXACTLY as they are (the owner has a ruling
  pending on those two end pages): the new crest must not appear there. The skeptic rates this low and calls the
  laurel a matter of taste: if the new crest is not plainly better and plainly of the place, withdraw it.
- pages-1: one drawing hand per column (never flat currentColor glyphs beside coloured ones in one column); the
  five columns must still read as five kinds at a glance, on a phone at 44 points too.
- pages-5: nothing invented; check the governor's dress and the 1915 headgear against the history notes in the
  repository before you draw.
- pages-9: Ararat's two peaks with shoulder and saddle, in mapPeak's own layers (lit, shade, snow, hatch).
- skeptic-pages-1 (a skeptic's own finding: check it yourself first): each disc of the chapter card shows that
  field's own map fort.
TESTS: selftest suites 1 and 2 (they check plate overlap and the map's labels); tools/regress/maplife.js <page>
--quick; tools/regress/iphone.js <page> --sizes=ses,i15h --only=chronicle,defeat ; and look at the Council, the map
(all five chapters), a chapter card and a victory page on a phone as well as a desktop.` },

  { key: 'phone', n: 5, job: `TERRITORY (index.html only): the canvas density on a phone (phone-1: dprCap, the DPR line of resize() and
resizePhone(), the frame governor's steps); the backing of the tray portraits (phone-2: renderShopPortraits,
PORTRAIT_BACKING); the cannot-pay look of a tray tile (phone-3: the CSS rule .card.poor .pic; it shows on a desktop
too); the two mastery name tags over the selected tower (phone-5: the two-ring case of drawRangeGhosts); the town's
Alarm and defenders chips lying on the job steppers on a short screen (phone-6: one twShort rule for .twChips, the
collision only). Nothing else: not PHONE_UNIT_K or any scale factor, not the town's top bar, not the HUD's layout.
ITEMS (5): phone-1, phone-2, phone-3, phone-5, phone-6.
NOTES:
- phone-1 is the largest single movement on the whole list and the least proven: there is no real device here. Do
  it so that it cannot hurt. Density 3 only on a phone and only under a pixel budget; the governor steps down (3,
  2.5, 2 and on) when frames run slow, and a step-down's re-bake hitch is acceptable once. Measure and REPORT, base
  against yours: bake time (the ground bake and the sprite bakes), the total pixels held in canvases and sprite
  caches at density 2 and at 3 (an iPhone's Safari limits one canvas to about 16.7 million pixels and all canvases
  together to a few hundred MB), and frame time over a busy late wave at 852x393 with 4x CPU throttling (CDP
  Emulation.setCPUThrottlingRate). Desktop stills must stay byte-identical to the base. If the numbers do not show
  it is safe, ship the cautious path and say plainly what a real device must confirm.
- phone-3 reopens a knob the log closed after three tunings (grep ${MAIN}/IMPROVEMENT_LOG.md for the tray's poor
  tiles). The risk is an unaffordable tile that can no longer be told from an affordable one. Dim the niche, keep
  the tower's colour and ink; show five-of-seven tiles before and after on a phone and on a desktop, and measure
  the difference between a payable and an unpayable tile before and after.
- phone-6: the collision only. The town is not in the iPhone suite, so photograph it yourself (shot=town at 852x393
  touch, two stages) and check both chips and all four steppers can be pressed (44 points).
- phone-5: the tags must not cover the selected tower; check three towers near the field's edges on a phone.
TESTS: selftest suites 1 and 2; tools/regress/iphone.js <page> --sizes=ses,i15h --only=battle ;
tools/regress/padplace.js <page> --quick (pads are pressed through the canvas: density must not move a tap).` },
]

const REPORT = {
  type: 'object',
  properties: {
    area: { type: 'string' },
    items: { type: 'array', items: { type: 'object', properties: {
      id: { type: 'string', description: 'the item id from the brief, e.g. night-7' },
      status: { type: 'string', enum: ['done', 'partial', 'withdrawn', 'left_out'] },
      what: { type: 'string', description: 'what was changed and where (function names and lines), or why it was left out' },
      before: { type: 'string', description: 'path of the BEFORE picture(s) and the shot query and size' },
      after: { type: 'string', description: 'path of the AFTER picture(s), same query and size' },
      measure: { type: 'string', description: 'numbers before and after where the brief gives a measure' },
    }, required: ['id', 'status', 'what'] } },
    testsRun: { type: 'string', description: 'each script run on the working copy with its RESULT line' },
    filesChanged: { type: 'array', items: { type: 'string' } },
    cost: { type: 'string', description: 'anything added per frame or to a bake, with measured time or memory' },
    risks: { type: 'string' },
    forCoordinator: { type: 'string', description: 'anything outside the territory that the merge needs, or that another area must know' },
    newWork: { type: 'boolean', description: 'REVISER ONLY: true if anything was changed other than cleanly withdrawing items' },
  },
  required: ['area', 'items', 'testsRun', 'filesChanged'],
}

const VERDICT = {
  type: 'object',
  properties: {
    area: { type: 'string' },
    overall: { type: 'string', enum: ['better', 'same', 'worse'] },
    confidence: { type: 'string', enum: ['high', 'moderate', 'low'] },
    items: { type: 'array', items: { type: 'object', properties: {
      id: { type: 'string' },
      verdict: { type: 'string', enum: ['better', 'no_better', 'worse'] },
      evidence: { type: 'string', description: 'your own before and after pictures (paths, query, size) and what you saw or measured' },
      toFix: { type: 'string', description: 'if not better: what exactly would make it better, or "withdraw"' },
    }, required: ['id', 'verdict', 'evidence'] } },
    faults: { type: 'array', items: { type: 'object', properties: {
      fault: { type: 'string' }, evidence: { type: 'string' },
      severity: { type: 'string', enum: ['high', 'medium', 'low'] },
      regression: { type: 'boolean', description: 'true if the base did not have it' },
      fix: { type: 'string' },
    }, required: ['fault', 'evidence', 'severity', 'regression'] } },
    collateral: { type: 'string', description: 'stills the area did not mean to change: byte-identical to base or not, with each difference explained' },
    cost: { type: 'string', description: 'frame time and bake time, base against new, where anything per frame or baked was added' },
    tests: { type: 'string', description: 'each script run with its RESULT line' },
    md5: { type: 'string', description: 'md5 of the index.html you judged' },
  },
  required: ['area', 'overall', 'items', 'faults', 'collateral', 'tests', 'md5'],
}

const IMPLEMENTER = `
YOUR ROLE: THE IMPLEMENTER. For each item, in the order of the skeptic's expected gain:
1. Take the BEFORE picture(s) from the base page with a shot query that shows the fault at player size (and one
   closer view if it helps), and LOOK at them.
2. Read the code and the brief's prior work (and grep ${MAIN}/IMPROVEMENT_LOG.md for earlier tries at the same thing:
   several of these knobs have been turned before, and what was thrown out must not come back).
3. Make the change in your working copy.
4. Take the AFTER picture(s) with the same query and size on your page, LOOK at both, and be your own harshest
   critic: if the after picture is not plainly better at player size, try another way or withdraw the item.
5. Check you changed nothing you did not mean to: two or three other stills (other fields, another hour) must be
   byte-identical to the base's (md5), or you can explain each difference.
Keep one script, ${SCR}/<your area>/shots.sh, that retakes every before and after picture into before/ and after/
(the judge will run it). Finish with check-page, both selftest suites and the tests named for your area. Budget about
60 to 90 minutes. Report every item of the brief, done or not.`

const judgePrompt = (a, report, round) => COMMON(a) + `
YOUR ROLE NOW: THE JUDGE (round ${round}). You did not write this change and owe it nothing. An implementer worked on
${WT}/g-${a.key}/ and reported the JSON below. Do NOT edit the working copy. Your scratch folder:
${SCR}/${a.key}-judge${round}/ .
YOUR DEFAULT VERDICT FOR EVERY ITEM IS "no_better". Give "better" only if YOUR OWN before and after pictures, taken
with the same query at player size, show the fault gone or plainly reduced AND nothing else in the frame got worse.
Give "worse" if the after picture has a new fault an art director would name: muddier, noisier, a seam, a halo, a
stripe, a clash with the one ink-and-flat-colour hand, foes or towers or the road harder to read, a costume or
device the period did not have. An item the implementer left out or withdrew is "no_better" with that noted.
1. Read the diff:  git -C ${WT}/g-${a.key} diff  (and git status). Every hunk inside the territory, as small as the
   job allows, in the house style; no Math.random in new drawing; nothing costly per frame; nothing that touches the
   simulation, the owner's rulings or another area's code.
2. For EVERY item take your own before and after pictures (base page against the working copy; you may reuse the
   implementer's queries but not their files), at 1600x900 and, where the item is seen on a phone, at 852x393 with a
   phone's density. LOOK at them with the Read tool. Then look where the implementer did not: the same code often
   serves many fields, so try two more fields, and day, dusk and night as the item needs.
3. Collateral: at least five stills the area did not mean to change (across fields, hours, a page, a phone) must be
   byte-identical to the base's by md5; explain every difference.
4. Measure what the brief measures (contrast gaps, L*, luminance ratios, sharpness), same pixels, before and after.
5. Cost: if anything was added per frame, time 300 frames of a busy late wave at 852x393 with 4x CPU throttling on
   the base and on the new page (median and 95th percentile). If a bake grew, time it.
6. Run check-page, both selftest suites and the tests named for the area on the new page; report each RESULT line.
Report a verdict per item and the faults, most damaging first. "regression" is true only if the base does not have
the fault. Say "better" overall only if the items that changed are better and nothing a player, an art director or
the test suite would notice got worse. Give the md5 of the page you judged.

IMPLEMENTER'S REPORT:
${ref(report)}`


const area = k => AREAS.find(a => a.key === k)
const toFix = v => ({ faults: v.faults.filter(f => f.severity !== 'low' || f.regression), itemsNotPassed: v.items.filter(i => i.verdict !== 'better') })

const revise = (k, group, verdict, fix) => { const a = area(k); return () => run(COMMON(a) + `
YOUR ROLE: THE REVISER. An implementer changed ${WT}/g-${k}/ and a judge tested it from its own pictures.
- Fix every FAULT below in the working copy (same territory, same rules, smallest change).
- An item judged "worse": fix what the judge names, or withdraw the item's change cleanly.
- An item judged "no_better": withdraw it cleanly, unless the judge's "toFix" gives a way to make it plainly better
  and you prove it with before and after pictures. Do not defend a change with words: only a better picture counts.
- An item the implementer left out stays out unless the judge shows a safe way.
"Withdraw cleanly" means the page draws that thing exactly as the base does again (a still of it is byte-identical
to the base's). Re-run the pictures (update shots.sh), check-page, both selftest suites and the area's tests. Add
nothing the brief did not ask for. In your report set newWork to false ONLY if all you did was withdraw items.

JUDGE'S FAULTS TO FIX AND ITEMS NOT PASSED:
${ref(fix)}

JUDGE'S FULL VERDICT:
${ref(verdict)}

IMPLEMENTER'S REPORT:
${ref(st(k, 'report'))}` + resumed('revise:' + k), { label: 'revise:' + k, phase: group, schema: REPORT }) }

const final = (k, group, revision, fix) => { const a = area(k); return () => run(judgePrompt(a, revision, 2) + `

THE FIRST JUDGE'S FAULTS (check each is gone and that fixing it broke nothing) AND THE ITEMS IT DID NOT PASS (each is
now either plainly better by your own pictures, or withdrawn so that a still of it is byte-identical to the base's;
say which):
${ref(fix)}

The first judge's full verdict and the first implementer's report, for reference:
${st(k, 'verdict1')} (if it exists) and ${st(k, 'report')}
Items the first judge passed and the reviser did not touch need only a check that they still stand (one picture
each); give them the first judge's verdict unless your picture says otherwise.`, { label: 'final:' + k, phase: group, schema: VERDICT }) }

// Fixed groups (barriers) instead of a limiter: the machine has four cores, and a fixed order of calls is what makes
// a later resume keep finished results.
log('13 agents at most: 1 first judge, 5 revisers, 7 second judges')
const [vPhone, rNight, rEffects, rFigures] = await parallel([
  () => run(judgePrompt(area('phone'), st('phone', 'report'), 1) + resumed('judge:phone'), { label: 'judge:phone', phase: 'Group 1', schema: VERDICT }),
  revise('night', 'Group 1', st('night', 'verdict1'), st('night', 'tofix')),
  revise('effects', 'Group 1', st('effects', 'verdict1'), st('effects', 'tofix')),
  revise('figures', 'Group 1', st('figures', 'verdict1'), st('figures', 'tofix')),
])
const second = (k, group, rev) => rev && rev.newWork !== false ? final(k, group, rev, st(k, 'tofix')) : async () => null
const phoneFix = vPhone ? toFix(vPhone) : null
const phoneWork = phoneFix && (phoneFix.faults.length || phoneFix.itemsNotPassed.length)
const [rPhone, rPages, fNight, fEffects, fFigures] = await parallel([
  phoneWork ? revise('phone', 'Group 2', vPhone, phoneFix) : async () => null,
  revise('pages', 'Group 2', st('pages', 'verdict1'), st('pages', 'tofix')),
  second('night', 'Group 2', rNight),
  second('effects', 'Group 2', rEffects),
  second('figures', 'Group 2', rFigures),
])
const [fPhone, fPages, fGround, fSky] = await parallel([
  rPhone && rPhone.newWork !== false ? final('phone', 'Group 3', rPhone, phoneFix) : async () => null,
  second('pages', 'Group 3', rPages),
  final('ground', 'Group 3', st('ground', 'revision'), st('ground', 'tofix')),
  final('sky', 'Group 3', st('sky', 'revision'), st('sky', 'tofix')),
])
return { phone: { verdict: vPhone, revision: rPhone, final: fPhone }, night: { revision: rNight, final: fNight },
  effects: { revision: rEffects, final: fEffects }, figures: { revision: rFigures, final: fFigures },
  pages: { revision: rPages, final: fPages }, ground: { final: fGround }, sky: { final: fSky } }
