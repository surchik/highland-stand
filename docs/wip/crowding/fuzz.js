// fuzz.js <page>: battles of random play on every field, a frame drawn after every step: towers built, raised, mastered, sold, wrecked, mended, the commander sent
// about, the powers used, the clock at several paces, planning in a pause. Any throw is told with the last things done. ONLY=<fields> STEPS=2500 SEED=1
const { chromium } = require("playwright"), path = require("path");
(async () => { const b = await chromium.launch(); let bad = 0;
  const ids = (process.env.ONLY || "erebuni,tushpa,avarayr,dvin,tashir,sevan,ani,mari,sis,gyumri,halidzor,van,musadagh,sardarapat,stepanakert92,shushi,stepanakert23").split(",");
  for (const id of ids) { const p = await b.newPage({ viewport: { width: 1440, height: 810 } });
    await p.goto("file://" + path.resolve(process.argv[2]) + "?shot=battle&nohud&open&lv=" + id + "&wave=5"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
    const r = await p.evaluate(([id, STEPS, SEED]) => { const R = mulberry32(SEED * 7919), pick = a => a[Math.floor(R() * a.length)], bad = {}, did = {}, log = []; let n = 0;
      const keys = typeof SPELLS === "object" ? Object.keys(SPELLS) : [], kinds = Object.keys(TOWER_BOX);
      const act = (k, f) => { log.push(k); if (log.length > 6) log.shift(); did[k.split(" ")[0]] = (did[k.split(" ")[0]] || 0) + 1; f(); };
      for (let game = 0; game < 4; game++) { curLevel = LEVELS.findIndex(l => l.id === id); curEra = LEVELS[curLevel].era; curDiff = 1; Math.random = mulberry32(SEED + game); resetGame(); overlayEl.classList.add("hidden"); waveIdx = Math.floor(totalWaves() * game / 4);
        for (let k = 0; k < STEPS / 4; k++) { try {
            gold = 1e6; lives = 1e9; if (gameOver) break; if (phase !== "wave") act("wave", () => startWave());
            const u = R(), free = PADS.map((q, i) => i).filter(i => !towers.some(t => t.pad === i)), t = towers.length ? pick(towers) : null;
            if (u < 0.09 && free.length) { const kind = pick(kinds); act("build " + kind, () => placeTower(kind, pick(free))); }
            // (a whole drum tower planned in one pause beside a gun that has just fired: the known way to the error of polish 382)
            else if (u < 0.12 && free.length && !towers.some(q => q.type === "drums" && !q.wreck)) act("plan-drums", () => { placeTower("drums", pick(free)); const d = towers[towers.length - 1]; if (d && d.type === "drums") { upgradeTower(d); upgradeTower(d); specializeTower(d, "a"); } });
            else if (u < 0.13) act("sell-drums", () => { for (const d of towers.filter(q => q.type === "drums")) sellTower(d); });
            else if (u < 0.17 && t) act("raise " + t.type, () => upgradeTower(t));
            else if (u < 0.23 && t) act("master " + t.type, () => specializeTower(t, R() < 0.5 ? "a" : "b"));
            else if (u < 0.25 && t) act("sell " + t.type, () => sellTower(t));
            else if (u < 0.275 && t && !t.wreck) act("wreck " + t.type, () => hurtTower(t, 1e6, "raid"));
            else if (u < 0.31) { const w = towers.find(q => q.wreck); if (w) act("rebuild " + w.type, () => rebuildTower(w)); }
            else if (u < 0.33 && t && !t.wreck) act("hurt " + t.type, () => hurtTower(t, (t.maxHp || 10) * 0.4, "raid"));
            else if (u < 0.36 && hero && hero.alive) act("hero", () => { hero.rally = { x: 100 + R() * 1200, y: 250 + R() * 450 }; });
            else if (u < 0.39 && keys.length && enemies.length) { const e = enemyPos(pick(enemies)), s = pick(keys); act("spell " + s, () => castSpell(s, e.x, e.y)); }
            selected = R() < 0.2 ? t : null;
            if (R() > 0.06) for (let j = 0, m = 1 + Math.floor(R() * 3); j < m && !gameOver; j++) update(0.01 + R() * 0.04); else log.push("(paused)");
            n++; draw(1000 + k * 33); } catch (e) { ctx.setTransform(1, 0, 0, 1, 0, 0); const w = String((e.stack || "").split("\n")[1] || "").trim().split(" ").slice(0, 2).join(" "), m = e.message.replace(/-?\d+\.\d+/g, "#") + " | " + w; if (!bad[m]) bad[m] = { times: 0, after: log.slice(), at: e.stack.split("\n").slice(1, 4).map(s => (s.match(/at (\S+).*:(\d+):\d+/) || []).slice(1).join(":")) }; bad[m].times++; } } }
      return { n, bad, did }; }, [id, Number(process.env.STEPS || 2500), Number(process.env.SEED || 1)]);
    const k = Object.keys(r.bad); bad += k.length; console.log(id.padEnd(15), r.n, "frames", k.length ? "THROWS" : "ok", JSON.stringify(r.did)); for (const x of k) console.log("   ", x, r.bad[x].times, "times", JSON.stringify(r.bad[x].at), JSON.stringify(r.bad[x].after)); await p.close(); }
  console.log(bad ? "FAIL " + bad : "PASS"); await b.close(); process.exit(bad ? 1 : 0); })();
