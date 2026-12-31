// hidden.js <page> [out.json]: a man on foot is walked down every road of every field, with a full tower on every pad and plot
// in use of the staged battle; how much of his figure do the towers and the citadel before him cover? Share of the road on
// which half, and four fifths of him, cannot be seen, and which tower hides him longest.
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const W = ["erebuni","tushpa","avarayr","dvin","tashir","sevan","ani","mari","sis","gyumri","halidzor","van","musadagh","sardarapat","stepanakert92","shushi","stepanakert23"];
(async () => {
  const b = await chromium.launch(), out = {};
  const one = async id => {
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
    await p.goto("file://" + path.resolve(process.argv[2]) + "?shot=battle&nohud&open&lv=" + id + "&wave=5"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
    out[id] = await p.evaluate(() => {
      const W = canvas.width, H = canvas.height, t0 = PHOTO_TIME, K = canvas.width / 1600;
      // the staged towers, and one on every pad that is still open
      const kinds = [...new Set(towers.map(t => t.type))], full = towers.slice();
      PADS.forEach((q, i) => { if (!towerAt(i)) full.push(Object.assign({}, towers[i % towers.length], { pad: i, x: q[0], y: q[1], level: 2, wreck: false })); });
      draw(t0); const M = new DOMMatrix([DPR * scale, 0, 0, DPR * scale, DPR * offX, DPR * offY]);
      const alone = fn => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H); ctx.setTransform(M); fn(); ctx.restore(); const d = ctx.getImageData(0, 0, W, H).data, a = new Uint8Array(W * H); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] > 200 ? 1 : 0; return a; };
      const cover = full.map(t => ({ y: t.y, n: t.type + "@" + Math.round(t.x) + "," + Math.round(t.y), a: alone(() => drawTower(t, t0)) })); cover.push({ y: FORT.y + 38, n: "citadel", a: alone(() => drawFort(t0)) });
      const e = enemies.find(x => x.type === "spearman" || x.type === "shield" || x.type === "raider"); e.off = null; e.pin = null; e.fly = null; e.stunT = 0; e.hitT = 0; e.flash = 0;
      const R = [], by = {};
      ROUTES.forEach((r, ri) => { for (let s = 40; s < r.len - 30; s += 9) {
        e.route = ri; e.dist = s; const q = enemyPos(e); e.spriteVis = null; e.poseVis = null; drawEnemy(e, q);
        const sp = e.spriteVis, x0 = Math.round(M.a * e.markX + M.e) - sp.ox, y0 = Math.round(M.d * e.seenY + M.f) - sp.oy, w = sp.c.width, h = sp.c.height;
        const a = sp.c.getContext("2d").getImageData(0, 0, w, h).data; let n = 0, hid = 0; const mine = {};
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (a[(y * w + x) * 4 + 3] < 200) continue; const X = x0 + x, Y = y0 + y; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; n++; for (const c of cover) if (c.y > q.y && c.a[Y * W + X]) { hid++; mine[c.n] = (mine[c.n] || 0) + 1; break; } }
        const f = n ? hid / n : 0; R.push(f); if (f > 0.5) for (const k in mine) by[k] = (by[k] || 0) + 1;
      } });
      return { n: R.length, half: R.filter(f => f > 0.5).length / R.length, most: R.filter(f => f > 0.8).length / R.length, by: Object.entries(by).sort((p, q) => q[1] - p[1]).slice(0, 4) };
    });
    await p.close();
  };
  for (let i = 0; i < W.length; i += 4) await Promise.all(W.slice(i, i + 4).map(one));
  for (const id of W) console.log(id.padEnd(15), "steps", out[id].n, " half hidden", (out[id].half * 100).toFixed(1) + "%", " four fifths", (out[id].most * 100).toFixed(1) + "%", JSON.stringify(out[id].by));
  const m = k => (W.reduce((s, i) => s + out[i][k], 0) / W.length * 100).toFixed(1); console.log("mean", m("half"), m("most")); if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(out)); await b.close();
})();
