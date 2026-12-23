export const meta = {
  name: 'ground-judge-four',
  description: 'Four blind art directors score today\'s ground and three new designs, labels rotated',
  phases: [{ title: 'Score' }],
}
const R = '/tmp/claude-0/s/522468275694/scratchpad/ground/judge1'
const L = ['A', 'B', 'C', 'D'], keys = ['place', 'composition', 'depth', 'readability', 'variety', 'finish', 'overall']
const card = { type: 'object', required: keys, properties: Object.fromEntries(keys.map(k => [k, { type: 'number', minimum: 1, maximum: 10 }])) }
const lab = { type: 'string', enum: L }
const rank = { type: 'array', items: lab, minItems: 4, maxItems: 4 }
const schema = { type: 'object', required: ['scores', 'ranking', 'perField', 'why', 'faults', 'borrow', 'opened'], properties: {
  scores: { type: 'object', required: L, properties: Object.fromEntries(L.map(k => [k, card])) },
  ranking: { ...rank, description: 'best first' },
  perField: { type: 'object', required: ['erebuni', 'sis', 'stepanakert'], properties: { erebuni: rank, sis: rank, stepanakert: rank } },
  why: { type: 'string' },
  faults: { type: 'array', items: { type: 'object', required: ['pack', 'images', 'fault', 'fix', 'severity'], properties: { pack: lab, images: { type: 'array', items: { type: 'string' } }, fault: { type: 'string' }, fix: { type: 'string' }, severity: { type: 'string', enum: ['high', 'medium', 'low'] } } } },
  borrow: { type: 'array', items: { type: 'object', required: ['from', 'what'], properties: { from: lab, what: { type: 'string' } } }, description: 'what the best pack should take from the others' },
  opened: { type: 'integer' } } }
const order = [['base', 'land', 'mass', 'work'], ['land', 'work', 'base', 'mass'], ['work', 'mass', 'land', 'base'], ['mass', 'base', 'work', 'land']]
phase('Score')
const out = await parallel(order.map((o, i) => () => agent(`You are an art director. Read ${R}/brief.md first; it sets subject, scale and scores. Four versions of the same game are to be judged: packs ${L.map(l => `${R}/s${i + 1}/${l}`).join(', ')}, each with the same 15 picture names.
You are not told how they came about, which is older, or whether any is thought better. Equal scores are proper answers.
Open EVERY picture (60) with the Read tool, one picture name at a time across all four packs. Read nothing else on this machine, run no commands.
Score all four on one yardstick. Do not round up. Rank them overall and for each field. Then the faults of each pack, most damaging first, with coordinates and a fix, and what the best should borrow from the others. "opened" = how many pictures you really opened.`, { label: `judge:${i + 1}`, phase: 'Score', schema })))
return out.map((r, i) => {
  if (!r) return { id: i + 1, failed: true }
  const t = l => order[i][L.indexOf(l)]
  return { id: i + 1, scores: Object.fromEntries(L.map(l => [t(l), r.scores[l]])), ranking: r.ranking.map(t), perField: Object.fromEntries(Object.entries(r.perField).map(([k, v]) => [k, v.map(t)])), labels: order[i], why: r.why, faults: r.faults.map(f => ({ ...f, pack: t(f.pack) })), borrow: r.borrow.map(b => ({ ...b, from: t(b.from) })), opened: r.opened }
})
