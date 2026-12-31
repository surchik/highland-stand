// bars.js <page>: real waves (no towers, every foe a little hurt), a frame drawn every second: how much of each bar lies on the head of
// another foe (the top 40 % of his figure), how much on any other foe, and how many heads a bar lies on by more than a fifth of itself
// LEAN='{"k":1.4}' overrides FOE_LEAN
const { chromium } = require("playwright"), path = require("path");
const W = (process.env.ONLY || "erebuni,avarayr,dvin,ani,gyumri,halidzor,van,shushi,tushpa").split(",");
(async () => {
  const b = await chromium.launch(), out = {};
  const one = async id => {
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
    await p.goto("file://" + path.resolve(process.argv[2]) + "?shot=battle&nohud&open&lv=" + id + "&wave=5"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
    out[id] = await p.evaluate(lean => {
      if (lean && typeof FOE_LEAN !== "undefined") Object.assign(FOE_LEAN, lean);
      const N = totalWaves(), r = { n: 0, head: 0, body: 0, hit: 0, own: 0, up: 0, upHead: 0 }, t = photo.time;
      for (const w of [Math.ceil(N * 0.6), N - 1]) {
        resetGame(); overlayEl.classList.add("hidden"); lives = 1e9; waveIdx = w - 1; hero.x = -500; startWave();
        for (let i = 0; i < 70 && phase === "wave" && !gameOver; i++) {
          for (let k = 0; k < 20; k++) update(0.05); hero.x = -500; lives = 1e9; for (const e of enemies) if (e.hp >= e.maxHp * 0.99) e.hp = e.maxHp * 0.7;
          draw(t);
          const L = enemies.filter(e => e.markW > 0 && e.seenH > 0 && !e.dead);
          for (const e of L) {
            if (e.type === "boss") continue;
            const bw = e.markW, bx = e.markX - bw / 2 + (e.markSlide || 0) + (e.markLean || 0), h = foeBarH(e), by = e.markY - 6.2 - (h - 4.2) - (e.markLift || 0);
            let head = 0, body = 0;
            for (const o of L) if (o !== e) {
              const ox = Math.max(0, Math.min(bx + bw, o.markX + o.seenHalf) - Math.max(bx, o.markX - o.seenHalf)) / bw; if (!ox) continue;
              const top = o.seenY - o.seenH, cut = o.seenY - o.seenH * 0.6, v = (a, c) => Math.max(0, Math.min(by + h, c) - Math.max(by, a)) / h;
              head += ox * v(top, cut); body += ox * v(top, o.seenY);
            }
            r.n++; r.head += Math.min(1, head); r.body += Math.min(1, body); if (head > 0.2) r.hit++;
            if (!e.off && !e.fly && Math.abs(foeRoadSide(ROUTES[e.route || 0] || ROUTES[0], e.dist).x) > 0.65) { r.up++; r.upHead += Math.min(1, head); }
          }
        }
      }
      return r;
    }, process.env.LEAN ? JSON.parse(process.env.LEAN) : null);
    await p.close();
  };
  for (let i = 0; i < W.length; i += 3) await Promise.all(W.slice(i, i + 3).map(one));
  const S = { n: 0, head: 0, body: 0, hit: 0, up: 0, upHead: 0 }, pc = (a, n) => (a / n * 100).toFixed(1) + "%";
  for (const id of W) { const r = out[id]; for (const k in S) S[k] += r[k]; if (!process.env.SUM) console.log(id.padEnd(14), "bars", r.n, " of a bar on another's head", pc(r.head, r.n), " on another foe", pc(r.body, r.n), " bars over a head", pc(r.hit, r.n)); }
  console.log("all".padEnd(14), "bars", S.n, " of a bar on another's head", pc(S.head, S.n), " on another foe", pc(S.body, S.n), " bars over a head", pc(S.hit, S.n), " upright road: on a head", pc(S.upHead, S.up)); await b.close();
})();
