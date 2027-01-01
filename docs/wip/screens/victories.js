// ani.js <page>...: the lowest way on of every victory page on phones held sideways (OUT = a path for pictures, IDS to choose fields)
const R = require("../../../tools/regress/lib"), { devices } = require("playwright"), path = require("path");
const I = { l: 59, r: 59, b: 21 }, S = [["i15c",852,343,I],["ses",667,320],["i15s",734,343],["seh",667,375],["i15h",852,393,I],["maxc",932,380,I],["maxh",932,430,I]];
(async () => { const b = await R.launch(); for (const f of process.argv.slice(2)) for (const [k, w, h, ins] of S) {
  const g = await R.openGame(b, path.resolve(f), { w, h, touch: true, dpr: 2, name: k, ua: devices["iPhone 15"].userAgent, standalone: !!ins, insets: ins, init: [] }), r = []; let n = 0;
  for (const id of process.env.IDS ? process.env.IDS.split(",") : await g.ev(() => LEVELS.map(l => l.id))) {
    await g.ev(id => { testUnlockAll = true; const lv = levelIndexOf(id); localStorage.setItem("hs_unlocked_seen", JSON.stringify(LEVELS.slice(0, lv + 1).map(L => L.id))); if (lv > 0) localStorage.setItem(bestKey(lv - 1, LEVELS[lv - 1].era), "21"); photoStageBattle(lv, 20, {}); enemies = []; projectiles = []; lives = 17; victory(); endCelebration(); }, id);
    await g.frames(3); await g.page.waitForFunction(() => !overlayEl.classList.contains("settling"), null, { timeout: 8000 }).catch(() => {});
    await g.ev(() => { const b = document.getElementById("ecBtn"); if (b && b.offsetParent) b.click(); }); await g.frames(5);
    const v = await g.ev(() => { const bs = [...document.querySelectorAll("#overlay .bigRow .big")].filter(b => b.offsetParent); return { vic: overlayEl.classList.contains("victory"), low: Math.round(Math.max(0, ...bs.map(b => b.getBoundingClientRect().bottom))), safe: innerHeight }; });
    n++; const lim = h - (ins ? ins.b : 0); if (!v.vic) r.push(id + " NO VICTORY PAGE"); else if (v.low > lim) r.push(id + " " + v.low + " > " + lim);
    if (process.env.OUT && k === "i15c") await g.page.screenshot({ path: process.env.OUT + "-" + id + ".png" }); }
  console.log(path.basename(f), k, n + " pages | too low: " + (r.join(", ") || "none")); await g.close(); } await b.close(); })().catch(e => { console.log("ERR", e.message); process.exit(1); });
