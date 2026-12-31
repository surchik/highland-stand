// pics.js <page> <out dir>: night pictures for the blind judges and the finders, and where every foe stands (truth.json).
// <field>-full 1405x797 the field; <field>-close a cluster of foes at 2.3 times; <field>-phone a phone; find/<field> the field at half size without health bars
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), cp = require("child_process");
const W = { erebuni: 9, tushpa: 11, avarayr: 13, dvin: 10, sevan: 14, ani: 17, halidzor: 13, van: 17, shushi: 13, stepanakert23: 11 };
(async () => {
  const file = path.resolve(process.argv[2]), out = process.argv[3], b = await chromium.launch(), truth = {}; fs.mkdirSync(out + "/find", { recursive: true });
  const open = async (q, o) => { const p = await b.newPage(o); await p.goto("file://" + file + "?shot=battle&open&" + q); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 }); return p; };
  const one = async ([id, w]) => {
    const q = "lv=" + id + "&wave=" + w, V = { viewport: { width: 1600, height: 900 } }, clip = { x: 92, y: 0, width: 1405, height: 797 };
    let p = await open("nohud&" + q, V); await p.screenshot({ path: out + "/" + id + "-full.png", clip });
    truth[id] = await p.evaluate(() => { const m = ctx.getTransform(), r = ctx.canvas.getBoundingClientRect(), d = ctx.canvas.width / r.width; return enemies.map(e => { const q = enemyPos(e), s = proj(q.x, q.y), y = s.y - 20 * s.s; return { t: e.type, wx: s.x, wy: s.y, x: ((m.a * s.x + m.e) / d + r.left - 92) / 2, y: ((m.d * y + m.f) / d + r.top) / 2 }; }); });
    await p.evaluate(() => { drawFoeMarks = () => {}; draw(performance.now()); });
    const s = await p.screenshot({ clip }); fs.writeFileSync(out + "/find/" + id + ".png", s); await p.close();
    const T = truth[id], best = T.map(a => [T.filter(c => Math.abs(c.wx - a.wx) < 130 && Math.abs(c.wy - a.wy) < 80).length, a]).sort((x, y) => y[0] - x[0])[0][1];
    p = await open("nohud&" + q + "&zoom=2.3&cx=" + Math.round(best.wx) + "&cy=" + Math.round(best.wy), V); await p.screenshot({ path: out + "/" + id + "-close.png", clip }); await p.close();
  };
  const L = Object.entries(W); for (let i = 0; i < L.length; i += 4) await Promise.all(L.slice(i, i + 4).map(one));
  fs.writeFileSync(out + "/truth.json", JSON.stringify(truth)); await b.close();
  cp.execSync(`python3 -c "
from PIL import Image; import glob
for f in glob.glob('${out}/find/*.png'): im=Image.open(f).convert('RGB'); im.resize((702,398),Image.LANCZOS).save(f)"`);
})();
