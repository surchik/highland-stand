export const meta = {
  name: 'gfx-score-r15f',
  description: 'Blind check of two versions of the falling enemies by four art directors, labels swapped for half',
  phases: [{ title: 'Score' }],
}
const R = '/tmp/claude-0/s/522468275694/scratchpad/gfx-rev15f'
const n = { type: 'number', minimum: 1, maximum: 10 }
const keys = ['falls', 'remains', 'clarity', 'finish', 'overall']
const card = { type: 'object', required: keys, properties: Object.fromEntries(keys.map(k => [k, n])) }
const schema = { type: 'object', required: ['A', 'B', 'preferred', 'why', 'faults', 'opened'], properties: {
  A: card, B: card, preferred: { type: 'string', enum: ['A', 'B', 'none'] }, why: { type: 'string' },
  faults: { type: 'array', items: { type: 'object', required: ['in', 'images', 'fault', 'fix', 'severity'], properties: { in: { type: 'string', enum: ['A', 'B', 'both'] }, images: { type: 'array', items: { type: 'string' } }, fault: { type: 'string' }, fix: { type: 'string' }, severity: { type: 'string', enum: ['high', 'medium', 'low'] } } } },
  opened: { type: 'integer' } } }
const prompt = (set, first) => `You are an art director. Read ${R}/brief.md first: it sets the subject, the scale, the scores and what each picture is. Two versions of the same game are to be judged by that brief: pack A = ${R}/${set}/A and pack B = ${R}/${set}/B, each with the same 10 pictures (same file names).
You are not told how the two differ, which is newer, or whether they differ much. "same" and equal scores are proper answers.
Open EVERY picture of both packs with the Read tool (20 pictures), going pair by pair, pack ${first} first. Read nothing else on this machine and run no commands: only these pictures and the brief.
Score A and B on the same yardstick. Do not round up. Then give the faults, most damaging first, marked in A, B or both, with coordinates and a fix. "opened" = how many pictures you really opened.`
phase('Score')
const plan = [['r1', 's1', 'A'], ['r2', 's2', 'A'], ['r3', 's1', 'B'], ['r4', 's2', 'B']]
const out = await parallel(plan.map(([id, set, first]) => () => agent(prompt(set, first), { label: `falls:${id}`, phase: 'Score', schema })))
return plan.map(([id, set], i) => {
  const r = out[i]; if (!r) return { id, set, failed: true }
  const oldK = set === 's1' ? 'A' : 'B', newK = oldK === 'A' ? 'B' : 'A'
  const tr = x => x === oldK ? 'old' : x === newK ? 'new' : x
  return { id, set, old: r[oldK], new: r[newK], preferred: tr(r.preferred), why: r.why, labels: { old: oldK, new: newK }, opened: r.opened, faults: r.faults.map(f => ({ ...f, in: tr(f.in) })) }
})
