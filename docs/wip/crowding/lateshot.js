// lateshot.js <page>: a tower fires, and then its rate changes under it: a drum tower is built, it is raised a rank, it takes its mastery. Its cooldown is
// still the old, longer one, so "how long since the shot" comes out below nought. Every tower of every field, every earlier rank's cooldown under every later
// rank and mastery, with and without the drums: does a frame throw? (A throw in a frame ends the battle with the crash card.) ONLY=<fields>
const { chromium } = require("playwright"), path = require("path");
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } }); let bad = 0, all = 0; const tally = [];
  await p.goto("file://" + path.resolve(process.argv[2]) + "?shot=battle&nohud&open&lv=van&wave=5"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
  const ids = await p.evaluate(() => LEVELS.map(l => l.id));
  for (const id of ids) { if (process.env.ONLY && !process.env.ONLY.split(",").includes(id)) continue;
    const r = await p.evaluate(id => { const out = {}; let n = 0; const i = LEVELS.findIndex(l => l.id === id); curLevel = i; curEra = LEVELS[i].era; curDiff = 1; Math.random = mulberry32(5); resetGame(); overlayEl.classList.add("hidden"); draw(500);
      const H = [[0, null], [1, null], [2, null], [2, "a"]].map(([level, spec]) => getStats({ type: "drums", level, spec }).haste || 0), haste = H[3];
      // the ways the drums' aura can change under a gun in one step of play: [before, after, how]
      const ways = [[0, 0, "no drums"], [0, H[0], "drums built"], [H[0], H[1], "drums raised to 2"], [H[1], H[2], "drums raised to 3"], [H[2], H[3], "drums mastered"], [0, H[2], "drums of rank 3 rebuilt, or planned in one pause"], [0, H[3], "mastered drums rebuilt, or planned in one pause"]];
      const ranks = [[0, null], [1, null], [2, null], [2, "a"], [2, "b"]];
      for (const type of Object.keys(TOWER_BOX)) for (let now = 0; now < 5; now++) for (let was = 0; was <= Math.min(now, 2) || was === now && was < 5; was++) for (const [h0, h, how] of ways) for (const aim of [-0.5, 2.6]) {
        const t = { type, pad: 1, level: ranks[now][0], spec: ranks[now][1], x: PADS[1][0], y: PADS[1][1], cd: 0, aim, flame: 1, beat: 0, novaT: 0, novaFx: 0, buffHaste: 0, buffMight: 0, prio: "first", kills: 0, dmgDone: 0, placedAt: 0, placedClear: 0 };
        towerInitHp(t); postInit(t); mineInit(t); spotInit(t); const old = getStats({ type, level: ranks[was][0], spec: ranks[was][1] }).rate; if (!(old > 0)) continue;
        t.buffHaste = h;
        for (const cd of [old / (1 + h0), old / (1 + h0) * 0.96]) { t.cd = cd; n++; ctx.save(); try { drawTower(t, 1000); } catch (e) { const k = type + " fired at rank " + (was + 1) + ", now " + (now + 1) + ": " + how; out[k] = String(e.message).slice(-46); } ctx.restore(); } }
      return { n, out, haste }; }, id);
    all += r.n; const k = Object.keys(r.out); bad += k.length; console.log(id.padEnd(15), r.n, "frames, haste", r.haste, k.length ? "THROWS " + k.length : "ok"); k.forEach(x => tally.push(x)); k.slice(0, 5).forEach(x => console.log("   ", x, "|", r.out[x])); }
  const by = {}; for (const k of tally) { const w = k.split(": ")[1], g = k.split(" ")[0]; const same = /rank (\d), now \1/.test(k) ? "same rank" : "gun raised too"; const m = w + " (" + same + ")"; by[m] = (by[m] || 0) + 1; } console.log(JSON.stringify(by, null, 1)); console.log(bad ? "FAIL " + bad : "PASS", all, "frames"); await b.close(); process.exit(bad ? 1 : 0);
})();
