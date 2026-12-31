// pics-at.js: AT=0.58 NAME=dusk, one share of the battle in place of day and late (0.58 is the height of dusk). After
// pics.js <page> <out dir>: the most crowded moments of real waves, the same moments whatever the page draws (they are chosen by
// the battle's own places, enemyPos). For each field a day wave and a late one: <field>-<day|late>-full 1405x797 and -close, the
// thickest knot of foes at 2.2 times. The staged picture's towers are set back in before the picture, so nobody is shot thin.
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const AT = Number(process.env.AT || 0.58), NAME = process.env.NAME || "dusk", truth = {}, W = (process.env.ONLY || "erebuni,avarayr,dvin,ani,gyumri,halidzor,van,shushi,stepanakert23,tushpa").split(",");
(async () => {
  const file = path.resolve(process.argv[2]), out = process.argv[3], b = await chromium.launch(); fs.mkdirSync(out, { recursive: true });
  const clip = { x: 92, y: 0, width: 1405, height: 797 };
  const stage = f => {
    Math.random = mulberry32(77);
    const T = towers.slice(), N = totalWaves(), w = f.late ? N - 1 : Math.max(3, Math.round(N * f.at));
    resetGame(); overlayEl.classList.add("hidden"); lives = 1e9; waveIdx = w - 1; hero.x = -500; startWave();
    const near = () => { let n = 0; const A = enemies.filter(e => !e.fly && !e.off && e.dist > 120).map(e => [e, enemyPos(e)]).filter(q => q[1].x > 90 && q[1].x < 1200);
      for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) if (Math.hypot(A[i][1].x - A[j][1].x, (A[i][1].y - A[j][1].y) * 0.8) < (A[i][0].r + A[j][0].r) * 0.9) n += 1 + (A[i][0].type === "boss" || A[j][0].type === "boss" ? 1 : 0); return n; };
    const run = stop => { let best = [-1, 0]; for (let i = 0; i < 2400 && phase === "wave" && !gameOver; i++) { update(0.05); hero.x = -500; lives = 1e9; if (stop === i) return null; const n = near(); if (n > best[0]) best = [n, i]; } return best; };
    const best = run(-1);
    Math.random = mulberry32(77); resetGame(); overlayEl.classList.add("hidden"); lives = 1e9; waveIdx = w - 1; hero.x = -500; startWave(); run(best[1]);
    towers = T; let k = 0; for (const e of enemies) { e.hp = e.maxHp * [1, 0.8, 0.45, 1, 0.65][k++ % 5]; e.flash = e.hitT = 0; }
    particles.length = 0; projectiles.length = 0;
    const A = enemies.filter(e => !e.fly && !e.off).map(e => { const q = enemyPos(e), s = proj(q.x, q.y); return [s.x, s.y]; });
    const c = A.map(a => [A.filter(q => Math.abs(q[0] - a[0]) < 90 && Math.abs(q[1] - a[1]) < 60).length, a]).sort((x, y) => y[0] - x[0])[0];
    draw(photo.time);
    const m = ctx.getTransform(), r = ctx.canvas.getBoundingClientRect(), d = ctx.canvas.width / r.width;
    const seen = enemies.filter(e => e.markW > 0).map(e => [(m.a * e.markX + m.e) / d + r.left, (m.d * (e.seenY - e.seenH / 2) + m.f) / d + r.top, e.type]).filter(q => q[0] > 100 && q[0] < 1489 && q[1] > 5 && q[1] < 790).map(q => [Math.round(q[0] - 92), Math.round(q[1]), q[2]]);
    return { p: +dayFactor().toFixed(2), dusk: +timeOfDay().dusk.toFixed(2), dark: +timeOfDay().dark.toFixed(2), seen, wave: w, tick: best[1], pairs: best[0], foes: enemies.length, x: Math.round(c[1][0]), y: Math.round(c[1][1]) };
  };
  const one = async ([id, late]) => {
    const go = async z => { const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
      const w = await (async () => { await p.goto("file://" + file + "?shot=battle&nohud&open&lv=" + id + "&wave=" + 11 + z); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 }); return p.evaluate(stage, { late: 0, at: AT }); })(); await p.waitForTimeout(400); return [p, w]; };
    const n = out + "/" + id + "-" + NAME;
    let [p, w] = await go(""); await p.screenshot({ path: n + "-full.png", clip }); await p.close();
    [p, w] = await go("&zoom=2.2&cx=" + w.x + "&cy=" + (w.y - 18)); await p.screenshot({ path: n + "-close.png", clip }); await p.close();
    truth[id + "-" + NAME] = w.seen; console.log(id, late ? "late" : "day", JSON.stringify({ ...w, seen: w.seen.length }));
  };
  const L = W.flatMap(id => [[id, 0]]); for (let i = 0; i < L.length; i += 4) await Promise.all(L.slice(i, i + 4).map(one));
  fs.writeFileSync(out + "/truth.json", JSON.stringify(truth)); await b.close();
})();
