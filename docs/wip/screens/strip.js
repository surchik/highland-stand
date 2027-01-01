// strip.js <page> : every wave of every field on the phone sizes: kinds hidden from the strip, and which marks meet on one foe
const R = require("../../../tools/regress/lib"), { devices } = require("playwright"), path = require("path");
const S = [["ses",667,320],["i15s",734,343],["i15h",852,393,{l:59,r:59,b:21}],["maxh",932,430,{l:59,r:59,b:21}]];
(async () => { const b = await R.launch(); const combos = {};
  for (const [k,w,h,insets] of S) {
    const g = await R.openGame(b, path.resolve(process.argv[2]), { w, h, touch: true, dpr: 1, name: k, ua: devices["iPhone 15"].userAgent, standalone: !!insets, insets, init: [] });
    const r = await g.ev(() => { const out = { waves: 0, hidWaves: 0, hid: 0, tight: 0, combos: {}, per: {} };
      testUnlockAll = true;
      for (let lv = 0; lv < LEVELS.length; lv++) { 
        curLevel = lv; curEra = LEVELS[lv].era; curDiff = 1; resetGame(); overlayEl.classList.add("hidden"); document.body.classList.remove("onMenu");
        for (let w = 0; w < totalWaves(); w++) { waveIdx = w; gold = 1250; hudCache.chips = null; syncHud();
          const c = [...waveInfoEl.querySelectorAll(".chip:not(.moreChip)")], hid = c.filter(x => x.style.display === "none").length;
          out.waves++; out.hid += hid; if (hid) out.hidWaves++; if (waveInfoEl.classList.contains("nxT")) out.tight++; out.per[LEVELS[lv].id + w] = hid;
          for (const x of c) { const q = s => x.querySelector(":scope > " + s) ? 1 : 0, key = "fly" + q(".fly") + " act" + q(".act") + " arm" + q(".arm") + " gd" + q(".gd"); out.combos[key] = (out.combos[key] || 0) + 1; }
        } } return out; });
    console.log(k, r.err || "", "waves", r.waves, "with hidden kinds", r.hidWaves, "hidden", r.hid, "tight", r.tight); Object.assign(combos, r.combos); await g.close();
  } console.log(JSON.stringify(combos)); await b.close(); })().catch(e => { console.log("ERR", e.message); process.exit(1); });
