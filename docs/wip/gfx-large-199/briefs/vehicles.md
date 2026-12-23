# Area vehicles: item figures-8

THE COORDINATOR'S SCOPE (overrules the rest):
The tank (T-72) and the armoured car were redrawn in batch 2 (polish 360: read e6T72End and e6ArmorCarEnd and their helpers as they are now: deck, turret form, running gear). Yours are the other four end painters: e6Bmp3End FIRST (blind reviewers still see the BMP-3 as a stove from front and rear: Stepanakert 2023 near (647,515) and Shushi 2020 near (438,635)), then e6Bmp2End, e6SphEnd, e6BrdmEnd. Three-quarter view from above as the men are seen: a lit roof or deck plane, the glacis or engine deck, the turret as a rounded form with its gun coming toward or going away, track runs or wheels at both sides, hatches. Each must be told from the others at player size by its own true silhouette (check the real vehicle: BMP-3 with twin-gun turret set central and wide low hull; BMP-2 with a two-man turret and thin long gun; 2S1 with a big rear-set turret; BRDM-2 with four wheels, boat bow and small cone turret). Also look at the two done ones beside yours and at the pick-up truck's gunner (named as too large by two reviewers): his head is the scale of all men and stays, but if the truck's cabin is drawn shorter than its own side view, set that right. Sprite extents, look.f, the E6_LOOKS boxes, bars, rings and hit boxes stay as they are. They must read against the ground by day, dusk and at night. Fields: stepanakert92, shushi, stepanakert23. No unit emblem is to be invented; keep what the page has.

THE FINDING (line numbers and pictures of an older page):
{
 "id": "figures-8",
 "title": "Armour seen from front or rear is a flat elevation: no deck, no barrel length",
 "images": [
  "D-close-day-stepanakert23.png",
  "D-close-night-shushi.png",
  "A17-day-stepanakert23.png"
 ],
 "where": "D-close-day-stepanakert23: T-72 rear at (460,620), front at (310,40). D-close-night-shushi at (1175,130). A17 at (645,515) and (583,250).",
 "what": "On any road leg running up or down the screen the tank becomes stacked rectangles: a hull face, a fender slab, a dome and a disc for the gun; from behind, two drum rectangles and a bin. Foot soldiers in the same view show shoulders and helmet tops, so the armour looks like cardboard among modelled men.",
 "cause": "The six end painters are straight orthographic elevations: e6T72End (PAGE 62267-62308, gun drawn as uDisc(0,-18.4,2.8)), e6SphEnd 62334, e6Bmp2End 62384, e6Bmp3End 62433, e6BrdmEnd 62482, e6ArmorCarEnd 62536-62561. None draws a top plane, and unitView switches to them whenever |sin(ang)| > 0.7.",
 "fix": "Give each end painter the field's three-quarter view: a deck/roof quad above the face (about a third of the hull height, lit lighter), the turret as an ellipse with its bustle, the barrel as a tapered quad 6-8 units long coming toward or going away, track runs visible down both sides with two or three wheel ellipses, and the rear with engine deck louvres instead of a blank plate. Start with the T-72 and the armoured car, which appear most.",
 "effort": "M",
 "category": "figures",
 "severity": "high",
 "confidence": "high",
 "prior": "Round 10 high/high, named by both reviewers; no fix has been tried. This adds the functions, lines and a recipe.",
 "gain": "figures +0.25 on the three modern fields (machines aspect 7.5 to 8.5).",
 "breaks": "Painter only: leave look.f and the E6_LOOKS boxes that feed bars and hit boxes alone, or raise only the art's top. Sprite bakes, no per-frame cost. Replay fixtures untouched."
}

THE SKEPTIC'S CORRECTION:
{
 "id": "figures-8",
 "verdict": "confirmed",
 "seen": "D-close-day-stepanakert23 near (460,620): the tank seen from the rear is a stack of rectangles with a disc for the gun. D-close-night-shushi near (1175,140): a vehicle end-on reads as a slab on a red pool. The side views are properly drawn.",
 "cause_checked": "Right. e6T72End 62267-62308 is an orthographic elevation (gun = uDisc(0,-18.4,2.8)); the same holds for e6SphEnd 62334, e6Bmp2End 62384, e6Bmp3End 62433, e6BrdmEnd 62482 and e6ArmorCarEnd 62536. All baked, so the cost is bake time only.",
 "correction": "Keep sprite extents and anchors: hit boxes are pinned by the eight replay fixtures.",
 "prior": "Round 10 rated the armoured vehicle front/rear slab high/high. No fix tried.",
 "severity": "high",
 "effort": "M",
 "gain": "figures +0.15 to +0.25 on the three modern fields. M covers tank and armoured car; all six vehicles is L",
 "needs_owner": false
}
