// node plots-find.js <page>: free ground for the plots that lie on the road
const { chromium } = require("playwright");
const MOVE = { erebuni: [0, 1, 2, 4], avarayr: [3], tashir: [0, 1], sevan: [0, 2, 3] };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  await p.goto("file://" + process.argv[2] + "?shot=battle&nohud&lv=sis&wave=3"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 120000 });
  const out = await p.evaluate(MOVE => Object.keys(MOVE).map(id => {
    const i = LEVELS.findIndex(L => L.id === id), L = LEVELS[i]; loadLevel(i);
    const segD = (x, y, a, q) => { const dx = q[0] - a[0], dy = q[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); };
    const roads = L.paths || [L.path], dist = (x, y) => Math.min(...roads.flatMap(r => r.slice(1).map((q, k) => segD(x, y, r[k], q))));
    const pts = []; roads.forEach((r, ri) => { for (let d = 0; d < ROUTES[ri].len; d += 8) pts.push(routeAt(ri, d)); });
    const seen = pts.filter(q => q.x > 0 && q.x < 1280), cover = (x, y) => seen.filter(q => inGroundRange(x, y, q.x, q.y, 152)).length;
    const boxes = terrStandingBoxes(), blocks = terrScene.blocks || [];
    const all = L.plots.map(q => q.slice()), moved = MOVE[id], rows = [];
    const near = (x, y, k) => Math.min(...L.pads.map(q => Math.hypot(q[0] - x, q[1] - y)), ...all.filter((q, j) => j !== k).map(q => Math.hypot(q[0] - x, q[1] - y)));
    for (const k of moved) { const [ox, oy] = L.plots[k], c0 = cover(ox, oy), best = [];
      for (let x = Math.max(60, ox - 200); x <= Math.min(1300, ox + 200); x += 10) for (let y = Math.max(110, oy - 170); y <= Math.min(700, oy + 170); y += 10) {
        const d = dist(x, y); if (d < 60) continue; const n = near(x, y, k); if (n < 84) continue;
        if (LAKE && lakeAt(x, y, 46)) continue; if (Math.hypot(x - L.fort.x, y - L.fort.y) < 130) continue;
        const q = proj(x, y), hit = boxes.filter(B => q.x + 40 * q.s > B[0] && q.x - 40 * q.s < B[2] && q.y + 18 * q.s > B[3] - 12 && q.y - 16 * q.s < B[3]).length, hard = L.rocks.some(R => Math.hypot(R[0] - x, R[1] - y) < 50 + R[2]) || L.vishaps.some(R => Math.hypot(R[0] - x, R[1] - y) < 55) || blocks.some(B => x > B.x - 40 && x < B.x + B.w + 40 && y > B.y - 25 && y < B.y + B.h + 25);
        if (hard) continue; const c = cover(x, y); best.push({ x, y, d: Math.round(d), n: Math.round(n), c, hit, cost: Math.hypot(x - ox, y - oy) + Math.abs(c - c0) * 3 + hit * 30 + Math.max(0, 100 - n) * 3 }); }
      best.sort((a, e) => a.cost - e.cost); rows.push({ k, from: [ox, oy], d0: Math.round(dist(ox, oy)), n0: Math.round(near(ox, oy, k)), c0, best: best.slice(0, 5) }); if (best[0]) all[k] = [best[0].x, best[0].y]; }
    return { id, rows, minNow: Math.round(Math.min(...L.plots.map((q, k) => near(q[0], q[1], k)))) };
  }), MOVE);
  for (const l of out) { console.log("==", l.id); for (const r of l.rows) console.log(" ", r.from.join(), "road", r.d0, "neighbour", r.n0, "reach", r.c0, "->", r.best.map(b => `${b.x},${b.y} road ${b.d} nb ${b.n} reach ${b.c} props ${b.hit}`).join(" | ") || "NOTHING"); }
  await b.close();
})();
