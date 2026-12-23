export const meta = {
  name: 'gfx-large',
  description: 'Large graphics batch, one group of areas: implement, judge from own pictures, revise, judge again',
  phases: [{ title: 'Implement' }, { title: 'Judge' }, { title: 'Revise' }, { title: 'Second judge' }],
}
const M = '/tmp/claude-0/s/522468275694/scratchpad/gfx-l', WT = '/home/user/hs-wt'
const areas = args.areas
const COMMON = k => `Read ${M}/COMMON.md (all of it: the binding rules, tools and lessons) and then your brief ${M}/briefs/${k}.md (all of it).
Your area is "${k}". Working copy: ${WT}/l-${k}/ . Base page: ${M}/index.base.html (commit ${args.base}, md5 ${args.md5}). Scratch: ${M}/${k}/ . List of functions with their lines in the base: ${M}/functions-index.txt . BEFORE pictures of the base: ${M}/pack21/ (the 21 the art directors score) .
Tests of every area: check-page, tools/selftest.js --suite=1 and --suite=2; if you touched anything drawn from the simulation's state or per frame, also tools/run-fixtures.js check <page>; and the scripts your brief names.
`
const REPORT = { type: 'object', required: ['area', 'items', 'testsRun', 'filesChanged', 'md5'], properties: {
  area: { type: 'string' },
  items: { type: 'array', items: { type: 'object', required: ['id', 'status', 'what'], properties: { id: { type: 'string' }, status: { type: 'string', enum: ['done', 'partial', 'withdrawn', 'left_out'] }, what: { type: 'string' }, before: { type: 'string' }, after: { type: 'string' }, measure: { type: 'string' } } } },
  testsRun: { type: 'string' }, filesChanged: { type: 'array', items: { type: 'string' } }, md5: { type: 'string' }, cost: { type: 'string' }, risks: { type: 'string' }, forCoordinator: { type: 'string' },
  newWork: { type: 'boolean', description: 'REVISER ONLY: true if anything was changed other than cleanly withdrawing items' } } }
const VERDICT = { type: 'object', required: ['area', 'overall', 'items', 'faults', 'acrossFields', 'collateral', 'tests', 'md5'], properties: {
  area: { type: 'string' }, overall: { type: 'string', enum: ['better', 'same', 'worse'] },
  items: { type: 'array', items: { type: 'object', required: ['id', 'verdict', 'evidence'], properties: { id: { type: 'string' }, verdict: { type: 'string', enum: ['better', 'no_better', 'worse'] }, evidence: { type: 'string' }, toFix: { type: 'string', description: 'if not better: what would make it plainly better, or "withdraw"' } } } },
  faults: { type: 'array', items: { type: 'object', required: ['fault', 'evidence', 'severity', 'regression'], properties: { fault: { type: 'string' }, evidence: { type: 'string' }, severity: { type: 'string', enum: ['high', 'medium', 'low'] }, regression: { type: 'boolean' }, fix: { type: 'string' } } } },
  acrossFields: { type: 'string', description: 'does any new shape, mark or trick repeat visibly across fields, ages or inside one frame?' },
  collateral: { type: 'string' }, cost: { type: 'string' }, tests: { type: 'string' }, md5: { type: 'string' } } }

const implement = k => () => agent(COMMON(k) + `
YOUR ROLE: THE IMPLEMENTER. For each item, in the order of expected gain:
1. Take the BEFORE pictures from the base with a query that shows the fault at player size, and LOOK at them.
2. Read the code, the brief's prior work and earlier tries (grep /home/user/highland-stand/IMPROVEMENT_LOG.md): what was thrown out must not come back.
3. Make the change in your working copy, as small as the job allows.
4. Take the AFTER pictures with the same query and size, LOOK at both, and be your own harshest critic: if it is not plainly better at player size, try another way or withdraw the item.
5. Put the result on one contact sheet across all the fields or ages it serves: no repeated stamp.
6. Two or three stills you did not mean to change must be byte-identical to the base's, or each difference explained.
Keep one script ${M}/${k}/shots.sh that retakes every before and after picture. Finish with the tests. Report every item, done or not, with the md5 of your page.`, { label: 'implement:' + k, phase: 'Implement', schema: REPORT })

const judge = (k, report, n, extra) => () => report ? agent(COMMON(k) + `
YOUR ROLE: THE JUDGE (round ${n}). You did not write this change and owe it nothing. Do NOT edit the working copy. Your scratch folder: ${M}/${k}-judge${n}/ .
YOUR DEFAULT VERDICT FOR EVERY ITEM IS "no_better". Give "better" only if YOUR OWN before and after pictures, same query, player size, show the fault gone or plainly reduced AND nothing else in the frame got worse. Give "worse" for a new fault an art director would name: muddier, noisier, a seam, a halo, a stripe, a clash with the one ink-and-flat-colour hand, foes, towers or road harder to read, a costume or device the period did not have. An item left out or withdrawn is "no_better", noted.
1. Read the whole diff (git -C ${WT}/l-${k} diff; git status): only what the items name, house style, no Math.random, nothing costly per frame, nothing of the simulation, the owner's rulings or another area.
2. For EVERY item your own before and after pictures at 1600x900, and at 852x393 with a phone's density where it is seen there. Then look where the implementer did not: other fields, day, dusk and night.
3. ACROSS THE FIELDS: a contact sheet of every field or age the change serves. Does one new shape or mark come back like a stamp? That fault cost batch 1 a round.
4. Collateral: at least five stills not meant to change, byte-identical by md5; explain each difference.
5. Measure what the brief measures, same pixels, before and after.
6. Cost: anything per frame: 300 frames of a busy late wave at 852x393 with 4x CPU throttling, base and new, median and 95th percentile. A grown bake: time it.
7. Run the tests and give each RESULT line. A selftest that fails only on its time budget while the machine is loaded is run again, not called a fault.
"regression" is true only if the base does not have the fault. Give the md5 of the page you judged.
REPORT YOU ARE CHECKING: ${JSON.stringify(report)}${extra || ''}`, { label: 'judge' + n + ':' + k, phase: n > 1 ? 'Second judge' : 'Judge', schema: VERDICT }) : Promise.resolve(null)

const toFix = v => ({ faults: v.faults.filter(f => f.severity !== 'low' || f.regression), itemsNotPassed: v.items.filter(i => i.verdict !== 'better') })
const revise = (k, report, v) => () => {
  if (!report || !v) return Promise.resolve(null)
  const fix = toFix(v), open = fix.itemsNotPassed.filter(i => { const r = report.items.find(x => x.id === i.id); return !r || (r.status !== 'left_out' && r.status !== 'withdrawn') })
  if (!fix.faults.length && !open.length) return Promise.resolve(null)
  return agent(COMMON(k) + `
YOUR ROLE: THE REVISER. An implementer changed ${WT}/l-${k}/ and a judge tested it from its own pictures.
- Fix every FAULT below, smallest change. An item judged "worse": fix it or withdraw it cleanly. An item judged "no_better": withdraw it cleanly, unless "toFix" gives a way to make it plainly better and you prove it with before and after pictures. Only a better picture counts, never words. An item left out stays out.
- "Withdraw cleanly": a still of it is byte-identical to the base's again.
Re-run the pictures (update shots.sh) and the tests. Add nothing the brief did not ask for. Set newWork to false ONLY if all you did was withdraw.
TO FIX: ${JSON.stringify(fix)}
THE JUDGE'S FULL VERDICT: ${JSON.stringify(v)}
THE IMPLEMENTER'S REPORT: ${JSON.stringify(report)}`, { label: 'revise:' + k, phase: 'Revise', schema: REPORT })
}
// fixed groups, so that a resume keeps finished results
const impl = await parallel(areas.map(implement))
const v1 = await parallel(areas.map((k, i) => judge(k, impl[i], 1)))
areas.forEach((k, i) => log(`${k}: ${v1[i] ? v1[i].overall + ', ' + v1[i].items.map(x => x.id + ' ' + x.verdict).join(', ') : 'no verdict'}`))
const rev = await parallel(areas.map((k, i) => revise(k, impl[i], v1[i])))
const v2 = await parallel(areas.map((k, i) => rev[i] && rev[i].newWork !== false ? judge(k, rev[i], 2, `
THE FIRST JUDGE'S VERDICT (check each fault is gone and that fixing it broke nothing; an item passed then and untouched since needs one picture): ${JSON.stringify(v1[i])}`) : () => Promise.resolve(null)))
return areas.map((k, i) => ({ area: k, report: impl[i], verdict1: v1[i], revision: rev[i], verdict2: v2[i] }))
