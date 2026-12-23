export const meta = {
  name: 'gfx-score-r15',
  description: 'Blind side-by-side graphics scoring of two versions by four art directors, labels swapped for half',
  phases: [{ title: 'Score' }],
}
const R = '/tmp/claude-0/s/522468275694/scratchpad/gfx-rev15'
const n = { type: 'number', minimum: 1, maximum: 10 }
const keys = ['identity', 'terrain', 'figures', 'buildings', 'readability', 'finish', 'ui_art', 'overall']
const card = { type: 'object', required: keys, properties: Object.fromEntries(keys.map(k => [k, n])) }
const schema = {
  type: 'object', required: ['A', 'B', 'preferred', 'why', 'scenes', 'faults', 'keep', 'opened'],
  properties: {
    A: card, B: card,
    preferred: { type: 'string', enum: ['A', 'B', 'none'] }, why: { type: 'string' },
    scenes: { type: 'array', items: { type: 'object', required: ['scene', 'better', 'what'], properties: { scene: { type: 'string' }, better: { type: 'string', enum: ['A', 'B', 'same'] }, what: { type: 'string' } } } },
    faults: { type: 'array', items: { type: 'object', required: ['in', 'images', 'fault', 'fix', 'severity'], properties: { in: { type: 'string', enum: ['A', 'B', 'both'] }, images: { type: 'array', items: { type: 'string' } }, fault: { type: 'string' }, fix: { type: 'string' }, severity: { type: 'string', enum: ['high', 'medium', 'low'] } } } },
    keep: { type: 'array', items: { type: 'string' } },
    opened: { type: 'integer' },
  },
}
const prompt = (set, first) => `You are an art director. Read ${R}/brief.md first: it sets the subject, the scale, the seven scores and what each picture is. Two versions of the same game are to be judged by that brief: pack A = ${R}/${set}/A and pack B = ${R}/${set}/B, each with the same 21 pictures (01 to 21, same file names).
You are not told how the two differ, which is newer, or whether they differ much. Do not assume the difference is an improvement or that there is one: "same" and equal scores are proper answers.
Open EVERY picture of both packs with the Read tool (42 pictures), going pair by pair, pack ${first} first. Read nothing else on this machine and run no commands: only these pictures and the brief.
Score each pack on its own merits against the brief's commercial reference games (halves allowed; do not round up; a score above 8 must be earned by the absence of visible faults). Score A and B on the same yardstick, so the gap between them means something.
Then give per scene which is better and what differs (all 21); the faults, most damaging first, 8 to 16, marked in A, B or both, with coordinates and a fix; up to 5 things at reference level. "opened" = how many pictures you really opened.`
phase('Score')
const plan = [['r1', 's1', 'A'], ['r2', 's2', 'A'], ['r3', 's1', 'B'], ['r4', 's2', 'B']]
const out = await parallel(plan.map(([id, set, first]) => () => agent(prompt(set, first), { label: `score:${id}`, phase: 'Score', schema })))
return plan.map(([id, set], i) => {
  const r = out[i]; if (!r) return { id, set, failed: true }
  const oldK = set === 's1' ? 'A' : 'B', newK = oldK === 'A' ? 'B' : 'A'
  const tr = x => x === oldK ? 'old' : x === newK ? 'new' : x
  return { id, set, old: r[oldK], new: r[newK], preferred: tr(r.preferred), why: r.why.replace(/\b(pack )?A\b/g, m => m), labels: { old: oldK, new: newK }, opened: r.opened,
    scenes: r.scenes.map(s => ({ ...s, better: tr(s.better) })), faults: r.faults.map(f => ({ ...f, in: tr(f.in) })), keep: r.keep }
})