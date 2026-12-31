// blink.js <page> ...: one foe at a time walks the last 260 units of each road of each field at his own speed, sixty pictures a second, with
// a leak's shake now and then. Counts how often his bar goes or comes. Once out of sight (1) is right; more is blinking. The clock is the test's own
const { chromium } = require("playwright"), path = require("path");
const F = (process.env.ONLY || "").split(",").filter(Boolean);
(async () => { const b = await chromium.launch();
  for (const f of process.argv.slice(2)) { const t = { walks: 0, blink: 0, worst: [], hidden: 0 }, err = [];
    const p0 = await b.newPage(); await p0.goto("file://" + path.resolve(f) + "?shot=battle&nohud&open&lv=van&wave=5"); await p0.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
    const ids = F.length ? F : await p0.evaluate(() => LEVELS.map(L => L.id)); await p0.close();
    const one = async id => { const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on("pageerror", e => err.push(id + ": " + e.message));
      await p.goto("file://" + path.resolve(f) + "?shot=battle&nohud&open&lv=" + id + "&wave=5"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
      const r = await p.evaluate(() => { const out = []; const time0 = photo.time; photo = null; let clock = performance.now(); performance.now = () => clock; matchMedia = (o => q => /reduced-motion/.test(q) ? { matches: false } : o.call(window, q))(matchMedia);
        resetGame(); overlayEl.classList.add("hidden"); waveIdx = 5; phase = "wave";
        for (let k = 0; k < ROUTES.length; k++) for (const type of ["raider", "spearman", "shield", "cavalry", "ram"]) {
          lives = 1e9; enemies.length = 0; hero.x = -500; hero.alive = false; try { spawnEnemy(type, {}); } catch (e) { out.push([k, type, "no spawn " + e.message]); continue; }
          const e = enemies[0]; if (!e) continue; e.route = k; e.hp = e.maxHp * 0.6; const len = ROUTES[k].len; e.dist = len - 260; let was = null, n = 0, off = 0, frames = 0; const step = Math.max(20, e.speed) / 60;
          for (; e.dist < len - 1; e.dist += step) { clock += 1000 / 60; frames++; if (frames % 70 === 0) shakeFort = 1; else shakeFort = Math.max(0, shakeFort - 2 / 60); e.hid = false; draw(time0 + frames / 60); const on = e.markW > 0; if (!on) off++; if (was !== null && on !== was) n++; was = on; }
          out.push([k, type, n, off, frames]); }
        return out; });
      for (const q of r) { if (typeof q[2] !== "number") { err.push(id + " " + q.join(" ")); continue; } t.walks++; if (q[3]) t.hidden++; if (q[2] > 1) { t.blink++; t.worst.push(id + " road " + q[0] + " " + q[1] + ": " + q[2]); } } await p.close(); };
    for (let i = 0; i < ids.length; i += 3) await Promise.all(ids.slice(i, i + 3).map(one));
    console.log(path.basename(f), JSON.stringify({ walks: t.walks, hiddenAtSomeTime: t.hidden, blinking: t.blink }), t.worst.join("; "), [...new Set(err)].slice(0, 5)); }
  await b.close(); })();
