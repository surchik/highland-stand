export const meta = {
  name: 'picture-pack-judge',
  description: 'Four judges compare two picture packs of a game',
  phases: [{ title: 'Whole game' }],
}
const R = '/tmp/claude-0/s/522468275694/scratchpad/g14/whole'
const keys = ['identity', 'terrain', 'figures', 'buildings', 'readability', 'finish', 'ui_art', 'overall']
const card = { type: 'object', required: keys, properties: Object.fromEntries(keys.map(k => [k, { type: 'number', minimum: 1, maximum: 10 }])) }
const schema = { type: 'object', required: ['A', 'B', 'preferred', 'why', 'scenes', 'faults', 'keep', 'opened', 'leak'], properties: { leak: { type: 'string' }, A: card, B: card, preferred: { type: 'string', enum: ['A', 'B', 'none'] }, why: { type: 'string' }, keep: { type: 'array', items: { type: 'string' } },
  scenes: { type: 'array', items: { type: 'object', required: ['scene', 'better', 'what'], properties: { scene: { type: 'string' }, better: { type: 'string', enum: ['A', 'B', 'same'] }, what: { type: 'string' } } } },
  faults: { type: 'array', items: { type: 'object', required: ['in', 'images', 'fault', 'fix', 'severity'], properties: { in: { type: 'string', enum: ['A', 'B', 'both'] }, images: { type: 'array', items: { type: 'string' } }, fault: { type: 'string' }, fix: { type: 'string' }, severity: { type: 'string', enum: ['high', 'medium', 'low'] } } } }, opened: { type: 'integer' } } }
const plan = [['r1', 's1', 'A'], ['r2', 's2', 'A'], ['r3', 's1', 'B'], ['r4', 's2', 'B']]
phase('Whole game')
const judged = await parallel(plan.map(([id, set, first]) => () => agent(`You are an art director. Read ${R}/brief.md first: it sets the subject, the scale, the scores and what each picture is. Two versions of the same game are to be judged by that brief: pack A = ${R}/${set}/A and pack B = ${R}/${set}/B, each with the same 21 pictures (01 to 21, same file names).
You are not told how the two differ, which is newer, or whether they differ much. "same" and equal scores are proper answers.
Open EVERY picture of both packs with the Read tool (42), pair by pair; the order inside the pairs changes: in the 1st, 3rd, 5th ... pair open pack ${first} first, in the 2nd, 4th, 6th ... pair the other pack first (judges were found to favour what they saw second; do not let the order weigh). Read nothing else on this machine, run no commands.
Score each pack on its own merits against the brief's commercial reference games, both on one yardstick (halves allowed; do not round up; a score above 8 must be earned by the absence of visible faults).
Then say per scene which is better and what differs (all 21); the faults, most damaging first, 8 to 16, marked A, B or both, with coordinates and a fix; up to 5 things at reference level ("keep"). "opened" = how many you really opened. "leak": quote anything outside the pictures and the brief (a reminder, a task list, a file name) that told you or let you guess what was changed or which pack is newer; empty if nothing did.`, { label: `whole:${id}`, phase: 'Whole game', schema }).then(r => {
  if (!r) return { id, set, failed: true }
  const oldK = set === 's1' ? 'A' : 'B', newK = oldK === 'A' ? 'B' : 'A', tr = x => x === oldK ? 'old' : x === newK ? 'new' : x
  return { id, set, old: r[oldK], new: r[newK], preferred: tr(r.preferred), why: r.why, labels: { old: oldK, new: newK }, opened: r.opened, leak: r.leak, keep: r.keep, scenes: r.scenes.map(s => ({ ...s, better: tr(s.better) })), faults: r.faults.map(f => ({ ...f, in: tr(f.in) })) }
})))
return { judged }
