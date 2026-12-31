// road-switch.js <page>: load a field at a late wave, then others at the same wave without a reload; each must get its own night tone of the road (polish 380)
const { chromium } = require("playwright");
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } }), err = []; p.on("pageerror", e => err.push(e.message));
  await p.goto("file://" + process.argv[2] + "?shot=battle&open&lv=van&wave=13"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
  console.log(await p.evaluate(() => { const out = [], go = id => { curLevel = LEVELS.findIndex(L => L.id === id); curEra = LEVELS[curLevel].era; loadLevel(curLevel); waveIdx = 13; const t = timeOfDay(); return id + " cur " + curLevel + " N " + totalWaves() + " w " + waveIdx + " p " + dayFactor().toFixed(2) + " " + t.terrRoad[0] + " dark " + t.dark.toFixed(2); };
    for (const id of ["van", "shushi", "van", "gyumri", "dvin", "mari"]) out.push(go(id)); TOD.key = -1; out.push("fresh " + go("mari")); TOD.key = -1; out.push("fresh " + go("dvin")); return out.join("\n"); }), err); await b.close(); })();
