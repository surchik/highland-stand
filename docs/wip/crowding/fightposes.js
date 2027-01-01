// fightposes.js <page> <out.png>: every man on foot of every age in a fight, both beats, in profile, from behind and from the front (and marching from behind, to compare). Prints every pose
// whose paint is cut by the frame its look allows, both costumes
const { chromium } = require("playwright"), path = require("path"), fs = require("fs");
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on("pageerror", e => console.log("PAGEERR", e.message));
  await p.goto("file://" + path.resolve(process.argv[2]) + "?shot=battle&nohud&open&lv=van&wave=5"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
  const r = await p.evaluate(() => {
    const seen = new Set(), rows = [];
    for (let era = 0; era < UNIT_KITS.length; era++) for (const t of Object.keys(UNIT_KITS[era] || {})) {
      let kit = UNIT_KITS[era][t]; if (!kit || kit.byName || !kit.weapon) continue; const id = kit.weapon + "|" + kit.shield + "|" + kit.helm; if (seen.has(id)) continue; seen.add(id); rows.push({ era, t, kit });
    }
    for (const k of Object.keys(E45_KITS)) if (E45_KITS[k].weapon) rows.push({ era: 4, t: k, kit: E45_KITS[k] });
    for (const k of Object.keys(POST_KITS)) rows.push({ era: k, t: "post", kit: POST_KITS[k], post: true });
    const cuts = [], G = 40;
    for (const R of rows) for (const man of R.post ? [0] : [0, 1]) for (let c = 0; c < 6; c++) { const side = c < 2, front = c > 3, look = side ? UNIT_LOOKS.foot : UNIT_LOOKS.footEnd, mod = +R.era === 6, kit = man ? unitManKit(R.kit) : R.kit; let d, w, h;
      const big = Object.assign({}, look, { front: look.front + G, back: look.back + G, up: look.up + G, down: look.down + G }), pal = unitPalette("#a8482f", "#c9a24a");
      const t = unitSprite("cut" + R.era + R.t + man + c, 3, big, false, () => { unitBlow = c % 2 + 1; unitPhase = unitBlow & 1 ? -Math.PI / 2 : Math.PI / 2; unitLit = 1; const k = side ? unitFightKit(kit) : unitFightKitEnd(kit, front);
        if (mod) { if (side) e6Soldier(kit, pal, 0); else e6SoldierEnd(kit, pal, 0, front); } else if (side) unitPaintInfantry(k, pal, 0); else unitPaintInfantryEnd(k, pal, 0, front);
        w = uc.canvas.width; h = uc.canvas.height; d = uc.getImageData(0, 0, w, h).data; }); unitBlow = 0;
      let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const o = { back: (t.ox - x0) / 3 - look.back, front: (x1 + 1 - t.ox) / 3 - look.front, up: (t.oy - y0) / 3 - look.up, down: (y1 + 1 - t.oy) / 3 - look.down };
      for (const k in o) if (o[k] > 0.4) cuts.push([R.era + ":" + R.t + ":" + R.kit.weapon + (man ? ":m1" : ""), ["side", "side", "rear", "rear", "front", "front"][c] + (c % 2 + 1), k, +o[k].toFixed(1)].join(" ")); }
    const q = 2.6, W = 150, H = 160, cols = 7, half = Math.ceil(rows.length / 2), C = document.createElement("canvas"); C.width = W * cols * 2 + 20; C.height = H * half; const g = C.getContext("2d"); g.fillStyle = "#8d8a70"; g.fillRect(0, 0, C.width, C.height);
    const names = [];
    rows.forEach((R, i) => { const X0 = (i >= half ? W * cols + 20 : 0), Y0 = (i % half) * H; names.push(R.era + ":" + R.t + ":" + R.kit.weapon);
      const pal = R.post ? unitPalette(POST_PAL[0], POST_PAL[1]) : R.kit.uniform ? unitPalette(R.kit.uniform, "#c9a24a") : unitPalette("#a8482f", "#c9a24a"), mod = +R.era === 6;
      for (let c = 0; c < cols; c++) { const side = c < 2, front = c === 4 || c === 5, walk = c === 6, blow = walk ? 0 : c % 2 + 1;
        unitRim = "rgba(196, 30, 22, .78)";
        const s = unitSprite("pose" + i + "|" + c, q, side ? UNIT_LOOKS.foot : UNIT_LOOKS.footEnd, false, () => { unitBlow = blow; unitPhase = blow & 1 ? -Math.PI / 2 : Math.PI / 2; unitLit = 1;
          const k = !blow ? R.kit : side ? unitFightKit(R.kit) : unitFightKitEnd(R.kit, front);
          if (mod) { if (side) e6Soldier(R.kit, pal, 0); else e6SoldierEnd(R.kit, pal, 0, front); } else if (side) unitPaintInfantry(k, pal, 0); else unitPaintInfantryEnd(k, pal, 0, front); });
        unitBlow = 0; unitRim = null; const im = s.c || s.canvas || s, ox = s.ox || im.width / 2, oy = s.oy || im.height - 12; g.drawImage(im, X0 + c * W + W / 2 - ox, Y0 + H - 14 - oy); } });
    return { url: C.toDataURL(), names, cuts };
  });
  fs.writeFileSync(process.argv[3], Buffer.from(r.url.split(",")[1], "base64")); console.log("cut:", r.cuts.length ? "\n" + r.cuts.join("\n") : "none"); await b.close(); })();
