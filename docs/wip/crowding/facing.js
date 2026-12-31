// facing.js <page>: a Post's men and their foes in the last waves, one post at a time: who is drawn with his back to his opponent (backMan, back), who strikes an engine
// he does not hold while turned from it (engAway of eng), and how often a fighter flips from side to side. ONLY=<fields>
const { chromium } = require("playwright"), path = require("path");
(async () => { const b = await chromium.launch();
  for (const pg of [process.argv[2]]) { const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on("pageerror", e => console.log(pg, "PAGEERR", e.message));
    await p.goto("file://" + path.resolve(pg) + "?shot=battle&nohud&open&lv=van&wave=5"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
    const tot = {};
    for (const id of (process.env.ONLY || "erebuni,avarayr,dvin,ani,sis,halidzor,van,sardarapat,stepanakert92,stepanakert23").split(",")) {
      const r = await p.evaluate(({ id, isNew }) => {
        const i = LEVELS.findIndex(l => l.id === id); curLevel = i; curEra = LEVELS[i].era; curDiff = 1; const o = { pairs: 0, back: 0, backMan: 0, foeFlip: 0, manFlip: 0, both: 0, fights: 0, eng: 0, engAway: 0, engEx: null, gaps: [], tg: [], flipEx: null, jump: 0 };
        const cand = PADS.map((q, i) => i).filter(i => padTakesRoad(i, kitStatsOf("post", 0, null).range));
        for (const pad of cand) for (const rank of [1, 3, 4]) { Math.random = mulberry32(pad + 3); resetGame(); overlayEl.classList.add("hidden"); photo = null; gold = 1e9; lives = 1e9; waveIdx = totalWaves() - 4 + (pad % 3);
          placeTower("post", pad); const T = towers[0]; if (!T) continue; for (let k = 1; k < Math.min(rank, 3); k++) upgradeTower(T); if (rank === 4) specializeTower(T, "b"); if (rank === 3 && pad % 2) specializeTower(T, "a");
          startWave(); hero.x = -500; let clock = 1000; const F = new Map(), M = new Map(), P = new Map();
          for (let k = 0; k < 2400 && !gameOver; k++) { update(1 / 30); hero.x = -500; lives = 1e9; clock += 33; if (!enemies.length && k > 300) break;
            queuePostMen([], clock); foeRoomTick(clock);
            const seat = m => { if (typeof postSeat !== "function") return { x: m.x, y: m.y }; const q = postSeat(m); return { x: q.x, y: q.y }; };
            const face = m => { if (typeof postSeat !== "function") return m.face >= 0 ? 1 : -1; const s = seat(m), f = m.foes[0] || (typeof postStruck === "function" && m.swing > 0 ? postStruck(m) : null), tt = f && !f.dead ? foeSeat(f).x - s.x : 0; return (Math.abs(tt) > 3 ? tt : m.face) >= 0 ? 1 : -1; };
            for (const m of T.men) { if (m.down) continue; const s = seat(m), mf = face(m); m.uid_ = m.uid_ || Math.random; const foe = m.foes[0];
              const pr = P.get(m); if (pr && !m.wasDown_) o.jump = Math.max(o.jump, Math.hypot(pr.x - s.x, pr.y - s.y)); P.set(m, s);
              if (foe && !foe.dead) { const q = foeSeat(foe), dx = q.x - s.x; const L = unitLook(foe, foe.def || eraUnit(foe.type), q);
                if (M.get(m) && M.get(m)[0] === foe && M.get(m)[1] !== mf) { o.manFlip++; o.flipEx = o.flipEx || [id, pad, rank, k, foe.type, +dx.toFixed(1)]; } M.set(m, [foe, mf]);
                o.gaps.push(Math.hypot(dx, (q.y - s.y))); o.pairs++; if (Math.abs(dx) > 3 && Math.sign(dx) !== mf) o.backMan++;
                if (L.foot && !foe.fly) { const g = foeFightFace(foe, q, m), ff = foe.faceVis; if (F.has(foe) && F.get(foe) !== ff) o.foeFlip++; else if (!F.has(foe)) o.fights++; F.set(foe, ff); if (Math.abs(dx) > 3 && Math.sign(dx) !== -ff) o.back++; if (Math.abs(dx) <= 3 && ff === mf) o.both++; } }
              else { M.delete(m); if (m.swing > 0.06) { let e0 = null; for (const e of enemies) { if (e.dead || e.fly || foeUnseen(e)) continue; if (e.type !== "ram" && !(e.type === "boss" && !postHoldable(e, T))) continue; const p = enemyPos(e); if (groundGap(m.x, m.y, p.x, p.y) <= POST_RULES.catch + e.r * .5) { e0 = e; break; } }
                if (e0) { o.eng++; const dx = foeSeat(e0).x - s.x; if (Math.abs(dx) > 6 && Math.sign(dx) !== mf) { o.engAway++; if (!o.engEx || Math.abs(dx) > Math.abs(o.engEx[4])) o.engEx = [id, pad, rank, e0.type, +dx.toFixed(1), k]; } } } } }
          } }
        photo = { time: 5000 }; o.gaps.sort((a, b) => a - b); const n = o.gaps.length; o.gaps = [.1, .5, .9, .99].map(u => +(o.gaps[Math.floor(n * u)] || 0).toFixed(1)); delete o.tg; o.jump = +o.jump.toFixed(1); return o; }, { id, isNew: true });
      console.log(id, JSON.stringify(r)); }
    await p.close(); }
  await b.close(); })();
