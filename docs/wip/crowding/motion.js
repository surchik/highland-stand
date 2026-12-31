// motion.js <page>: the drawn places of a crowd on a bent road, sixty frames a second, with the page's own foeRoomTick cut out of
// it (no browser). Counts frames in which a walking foe is drawn going backwards, the greatest step in one frame beyond his own
// walk, and how far from the road's middle line he ever stands.
const fs = require("fs"), vm = require("vm"), src = fs.readFileSync(process.argv[2], "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found: " + a); return src.slice(i, j); };
const code = cut("const FOE_ROOM =", "// ---- (polish 360) the men of a kind") + cut("function routeAt(ri, dist)", "function posAt(dist)");
const KIND = { raider: [88, 9], spearman: [55, 11], shield: [44, 12], cavalry: [105, 12], ram: [27, 17], boss: [32, 21] };
for (const [unit, mult] of [[1, 1], [1.42, 1], [1.42, 2], [1.78, 2]]) {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pts = [[0, 0], [500, 0], [500, 220], [150, 220], [150, 420], [900, 420]], segLens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  const G = { ROUTES: [{ pts, segLens, len: segLens.reduce((a, b) => a + b, 0) }], enemies: [], photo: null, paused: false, speedMult: mult, PHONE_UNIT_K: unit, Math, foeHolder: () => null, LEVELS: [{ fort: { x: 900, y: 390 } }], curLevel: 0,
    terrRoadPlan: () => G.plan, plan: { samples: [Array.from({ length: 700 }, (_, i) => ({ d: i * 3, wl: 18 + 4 * Math.sin(i / 9), wr: 18 + 4 * Math.cos(i / 13) }))] }, foeMan: e => e.man };
  G.enemyPos = e => G.routeAt(e.route, e.dist); vm.createContext(G); vm.runInContext(code, G);
  let id = 0; const wave = ["shield", "spearman", "boss", "spearman", "spearman", "ram", "ram", "raider", "raider", "cavalry", "raider", "spearman", "cavalry", "shield"];
  let back = 0, frames = 0, jump = 0, off = 0, slide = 0, next = 0, worst = "";
  for (let f = 0; f < 60 * 40; f++) {
    if (f >= next && id < 70) { const t = wave[id % wave.length], K = KIND[t]; G.enemies.push({ id, type: t, speed: K[0] * (0.97 + rnd() * 0.06), r: K[1], dist: 0, route: 0, man: rnd() < 0.5 ? 1 : 0 }); id++; next = f + 14 + rnd() * 22; }
    for (const e of G.enemies) { e.stunT = Math.max(0, (e.stunT || 0) - mult / 60); if (rnd() < 0.0006) e.stunT = 2; if (!(e.stunT > 0)) e.dist += e.speed * mult / 60; }
    G.enemies = G.enemies.filter(e => e.dist < 2000);
    G.foeRoomTick(f * 1000 / 60 + 1000);
    for (const e of G.enemies) {
      const s = G.foeSeat(e), p = G.enemyPos(e), w = e.speed * mult / 60; off = Math.max(off, Math.abs(e.roomN || 0));
      if (e.was) {
        const dx = s.x - e.was.x, dy = s.y - e.was.y, step = Math.hypot(dx, dy), on = dx * Math.cos(p.ang) + dy * Math.sin(p.ang);
        if (e.stunT > 0 && e.stunWas) slide = Math.max(slide, step);
        else if (!(e.stunT > 0)) { frames++; if (on < -0.05 && e.was.ang === s.ang) { back++; } if (step - w > jump) { jump = step - w; worst = e.type + " at " + e.dist.toFixed(0); } }
      }
      e.was = s; e.stunWas = e.stunT > 0;
    }
  }
  console.log("size", unit, "pace", mult, " frames", frames, " backwards", back, (back / frames * 100).toFixed(2) + "%", " greatest step beyond the walk", jump.toFixed(2), "(" + worst + ")", " a stunned man slides", slide.toFixed(2), " from the middle", off.toFixed(1));
}
