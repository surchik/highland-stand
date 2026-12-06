// The phone field's zoom (polish 173): a phone held sideways (852x393 and 667x375, touch) holds the page to:
// - a battle opens on the whole field (zoom 1) with the zoom button in reach over the field's lower right corner;
// - at zoom 1 a tap on a tower chooses it at once, as before;
// - the button's tap zooms to 1.6: men, towers and bars are drawn 1.6 times larger, the field still covers its box;
// - zoomed, a tap on a tower (where it now stands) chooses it and opens its panel; a drag of 120 px pans the field
//   and chooses nothing; a pinch of two fingers apart zooms further, never past 2.2;
// - the button's second tap shows the whole field again (zoom 1, the field's place exactly as at the start);
// - a new battle opens at zoom 1;
// - no page error, console error or crash card.
// Usage:  NODE_PATH=$(npm root -g) node tools/regress/pzoom.js [index.html] [--quick] [--shots=dir] [--verbose]
"use strict";
const R = require("./lib");
const o = R.cli();
const t0 = Date.now();
const SEEN = { hs_ios_tip: "1", hs_tutorial_done: "1" };
const SIZES = [{ name: "phone 852x393", w: 852, h: 393, touch: true }, { name: "SE 667x375", w: 667, h: 375, touch: true }];

(async () => {
  const browser = await R.launch();
  const fails = [];
  let checks = 0;
  for (const S of SIZES) {
    const g = await R.openGame(browser, o.file, Object.assign({}, S, { storage: SEEN }));
    const fail = m => fails.push(S.name + ": " + m);
    try {
      await g.ev(() => { if (typeof isPhone === "function" && !isPhone()) throw new Error("not a phone layout"); });
      await g.toMap();
      await g.enterBattle(1);
      const base = await g.ev(() => ({ z: PZ.z, scale, offX, offY }));
      checks++;
      if (base.z !== 1) fail("a battle opened at zoom " + base.z);
      const btn = await g.reach("#pzBtn");
      checks++;
      if (btn.why) { fail("the zoom button is not in reach: " + btn.why); throw new Error("no button"); }
      // a visible tower, placed for the test
      const towerAt = () => g.ev(() => {
        const B = phoneBox;
        for (const t of towers) {
          const q = proj(t.x, t.y), x = offX + q.x * scale, y = offY + (q.y - 18 * q.s) * scale;
          if (x > B.x + 40 && x < B.x + B.w - 70 && y > B.y + 70 && y < B.y + B.h - 40) return { x, y, i: towers.indexOf(t) };
        }
        return null;
      });
      await g.ev(() => { gold = 2000; for (let i = 0; i < Math.min(8, PADS.length); i++) placeTower(["archer", "ballista", "catapult", "fire", "drums"][i % 5], i); (selected = null, hidePanel()); });
      await g.frames(3);
      let t = await towerAt();
      checks++;
      if (!t) fail("no tower in view at zoom 1");
      else {
        await g.tapAt(t.x, t.y); await g.wait(250);
        const s = await g.ev(() => selected ? towers.indexOf(selected) : -1);
        if (s !== t.i) fail("at zoom 1 a tap on tower " + t.i + " chose " + s);
        await g.ev(() => (selected = null, hidePanel()));
      }
      await g.tapAt(btn.x, btn.y); await g.wait(250);
      const z1 = await g.ev(() => ({ z: PZ.z, scale, offX, offY, box: phoneBox }));
      checks++;
      if (Math.abs(z1.z - 1.6) > 0.01 || Math.abs(z1.scale / base.scale - 1.6) > 0.01) fail("the button zoomed to " + z1.z + " (scale x" + (z1.scale / base.scale).toFixed(2) + ")");
      if (z1.offX > z1.box.x + 0.5 || z1.offY > z1.box.y + 0.5 || z1.offX + 1280 * z1.scale < z1.box.x + z1.box.w - 0.5 || z1.offY + 720 * z1.scale < z1.box.y + z1.box.h - 0.5) fail("the zoomed field leaves part of its box bare");
      t = await towerAt();
      checks++;
      if (!t) fail("no tower in view at zoom 1.6");
      else {
        await g.tapAt(t.x, t.y); await g.wait(300);
        const s = await g.ev(() => ({ i: selected ? towers.indexOf(selected) : -1, panel: panelEl.style.display }));
        if (s.i !== t.i || s.panel !== "block") fail("zoomed, a tap on tower " + t.i + " gave " + JSON.stringify(s));
        await g.ev(() => (selected = null, hidePanel()));
      }
      // a drag pans and chooses nothing
      const c0 = await g.ev(() => [PZ.cx, PZ.cy]), mx = z1.box.x + z1.box.w / 2, my = z1.box.y + z1.box.h / 2;
      await g.cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: mx, y: my, id: 1 }] });
      for (let i = 1; i <= 6; i++) await g.cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: mx - i * 20, y: my - i * 5, id: 1 }] });
      await g.cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await g.wait(200);
      const c1 = await g.ev(() => ({ c: [PZ.cx, PZ.cy], sel: !!selected, placing: !!placing, rally: !!(hero && hero.rally) }));
      checks++;
      if (!(c1.c[0] > c0[0] + 20)) fail("a drag did not pan the field: " + JSON.stringify([c0, c1.c]));
      if (c1.sel || c1.placing) fail("a drag chose something: " + JSON.stringify(c1));
      // a pinch apart zooms further, to 2.2 at most
      await g.cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: mx - 30, y: my, id: 1 }, { x: mx + 30, y: my, id: 2 }] });
      for (let i = 1; i <= 8; i++) await g.cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: mx - 30 - i * 25, y: my, id: 1 }, { x: mx + 30 + i * 25, y: my, id: 2 }] });
      await g.cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await g.wait(200);
      const z2 = await g.ev(() => PZ.z);
      checks++;
      if (!(z2 > 1.6 + 0.1 && z2 <= 2.2 + 1e-9)) fail("a pinch apart left zoom " + z2);
      // the button again: the whole field
      const b2 = await g.reach("#pzBtn");
      if (b2.why) fail("zoomed, the button is out of reach: " + b2.why);
      else await g.tapAt(b2.x, b2.y);
      await g.wait(250);
      const back = await g.ev(() => ({ z: PZ.z, scale, offX, offY }));
      checks++;
      if (back.z !== 1 || Math.abs(back.scale - base.scale) > 1e-6 || Math.abs(back.offX - base.offX) > 0.5 || Math.abs(back.offY - base.offY) > 0.5) fail("the second tap did not show the whole field again: " + JSON.stringify(back));
      // zoomed into a new battle: it opens whole
      await g.ev(() => setPhoneZoom(1.8));
      await g.enterBattle(2);
      checks++;
      if (await g.ev(() => PZ.z) !== 1) fail("a new battle opened zoomed");
      for (const p of await g.problems()) fail(p);
    } catch (e) { if (e.message !== "no button") fail("stopped: " + e.message); await g.shot(o.shots, "pzoom " + S.name); }
    await g.close();
  }
  await browser.close();
  R.finish("pzoom", fails, { checks, sizes: SIZES.length }, t0);
})();
