// boxed.js <page>: every structure the game bakes into a fixed box (towers by kind, rank and mastery, their ruins, turning engines, plots, signs,
// citadels), baked a second time in a box 40 units larger on every side: how far its paint reaches past the box it was given.
// ONLY=<fields> for some of the seventeen. (clipped.js does the same for the men, the foes and the horses)
const { chromium } = require("playwright"), path = require("path");
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } }); const err = []; p.on("pageerror", e => err.push(e.message));
  await p.goto("file://" + path.resolve(process.argv[2]) + "?shot=battle&nohud&open&lv=van&wave=5"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
  const r = await p.evaluate(only => {
    const real = structSprite, cut = {}, seen = new Set(), G = 40, fail = {}; let n = 0, cur = "", what = "";
    window.structSprite = function (key, pxu, box, paint, glow) {
      const id = cur + key;
      if (!seen.has(id)) { seen.add(id); n++;
        const big = [box[0] - G, box[1] - G, box[2] + G, box[3] + G], W = Math.ceil((big[2] - big[0]) * pxu), H = Math.ceil((big[3] - big[1]) * pxu);
        const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const c = cv.getContext("2d", { willReadFrequently: true }); c.setTransform(pxu, 0, 0, pxu, -big[0] * pxu, -big[1] * pxu); c.lineJoin = c.lineCap = "round";
        const prev = [sctx, structFit, structSnow]; sctx = c; structSnow = !!THEME && backdropSnowy();
        structFit = { base: { pxu, x: big[0], y: big[1], w: W / pxu, h: H / pxu }, windows: [], torches: [], lanterns: [], pennants: [], drummers: [], crown: 0 };
        try { paint(); } catch (e) { fail[e.message] = key; } finally { sctx = prev[0]; structFit = prev[1]; structSnow = prev[2]; }
        const d = c.getImageData(0, 0, W, H).data; let x0 = W, x1 = -1, y0 = H, y1 = -1;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 >= 0) { const over = { left: box[0] - (big[0] + x0 / pxu), right: big[0] + (x1 + 1) / pxu - box[2], top: box[1] - (big[1] + y0 / pxu), bottom: big[1] + (y1 + 1) / pxu - box[3] };
          for (const k in over) if (over[k] > 0.4) { const m = cur.padEnd(15) + (what || key.split("|")[0]).padEnd(34) + k; cut[m] = Math.max(cut[m] || 0, +over[k].toFixed(1)); } } }
      return real(key, pxu, box, paint, glow); };
    const types = Object.keys(TOWER_BOX);
    for (let i = 0; i < LEVELS.length; i++) { if (only && !only.includes(LEVELS[i].id)) continue;
      cur = LEVELS[i].id; curLevel = i; curEra = LEVELS[i].era; curDiff = 1; Math.random = mulberry32(5); resetGame(); overlayEl.classList.add("hidden");
      const T = towers.slice(); what = ""; draw(1000);
      for (const type of types) for (const [level, spec] of [[0, null], [1, null], [2, null], [2, "a"], [2, "b"]]) for (const aim of [-0.5, -2.6, 0.6, 2.6]) for (const wait of [0, 1]) {
        const t = { type, pad: 1, level, spec, x: PADS[1][0], y: PADS[1][1], cd: 0, aim, flame: 1, beat: 0, novaT: 0, novaFx: 0, buffHaste: 0, buffMight: 0, prio: "first", kills: 0, dmgDone: 0, placedAt: 0, placedClear: 0 };
        try { towerInitHp(t); postInit(t); mineInit(t); spotInit(t); t.cd = wait ? (TOWER_DEFS[type] ? getStats(t).rate : 1) : 0; } catch (e) { fail["init " + e.message] = type; }
        for (const wreck of [false, true]) { t.wreck = wreck; what = type + " " + (level + 1) + (spec || "") + (wreck ? " ruin" : ""); ctx.save(); try { drawTower(t, 1000); } catch (e) { fail["draw " + e.message] = what + " " + cur; } ctx.restore(); } }
      towers.length = 0; T.forEach(t => towers.push(t)); }
    window.structSprite = real; return { n, cut, fail, types }; }, process.env.ONLY ? process.env.ONLY.split(",") : null);
  console.log("bakes", r.n, "errors", err.length, err.slice(0, 2), JSON.stringify(r.fail)); for (const k of Object.keys(r.cut).sort()) console.log(k, r.cut[k]); await b.close();
})();
