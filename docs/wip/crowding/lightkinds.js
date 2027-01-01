// lightkinds.js <absolute path of a page> <out.png>: the kinds of foe and the commander as each of ten fields lights them late in its battle (collected over all its waves), one row a field; a sum of
// all baked pixels per field and light (two pages with the same sum paint the same), and what one bake costs
const { chromium } = require("playwright"), fs = require("fs");
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } }); const err = []; p.on("pageerror", e => err.push(e.message));
  await p.goto("file://" + process.argv[2] + "?shot=battle&nohud&open&lv=van&wave=5"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
  const r = await p.evaluate(() => { const ids = ["tushpa", "erebuni", "avarayr", "ani", "gyumri", "van", "sardarapat", "stepanakert92", "shushi", "stepanakert23"], out = { sum: {}, ms: {} }, W = 150, H = 150, C = 11, o = document.createElement("canvas"); o.width = W * C; o.height = H * ids.length; const g = o.getContext("2d"); g.fillStyle = "#3a4440"; g.fillRect(0, 0, o.width, o.height);
    const keep = photo;
    ids.forEach((id, row) => { curLevel = LEVELS.findIndex(l => l.id === id); curEra = LEVELS[curLevel].era; curDiff = 1;
      for (const at of [0, totalWaves() - 2]) { Math.random = mulberry32(9); photo = { time: 5000 }; resetGame(); overlayEl.classList.add("hidden"); waveIdx = at; UNIT_SPRITES.clear(); const light = unitLightBucket(timeOfDay());
        const kinds = new Map(); gold = 1e9; for (let w = totalWaves() - 1; w >= 0 && kinds.size < C; w--) { waveIdx = w; enemies.length = 0; startWave(); for (let k = 0; k < 400 && kinds.size < C; k++) { update(1 / 20); lives = 1e9; for (const e of enemies) { const key = e.type + "|" + (e.variant || (e.def && e.def.name) || ""); if (!kinds.has(key)) kinds.set(key, e); } } } waveIdx = at; UNIT_SPRITES.clear();
        let h = 7, n = 0; const t0 = performance.now(), got = []; const real = UNIT_SPRITES.set.bind(UNIT_SPRITES); UNIT_SPRITES.set = (k, v) => { got.push(v); return real(k, v); };
        const M = ctx.getTransform(); for (const e of kinds.values()) { try { drawEnemy(e, enemyPos(e)); } catch (x) { out.bad = x.message; } } const t1 = performance.now(); delete UNIT_SPRITES.set;
        for (const s of got) { const c = s.c, d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i++) h = (h * 31 + d[i]) >>> 0; n++; }
        out.sum[id + ":" + light + (at ? ":late" : ":first")] = h; out.ms[id + ":" + light + (at ? ":late" : ":first")] = +((t1 - t0) / Math.max(1, n)).toFixed(2);
        if (at) { let i = 0; for (const s of got.slice(0, C)) { const k = Math.min((W - 6) / s.c.width, (H - 6) / s.c.height); g.drawImage(s.c, i * W + 3, row * H + H - 3 - s.c.height * k, s.c.width * k, s.c.height * k); i++; } } } });
    photo = keep; out.png = o.toDataURL(); return out; });
  fs.writeFileSync(process.argv[3], Buffer.from(r.png.split(",")[1], "base64")); console.log(JSON.stringify(r.sum)); console.log(JSON.stringify(r.ms)); console.log("errors", err.length, err.slice(0, 2), r.bad || ""); await b.close(); })();
