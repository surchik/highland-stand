// cost.js <page> ...: the time of foeRoomTick, of drawFoeMarks and of a whole frame with a full road (Gyumri, the last wave but one)
const { chromium } = require("playwright"), path = require("path");
(async () => { const b = await chromium.launch();
  for (let round = 0; round < 2; round++) for (const f of process.argv.slice(2)) { const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
    await p.goto("file://" + path.resolve(f) + "?shot=battle&nohud&open&lv=gyumri&wave=12"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
    console.log(path.basename(f), await p.evaluate(() => { resetGame(); overlayEl.classList.add("hidden"); lives = 1e9; waveIdx = totalWaves() - 2; hero.x = -500; startWave(); for (let i = 0; i < 1000 && enemies.length < 55; i++) { update(0.05); hero.x = -500; lives = 1e9; }
      let k = 0; for (const e of enemies) e.hp = e.maxHp * [1, 0.8, 0.45, 1, 0.65][k++ % 5];
      const med = (n, fn) => { const T = []; for (let i = 0; i < n; i++) { const t = performance.now(); fn(i); ctx.getImageData(0, 0, 1, 1); T.push(performance.now() - t); } T.sort((a, b) => a - b); return +T[n >> 1].toFixed(2); };
      med(10, () => draw(photo.time)); let tick = null; if (typeof foeRoomTick === "function") { const t = performance.now(); for (let i = 0; i < 2000; i++) foeRoomTick(i * 16); tick = +((performance.now() - t) / 2000).toFixed(4); }
      return JSON.stringify({ foes: enemies.length, tickMs: tick, frameMs: med(60, () => draw(photo.time)) }); })); await p.close(); }
  await b.close(); })();
