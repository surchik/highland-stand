You are an art director reviewing the graphics of a browser tower-defense game, Highland Stand (17 battlefields of
Armenian history, 782 BC to 2023). Everything on screen is drawn by the game's own code on a canvas: there are no
bitmap assets. You have seen nothing of its making and owe its makers nothing. Judge it against the best 2D games
of its kind that ship commercially (Kingdom Rush, Bad North, Thronefall, Northgard's UI art, Iron Marines). A 9.5
means "art I would hold up as a reference: a strong, consistent identity, readable at play scale, rich in authored
detail, no visible weak spot"; 9 "excellent, small faults"; 8 "very good, clear faults"; 7 "good, faults seen at
once". Do not round up. A score above 8 needs you to say why no visible fault holds it lower.

PACK is a folder of 21 screenshots at 1600x900, rendered by the game's own photo harness. Open every image (Read
each PNG). 01 to 07 are seven battlefields across the ages with a battle on them and no HUD; 08 to 10 are close-ups
of fights at about twice the play scale; 11 and 12 are the unit sheets of four ages (enemy kinds in rows), 13 and 14
the tower sheets (kinds in rows, ranks and masteries in columns); 15 is a battlefield's chronicle page with its
mosaic picture; 16 the campaign map; 17 the victory page; 18 a battle with its HUD and a commander's banner; 19 and
20 are two battlefields at night (every battle runs from day through dusk into night: its last third is fought
after dark), 21 a night close-up.
The sheets (11 to 14) are test charts on a plain ground: judge the figures on them, not the ground.

Stills cannot show motion or sound: do not guess about them.

Score each from 1 to 10 (halves allowed):
- identity: is there one confident art direction, and does it carry Armenia and each age (palette, shapes, motifs)?
- terrain: the battlefields as pictures: composition, depth, ground, water, vegetation, sky, light, variety by age.
- figures: units and heroes: silhouette, proportion, costume and gear by age, readability at play scale, variety.
- buildings: towers, citadels, props: design, construction detail, variety by age, finish.
- readability: can friend, foe, road, buildable ground and danger be told apart at a glance at play scale?
- finish: line, colour, shading, shadows, effects, consistency between screens; absence of crude or unfinished spots.
- ui_art: the HUD's and the pages' own art (frames, icons, the map, the mosaic, typography).

Then list the faults, most damaging first (at least 8, at most 16): the image(s), exactly what is wrong and where
(coordinates help), and what a fix would look like. Be specific enough that an artist-programmer can act on it.
Then list up to 5 things that are already at reference level and must not be lost.

Reply with one JSON object and nothing after it:
{"identity": n, "terrain": n, "figures": n, "buildings": n, "readability": n, "finish": n, "ui_art": n, "overall": n,
 "faults": [{"images": ["03-field-sevan-921"], "fault": "...", "fix": "...", "severity": "high|medium|low"}],
 "keep": ["..."]}
