# Area deaths: item effects-6

THE COORDINATOR'S SCOPE (overrules the rest):
A struck foe must FALL. (1) Footmen: a short topple of three to five frames from the dying unit's own last sprite and facing about its feet, away from the blow, then the lying body as drawn today (drawFallen), its dropped weapon beside it. (2) The body stays opaque longer (about 1.6 s of game time) and then fades as now; bodies must not pile into a carpet on the road or hide living foes: cap the number shown, oldest first, and keep them under the living and clear of rings and bars. (3) By c.type: a horseman leaves a fallen horse and rider, an engine, ram or cannon a broken frame, a commander his own fallen figure, an elephant its own; bake each per era, type and facing so that one body is one blit (the page's sprite caches; mind an iPhone's memory). Modern vehicles have their own wreck: leave it. (4) Two small inked dust puffs in place of the pale beads; polish 360 changed smoke puffs and hit marks (blowTurned, spendAnswer): read them, do not repeat them. The kill's calls to the simulation's Math.random stay in number and order. The game's reduced-motion setting, if one exists, gets the swap without the turn. NOT YOURS: the citadel's fall and defeat scene, the last-blow camera and its timing, the reward figures. TONE: plain. No blood, no comedy, no bounce; on the fields of 1915, 1918 and the Artsakh fields the quietest form. Prove at player size by film strips (frames 0 to 40 after the kill) on at least eight fields, and measure a busy late wave's frame time on a throttled phone, old and new. tools/run-fixtures.js check is a must.

THE FINDING (line numbers and pictures of an older page):
{
 "id": "effects-6",
 "title": "Death is a one-frame swap to a body that is gone in 0.8 s",
 "images": [
  "/tmp/claude-0/s/522468275694/scratchpad/gfx/extra/effects/run-modern/sheet-deathz.png",
  "/tmp/claude-0/s/522468275694/scratchpad/gfx/extra/effects/run-ends/victory/08_f032.png",
  "/tmp/claude-0/s/522468275694/scratchpad/gfx/extra/effects/crops/lastblow.png",
  "/tmp/claude-0/s/522468275694/scratchpad/gfx/pack/E-units-era2.png"
 ],
 "where": "Sardarapat, crop 300x240 following a rifleman, frames f499 to f548. In E-units-era2: horsemen at x about 800 in each row, the cannon and crew at (985,330), the ladder party at (965,150).",
 "what": "At f499 the man stands with the hit contour; at f500 he is a finished prone body with '+18'; the body starts to fade about f512 and is gone by f548. No fall, no dropped weapon, no dust. The last-blow camera then pushes in x1.6 for 1.6 s on this one-frame pose. By the code, every foe of eras 0 to 5 that is not a foot soldier (the horsemen, cannon and ladder party in the units sheet, rams, commanders) leaves the same single foot-soldier body; I could not film one of those, so that part rests on the code alone.",
 "cause": "Kill 20942-20971: corpses.push({ ..., t: 0.8, type, name, fly }) at 20964 plus eight pale beads. Bodies age at 21068-21069. drawCorpses 34875-34884 uses a = unit01(c.t / 0.8). drawFallen 34375-34518 draws one sprawled man by the era's kit and never branches on c.type, except through UNIT_ERA_ART[era].fallen, which only era 6 sets (62906).",
 "fix": "(1) A 5-frame topple: keep the dying unit's last baked frame and facing in the corpse; for the first 0.08 s blit that sprite turning 0 to 75 degrees about its feet with a 6% squash, then cross to drawFallen. (2) Hold the body opaque for 1.6 s, then the existing sink and fade (t: 2.4). (3) Three more fallen drawings chosen by c.type: a horse down with its rider beside it, an engine wreck (broken frame and one wheel, inked), a commander with his standard on the ground. (4) Two inked dust puffs in place of the eight pale beads.",
 "effort": "M",
 "category": "figures",
 "severity": "high",
 "confidence": "high",
 "prior": "None found (LOG greps for corpse and death animation: nothing). Not K11, which is about the living body.",
 "gain": "figures +0.3; deaths from 5 to about 7.5; the last blow gains a pose worth the close-up.",
 "breaks": "Bodies are not simulation state; confirm nothing counts corpses.length. Keep the same number of Math.random draws at 20967 if fixtures seed it. Photos: F-blow ages its body by game seconds (7106), deterministic. Bodies living three times longer means about three times as many on screen: bake the fallen drawing per era, type and facing so each is one blit."
}

THE SKEPTIC'S CORRECTION:
{
 "id": "effects-6",
 "verdict": "confirmed",
 "seen": "sheet-deathz.png: the foe stands at f499, lies prone at f500 with \"+18\" over it and is gone by f548. That riders and vehicles fall as a footman rests on the code, not on a picture.",
 "cause_checked": "Right. Kill 20942-20971 pushes corpses with t: 0.8. drawCorpses 34875-34884 fades by c.t/0.8. drawFallen (34375 on) has no branch by c.type except UNIT_ERA_ART[era].fallen (era 6, about 62830).",
 "correction": "A three-frame fall for footmen is M; bodies per type is L. Bodies are drawn live, so they must be baked. Keep the tone plain on the 1915 fields.",
 "prior": "None found.",
 "severity": "medium",
 "effort": "L",
 "gain": "figures and finish +0.15",
 "needs_owner": false
}
