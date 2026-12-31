// night92.js <old> <new>: every sprite Stepanakert 1992 bakes in waves 11 to the last, hashed by key, old against new, split by light
const { chromium } = require("playwright"), path = require("path");
(async () => { const b = await chromium.launch(), R = [];
  for (const f of process.argv.slice(2, 4)) { const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
    await p.goto("file://" + path.resolve(f) + "?shot=battle&nohud&open&lv=stepanakert92&wave=5"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
    R.push(await p.evaluate(() => { const real = unitSprite, out = {}, seen = new Set(), i = LEVELS.findIndex(l => l.id === "stepanakert92");
      window.unitSprite = function (key, ...a) { const s = real(key, ...a), id = key + "|" + unitLightBucket(timeOfDay()); if (!seen.has(id)) { seen.add(id);
        const d = s.c.getContext("2d").getImageData(0, 0, s.c.width, s.c.height).data; let h = 7; for (let j = 0; j < d.length; j++) h = Math.imul(h, 31) + d[j] | 0; out[id] = [h, s.c.width, s.c.height, s.ox]; } return s; };
      curLevel = i; curEra = LEVELS[i].era; curDiff = 1; Math.random = mulberry32(5); const N = totalWaves();
      for (let w = 1; w <= N; w++) { resetGame(); overlayEl.classList.add("hidden"); lives = 1e9; waveIdx = w - 1; hero.x = -500; startWave();
        for (let k = 0; k < 260 && phase === "wave" && !gameOver; k++) { for (let j = 0; j < 4; j++) update(0.05); hero.x = -500; lives = 1e9; if (k % 2 === 0) draw(k * 100); } }
      return out; })); await p.close(); }
  const [A, B] = R, T = {}; for (const k in A) { const n = (/\|night$|\|night\b/.test(k) ? "night " : "other ") + k.split("|")[0].replace(/#.*/, ""); const t = T[n] || (T[n] = { same: 0, sameSizeDiff: 0, wider: 0, missing: 0 });
    if (!B[k]) t.missing++; else if (B[k][1] !== A[k][1]) t.wider++; else if (B[k][0] !== A[k][0]) t.sameSizeDiff++; else t.same++; }
  for (const n of Object.keys(T).sort()) console.log(n.padEnd(36), JSON.stringify(T[n])); await b.close(); })();
