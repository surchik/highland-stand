// views.js <page>: the fighters of a Post, frame by frame: how often a foe or a man changes the side he is seen from within one fight (flips), and how often his weapon
// points away from his opponent (wrong: more than 60 degrees between the way he is drawn to face and the way to his opponent). ONLY=<fields>
const { chromium } = require("playwright"), path = require("path");
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on("pageerror", e => console.log("PAGEERR", e.message));
  await p.goto("file://" + path.resolve(process.argv[2]) + "?shot=battle&nohud&open&lv=van&wave=5"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
  const T = {};
  for (const id of (process.env.ONLY || "erebuni,avarayr,ani,sis,gyumri,halidzor,van,sardarapat,shushi,stepanakert23").split(",")) {
    const r = await p.evaluate(id => {
      const i = LEVELS.findIndex(l => l.id === id); curLevel = i; curEra = LEVELS[i].era; curDiff = 1; const o = { foeFrames: 0, foeWrong: 0, foeFlips: 0, fights: 0, quick: 0, manFrames: 0, manWrong: 0, manFlips: 0, ends: 0 };
      const cand = PADS.map((q, i) => i).filter(i => padTakesRoad(i, kitStatsOf("post", 0, null).range));
      const off = (vx, vy, dx, dy) => { const c = (vx * dx + vy * dy) / (Math.hypot(dx, dy) || 1); return c < 0.5; };
      for (const pad of cand) { Math.random = mulberry32(pad + 3); resetGame(); overlayEl.classList.add("hidden"); photo = null; gold = 1e9; lives = 1e9; waveIdx = totalWaves() - 4 + (pad % 3);
        placeTower("post", pad); if (!towers[0]) continue; upgradeTower(towers[0]); startWave(); hero.x = -500; let clock = 1000; const F = new Map(), M = new Map();
        for (let k = 0; k < 2400 && !gameOver; k++) { update(1 / 30); hero.x = -500; lives = 1e9; clock += 33; if (!enemies.length && k > 300) break; queuePostMen([], clock); foeRoomTick(clock);
          for (const m of towers[0].men) { if (m.down) { M.delete(m); continue; } const s = postSeat(m), foe = m.foes[0]; if (!foe || foe.dead || !postHolds(foe)) { M.delete(m); continue; }
            const q = foeSeat(foe), dx = q.x - s.x, dy = q.y - s.y, e = typeof postEnd === "function" ? -postEnd(foe, m) : 0, mod = postModern(), side = Math.abs(dx) > 3 ? Math.sign(dx) : m.face >= 0 ? 1 : -1;
            const a = mod ? [Math.cos(e * 0.5) * side, Math.sin(e * 0.5)] : e ? [0, e] : [side, 0]; o.manFrames++; if (off(a[0], a[1], dx, dy)) o.manWrong++;
            const v = e + "|" + (e && !mod ? 0 : side), was = M.get(m); if (was && was[0] === foe && was[1] !== v) o.manFlips++; M.set(m, [foe, v]);
            const L = unitLook(foe, foe.def || eraUnit(foe.type), q); if (!L.foot || foe.fly) continue;
            const g = foeFightFace(foe, q, m), fv = Math.round(Math.sin(g.ang)) + "|" + Math.round(Math.cos(g.ang)); o.foeFrames++; if (foe.endVis) o.ends++; if (off(Math.cos(g.ang), Math.sin(g.ang), -dx, -dy)) o.foeWrong++;
            const w = F.get(foe); if (!w || w.by !== m) { o.fights++; F.set(foe, { by: m, v: fv, k }); } else if (w.v !== fv) { o.foeFlips++; if (k - w.k < 15) o.quick++; w.v = fv; w.k = k; } } } }
      photo = { time: 5000 }; return o; }, id);
    for (const k in r) T[k] = (T[k] || 0) + r[k]; console.log(id, JSON.stringify(r)); }
  console.log("ALL", JSON.stringify(T)); await b.close(); })();
