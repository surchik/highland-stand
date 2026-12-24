export const meta = {
  name: 'ground-last',
  description: 'Take only the agreed pieces of the correction into the version all judges preferred, then a last blind comparison',
  phases: [{ title: 'Pick' }, { title: 'Score' }],
}
const D = '/home/user/highland-stand/docs/wip/ground-trial', S = '/tmp/claude-0/s/522468275694/scratchpad/ground', W = '/home/user/hs-wt/g-'
phase('Pick')
const pick = await agent(`You are a senior game artist who paints in code. Read ${D}/BRIEF.md, ${D}/BRIEF2.md and ${D}/JUDGE16B.md. S = ${S}. Two versions of the new ground: stage4 (${S}/final/stage4.html, pictures S/pk-final4) and stage5 (${S}/final/stage5.html, S/pk-final5), a correction that mended named faults but washed out the large masses: four judges split two to two. Work in ${W}final/index.html: START FROM A COPY OF stage4 and carry over from stage5 ONLY what mends without flattening:
ALL: the haze under the far plain.
EREBUNI: the basin with its side furrows at the end of the second canal; the bluff as one edge with a grassy bank; the flat ploughland with converging furrows. KEEP stage4's green belts, right-hand meadow, gold and overall colour. Barley: stage4's gold, light and ears, but a field and no mound: an irregular outline that follows road and ditch with one side straight, a cut front face of stalks, a reaped bite; it must not become a planked mat.
SIS: the long joined limestone ledges with turf over them. KEEP stage4's flower drifts, right slope and greens. The left hill: stage4's one strong dark hill with a softened foot and a modest lit crown WITHOUT the hard lime patch; no dark crescent round the plot, no yellow spike.
STEPANAKERT: the joined scarp line at the front. KEEP stage4's hill behind the Assembly with its bands, which most want for its form: only make the bands unequal, break two or three of them with a gully or scrub and let them quieten behind the towers, so that they cannot be taken for dunes or a rainbow. KEEP stage4's plain forecourt, no floating slabs. Garden: in the same view as the house, closed fence, clear of the lower edge.
Then judge as a hard critic, whole field first: every one of the 15 pictures must be at least as strong as stage4's in its large light and dark shapes, and road, pads, plots and foes at least as clear. If a piece does not lift the picture, leave it out. No dead code or unused tones may remain. End with check-page, node ${S}/guard.js (GUARD PASS and bake limits), and LAST bash ${S}/packs3.sh ${W}final/index.html (15 and 30). Do not commit.`, { label: 'pick', phase: 'Pick', schema: { type: 'object', required: ['done', 'leftOut', 'faultsLeft', 'guard'], properties: { done: { type: 'array', items: { type: 'string' } }, leftOut: { type: 'array', items: { type: 'string' } }, faultsLeft: { type: 'array', items: { type: 'string' } }, guard: { type: 'string' } } } })
if (!pick) return { failed: 'pick' }
phase('Score')
const plan = [['r1', 's1', 'A'], ['r2', 's2', 'A'], ['r3', 's1', 'B'], ['r4', 's2', 'B']]
const back = (r, id, set) => {
  if (!r) return { id, set, failed: true }
  const oldK = set === 's1' ? 'A' : 'B', newK = oldK === 'A' ? 'B' : 'A', tr = x => x === oldK ? 'old' : x === newK ? 'new' : x
  return { id, set, old: r[oldK], new: r[newK], preferred: tr(r.preferred), why: r.why, labels: { old: oldK, new: newK }, opened: r.opened, scenes: (r.scenes || []).map(s => ({ ...s, better: tr(s.better) })), faults: r.faults.map(f => ({ ...f, in: tr(f.in) })), keep: r.keep }
}
const ground = (() => { const R = S + '/judge3', keys = ['place', 'composition', 'depth', 'readability', 'variety', 'finish', 'overall']
const card = { type: 'object', required: keys, properties: Object.fromEntries(keys.map(k => [k, { type: 'number', minimum: 1, maximum: 10 }])) }
const schema = { type: 'object', required: ['A', 'B', 'preferred', 'why', 'scenes', 'faults', 'opened'], properties: { A: card, B: card, preferred: { type: 'string', enum: ['A', 'B', 'none'] }, why: { type: 'string' }, scenes: { type: 'array', items: { type: 'object', required: ['scene', 'better', 'what'], properties: { scene: { type: 'string' }, better: { type: 'string', enum: ['A', 'B', 'same'] }, what: { type: 'string' } } } }, faults: { type: 'array', items: { type: 'object', required: ['in', 'images', 'fault', 'fix', 'severity'], properties: { in: { type: 'string', enum: ['A', 'B', 'both'] }, images: { type: 'array', items: { type: 'string' } }, fault: { type: 'string' }, fix: { type: 'string' }, severity: { type: 'string', enum: ['high', 'medium', 'low'] } } } }, opened: { type: 'integer' } } }
const prompt = (set, first) => `You are an art director. Read ${R}/brief.md first; it sets subject, scale and scores. Two versions of the same game are to be judged: pack A = ${R}/${set}/A and pack B = ${R}/${set}/B, each with the same 15 picture names.
You are not told how they differ or which is newer. Equal scores are proper answers.
Open EVERY picture (30) with the Read tool, pair by pair, pack ${first} first. Read nothing else on this machine, run no commands.
Score both on one yardstick; do not round up; a score above 8 must be earned by the absence of visible faults. Per picture say which is better and why (all 15). Then the faults, most damaging first, 8 to 14, marked A, B or both, with coordinates and a fix. "opened" = how many you really opened.`
return { prompt, schema } })()
const judged = (await parallel(plan.map(([id, set, first]) => () => agent(ground.prompt(set, first), { label: `judge:${id}`, phase: 'Score', schema: ground.schema })))).map((r, i) => back(r, plan[i][0], plan[i][1]))
return { pick, judged }
