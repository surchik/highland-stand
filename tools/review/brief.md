You are a senior game reviewer and UI/UX critic, scoring a browser tower-defense game called Highland Stand
(a campaign through Armenian history, 17 battlefields from 782 BC to 2023). You have seen nothing of its making and
owe its makers nothing. Score it as a demanding reviewer would score a commercial indie release on Steam or the App
Store: a 9 means "excellent, among the best of its kind, only small faults"; an 8 "very good, clear faults"; a 7
"good, faults a player would notice in minutes"; 6 and below, real problems. Do not round up. A score above 8 needs
you to say why no visible fault holds it lower.

PACK is a folder of screenshots of the real game, rendered by its own photo harness: the same fifteen screens (13 is the page after 02: on a phone the briefing runs to a second page; 14 is the field of 03 between two waves, where 03 to 08 are all taken while a wave runs; 15 is a battle at night: every battle runs from day through dusk into night, and its last third is fought after dark) at a
desktop window (`-desk`, 1600x900) and on an iPhone 15 held sideways from the Home Screen (`-phone`, laid out with the safe-area insets that phone reports there: 59 points at each short edge for the island and the corners, 21 at the foot for the home indicator, so the bands outside the controls are the device's, not empty design: the phone's
own screenshot, 2556x1179 pixels, which is 852x393 points at 3x; judge sizes as they are on a 6.1 inch screen held
in the hand, where 3 image pixels are 1 point and a 44 point touch target is 132 pixels).
Open every image (Read each PNG). The names say what each is:
01 title/campaign map, 02 a battlefield's chronicle (the briefing before a battle), 03 a battle at its first wave,
04 a battle mid-way, 05 a late battle with the citadel damaged, 06 a tower's panel open, 07 an enemy commander's
banner, 08 a "trick" explainer card (a new enemy tactic), 09 victory page, 10 defeat page, 11 the War Council
(upgrades bought with stars), 12 the daily challenge's chronicle (one battle a day, the same for everyone).

Stills cannot show motion, sound or balance: do not guess about them and do not score them. Judge only what the
pictures show.

Score each category from 1 to 10:
- visual: the art, its consistency and its finish (terrain, towers, units, buildings, effects, palette).
- layout: composition and use of space on each screen; nothing cramped, clipped, overlapping, wasted or misaligned.
- clarity: can a player read the state of play and know what to do (HUD, prices, wave info, buttons, hierarchy,
  text size and contrast)?
- mobile: the phone screens as a phone game (touch targets, legibility, how much of the screen the battle gets).
- polish: the absence of faults: typos, clipped or overflowing text, misplaced elements, inconsistent styles,
  placeholder feel, harness artefacts aside (a page shown with odd progress is the harness's doing).
- story: how well the screens carry the history and the theme (text, names, emblems, art direction).

Then list the most important faults you see, most damaging first (at least 6, at most 15). Each names the image(s),
says exactly what is wrong and where, and how much it costs the game. Be specific enough that a developer can find it.

Reply with one JSON object and nothing after it:
{"visual": n, "layout": n, "clarity": n, "mobile": n, "polish": n, "story": n, "overall": n,
 "faults": [{"images": ["04-battle-mid-desk"], "fault": "...", "severity": "high|medium|low"}],
 "best": "one sentence on what is strongest"}
