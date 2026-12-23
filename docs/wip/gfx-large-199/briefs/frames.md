# Area frames: item pages-11

THE COORDINATOR'S SCOPE (overrules the rest):
The narrow step only: the plate's own band (ink line, gilt fillet, madder band with beads, corner knot, painted in renderBriefArt) as ONE routine, baked once at load or at first use, set on two places: the War Council's card (#hall) and the panel of the end pages (victory and defeat pages' panel). The brief's plate stays pixel for pixel as it is. Reuse today's border widths and paddings so that no box, line of text or button moves by a pixel, on desktop, tablet and phone in both directions (list the boxes before and after). NOT YOURS: the end pages of Shushi 2020 and Stepanakert 2023 (byte-identical), the defeat scene, the Victory dance card, town, HUD, menu, map. The skeptic doubts the gain and names the risk of flattening pages that differ on purpose: if at player size the Council or the end page is not plainly better with it, withdraw it; a clean withdrawal is a good result. A sharp picture at phone density 3 without a heavy bake. Extra test: node tools/regress/iphone.js <page> --only=<its Council and end-page groups, see its README> --sizes=ses,i15s.

THE FINDING (line numbers and pictures of an older page):
{
 "id": "pages-11",
 "title": "Seven frame treatments; the plate's frame is used only on the plate",
 "images": [
  "/tmp/claude-0/s/522468275694/scratchpad/gfx/extra/pages/brief-van.png",
  "/tmp/claude-0/s/522468275694/scratchpad/gfx/pack/G-council.png",
  "/tmp/claude-0/s/522468275694/scratchpad/gfx/pack/G-victory-sevan.png",
  "/tmp/claude-0/s/522468275694/scratchpad/gfx/pack/G-dance.png",
  "/tmp/claude-0/s/522468275694/scratchpad/gfx/pack/H-town-age1.png",
  "/tmp/claude-0/s/522468275694/scratchpad/gfx/pack/G-menu.png"
 ],
 "where": "brief-van.png: gilt filigree page corners at (20-75, 20-75); leaf corner squares at (193,41) and (1407,41); the plate frame at (290-725, 62-487). G-dance.png: the bevelled card at (467-1122, 85-315) and the beaded HUD strips at y 55 and y 800. G-council.png: the wood card. H-town-age1.png: the pill bands.",
 "what": "Each kind of page invents its border: gilt filigree corners on the dark page, a red rule with corner squares on the leaf, madder band with beads and knots on the plate, a braid on the map, a wood card for the Council, a bevelled plaque for the Victory card, walnut and beads on the HUD, outline pills in the town. The madder-and-bead frame is the strongest ornament in the game and frames only a 450 px picture.",
 "cause": "Page ornaments are four uses of i-ovcorner and four of i-corner (6296-6306; symbols at 5856 and 5873). The plate frame is painted inside renderBriefArt (74413-74505) and exists nowhere else. The map border is mapBraid (68234-68237). The Council has its own ground in '#hall' (4642-4650). The Victory card is paintVictoryCard (35250). The town is CSS 2703-2715.",
 "fix": "Lift the plate frame's band into one routine that renders a 9-slice tile (ink line, gilt fillet, madder band with beads, corner knot) to a canvas once at load, and use it as a CSS border-image in three weights: heavy for plates and the Council card, medium for the end-page panel and the Victory card, light for HUD panels and the town bars. Keep the braid for running borders only (map edge, margins).",
 "effort": "M",
 "breaks": "Border-image must reuse today's border widths so no HUD box moves (iPhone suite). One bake at load. The Victory card is canvas-painted and would call the routine directly. Round 10 lists 'the page frames and type' as things to keep: this extends the plate frame, it does not replace it.",
 "category": "finish",
 "gain": "consistency_between_pages 7 to about 7.5.",
 "severity": "medium",
 "confidence": "moderate",
 "prior": "The Fable 5.2 art review ranked '(9) one frame ornament for plate and map' and deferred it until items 1 and 4 landed. I found no record of it being done."
}

THE SKEPTIC'S CORRECTION:
{
 "id": "pages-11",
 "verdict": "partly",
 "seen": "The pages do use different borders: gilt filigree corners on the dark page, red rules with corner squares on the leaf, madder and beads on the plate, a braid on the map, a plain wood card for the Council, a bevelled plaque for Victory, pills in the town. All sit in one palette.",
 "cause_checked": "As cited: i-ovcorner 5856 and i-corner 5873, used at 6296-6306; the plate frame inside renderBriefArt 74413 on; mapBraid (function at 67730) called at 68234-68237; #hall 4642; paintVictoryCard 35250.",
 "correction": "Not a fault seen at a glance: each frame is coherent, and round 0's keep list names the page frame. The fix as written touches every page and the iPhone suite's boxes: L, with a real risk of flattening pages that differ on purpose. A narrow step (the plate's band on the Council card and the end-page panel only) is M.",
 "severity": "low",
 "effort": "L",
 "gain": "finish +0.1, uncertain.",
 "needs_owner": false,
 "prior": "Fable 5.2 art review item (9) 'one frame ornament for plate and map', deferred until (1) and (4) landed (4492, 4497); never done."
}
