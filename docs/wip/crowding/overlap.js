// overlap.js <page>: real waves (no towers, so the column stays whole), sampled every half second: how much of each foe's
// figure do other foes, drawn after him, cover? The same again for foes on road that runs up the screen. ROOM='{"wide":0.9}' overrides FOE_ROOM. Share of all foe moments with over a third and over two thirds covered.
const { chromium } = require("playwright"), path = require("path");
const W = (process.env.ONLY || "erebuni,avarayr,dvin,ani,gyumri,halidzor,van,shushi,stepanakert23").split(",");
(async () => {
  const b = await chromium.launch(), out = {};
  const one = async id => {
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
    await p.goto("file://" + path.resolve(process.argv[2]) + "?shot=battle&nohud&open&lv=" + id + "&wave=5"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
    out[id] = await p.evaluate(room => {
      if (room) Object.assign(FOE_ROOM, room);
      const N = totalWaves(), res = { un: 0, ut: 0, u2: 0, um: 0, n: 0, third: 0, two: 0, big: 0, bigN: 0, pairs: {} }, cv = document.createElement("canvas"); cv.width = canvas.width; cv.height = canvas.height;
      const g = cv.getContext("2d", { willReadFrequently: true });
      for (const w of [Math.ceil(N * 0.3), Math.ceil(N * 0.6), N - 1]) {
        resetGame(); overlayEl.classList.add("hidden"); lives = 1e9; waveIdx = w - 1; hero.x = -500; startWave();
        for (let i = 0; i < 900 && phase === "wave" && !gameOver; i++) {
          for (let k = 0; k < 10; k++) update(0.05); hero.x = -500; lives = 1e9;
          if (typeof foeRoomTick === "function") foeRoomTick(i * 500); const L = []; for (const e of enemies) { const q = typeof foeSeat === "function" ? foeSeat(e) : enemyPos(e); e.flash = 0; e.hitT = 0; drawEnemy(e, q); if (!e.spriteVis || unitAirborne(e, q)) continue; L.push([q.y, e]); }
          L.sort((x, y) => x[0] - y[0]);
          for (let j = 0; j < L.length; j++) {
            const e = L[j][1], s = e.spriteVis, m = ctx.getTransform(), X = f => Math.round(m.a * f.markX + m.e) - f.spriteVis.ox, Y = f => Math.round(m.d * f.seenY + m.f) - f.spriteVis.oy, x0 = X(e), y0 = Y(e);
            const over = L.slice(j + 1).map(q => q[1]).filter(f => X(f) < x0 + s.c.width && X(f) + f.spriteVis.c.width > x0 && Y(f) < y0 + s.c.height && Y(f) + f.spriteVis.c.height > y0);
            const up = !e.off && !e.fly && Math.abs(foeRoadSide(ROUTES[e.route || 0] || ROUTES[0], e.dist).x) > 0.65; if (up) res.un++;
            res.n++; const big = e.type === "boss" || e.type === "ram"; if (big) res.bigN++; if (!over.length) continue;
            const al = () => { const d = g.getImageData(0, 0, s.c.width, s.c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 128) n++; return n; };
            g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, s.c.width, s.c.height); g.drawImage(s.c, 0, 0); const a = al(); g.globalCompositeOperation = "destination-out"; for (const f of over) g.drawImage(f.spriteVis.c, X(f) - x0, Y(f) - y0); const c = 1 - al() / Math.max(1, a);
            if (up) { res.um += c; if (c > 1 / 3) res.ut++; if (c > 2 / 3) res.u2++; }
            if (c > 1 / 3) { res.third++; const key = e.type + " under " + over.map(f => f.type).sort()[0]; res.pairs[key] = (res.pairs[key] || 0) + 1; } if (c > 2 / 3) { res.two++; if (big) res.big++; }
          }
        }
      }
      res.pairs = Object.entries(res.pairs).sort((x, y) => y[1] - x[1]).slice(0, 5); return res;
    }, process.env.ROOM ? JSON.parse(process.env.ROOM) : null);
    await p.close();
  };
  for (let i = 0; i < W.length; i += 4) await Promise.all(W.slice(i, i + 4).map(one));
  let n = 0, t = 0, u = 0; for (const id of W) { const r = out[id]; n += r.n; t += r.third; u += r.two; console.log(id.padEnd(14), "foe moments", r.n, " over 1/3 covered", (r.third / r.n * 100).toFixed(1) + "%", " over 2/3", (r.two / r.n * 100).toFixed(1) + "%", JSON.stringify(r.pairs)); }
  let un = 0, ut = 0, u2 = 0, um = 0; for (const id of W) { const r = out[id]; un += r.un; ut += r.ut; u2 += r.u2; um += r.um; }
  console.log("on upright road", un, " mean cover", (um / un * 100).toFixed(1) + "%", " over 1/3", (ut / un * 100).toFixed(1) + "%", " over 2/3", (u2 / un * 100).toFixed(1) + "%");
  console.log("all", (t / n * 100).toFixed(1) + "%", (u / n * 100).toFixed(1) + "%"); await b.close();
})();
