export const meta = {
  name: 'ground-batch',
  description: 'Repaint the ground of one batch of battlefields: shared part, one artist a field, join and check',
  phases: [{ title: 'Shared' }, { title: 'Paint' }, { title: 'Join' }],
}
const D = '/home/user/highland-stand/docs/wip/ground-14', G = '/tmp/claude-0/s/522468275694/scratchpad/g14', W = '/home/user/hs-wt/n-'
const { polish, fields, shared, sysDir = W + 'sys', joinDir = W + 'join', base = G + '/base.json', note = '' } = args
const list = { type: 'array', items: { type: 'string' } }
const out = (keys) => ({ type: 'object', required: Object.keys(keys), properties: keys })
const head = `You are a senior game artist who paints in canvas code. Read ${D}/PLAN.md and what it tells you to read, all of it, before you touch anything. G = ${G}. Do not commit or push. `
let sys = null
if (shared) {
  phase('Shared')
  sys = await agent(head + shared, { label: 'shared', phase: 'Shared', schema: out({ done: list, options: list, notDone: list, guard: { type: 'string' } }) })
  if (!sys) return { failed: 'shared' }
}
phase('Paint')
const painted = await parallel(fields.map(f => () => agent(head + `Your field is ${f}, your worktree ${W}${f}. FIRST: cp ${sysDir}/index.html ${W}${f}/index.html (the shared part and all earlier fields are in it; what it offers and what the first batch learned: ${D}/OPTIONS.md, read it).
Look at today's pictures of the field (make them with G/shots.sh into G/${f}/old), read the level's entry and its props, pads, plots, road and citadel. Then write the field's TERR_LAND entry and what painters it needs.
Order of work, and do not skip: (1) three thumbnails' worth of plain masses only, look at them 320 px wide beside the old field, choose the boldest that still leaves the road the clearest shape; (2) edges and steps; (3) the one motif of the place; (4) small clusters. Look at the pictures after every step, all five views at least three times.
Then turn critic: at full size look for shapes that could be taken for a road, pad or unit; dead ends; repeated devices of the other fields; combs, mats, stripes, slits; foes or plots harder to find than before (measure if in doubt); things out of their age or season. Mend, and set the thumbnail beside the one before mending: if the large shapes grew weaker, go back.
End with check-page, TRIAL=${f} guard.js against ${base} (GUARD PASS and the bake limit) and final pictures by shots.sh into G/${f}/new. Report faults that are left as plainly as what is done. ${note}`,
  { label: `paint:${f}`, phase: 'Paint', schema: out({ idea: { type: 'string' }, done: list, sharedTouched: list, faultsLeft: list, guard: { type: 'string' } }) })))
phase('Join')
const join = await agent(head + `The artists painted one field each in ${fields.map(f => W + f).join(', ')} (index.html there), all from ${sysDir}/index.html. Join them in ${joinDir}/index.html by three-way merges (git merge-file with ${sysDir}/index.html as the base, one after another); solve every conflict by hand, keep all work. Failed artists, if any, are left out: ${JSON.stringify(fields.filter((f, i) => !painted[i]))}.
Then check, trusting no report: check-page; the joined page's ground of each field must be pixel-identical to its artist's (hash both with G/guard.js, ONLY=<field>); TRIAL=${fields.join(',')} guard.js on the joined page against ${base}; Math.random never called in the bake; three bakes of one field the same; no text left over like merge marks, unused tones, dead painters, model names; comments true and marked (polish ${polish}). Search what each artist changed outside the marks for their field and judge whether it can hurt another field.
Pictures: G/shots.sh of the joined page into G/pk-new${polish} for "${fields.join(' ')}" and of /home/user/highland-stand/index.html into G/pk-old${polish} for the same. Look at every new one beside the old as an art director who has seen none of the reports, and list the faults a blind judge would name, worst first, each with picture and coordinates, marked must (a drawing error, or play less clear than before) or may.
Mend the musts yourself if they are small and certain, and repeat the checks and pictures for that field; otherwise leave them in the list.`,
  { label: 'join', phase: 'Join', schema: out({ checks: list, mended: list, must: list, may: list, md5: { type: 'string' }, pictures: { type: 'string' } }) })
return { sys, painted, join }
