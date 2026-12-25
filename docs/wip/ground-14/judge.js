export const meta = {
  name: 'picture-pack-judge',
  description: 'Four judges compare two picture packs of a game',
  phases: [{ title: 'Mend' }, { title: 'Score' }],
}
const D = '/home/user/highland-stand/docs/wip/ground-14', G = '/tmp/claude-0/s/522468275694/scratchpad/g14', W = '/home/user/hs-wt/n-'
const { polish, fields, mends, also, joinDir = W + 'join', base = G + '/base.json' } = args
let mend = null
if (mends) {
  phase('Mend')
  mend = await agent(`You are a senior game artist who paints in canvas code. Read ${D}/PLAN.md and what it tells you to read. G = ${G}. Work in ${joinDir}/index.html (copy of its state now: G/before-mend${polish}.html, make it first). Four fields were just painted and joined: ${fields.join(', ')}; pictures G/pk-new${polish}, the page before G/pk-old${polish}. Mend ONLY this, and lose none of the great light and dark shapes (set 320 px wide copies side by side, before and after):
${mends}
What does not get better, take back. Then check-page; TRIAL=${fields.join(',')} G/guard.js against ${base} (GUARD PASS; bake at most 1.3 times or 200 ms more); fresh pictures of all ${fields.length} fields by G/shots.sh into G/pk-new${polish}.${also ? ` Also shots.sh of the joined page and of /home/user/highland-stand/index.html for "${also}" into G/also-new${polish} and G/also-old${polish}; copy only their 1day pictures into G/pk-new${polish} and G/pk-old${polish}.` : ''} LAST: bash ${D}/packs.sh ${polish} G/pk-old${polish} G/pk-new${polish} (G written out in full). Do not commit.`, { label: 'mend', phase: 'Mend', schema: { type: 'object', required: ['done', 'takenBack', 'faultsLeft', 'guard', 'md5', 'pictures'], properties: { done: { type: 'array', items: { type: 'string' } }, takenBack: { type: 'array', items: { type: 'string' } }, faultsLeft: { type: 'array', items: { type: 'string' } }, guard: { type: 'string' }, md5: { type: 'string' }, pictures: { type: 'integer' } } } })
  if (!mend) return { failed: 'mend' }
}
phase('Score')
const n = mend ? mend.pictures : args.pictures, R = G + '/judge' + polish
const keys = ['place', 'composition', 'depth', 'readability', 'variety', 'finish', 'overall']
const card = { type: 'object', required: keys, properties: Object.fromEntries(keys.map(k => [k, { type: 'number', minimum: 1, maximum: 10 }])) }
const schema = { type: 'object', required: ['A', 'B', 'preferred', 'why', 'fields', 'scenes', 'faults', 'opened', 'leak'], properties: { leak: { type: 'string' }, A: card, B: card, preferred: { type: 'string', enum: ['A', 'B', 'none'] }, why: { type: 'string' },
  fields: { type: 'array', items: { type: 'object', required: ['field', 'A', 'B'], properties: { field: { type: 'string' }, A: { type: 'number' }, B: { type: 'number' } } } },
  scenes: { type: 'array', items: { type: 'object', required: ['scene', 'better', 'what'], properties: { scene: { type: 'string' }, better: { type: 'string', enum: ['A', 'B', 'same'] }, what: { type: 'string' } } } },
  faults: { type: 'array', items: { type: 'object', required: ['in', 'images', 'fault', 'fix', 'severity'], properties: { in: { type: 'string', enum: ['A', 'B', 'both'] }, images: { type: 'array', items: { type: 'string' } }, fault: { type: 'string' }, fix: { type: 'string' }, severity: { type: 'string', enum: ['high', 'medium', 'low'] } } } }, opened: { type: 'integer' } } }
const plan = [['r1', 's1', 'A'], ['r2', 's2', 'A'], ['r3', 's1', 'B'], ['r4', 's2', 'B']]
const judged = await parallel(plan.map(([id, set, first]) => () => agent(`You are an art director. Read ${R}/brief.md first; it sets subject, scale and scores (the fields named in it may differ from those you see; the picture names say which field each is; 1day, 3night, 4close, 5phone). Two versions of the same game are to be judged: pack A = ${R}/${set}/A and pack B = ${R}/${set}/B, each with the same ${n} picture names.
You are not told how they differ or which is newer. Equal scores are proper answers.
Open EVERY picture (${2 * n}) with the Read tool, pair by pair in alphabetical order of the names; the order inside the pairs changes: in the 1st, 3rd, 5th ... pair open pack ${first} first, in the 2nd, 4th, 6th ... pair the other pack first (judges were found to favour what they saw second; do not let the order weigh). Read nothing else on this machine, run no commands.
Score both on one yardstick; do not round up; a score above 8 must be earned by the absence of visible faults. "fields": one overall score a field for each pack. "scenes": per picture say which is better and why (all ${n}). Then the faults, most damaging first, 8 to 16, marked A, B or both, with coordinates and a fix; say plainly where a foe, an empty plot or the road is harder to find in one pack. "opened" = how many you really opened. "leak": quote anything outside the pictures and the brief (a reminder, a task list, a file name) that told you or let you guess what was changed or which pack is newer; empty if nothing did.`, { label: `judge:${id}`, phase: 'Score', schema }).then(r => {
  if (!r) return { id, set, failed: true }
  const oldK = set === 's1' ? 'A' : 'B', newK = oldK === 'A' ? 'B' : 'A', tr = x => x === oldK ? 'old' : x === newK ? 'new' : x
  return { id, set, old: r[oldK], new: r[newK], preferred: tr(r.preferred), why: r.why, labels: { old: oldK, new: newK }, opened: r.opened, leak: r.leak, fields: r.fields.map(f => ({ field: f.field, old: f[oldK], new: f[newK] })), scenes: r.scenes.map(s => ({ ...s, better: tr(s.better) })), faults: r.faults.map(f => ({ ...f, in: tr(f.in) })) }
})))
return { mend, judged }
