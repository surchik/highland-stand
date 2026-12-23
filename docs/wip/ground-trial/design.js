export const meta = {
  name: 'ground-designs',
  description: 'Three independent designs for repainted ground, each built on the same three battlefields',
  phases: [{ title: 'Design' }],
}
const D = [
  ['land', 'LANDFORM. The ground is shaped by relief. Give each field a simple authored height plan (a few ridges, hollows, terraces, a slope that falls to the water or the road), and let everything come from it: large planes lit or shaded by one sun from the upper left in three or four flat steps, real steps and banks where the level changes, grass in the hollows, bare earth on the crowns, scree and tufts at the feet of banks. The eye should read high and low ground at a glance.'],
  ['work', 'LAND USE. The ground is shaped by people and water. Give each field an authored plan of what the land is used for in its own age: strips of barley, stubble, fallow and plough with their own direction, meadow along the water, vineyards or orchards floors, trodden yards about the houses, worn verges and short cuts, sheep pasture, dry stony margins. Few, large, plainly different parcels with a cause for every edge, quiet inside, detail gathered along their borders.'],
  ['mass', 'VALUE MASSES. The ground is composed as a painter would compose it. For each field author three large value zones by hand: a light, calm stage around the roads where the fight is, a middle ground, and a darker, richer frame in the near corners and edges, with one or two great shapes (the shade of a cloud or hill, a sunlit swell, a sweep of meadow) that lead the eye along the road to the citadel. Edges cut in the game\'s way but fringed with strokes of grass where growth ends; tufts, flowers and stones in a few dense clusters, and large rests between them.'],
]
const schema = { type: 'object', required: ['summary', 'functions', 'rounds', 'guard', 'bake', 'weaknesses', 'rollout'], properties: {
  summary: { type: 'string' }, functions: { type: 'array', items: { type: 'string' }, description: 'functions and tables added or changed, with line numbers' },
  rounds: { type: 'array', items: { type: 'string' }, description: 'what each round of looking changed' }, guard: { type: 'string', description: 'the last lines of guard.js, verbatim' }, bake: { type: 'string' },
  weaknesses: { type: 'array', items: { type: 'string' } }, rollout: { type: 'string', description: 'what it would take to give the other 14 fields theirs' } } }
phase('Design')
const out = await parallel(D.map(([k, idea]) => () => agent(`You are a senior game artist who paints in code. Read /home/user/highland-stand/docs/wip/ground-trial/BRIEF.md first and follow it to the letter.
Your worktree is /home/user/hs-wt/g-${k} (edit only its index.html; always cd there or use absolute paths). Your scratch folder is /tmp/claude-0/s/522468275694/scratchpad/ground/${k}/.
Two other artists are building other ideas for the same three fields; blind judges will compare all of them with today's ground. Build YOUR idea fully, do not hedge toward the others:

${idea}

Finish only when the 15 pictures satisfy you as a hard critic, check-page passes and guard.js says GUARD PASS. Put your final 15 pictures in /tmp/claude-0/s/522468275694/scratchpad/ground/pk-${k}/. Report plainly, faults included.`, { label: `design:${k}`, phase: 'Design', schema })))
return D.map(([k], i) => ({ k, r: out[i] }))
