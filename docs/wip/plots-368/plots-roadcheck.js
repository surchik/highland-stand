// node plots-roadcheck.js <page>: every building plot of every field: gap to the road's bed on the ground, share of its patch on the bed, share off the screen
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  await p.goto("file://" + process.argv[2] + "?shot=battle&nohud&lv=sis&wave=3"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 120000 });
  const out = await p.evaluate(() => LEVELS.map((L, i) => { loadLevel(i); const plan = terrPatchPlan, rows = []; for (const [site, lot] of plan.lots) { const q = lot.p; let on = 0, n = 0; for (let a = 0; a < 48; a++) for (let d = 0.1; d <= 1; d += 0.15) { n += d; const x = q.x + Math.cos(a / 48 * 6.283) * lot.rx * d, y = q.y + Math.sin(a / 48 * 6.283) * lot.ry * d; if (plan.roadGap(x, y) === 0) on += d; }
      const s = site.split(",").map(Number); let gap = 1e9; for (const R of terrRoadPlan().samples) for (const k of R) gap = Math.min(gap, Math.hypot(k.x - s[0], k.y - s[1]) - k.r);
      rows.push({ site, at: [Math.round(q.x), Math.round(q.y)], gap: Math.round(gap), on: Math.round(on / n * 100), lum: Math.round(terrLum(lot.tone)), night: lot.night.map(Math.round).join() }); } return { id: levelId(i), rows }; }));
  for (const l of out) console.log(l.id.padEnd(14), l.rows.map(r => `${r.site}@${r.at}: gap ${r.gap}, ${r.on}% on road`).join(" | "));
  await b.close();
})();
