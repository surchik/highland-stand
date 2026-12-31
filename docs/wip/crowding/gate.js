// Every road's and every walking outflanker's last 480 units against the citadel's own picture, on all fields.
//   node docs/wip/crowding/gate.js <page> [level ...]        BACKS='{"mari":[14,23]}' overrides FORT_BACKS
// jump: he goes from behind the citadel to before it (or back) while its picture covers this share of him
// shins: he is painted behind it, over 35 % covered, and his feet stand out below its foot (units walked like that)
// hidden: units walked over 80 % covered      over: units walked before it
const { chromium } = require("playwright"), path = require("path");
(async () => {
  const [page, ...only] = process.argv.slice(2), BACKS = process.env.BACKS ? JSON.parse(process.env.BACKS) : null;
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const go = async l => { await p.goto("file://" + path.resolve(page) + "?shot=battle&nohud&open&lv=" + l + "&wave=6"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 }); };
  await go("erebuni");
  let bad = 0;
  for (const id of await p.evaluate(() => LEVELS.map(l => l.id))) {
    if (only.length && !only.includes(id)) continue;
    await go(id);
    const rows = await p.evaluate(([BACKS, id]) => {
      const has = typeof FORT_BACK === "number", dep = typeof foeDepth === "function";
      if (BACKS && BACKS[id] && has) { FORT_BACKS[id] = BACKS[id]; [FORT_BACK, FORT_SORT] = BACKS[id]; }
      const B = has ? FORT_BACK : 0, line = FORT.y + 38 - (has ? FORT_SORT : 0), sp = fortSeen.sp, cv = sp.cv;
      const px = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data, f = proj(FORT.x, FORT.y + 32 - B), s = f.s * FORT_K;
      const at = (x, y) => { const u = ((x - f.x) / s - sp.x) / sp.w, v = ((y - f.y) / s - sp.y) / sp.h; return u >= 0 && v >= 0 && u < 1 && v < 1 && px[(Math.floor(v * cv.height) * cv.width + Math.floor(u * cv.width)) * 4 + 3] > 128 ? 1 : 0; };
      const out = [];
      const walk = (name, e, pos, len) => {
        let was = null, jump = 0, where = 0, shins = 0, hidden = 0, over = 0;
        for (let k = Math.min(480, len - 1); k >= 0; k -= 1) {
          const q = pos(len - k), w = proj(q.x, q.y), y = dep ? foeDepth(e, q) : q.y, before = y >= line;
          let c = 0, n = 0, feet = 0;
          for (let i = -2; i <= 2; i++) { feet += at(w.x + i * 3.5 * w.s, w.y + 1 * w.s); for (let j = 0; j < 9; j++) { n++; c += at(w.x + i * 4 * w.s, w.y - j * 5 * w.s); } }
          c /= n;
          if (was !== null && was !== before && c > jump) { jump = c; where = k; }
          was = before;
          if (!before && c > 0.35 && feet < 2) shins++;
          if (!before && c > 0.8) hidden++;
          if (before && c > 0) over++;
        }
        out.push([name, Math.round(jump * 100), where, shins, hidden, over]);
      };
      ROUTES.forEach((R, i) => { for (const lane of [0]) walk("road " + i, { route: i, dist: 0 }, d => routeAt(i, d), R.len); });
      // the outflankers who walk (their line as spawnEnemy lays it, without the lake)
      const flank = LEVELS[curLevel].flank, d = eraUnit("flyer");
      const ent = flank && flank.entry ? [flank.entry] : ROUTES.map(r => r.pts[0]);
      ent.forEach((a, i) => { for (const dy of [-45, 0, 45]) { const x1 = FORT.x, y1 = FORT.y + 35, x0 = a[0], y0 = a[1] + dy, e = { type: "flyer", def: d, route: i, dist: 0, wobble: 0, hp: 1, maxHp: 1, fly: { x0, y0, x1, y1, len: Math.hypot(x1 - x0, y1 - y0), ang: Math.atan2(y1 - y0, x1 - x0) } };
        const pos = t => { e.dist = t; return flyPos(e); }; let air = true; try { air = unitAirborne(e, pos(e.fly.len - 60)); } catch (x) { air = "?" + x.message.slice(0, 40); }
        if (air === false) walk("flank " + i + (dy < 0 ? " high" : dy ? " low" : ""), e, pos, e.fly.len); else if (air !== true) out.push(["flank " + i + air, 0, 0, 0, 0, 0]); } });
      return { B: has ? [FORT_BACK, FORT_SORT] : [0, 0], out };
    }, [BACKS, id]);
    for (const [n, j, w, sh, hid, ov] of rows.out) { const f = j > 20 || sh > 3; if (f) bad++; console.log((f ? "FAULT " : "      ") + id.padEnd(14), JSON.stringify(rows.B).padEnd(8), n.padEnd(14), "jump " + String(j).padStart(3) + "% at " + String(w).padStart(3), " shins " + String(sh).padStart(3), " hidden " + String(hid).padStart(3), " over " + String(ov).padStart(3)); }
  }
  console.log(bad + " faults");
  await b.close();
})();
