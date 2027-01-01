// menposes.js <absolute path of a page> <out.png>: the three men of a modern Post (1727 on) on every field, at ease, walking, drawn back and striking, level, up and down the road, facing both
// ways; and the list of poses whose paint touches the frame of their own sprite (cut)
const { chromium } = require("playwright");
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } }); const err = []; p.on("pageerror", e => err.push(e.message));
  await p.goto("file://" + process.argv[2] + "?shot=battle&nohud&open&lv=van&wave=5"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
  const r = await p.evaluate(() => { const ids = ["halidzor", "van", "musadagh", "sardarapat", "stepanakert92", "shushi", "stepanakert23"], cut = [], q = 3.4, W = 150, H = 150;
    const P = [["i", 0, 0], ["w", 0, 0], ["f", 0, 0], ["f", 1, 0], ["f", 0, 1], ["f", 1, 1], ["f", 0, -1], ["f", 1, -1]]; const c = document.createElement("canvas"); c.width = W * P.length * 3; c.height = H * ids.length * 1; const g = c.getContext("2d"); g.fillStyle = "#9a9478"; g.fillRect(0, 0, c.width, c.height);
    ids.forEach((id, row) => { curLevel = LEVELS.findIndex(l => l.id === id); curEra = LEVELS[curLevel].era; resetGame(); overlayEl.classList.add("hidden"); if (!postModern()) { cut.push(id + " not modern"); return; }
      for (let v = 0; v < 3; v++) P.forEach((o, n) => { for (const face of [1, -1]) { const lk = postLook(v), walk = o[0] === "w"; const sp = unitSprite("mp|" + [id, v, n, face].join(), q, UNIT_POST_LOOK, face < 0, () => { unitPhase = 1.1; unitFace(face); postPaintModern(lk, v, walk, walk ? Math.sin(1.1) : 0, walk ? Math.cos(1.1) : 0, o[0] === "f", o[1], o[2]); });
          const cv = sp.c || sp.cv || sp.canvas, d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; let e = 0; for (let x = 0; x < cv.width; x++) { if (d[x * 4 + 3] > 200) e++; } for (let y = 0; y < cv.height; y++) { if (d[y * cv.width * 4 + 3] > 200) e++; if (d[(y * cv.width + cv.width - 1) * 4 + 3] > 200) e++; } if (e) cut.push([id, v, o.join(""), face, e].join(" "));
          if (face > 0) g.drawImage(cv, (v * P.length + n) * W + 62 - sp.ox, row * H + 138 - sp.oy); } }); });
    return { cut, png: c.toDataURL() }; });
  require("fs").writeFileSync(process.argv[3], Buffer.from(r.png.split(",")[1], "base64")); console.log("cut:", r.cut.length ? r.cut.join("; ") : "none", "errors", err.length, err.slice(0, 2)); await b.close(); })();
