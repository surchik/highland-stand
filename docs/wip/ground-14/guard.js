// node guard.js <page> [save.json|check.json]: bakes all 17 fields and hashes the baked ground; reports bake times. With a file that exists: compares.
const { chromium } = require("playwright"), fs = require("fs"), crypto = require("crypto");
const [page, file] = process.argv.slice(2), TRIAL = (process.env.TRIAL || "").split(","), ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
(async () => {
  const b = await chromium.launch(), out = {};
  const p0 = await b.newPage(); await p0.goto("file://" + page + "?shot=battle&nohud&lv=sis&wave=3"); await p0.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 120000 });
  const ids = await p0.evaluate(() => LEVELS.map((l, i) => levelId(i))); await p0.close();
  for (const id of ids) { if (ONLY && !ONLY.includes(id)) continue;
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on("pageerror", e => console.log("PAGEERROR", id, e.message));
    await p.goto("file://" + page + "?shot=battle&nohud&lv=" + id + "&wave=3"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 120000 });
    const r = await p.evaluate(() => { const g = bg.getContext("2d", { willReadFrequently: true }), d = g.getImageData(0, 0, bg.width, bg.height).data; let s = ""; const n = 1 << 15; for (let i = 0; i < d.length; i += n) s += String.fromCharCode.apply(null, d.subarray(i, Math.min(d.length, i + n))); return btoa(s); });
    const h = crypto.createHash("md5").update(r).digest("hex");
    const ms = await p.evaluate(() => { const fn = typeof buildBackground === "function" ? buildBackground : null; if (!fn) return null; const t = []; for (let i = 0; i < 3; i++) { bgBaked = null; const a = performance.now(); fn(); t.push(performance.now() - a); } return Math.round(Math.min(...t)); }).catch(e => String(e.message).slice(0, 80));
    out[id] = { h, ms }; await p.close();
  }
  await b.close();
  if (file && fs.existsSync(file)) { const o = JSON.parse(fs.readFileSync(file)); let bad = 0; for (const id of ids) { if (!out[id]) continue; const same = o[id].h === out[id].h, t = TRIAL.includes(id); if (!same && !t) bad++; console.log(id.padEnd(16), same ? "same" : t ? "changed (trial field)" : "CHANGED, MUST NOT", " bake ms", o[id].ms, "->", out[id].ms); } console.log(bad ? "GUARD FAIL " + bad : "GUARD PASS"); }
  else { if (file) fs.writeFileSync(file, JSON.stringify(out)); console.log(JSON.stringify(out)); }
})();
