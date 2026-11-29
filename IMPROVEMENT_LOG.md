# Improvement log

The goal (the owner's, 2026-11-29): raise Highland Stand to a demonstrable 9/10, in cycles of analysis, fixes, tests,
visual checks and an honest score. This file keeps the method, each cycle's results and what is left, so the work
survives a lost context.

Work happens on the branch `s13/improve` (worktree `/home/user/hs-wt/imp`, made from `master` with the two public
Supabase constants blanked as on every work branch). **Nothing is pushed to `master` or `next`**: a push there publishes
the site (deploy/update.sh runs every 2 minutes), and the owner has not authorized a deploy in this goal.

## How quality is measured

A score counts only if it was measured, not if it was implemented.

1. **Independent review** (`tools/review/review.sh <round dir>`). `capture.sh` renders the same 12 screens of the
   player's journey through the photo harness at 1600x900 and on an iPhone 15 sideways from the Home Screen (852x393).
   Two fresh `claude -p` reviewers, who have seen nothing of the making, score them from `tools/review/brief.md` in six
   categories (visual, layout, clarity, mobile, polish, story) plus overall, and list the faults they see. The bar for
   9/10: both reviewers give 9 or more overall, and no category from either is under 8.
2. **Regression**: `node deploy/check-page.js`, `node tools/selftest.js --suite=all --serial`,
   `node tools/run-fixtures.js check`, `node tools/regress/run-all.js --quick` (and the scripts a change touches, in
   full). Known flake: `cam.js` fails about 1 run in 6 on master too (timeout waiting for the overlay after a battle).
3. **My own look** at every changed screen, at both sizes, before a review round.

Stills cannot show motion, sound or balance; those keep their existing tests (balance.js, music.js, live.js, waves.js)
and are not scored here.

## Cycles

### Cycle 0: baseline (master 8395aa0)

Screens captured: `scratchpad/rv/round-0/pack` (24 images). Reviewer scores: pending.

My own findings before the reviewers' (to be checked against theirs, not assumed):
- Phone, tower panel (06-tower-panel-phone): the sheet fills the whole height of the screen beside the field, but its
  content fills under half; the lower half is an empty brown box covering the battle and the tray.
- Battle screens: every unclaimed plot shows a "150" price sign; on Avarayr eight or more signs crowd the field.
- Phone, defeat page (10-defeat-phone): the list of foes that broke through runs under the chapter pager (a fade
  hides it; it is a scroll area, but it reads as overlap).
- Desktop map: a large empty band in the right column between the chapter list and the difficulty buttons.
