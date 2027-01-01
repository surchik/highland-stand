// barflick.js <absolute path of a page>: how often a foe's bar changes between its two weights in a fight (turns), and how often within ten frames of the last change (quick)
const { chromium } = require("playwright");
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } }); const err = []; p.on("pageerror", e => err.push(e.message));
  await p.goto("file://" + process.argv[2] + "?shot=battle&nohud&open&lv=van&wave=5"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
  const T = { foes: 0, turns: 0, quick: 0, slimFrames: 0, heldFrames: 0, free: 0, nan: 0 };
  for (const id of "erebuni,dvin,ani,sis,gyumri,van,shushi,stepanakert23".split(",")) { const r = await p.evaluate(id => {
    const i = LEVELS.findIndex(l => l.id === id); curLevel = i; curEra = LEVELS[i].era; curDiff = 1; const o = { foes: 0, turns: 0, quick: 0, slimFrames: 0, heldFrames: 0, free: 0, nan: 0 };
    for (const pad of PADS.map((q, i) => i).filter(i => padTakesRoad(i, kitStatsOf("post", 0, null).range))) { Math.random = mulberry32(pad + 5); resetGame(); overlayEl.classList.add("hidden"); photo = null; gold = 1e9; waveIdx = totalWaves() - 4;
      placeTower("post", pad); if (!towers[0]) continue; startWave(); hero.x = -500; let clock = 1000; const M = new Map();
      for (let k = 0; k < 1800 && !gameOver; k++) { update(1 / 30); hero.x = -500; lives = 1e9; clock += 33; if (!enemies.length && k > 300) break; foeRoomTick(clock); queuePostMen([], clock);
        for (const m of towers[0].men) if (!m.down && m.foes[0] && !m.foes[0].dead) postEnd(m.foes[0], m);
        for (const e of enemies) { const to = foeBarSlim(e), w = M.get(e); if (postHolds(e)) o.heldFrames++; else if (to) o.free++; if (to) o.slimFrames++; if (!Number.isFinite(foeBarH(e))) o.nan++;
          if (!w) { M.set(e, { to, k }); o.foes++; } else if (w.to !== to) { o.turns++; if (k - w.k < 10 && w.k) o.quick++; w.to = to; w.k = k; } } } }
    photo = { time: 5000 }; return o; }, id); for (const k in T) T[k] += r[k]; console.log(id, JSON.stringify(r)); }
  console.log("ALL", JSON.stringify(T), "errors", err.length, err.slice(0, 2)); await b.close(); })();
