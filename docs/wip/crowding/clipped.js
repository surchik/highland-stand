// clipped.js <page>: every foe pose that real waves bake on all seventeen fields, baked a second time on a canvas 40 units larger each way:
// (ONLY=<fields>, ALLW=1 for every wave in place of four)
// how far its paint reaches past the frame its look allows (front, back, up, down, in the pose's own units). A line per kind of foe that is cut
const { chromium } = require("playwright"), path = require("path");
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } }); const err = []; p.on("pageerror", e => err.push(e.message));
  await p.goto("file://" + path.resolve(process.argv[2]) + "?shot=battle&nohud&open&lv=van&wave=5"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
  const r = await p.evaluate(([only, ALLW]) => {
    const real = unitSprite, holder = foeHolder; let turn = 0;
    // every third drawing the foes are held, by a man on their left or right or by the commander, so that the poses of blows are baked too
    window.foeHolder = e => turn % 6 === 1 ? { x: e.x - 14, y: e.y } : turn % 6 === 3 ? { x: e.x + 14, y: e.y } : turn % 6 === 5 ? hero : holder(e);
    const cut = {}; let poses = 0, cur = "", G = 40;
    const seen = new Set();
    window.unitSprite = function (key, q, look, mirrored, paint) {
      const s = real(key, q, look, mirrored, paint), id = cur + key + mirrored;
      if (!seen.has(id)) { seen.add(id); poses++;
        // (measured straight after the paint, before the rim is laid, and with the caller's rim left set: e6Exhaust paints no smoke under a rim, so a
        // bake with the rim taken off measured smoke the field never shows and called the vehicles' tails cut when they were not)
        const big = Object.assign({}, look, { front: look.front + G, back: look.back + G, up: look.up + G, down: look.down + G });
        let w = 0, h = 0, d = null;
        const t = real("CLIP" + id, q, big, mirrored, () => { paint(); w = uc.canvas.width; h = uc.canvas.height; d = uc.getImageData(0, 0, w, h).data; }); UNIT_SPRITES.delete("CLIP" + id + "|" + unitLightBucket(timeOfDay()));
        let x0 = w, x1 = 0, y0 = h, y1 = 0;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        const L = (t.ox - x0) / q, R = (x1 + 1 - t.ox) / q, over = { front: (mirrored ? L : R) - look.front, back: (mirrored ? R : L) - look.back, up: (t.oy - y0) / q - look.up, down: (y1 + 1 - t.oy) / q - look.down };
        for (const k in over) if (over[k] > 0.8) { const n = cur + " " + key.split("|")[0].replace(/#.*/, "") + " " + k, c = cut[n] || (cut[n] = [0, 0, look[k]]); c[0] = Math.max(c[0], +over[k].toFixed(1)); c[1]++; } }
      return s; };
    for (let i = 0; i < LEVELS.length; i++) { if (only && !only.includes(LEVELS[i].id)) continue;
      cur = LEVELS[i].id; curLevel = i; curEra = LEVELS[i].era; curDiff = 1; Math.random = mulberry32(5); const N = totalWaves();
      for (const w of ALLW ? Array.from({ length: N }, (_, i) => i + 1) : [2, Math.round(N * 0.35), Math.round(N * 0.7), N]) { resetGame(); overlayEl.classList.add("hidden"); lives = 1e9; waveIdx = Math.max(0, w - 1); hero.x = -500; startWave();
        // the garrison's men of a Post: standing and walking, both ways, at rest and striking
        for (const state of ["walk", "idle"]) for (const face of [1, -1]) for (const swing of [0, 1]) for (let f = 0; f < 10; f++) drawPostMan({ x: 700, y: 450, state, face, swing, walk: f / 10 * Math.PI * 2 + 0.01 }, 0);
        for (let k = 0; k < 260 && phase === "wave" && !gameOver; k++) { for (let j = 0; j < 4; j++) update(0.05); hero.x = -500; lives = 1e9; if (k % 2 === 0) { turn++; draw(k * 100); } } } }
    window.unitSprite = real; window.foeHolder = holder; return { poses, cut }; }, [process.env.ONLY ? process.env.ONLY.split(",") : null, !!process.env.ALLW]);
  console.log("poses", r.poses, "errors", err.length, err.slice(0, 2)); for (const k of Object.keys(r.cut).sort()) console.log(k.padEnd(58), "past by", r.cut[k][0], "units of", r.cut[k][2], " poses", r.cut[k][1]); await b.close();
})();
