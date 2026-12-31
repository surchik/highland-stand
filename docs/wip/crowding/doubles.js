// doubles.js <page>: real waves against one Garrison Post at a time. Of all moments in which a man holds a foe: how often two foes near that fight are drawn within
// 9 units of each other (doubled: two men read as one), the mean distance of a held foe from his nearest fellow (apart), how often he and his man stand too nearly above each other to turn to each other (unturned), how far a foe is drawn from the
// battle's place (off, mean and most), and how fast he moves across his road (slide: the most in one frame of 33 ms; jumps: frames over 4 units per 1000 foe frames). ONLY=<fields>
const { chromium } = require("playwright"), path = require("path");
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } }), err = []; p.on("pageerror", e => err.push(e.message));
  await p.goto("file://" + path.resolve(process.argv[2]) + "?shot=battle&nohud&open&lv=van&wave=5"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
  const sum = {};
  for (const id of (process.env.ONLY || "erebuni,avarayr,dvin,halidzor,van,shushi,gyumri,sis").split(",")) {
    const r = await p.evaluate(id => {
      const keep = photo, real = performance.now, rnd = Math.random, i = LEVELS.findIndex(l => l.id === id), o = { held: 0, doubled: 0, apart: 0, off: 0, most: 0, slide: 0, jumps: 0, frames: 0, unturned: 0, bad: 0, sum: 0 };
      let clock = 1e5; performance.now = () => clock;
      try {
        photo = null; curLevel = i; curEra = LEVELS[i].era; curDiff = 1; resetGame();
        const cand = PADS.map((q, k) => k).filter(k => padTakesRoad(k, kitStatsOf("post", 0, null).range));
        for (const pad of cand.filter((k, j) => j % Math.ceil(cand.length / 3) === 0)) {
          Math.random = mulberry32(pad + 3); resetGame(); overlayEl.classList.add("hidden"); gold = 1e9; lives = 1e9; waveIdx = totalWaves() - 6; hero.x = -500; paused = false;
          placeTower("post", pad); const T = towers[0]; if (!T || !T.men) continue; upgradeTower(T); upgradeTower(T); selected = null; startWave();
          const was = new Map();
          for (let k = 0; k < 1500 && !gameOver; k++) {
            update(1 / 30); hero.x = -500; lives = 1e9; clock += 33; postStepTick(clock); foeRoomTick(clock);
            const H = enemies.filter(e => !e.dead && postHolds(e) && !e.fly);
            for (const e of enemies) {
              if (e.dead || e.fly) { was.delete(e); continue; }
              if (e.roomN !== undefined && !(Number.isFinite(e.roomN) && Number.isFinite(e.roomX || 0) && Number.isFinite(e.roomY || 0))) o.bad++;
              const x = e.roomX || 0, y = e.roomY || 0, w = was.get(e); if (w) { const v = Math.hypot(x - w[0], y - w[1]); o.slide = Math.max(o.slide, v); if (v > 4) o.jumps++; o.frames++; } was.set(e, [x, y]);
            }
            for (const e of H) {
              const q = foeSeat(e), c = enemyPos(e), d = Math.hypot(q.x - c.x, q.y - c.y); let near = 99; o.held++; const m = postSeat(e.heldBy), gap = q.x - m.x; if (Math.abs(gap) <= 3) o.unturned++; o.off += d; o.most = Math.max(o.most, d);
              for (const u of enemies) if (u !== e && !u.dead && !u.fly) { const s = foeSeat(u), sx = s.x, sy = s.y; near = Math.min(near, Math.hypot(q.x - sx, q.y - sy)); }
              if (near < 9) o.doubled++; o.apart += Math.min(near, 40);
            }
            for (const e of enemies) if (!e.dead) o.sum += e.hp + e.dist;
          }
        }
      } finally { photo = keep; performance.now = real; Math.random = rnd; }
      return o;
    }, id);
    const show = r => JSON.stringify({ held: r.held, doubled: +(r.doubled / r.held).toFixed(3), apart: +(r.apart / r.held).toFixed(1), unturned: +(r.unturned / r.held).toFixed(3), off: +(r.off / r.held).toFixed(1), most: +r.most.toFixed(1), slide: +r.slide.toFixed(1), jumps: +(r.jumps / r.frames * 1000).toFixed(2), bad: r.bad, battle: Math.round(r.sum) });
    for (const k in r) sum[k] = k === "most" || k === "slide" ? Math.max(sum[k] || 0, r[k]) : (sum[k] || 0) + r[k];
    console.log(id.padEnd(12), show(r)); p.show = show;
  }
  console.log("ALL".padEnd(12), p.show(sum), "errors", err.length, err.slice(0, 2)); await b.close();
})();
