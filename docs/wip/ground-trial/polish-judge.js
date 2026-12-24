export const meta = {
  name: 'ground-polish-judge',
  description: 'Clear the last small faults, then two blind panels: the ground alone, and the whole game',
  phases: [{ title: 'Polish' }, { title: 'Ground' }, { title: 'Whole game' }],
}
const D = '/home/user/highland-stand/docs/wip/ground-trial', S = '/tmp/claude-0/s/522468275694/scratchpad/ground'
phase('Polish')
const polish = await agent(`You are a senior game artist who paints in code. Read ${D}/BRIEF.md, ${D}/BRIEF2.md and ${D}/CHECKS2.md. S = ${S}. The ground is in /home/user/hs-wt/g-final/index.html (edit only that file; scratch S/final/; copy it to S/final/before-polish.html first). Clear every finding of CHECKS2.md, "should" first; leave one alone only if the cure is worse, and say so. Bring no new device and change nothing else. Look at close-ups by day, dusk and night after every change and at the whole field each time: a changed outline shifts the seeded detail of that field. Then check-page, node ${S}/guard.js on the file (GUARD PASS needed), and LAST, when nothing will change any more, run: bash ${S}/packs2.sh /home/user/hs-wt/g-final/index.html (it must print 72 and list only pictures that show the three fields; any other name means you broke something). Do not commit.`, { label: 'polish', phase: 'Polish', schema: { type: 'object', required: ['done', 'notDone', 'guard', 'packs'], properties: { done: { type: 'array', items: { type: 'string' } }, notDone: { type: 'array', items: { type: 'string' } }, guard: { type: 'string' }, packs: { type: 'string', description: 'what packs2.sh printed' } } } })
if (!polish) return { failed: 'polish' }
const plan = [['r1', 's1', 'A'], ['r2', 's2', 'A'], ['r3', 's1', 'B'], ['r4', 's2', 'B']]
const back = (r, id, set) => {
  if (!r) return { id, set, failed: true }
  const oldK = set === 's1' ? 'A' : 'B', newK = oldK === 'A' ? 'B' : 'A', tr = x => x === oldK ? 'old' : x === newK ? 'new' : x
  return { id, set, old: r[oldK], new: r[newK], preferred: tr(r.preferred), why: r.why, labels: { old: oldK, new: newK }, opened: r.opened, scenes: (r.scenes || []).map(s => ({ ...s, better: tr(s.better) })), faults: r.faults.map(f => ({ ...f, in: tr(f.in) })), keep: r.keep }
}
const whole = (() => { const R = S + '/whole2'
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

return { prompt, schema } })()
const ground = (() => { const R = S + '/judge2', keys = ['place', 'composition', 'depth', 'readability', 'variety', 'finish', 'overall']
const card = { type: 'object', required: keys, properties: Object.fromEntries(keys.map(k => [k, { type: 'number', minimum: 1, maximum: 10 }])) }
const schema = { type: 'object', required: ['A', 'B', 'preferred', 'why', 'scenes', 'faults', 'opened'], properties: { A: card, B: card, preferred: { type: 'string', enum: ['A', 'B', 'none'] }, why: { type: 'string' }, scenes: whole.schema.properties.scenes, faults: whole.schema.properties.faults, opened: { type: 'integer' } } }
const prompt = (set, first) => `You are an art director. Read ${R}/brief.md first; it sets subject, scale and scores. Two versions of the same game are to be judged: pack A = ${R}/${set}/A and pack B = ${R}/${set}/B, each with the same 15 picture names.
You are not told how they differ or which is newer. Equal scores are proper answers.
Open EVERY picture (30) with the Read tool, pair by pair, pack ${first} first. Read nothing else on this machine, run no commands.
Score both on one yardstick; do not round up; a score above 8 must be earned by the absence of visible faults. Per picture say which is better and why (all 15). Then the faults, most damaging first, 8 to 14, marked A, B or both, with coordinates and a fix. "opened" = how many you really opened.`
return { prompt, schema } })()
const run = (P, name, ph) => parallel(plan.map(([id, set, first]) => () => agent(P.prompt(set, first), { label: `${name}:${id}`, phase: ph, schema: P.schema }))).then(o => o.map((r, i) => back(r, plan[i][0], plan[i][1])))
const [g, w] = await Promise.all([run(ground, 'ground', 'Ground'), run(whole, 'whole', 'Whole game')])
return { polish, ground: g, whole: w }
