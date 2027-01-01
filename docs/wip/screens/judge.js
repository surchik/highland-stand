export const meta = {
  name: 'screen-pairs',
  description: 'Four art directors compare two versions of the same screens, labels swapped for half',
  phases: [{ title: 'Score' }],
}
const R = '/tmp/claude-0/s/522468275694/scratchpad/n87/judge'
const n = { type: 'number', minimum: 1, maximum: 10 }
const keys = ['clarity', 'layout', 'finish', 'overall']
const card = { type: 'object', required: keys, properties: Object.fromEntries(keys.map(k => [k, n])) }
const pick = { type: 'string', enum: ['A', 'B', 'same'] }
const schema = { type: 'object', required: ['A', 'B', 'preferred', 'pairs', 'faults', 'opened', 'leak'], properties: {
  A: card, B: card, preferred: pick,
  pairs: { type: 'array', items: { type: 'object', required: ['picture', 'better', 'why'], properties: { picture: { type: 'string' }, better: pick, why: { type: 'string' } } } },
  faults: { type: 'array', items: { type: 'object', required: ['in', 'pictures', 'fault', 'severity'], properties: { in: { type: 'string', enum: ['A', 'B', 'both'] }, pictures: { type: 'array', items: { type: 'string' } }, fault: { type: 'string' }, severity: { type: 'string', enum: ['high', 'medium', 'low'] } } } },
  opened: { type: 'integer' }, leak: { type: 'string', description: 'anything that told you which version is newer, or "none"' } } }
const prompt = (set, first) => `You are a UI art director for commercial phone and desktop games. Two versions of the same browser tower-defense game are in ${R}/${set}/A and ${R}/${set}/B, with the same file names. The pictures named "phone" are an iPhone 15 held sideways (852x393 points at 3x: 3 picture pixels are one point), those named "desk" a 1600x900 window.
You are not told how the two differ, which is newer, or whether they differ much. "same" and equal scores are proper answers.
List the folder's file names with Glob, then open EVERY picture of both versions with the Read tool, pair by pair; begin with ${first} in the first pair and alternate the order from pair to pair. Use Read and Glob only, run no commands, and read nothing else on this machine.
Judge as a player: what can be read and told apart at a glance, what looks active or switched off, what collides, what is too small. Score A and B on one yardstick from 1 to 10 (halves allowed): 9 excellent with only small faults, 8 very good, 7 good with faults seen in minutes. Do not round up. Say for each picture which version is better and why, then list the faults, most damaging first, marked A, B or both, with coordinates.`
phase('Score')
const plan = [['r1', 's1', 'A'], ['r2', 's2', 'A'], ['r3', 's1', 'B'], ['r4', 's2', 'B']]
const out = await parallel(plan.map(([id, set, first]) => () => agent(prompt(set, first), { label: `pairs:${id}`, phase: 'Score', schema })))
return plan.map(([id, set], i) => {
  const r = out[i]; if (!r) return { id, set, failed: true }
  const old = set === 's1' ? 'A' : 'B', tr = x => x === old ? 'old' : x === 'A' || x === 'B' ? 'new' : x
  return { id, set, old: r[old], new: r[old === 'A' ? 'B' : 'A'], preferred: tr(r.preferred), pairs: r.pairs.map(p => ({ ...p, better: tr(p.better), why: p.why + ' [old=' + old + ']' })), opened: r.opened, leak: r.leak, faults: r.faults.map(f => ({ ...f, in: tr(f.in) })) }
})
