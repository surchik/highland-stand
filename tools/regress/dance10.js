// The victory dance has the field for at least 10 s, and taps before then are ignored: a victory won in the game's own
// loop (the last wave's field cleared), then taps on the field at about 0.5, 3, 6 and 9.4 s, each of which must leave
// the dance going, and one after 10 s, which must end it and bring the victory page without pressing the button that
// comes up under the finger (the tap lands where the page's Next battle button will be). Left alone, the dance must
// still be going at 10.5 s and end by itself with its tune (DANCE_MAX_MS). Sis ends in terms, with no dance: its horn
// call takes no tap and gives way to the page by itself. By mouse at 1600x900 and by touch on an iPad at 1194x834.
// The page that comes up takes no press until the finger that ended the dance is lifted and a beat after
// (settleOverlay), so a slow tap (the finger down 600 ms, tried here once by touch) or a click delayed by a slow frame
// must not press the button under the finger (Next battle) either. Up to 9bd4d17 the page settled for only 450 ms
// from the touch's start, and this script printed that as a KNOWN fault; it now fails.
// The dance's one line, "Click the field to continue" ("Tap ..." by touch), is drawn only once a press can end the
// dance: never before 10 s (so not at the 9.4 s tap), on the screen after it, not on the victory page that follows and
// never on Sis's horn call (every drawing of it is noted with the dance's own clock).
// Usage:  NODE_PATH=$(npm root -g) node tools/regress/dance10.js [index.html] [--quick] [--strict] [--levels=0,ani] [--shots=dir]
"use strict";
const R = require("./lib");
const o = R.cli();
const t0 = Date.now();
const CONFIGS = [R.SIZES.desk, R.SIZES.ipad];
const EARLY = [500, 3000, 6000, 9400];
const strict = o.rest.includes("--strict");

(async () => {
  const browser = await R.launch();
  const fails = [], knowns = [];
  // a known fault of the live game (3d4bb2a), reported on its own line; --strict counts it as a failure
  const known = (m) => { knowns.push(m); console.log("KNOWN " + m); if (strict) fails.push("(known) " + m); };
  const ids = await (async () => { const g = await R.openGame(browser, o.file, R.SIZES.desk); const v = await g.ev(() => LEVELS.map(L => L.id)); await g.close(); return v; })();
  const levels = R.parseLevels(o.levels || (o.quick ? "erebuni,sis" : "erebuni,avarayr,ani,sis,gyumri,stepanakert23"), ids);
  const jobs = [];
  for (const C of CONFIGS) {
    for (const lv of levels) jobs.push({ C, lv, mode: "taps" });
    // left alone: once per size (on the first battlefield with a dance)
    const alone = levels.find(lv => ids[lv] !== "sis");
    if (alone !== undefined && (!o.quick || C === CONFIGS[0])) jobs.push({ C, lv: alone, mode: "alone" });
    // a slow tap ends the dance: a finger held 600 ms (the dance wound on past its 10 s first)
    if (alone !== undefined && C.touch) jobs.push({ C, lv: alone, mode: "slow" });
  }
  let ran = 0;
  await R.pool(jobs, o.jobs || 2, async ({ C, lv, mode }) => {
    const id = ids[lv], tag = C.name + " " + id + " (" + mode + ")";
    const g = await R.openGame(browser, o.file, C);
    const fail = async (m) => { fails.push(tag + ": " + m); await g.shot(o.shots, "dance " + tag + " " + m.slice(0, 50)); };
    const since = () => g.ev(() => { const s = celebration || parley; return s ? performance.now() - s.start : -1; });
    const waitUntil = (ms) => g.page.waitForFunction(ms => { const s = celebration || parley; return !s || performance.now() - s.start >= ms; }, ms, { timeout: 40000, polling: 20 });
    try {
      await g.toMap();
      // where the victory page's lead button comes up at this size, from a page staged at once
      await g.enterBattle(lv);
      const spot = await g.ev(lv => {
        waveIdx = totalWaves(); lives = 17; victory(); endCelebration(); hideEndingCard();
        const b = [$("nextBtn"), $("mapBtn")].find(e => e && getComputedStyle(e).display !== "none");
        const r = b.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, id: b.id };
      }, lv);
      // the real victory
      await g.enterBattle(lv);
      // every drawing of the continue line from here on: when on the dance's clock, how strongly, and where on the page
      await g.ev(() => {
        window.__hint = [];
        const ft = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (s, x, y) {
          if (/ the field to continue$/.test(String(s))) {
            const c = celebration || parley, m = this.getTransform(), r = this.canvas.getBoundingClientRect(), k = r.width / this.canvas.width;
            window.__hint.push({ s: String(s), at: c ? performance.now() - c.start : -1, sis: !!parley, a: this.globalAlpha, up: !overlayEl.classList.contains("hidden"),
              x: r.left + (m.a * x + m.e) * k, y: r.top + (m.d * y + m.f) * k });
          }
          return ft.apply(this, arguments);
        };
      });
      const hints = () => g.ev(() => window.__hint.slice());
      const hintWord = (C.touch ? "Tap" : "Click") + " the field to continue";
      await g.ev(() => { lives = 17; waveIdx = totalWaves(); phase = "wave"; spawnQueue = []; enemies = []; syncHud(); });
      await g.page.waitForFunction(() => gameOver && (celebration || parley), null, { timeout: 10000 });
      const kind = await g.ev(() => (celebration ? "dance" : "terms"));
      if (kind === "terms") {
        // the herald's horn: no tap ends it, and the page comes by itself
        for (const at of [300, 1200]) {
          await waitUntil(at);
          await g.tapAt(spot.x, spot.y);
          await g.frames(1);
          if (!await g.ev(() => !!parley)) { await fail("a tap at " + Math.round(await since()) + " ms ended the horn call"); break; }
        }
        await g.page.waitForFunction(() => !parley && menuMode === "victory", null, { timeout: 15000 });
        await g.frames(2);
        if ((await hints()).length) await fail("the continue line was drawn on the horn call, which no press ends");
      } else if (mode === "slow") {
        await g.ev(() => { celebration.start = performance.now() - DANCE_MIN_MS - 100; });
        await g.touchAt(spot.x, spot.y, 600);
        await g.wait(700);
        const p = await g.ev(() => ({ on: !!celebration, mode: menuMode, lv: curLevel }));
        if (p.on) await fail("a slow tap after 10 s did not end the dance");
        else if (p.mode !== "victory" || p.lv !== lv) await fail("a slow tap (the finger down 600 ms) that ended the dance pressed the #" + spot.id + " that came up under it " + JSON.stringify(p));
      } else if (mode === "taps") {
        const start = await g.ev(() => celebration.start);
        for (const at of EARLY) {
          await waitUntil(at);
          const t = await since();
          await g.tapAt(spot.x, spot.y);
          await g.frames(2);
          const s = await g.ev(() => ({ on: !!celebration, start: celebration && celebration.start, mode: menuMode, hidden: overlayEl.classList.contains("hidden") }));
          if (!s.on || s.start !== start || !s.hidden) { await fail("a tap at " + Math.round(t) + " ms ended the dance " + JSON.stringify(s)); break; }
          // (no press can end the dance yet: its line must not say one can)
          const h = (await hints())[0];
          if (h && h.at < 10000) { await fail("the continue line was drawn at " + Math.round(h.at) + " ms, before a press can end the dance"); break; }
        }
        if (await g.ev(() => !!celebration)) {
          await waitUntil(10150);
          await g.frames(1);
          // from 10 s the line is there, in this pointer's word, on the screen
          {
            const hs = await hints(), h = hs[hs.length - 1], vw = await g.ev(() => [innerWidth, innerHeight]);
            // (what lies at its middle on the page: the field's own canvas, nothing of the page over it)
            const over = h ? await g.ev(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName : ""; }, [h.x, h.y]) : "";
            if (hs.some(x => x.at < 10000)) await fail("the continue line was drawn at " + Math.round(hs.find(x => x.at < 10000).at) + " ms, before a press can end the dance");
            else if (!h) await fail("no continue line " + Math.round(await since()) + " ms into the dance");
            else if (h.s !== hintWord) await fail("the continue line reads \"" + h.s + "\" (wanted \"" + hintWord + "\")");
            else if (!(h.a > 0) || h.x < 60 || h.x > vw[0] - 60 || h.y < vw[1] / 2 || h.y > vw[1] - 8 || over !== "CANVAS") await fail("the continue line is not in sight at the foot of the field " + JSON.stringify(h) + " under " + over);
          }
          const t = await since();
          // when the tap's own click comes, and whether the page was still settling (taking no press) then
          await g.ev(() => {
            window.__tap = {};
            document.addEventListener("pointerdown", () => { if (!window.__tap.down) window.__tap.down = performance.now(); }, true);
            document.addEventListener("click", (e) => { if (!window.__tap.click) window.__tap.click = { at: performance.now(), settling: overlayEl.classList.contains("settling"), on: e.target.closest("button") ? e.target.closest("button").id : "" }; }, true);
          });
          await g.tapAt(spot.x, spot.y);
          await g.frames(2);
          const s = await g.ev(() => ({ on: !!celebration, mode: menuMode }));
          if (s.on) await fail("a tap at " + Math.round(t) + " ms did not end the dance");
          else if (t < 10000) await fail("the dance ended at " + Math.round(t) + " ms");
          // the tap that ended the dance pressed nothing on the page that came up under it
          await g.wait(700);
          // (the victory page that follows has no such line: none drawn once the dance is over or the page is up)
          { const late = (await hints()).find(x => x.at < 0 || x.up); if (late) await fail("the continue line was drawn on the victory page " + JSON.stringify(late)); }
          const p = await g.ev(() => ({ mode: menuMode, up: !overlayEl.classList.contains("hidden"), lv: curLevel, nardi: Nardi.isOpen(), tap: window.__tap }));
          if (p.mode !== "victory" || !p.up || p.lv !== lv || p.nardi) {
            const c = p.tap.click, late = c ? Math.round(c.at - p.tap.down) : -1;
            // the page takes no press until the finger that ended the dance is up and a beat after, however late
            // its click comes (a finger held down, or a slow frame between the touch's start and end)
            await fail("the tap that ended the dance went on to press #" + (c && c.on || spot.id) + (c ? " (its click " + late + " ms after the touch" + (c.settling ? ", the page still settling" : "") + ")" : "") + " " + JSON.stringify({ mode: p.mode, lv: p.lv }));
          }
        }
      } else {
        await waitUntil(10500);
        if (!await g.ev(() => !!celebration)) await fail("the dance was over before 10.5 s");
        else {
          const hs = await hints(), early = hs.find(x => x.at < 10000);
          if (early) await fail("the continue line was drawn at " + Math.round(early.at) + " ms, before a press can end the dance");
          else if (!hs.length) await fail("left alone, no continue line 10.5 s into the dance");
        }
        const max = await g.ev(() => DANCE_MAX_MS);
        let endedAt = -1;
        const startWall = await g.ev(() => celebration && celebration.start);
        await g.page.waitForFunction(() => !celebration, null, { timeout: max + 6000, polling: 50 });
        endedAt = await g.ev(s => performance.now() - s, startWall);
        if (endedAt < Math.max(10000, max - 200) || endedAt > max + 2500) await fail("left alone, the dance ended at " + Math.round(endedAt) + " ms (its tune runs " + Math.round(max) + ")");
        if (await g.ev(() => menuMode) !== "victory") await fail("no victory page after the dance");
      }
      ran++;
      if (o.verbose) console.log(tag + " ok (" + kind + ")");
    } catch (e) {
      await fail(e.message.split("\n")[0]);
    }
    const p = await g.problems();
    if (p.length) await fail(p.join(" | "));
    await g.close();
  });
  await browser.close();
  R.finish("dance10", fails, { ran, jobs: jobs.length, known: knowns.length }, t0);
})().catch(e => { console.error(e); process.exit(1); });
