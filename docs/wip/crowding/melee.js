// the commander put between two overlapping foes at every tenth step; counts the frames whose front man lays his red under him
const { chromium } = require("playwright"), path = require("path");
(async () => { const b = await chromium.launch(); for (const f of process.argv.slice(2)) { const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 }), err = []; p.on("pageerror", e => err.push(e.message));
  await p.goto("file://" + path.resolve(f) + "?shot=battle&nohud&open&lv=gyumri&wave=12"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
  const r = await p.evaluate(() => { const t0 = photo.time; photo = null; resetGame(); overlayEl.classList.add("hidden"); lives = 1e9; waveIdx = totalWaves() - 2; startWave(); for (let i = 0; i < 700 && enemies.length < 40; i++) { update(0.05); lives = 1e9; }
    let staged = 0, under = 0, fr = null; const has = typeof foeUnderY === "function";
    for (let i = 0; i < 300; i++) { update(1 / 30); lives = 1e9; for (const e of enemies) e.hp = Math.max(e.hp, e.maxHp * 0.6); hero.alive = true;
      if (i % 10) continue; const S = enemies.map(e => ({ e, q: foeSeat(e) })).filter(o => !foeUnseen(o.e) && !unitAirborne(o.e, o.q)); let pr = null;
      for (const a of S) for (const c of S) if (!pr && a.q.y - c.q.y > 20 && a.q.y - c.q.y < 44 && Math.abs(a.q.x - c.q.x) < 12 && proj(a.q.x, a.q.y).y > 250) pr = [a, c];
      if (!pr) continue; hero.x = pr[0].q.x + 6; hero.y = (pr[0].q.y + pr[1].q.y) / 2; draw(t0 + i / 30); staged++; if (has && foeUnderY(pr[0].e, pr[0].q) < hero.y) under++;
      const h = proj(hero.x, hero.y); fr = [h.x, h.y]; if (staged === 6) break; }
    const m = ctx.getTransform(), r = canvas.getBoundingClientRect(), z = r.width / canvas.width; return { staged, under, at: fr && [r.left + (m.a * fr[0] + m.e) * z, r.top + (m.d * fr[1] + m.f) * z] }; }).catch(e => ({ e: e.message }));
  console.log(path.basename(f), JSON.stringify(r), err.slice(0, 3)); if (r.at) { const x = Math.max(0, Math.min(1400, r.at[0] - 100)), y = Math.max(0, Math.min(700, r.at[1] - 130)); await p.screenshot({ path: f.replace(".html", "-melee.png"), clip: { x, y, width: 200, height: 200 } }); } await p.close(); } await b.close(); })();
