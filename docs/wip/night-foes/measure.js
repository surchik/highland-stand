// measure.js <page> [out.json] [wave share, 0.95 = night]: how far each foe's own pixels stand off the ground round him.
// For every foe in the staged battle: the pixels of his sprite, without the red rim (from the pose baked without it),
// in the finished frame: L the mean lightness (CIE L*), p90 the lightness of his lit parts, sd the spread inside him (his
// drawing: low = a dark lump); ground the L* of a ring 4 to 12 px outside him; dE the mean colour distance to it.
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const W = { erebuni: 10, tushpa: 12, avarayr: 14, dvin: 11, tashir: 12, sevan: 15, ani: 18, mari: 12, sis: 20, gyumri: 13, halidzor: 14, van: 18, musadagh: 16, sardarapat: 20, stepanakert92: 14, shushi: 14, stepanakert23: 12 };
(async () => {
  const file = path.resolve(process.argv[2]), out = process.argv[3], share = +(process.argv[4] || 0.95), b = await chromium.launch(), all = {};
  const ids = (process.env.ONLY || Object.keys(W).join()).split(",");
  const one = async (id) => {
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
    await p.goto("file://" + file + "?shot=battle&nohud&open&lv=" + id + "&wave=" + Math.floor(W[id] * share)); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
    all[id] = await p.evaluate(() => {
      const hits = new Map(), was = unitBlit, m0 = [];
      unitBlit = function (s, m, x, y, z) { for (const e of enemies) if (e.spriteVis === s) hits.set(e, { s, z: z || 1, X: Math.round(m.a * x + m.c * y + m.e), Y: Math.round(m.b * x + m.d * y + m.f) }); return was.apply(this, arguments); };
      const mod = enemies.map(e => e.poseVis); draw(performance.now()); unitBlit = was;
      const cv = ctx.canvas, F = document.createElement("canvas"); F.width = cv.width; F.height = cv.height; const fg = F.getContext("2d", { willReadFrequently: true }); fg.drawImage(cv, 0, 0);
      const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }, f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
      const lab = (r, g, b) => { r = lin(r); g = lin(g); b = lin(b); const X = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), Y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), Z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089); return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; };
      const res = [];
      for (const [e, h] of hits) {
        if (!e.bareVis || e.iceVis) continue;
        const bare = e.bareVis(), w = Math.ceil(bare.c.width * h.z), hh = Math.ceil(bare.c.height * h.z), P = 16;
        const x0 = Math.round(h.X - bare.ox * h.z) - P, y0 = Math.round(h.Y - bare.oy * h.z) - P, M = document.createElement("canvas"); M.width = w + 2 * P; M.height = hh + 2 * P;
        const mg = M.getContext("2d"); mg.drawImage(bare.c, P, P, bare.c.width * h.z, bare.c.height * h.z);
        const a = mg.getImageData(0, 0, M.width, M.height).data, d = fg.getImageData(x0, y0, M.width, M.height).data, MW = M.width, MH = M.height, inside = [], ring = [];
        const A = (x, y) => x < 0 || y < 0 || x >= MW || y >= MH ? 0 : a[(y * MW + x) * 4 + 3];
        const near = (x, y, r) => { for (let i = 0; i < 12; i++) if (A(Math.round(x + r * Math.cos(i * Math.PI / 6)), Math.round(y + r * Math.sin(i * Math.PI / 6))) > 128) return true; return false; };
        for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
          const i = (y * MW + x) * 4;
          if (a[i + 3] > 200) inside.push(lab(d[i], d[i + 1], d[i + 2]));
          else if (a[i + 3] < 8 && (x + y) % 3 === 0 && !near(x, y, 4) && near(x, y, 11) && y < MH - P - 6) { const c = lab(d[i], d[i + 1], d[i + 2]); if (c[1] < 28) ring.push(c); }   // (not the red ring)
        }
        if (inside.length < 60 || ring.length < 20) continue;
        const mean = (L, k) => L.reduce((s, c) => s + c[k], 0) / L.length, g = [0, 1, 2].map(k => mean(ring, k)), Ls = inside.map(c => c[0]).sort((p, q) => p - q), mL = mean(inside, 0);
        res.push({ type: e.type, name: (e.def && e.def.name) || e.type, n: inside.length, L: mL, p90: Ls[Math.floor(Ls.length * 0.9)], sd: Math.sqrt(inside.reduce((s, c) => s + (c[0] - mL) ** 2, 0) / inside.length), chroma: inside.reduce((s, c) => s + Math.hypot(c[1], c[2]), 0) / inside.length, ground: g[0], dE: inside.reduce((s, c) => s + Math.hypot(c[0] - g[0], c[1] - g[1], c[2] - g[2]), 0) / inside.length });
      }
      return res;
    });
    await p.close();
  };
  for (let i = 0; i < ids.length; i += 4) await Promise.all(ids.slice(i, i + 4).map(one));
  const m = (L, k) => (L.reduce((s, x) => s + x[k], 0) / L.length).toFixed(1).padStart(6), K = ["L", "p90", "sd", "chroma", "ground", "dE"];
  console.log("field".padEnd(16) + "foes" + K.map(k => k.padStart(7)).join(""));
  for (const id of ids) console.log(id.padEnd(16) + String(all[id].length).padStart(4) + K.map(k => " " + m(all[id], k)).join(""));
  const every = Object.values(all).flat(); console.log("all".padEnd(16) + String(every.length).padStart(4) + K.map(k => " " + m(every, k)).join(""));
  if (out) fs.writeFileSync(out, JSON.stringify(all)); await b.close();
})();
