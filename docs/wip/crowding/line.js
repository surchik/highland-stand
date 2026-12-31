// line.js <page>: the garrison's line as it is drawn (postSeat) on every pad that takes a Post, three men and four: how far a man is drawn from the road's middle beside
// his true place, the largest step in one frame when the flag is moved, in a pause too, and pairs who fight back to back. ONLY=<fields>
const { chromium } = require("playwright"), path = require("path");
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } }); const err = []; p.on("pageerror", e => err.push(e.message));
  await p.goto("file://" + path.resolve(process.argv[2]) + "?shot=battle&nohud&open&lv=van&wave=5"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
  const ids = (await p.evaluate(() => LEVELS.map(l => l.id))).filter(id => !process.env.ONLY || process.env.ONLY.split(",").includes(id));
  for (const id of ids) console.log(id.padEnd(15), JSON.stringify(await p.evaluate(id => { const keep = photo, r = { posts: 0, off: 0, offTrue: 0, jump: 0, jumpTrue: 0, pause: 0, pairs: 0, backs: 0, close: 0, closeTrue: 0 }; let clock = 1000, paint = false;
    const i = LEVELS.findIndex(l => l.id === id), mid = (x, y, k) => { let m = 1e9; const R = ROUTES[k]; for (let d = 0; d <= R.len; d += 3) { const q = routeAt(k, d); m = Math.min(m, Math.hypot(q.x - x, q.y - y)); } return m; };
    try { photo = null; for (let pad = 0; pad < PADS.length; pad++) for (const spec of [null, "a"]) { curLevel = i; curEra = LEVELS[i].era; curDiff = 1; Math.random = mulberry32(5); resetGame(); overlayEl.classList.add("hidden"); gold = 1e9; lives = 1e9; waveIdx = 5; hero.x = -500; paused = false;
      if (!padTakesRoad(pad, kitStatsOf("post", 0, null).range)) continue; placeTower("post", pad); const T = towers[0]; if (!T) continue; upgradeTower(T); upgradeTower(T); if (spec) specializeTower(T, spec); selected = null; r.posts++;
      const frame = move => { if (move) { update(0.016); hero.x = -500; lives = 1e9; } clock += 16; if (paint) draw(clock); else postStepTick(clock); }; startWave(); for (let k = 0; k < 260; k++) frame(true);
      const at = () => T.men.map(m => { const q = postSeat(m); return [q.x, q.y, m.x, m.y, m.down]; });
      let A = at(); for (const q of A) if (!q[4]) { r.off = Math.max(r.off, mid(q[0], q[1], T.rally.route)); r.offTrue = Math.max(r.offTrue, mid(q[2], q[3], T.rally.route)); }
      for (let u = 0; u < A.length; u++) for (let v = 0; v < u; v++) { r.n = (r.n || 0) + 1; if (Math.hypot(A[u][0] - A[v][0], A[u][1] - A[v][1]) < 13) r.close++; if (Math.hypot(A[u][2] - A[v][2], A[u][3] - A[v][3]) < 13) r.closeTrue++; }
      for (let k = 0; k < 2200; k++) { paint = k > 300 && k % 20 === 19; frame(true); if (!paint) continue; for (const m of T.men) if (!m.down && m.foes[0] && !m.foes[0].dead) { r.pairs++; const f = m.foes[0], fx = foeSeat(f).x, mx = postSeat(m).x; if (Math.abs(fx - mx) > 4 && f.faceVis && f.faceVis !== (mx > fx ? 1 : -1)) r.backs++; } }
      paint = false; const road = postRoadIn(T.x, T.y, postReach(T)), S = road[Math.floor(road.length * 0.1)], E = road[Math.floor(road.length * 0.9)];
      for (const to of [S, E]) { A = at(); paused = true; T.rally = { x: to.x, y: to.y, route: to.route, dist: to.dist }; frame(false); let B = at(); B.forEach((q, j) => { if (!q[4]) r.pause = Math.max(r.pause, Math.hypot(q[0] - A[j][0], q[1] - A[j][1])); }); paused = false;
        for (let k = 0; k < 120; k++) { A = at(); frame(true); B = at(); B.forEach((q, j) => { if (q[4] || A[j][4]) return; r.jump = Math.max(r.jump, Math.hypot(q[0] - A[j][0], q[1] - A[j][1])); r.jumpTrue = Math.max(r.jumpTrue, Math.hypot(q[2] - A[j][2], q[3] - A[j][3])); }); } } }
    } finally { photo = keep; paused = false; }
    for (const k in r) r[k] = +r[k].toFixed(1); return r; }, id))); console.log("errors", err.length, err.slice(0, 2)); await b.close(); })();
