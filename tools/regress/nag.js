// The tutorial's Send Wave reminders and its Auto lesson, played through by the player's own input on a fresh save, by
// mouse at 1600x900 and by touch on an iPad at 1194x834. Erebuni's chronicle offers the tutorial; the coach is
// followed step by step (its Next, the archers' card, the glowing pad, Send Wave, the tower, Upgrade, a spell, the
// hero, the speed button, Auto, To battle!). On the Send Wave step the field waits for the player: the bubble says it
// again more plainly at 8 s and again at 18 s (naming Space to a keyboard and not to a finger), the button shaking
// each time, and no wave comes by itself. The Auto step points at the Auto button, and Auto turned on there then sends
// the next wave by itself; turned off, a cleared field waits, and the reminder toast comes at 15 s, then every 25 s,
// three times in all (the later waits are wound forward, as is the 8 and 18 s wait under --quick).
// (polish 358) The coach speaks to the hand it has: every step says "Click" to a mouse and "Tap" to a finger, never
// "tap or click", and names a key (Space, Q, W, E, R) to a keyboard only. Auto turned on at its step is off again
// when the lesson ends, with one toast that says so; turned on after the lesson it sends the next wave by itself.
// And the first stand, by touch on a phone at 852x393 (firstStand below): the coach calls a tower by the word its
// tray tile shows; a reload in the lesson and Resume brings the coach back at the Send Wave step with the stand
// still lighter; a reload after the lesson keeps it lighter (wave 2's foes); "Try again" after a lost first battle
// is the lighter, unranked stand again (three foes in wave 1, battle_start ranked: false); and once Erebuni is won
// (the last wave's field cleared in the game's own loop, as vic.js wins one) the next battle there is at full
// strength and ranked, and the lighter stand just won leaves the next battlefield's list of towers whole.
// Usage:  NODE_PATH=$(npm root -g) node tools/regress/nag.js [index.html] [--quick] [--shots=dir]
"use strict";
const R = require("./lib");
const o = R.cli();
const t0 = Date.now();
const PHONE = { name: "touch 852x393", w: 852, h: 393, touch: true, dpr: 3, insets: { l: 59, r: 59, b: 21 }, first: true };
const CONFIGS = [R.SIZES.desk, R.SIZES.ipad, PHONE];

(async () => {
  const browser = await R.launch();
  const fails = [];
  let steps = 0;
  await R.pool(CONFIGS, CONFIGS.length, async (C) => {
    const g = await R.openGame(browser, o.file, C);
    const fail = async (m) => { fails.push(C.name + " " + m); await g.shot(o.shots, "nag " + C.name + " " + m.slice(0, 60)); };
    const log = (m) => { if (o.verbose) console.log(C.name + " " + m); };
    const step = () => g.ev(() => (tut ? TUT_STEPS[tut.i].id : null));
    const text = () => g.ev(() => (coachEl ? coachEl.querySelector(".cText").textContent : ""));
    const said = [];   // every step's words as the bubble showed them: [id, text]
    const waitStep = async (id, ms = 15000) => {
      try { await g.page.waitForFunction(id => tut && TUT_STEPS[tut.i].id === id && coachEl.classList.contains("on"), id, { timeout: ms }); }
      catch (e) { throw new Error("the coach did not reach the " + id + " step (it stands at " + await step() + ")"); }
      await g.frames(2);
      said.push([id, await text()]);
      steps++;
    };
    // the words by device: "Tap" to a finger, "Click" to a mouse, and a key named to a keyboard only
    const wording = async (texts) => {
      for (const [id, t] of texts) {
        if (/tap or click/i.test(t)) await fail("the " + id + " step says \"tap or click\": " + t);
        else if (g.touch && /\bclick/i.test(t)) await fail("the " + id + " step says \"click\" to a finger: " + t);
        else if (!g.touch && /\btap\b/i.test(t)) await fail("the " + id + " step says \"tap\" to a mouse: " + t);
        if (g.touch && /\bSpace\b|Q, W, E|press R\b/.test(t)) await fail("the " + id + " step names a key to a finger: " + t);
      }
    };
    const nudged = () => g.ev(() => waveBtn.classList.contains("nudge"));
    if (C.first) {
      try { await firstStand(g, { fail, log, step, text, waitStep, wording, said }); }
      catch (e) { await fail(e.message.split("\n")[0]); }
      const p = await g.problems();
      if (p.length) await fail(p.join(" | "));
      await g.close();
      return;
    }
    try {
      await g.toMap();
      await g.ev(() => { try { localStorage.removeItem("hs_tutorial_done"); } catch (e) {} });
      await g.ev(() => {
        localStorage.setItem("hs_chapters_seen", JSON.stringify(CHAPTERS.map(C => C.id)));
        curDiff = prefDiff = 1; openCampaignMap(0); selectMapLevel(0); showBrief();
      });
      await g.frames(2);
      const begin = await g.ev(() => $("startBtn").textContent);
      if (!/Tutorial/.test(begin)) await fail("Erebuni's chronicle does not offer the tutorial: \"" + begin + "\"");
      await g.wait(400);
      await g.press("#startBtn");
      await g.page.waitForFunction(() => overlayEl.classList.contains("hidden") && !gameOver, null, { timeout: 10000 }).catch(() => { throw new Error("Begin the Stand did not start the battle"); });

      await waitStep("welcome"); await g.press("#coach .cNext");
      await waitStep("gold"); await g.press("#coach .cNext");
      await waitStep("shop"); await g.press('#shop .card[data-type="archer"]');
      await waitStep("pad");
      const pad = await g.ev(() => PADS[tut.pad]);
      const pp = await g.worldToClient(pad[0], pad[1], 4);
      await g.tapAt(pp.x, pp.y);
      if (g.touch) { await g.frames(1); await g.tapAt(pp.x, pp.y); }

      // ---- Send Wave: the reminders ----
      await waitStep("wave");
      const w0 = await text();
      if (!/Send Wave/.test(w0) || !/^Ready!/.test(w0)) await fail("the Send Wave step's first words: " + w0);
      const halo = await g.ev(() => { const h = coachHalos.find(h => h.style.display === "block"), r = waveBtn.getBoundingClientRect(); return h ? Math.abs(h.getBoundingClientRect().left - (r.left - 5)) < 2 : false; });
      if (!halo) await fail("the Send Wave step does not outline the Send Wave button");
      const wind = async (s) => { if (o.quick) await g.ev(s => { tut.t0 -= s * 1000; }, s); };
      // the first reminder at 8 s
      await wind(8.2);
      await g.page.waitForFunction(() => tutNagLevel() >= 1, null, { timeout: 12000 }).catch(() => { throw new Error("the Send Wave step never reached its first reminder (8 s)"); });
      await g.frames(3);
      const w1 = await text();
      if (!/waits for your signal/.test(w1)) await fail("at 8 s the bubble says: " + w1);
      if (!await nudged()) await fail("at 8 s the Send Wave button does not shake");
      // the second at 18 s
      await wind(10);
      await g.page.waitForFunction(() => tutNagLevel() >= 2, null, { timeout: 14000 }).catch(() => { throw new Error("the Send Wave step never reached its second reminder (18 s)"); });
      await g.frames(3);
      const w2 = await text();
      if (!/Nothing happens until you send the wave/.test(w2)) await fail("at 18 s the bubble says: " + w2);
      if (/Space/.test(w2) === g.touch) await fail("at 18 s the bubble " + (g.touch ? "names Space to a finger" : "does not name Space to a keyboard") + ": " + w2);
      if (!await nudged()) await fail("at 18 s the Send Wave button does not shake");
      const held = await g.ev(() => ({ waveIdx, phase, auto, foes: enemies.length }));
      if (held.waveIdx !== 0 || held.phase !== "idle" || held.auto || held.foes) await fail("the field did not wait for Send Wave: " + JSON.stringify(held));
      log("send wave reminders ok");
      await g.press("#waveBtn");

      // ---- the battle's first lessons ----
      await waitStep("fight", 5000);
      await waitStep("select", 60000);
      const tw = await g.ev(() => ({ x: towers[0].x, y: towers[0].y }));
      const tp = await g.worldToClient(tw.x, tw.y, -30);
      await g.tapAt(tp.x, tp.y);
      await waitStep("upgrade");
      await g.press("#pActions .up");
      await waitStep("kinds"); await g.press("#coach .cNext");
      await waitStep("spells");
      await g.press('#spellbar .spell[data-spell="arrows"]');
      const road = await g.ev(() => { const p = routeAt(0, ROUTES[0].len * 0.5); return [p.x, p.y]; });
      const rp = await g.worldToClient(road[0], road[1]);
      await g.tapAt(rp.x, rp.y);
      await waitStep("hero");
      if (await g.ev(() => !!(hero && hero.alive))) {
        await g.press("#heroBtn");
        const hp = await g.worldToClient(road[0], road[1] + 30);
        await g.tapAt(hp.x, hp.y);
      } else await g.press("#coach .cNext");
      await waitStep("speed");
      await g.press("#speedBtn");
      if (await g.ev(() => speedMult) !== 2) await fail("the speed button did not run the battle at 2x");
      if (await step() === "speed") await g.press("#coach .cNext");

      // ---- Auto: the lesson ----
      await waitStep("auto");
      const a0 = await text();
      if (!/Auto/.test(a0) || !/sends each new wave by itself/.test(a0)) await fail("the Auto step says: " + a0);
      const aHalo = await g.ev(() => { const r = autoBtn.getBoundingClientRect(); return coachHalos.some(h => h.style.display === "block" && Math.abs(h.getBoundingClientRect().left - (r.left - 5)) < 2 && Math.abs(h.getBoundingClientRect().top - (r.top - 5)) < 2); });
      if (!aHalo) await fail("the Auto step does not outline the Auto button");
      await g.press("#autoBtn");
      const on = await g.ev(() => ({ auto, label: autoBtn.textContent, lit: autoBtn.classList.contains("on") }));
      if (!on.auto || on.label !== "Auto: On" || !on.lit) await fail("Auto did not turn on: " + JSON.stringify(on));
      await waitStep("plots"); await g.press("#coach .cNext");
      await waitStep("mastery"); await g.press("#coach .cNext");
      await waitStep("ready");
      // the coach's last words name the battle's length: Erebuni is ten waves (gameplay 1.5)
      const r0 = await text();
      if (!/through all ten waves/.test(r0)) await fail("the last bubble says: " + r0);
      await g.ev(() => { window.__toasts = []; const t0 = toast; toast = function (m) { window.__toasts.push(m); return t0.apply(this, arguments); }; });
      await g.press("#coach .cNext");
      await g.frames(2);
      if (await g.ev(() => tut !== null || localStorage.getItem("hs_tutorial_done") !== "1")) await fail("To battle! did not end the tutorial and mark it done");
      // the words by device, and the keys a keyboard is told
      await wording(said);
      if (!g.touch) for (const [id, re] of [["wave", /Space/], ["spells", /Q, W, E/], ["hero", /press R\b/]]) {
        const t = (said.find(x => x[0] === id) || [])[1] || "";
        if (!re.test(t)) await fail("the " + id + " step does not name its key to a keyboard: " + t);
      }
      // Auto turned on for the lesson is off again at its end, and one toast says so (polish 358)
      const off = await g.ev(() => ({ auto, autoT, label: autoBtn.textContent, lit: autoBtn.classList.contains("on"), pressed: autoBtn.getAttribute("aria-pressed"),
        told: window.__toasts.filter(m => /Auto is off again/.test(m)) }));
      if (off.auto || off.autoT > 0 || off.label !== "Auto: Off" || off.lit || off.pressed !== "false") await fail("the lesson's end left Auto on: " + JSON.stringify(off));
      if (off.told.length !== 1 || !/^Auto is off again\. Turn it on when your towers are built\.$/.test(off.told[0])) await fail("the lesson's end did not say once that Auto is off again: " + JSON.stringify(off.told));
      log("tutorial walked");

      // Auto on (the player's own press, after the lesson): once the field is clear the next wave comes by itself
      await g.press("#autoBtn");
      if (!await g.ev(() => auto && autoBtn.textContent === "Auto: On")) await fail("after the lesson a press did not turn Auto on");
      await g.ev(() => { towers.forEach(t => { t.level = 2; }); });   // the first waves must not cost the stand
      const w = await g.ev(() => waveIdx);
      await g.page.waitForFunction(w => waveIdx > w || /Next in/.test(waveBtn.textContent), w, { timeout: 90000 }).catch(() => { throw new Error("under Auto wave " + w + " was never cleared"); });
      const auto1 = await g.ev(() => ({ waveIdx, phase, autoT, btn: waveBtn.textContent }));
      if (!/Next in/.test(auto1.btn)) await fail("under Auto the Send Wave button did not count down to the next wave: " + JSON.stringify(auto1));
      await g.page.waitForFunction(w => waveIdx > w, w, { timeout: 20000 }).catch(async () => { await fail("under Auto no wave came by itself after wave " + w); });
      log("auto sent wave " + await g.ev(() => waveIdx));

      // Auto off: the field waits, and the reminders come at 15 s, then every 25 s, three in all
      await g.press("#autoBtn");
      if (await g.ev(() => auto)) await fail("a second press did not turn Auto off");
      await g.page.waitForFunction(() => phase === "idle" && enemies.length === 0, null, { timeout: 90000 }).catch(() => { throw new Error("with Auto off the wave under way was never cleared"); });
      const idleW = await g.ev(() => waveIdx);
      const toasts = [];
      await g.ev(() => { window.__toasts = []; });
      for (let k = 0; k < 4; k++) {
        if (k > 0 || o.quick) await g.ev(k => { tutIdle.t -= (k ? 25000 : 15000) - 300; }, k);
        const got = await g.page.waitForFunction(n => (window.__toasts || []).filter(m => /The field is clear/.test(m)).length > n, toasts.length, { timeout: k === 3 ? 2500 : 17000 }).then(() => true, () => false);
        if (k < 3 && !got) { await fail("reminder " + (k + 1) + " did not come"); break; }
        if (k === 3 && got) await fail("a fourth reminder came");
        if (got) {
          toasts.push(1);
          const m = (await g.ev(() => window.__toasts.filter(m => /The field is clear/.test(m)).pop()));
          if (!new RegExp("^The field is clear: " + (g.touch ? "tap" : "click") + " Send Wave for wave " + (idleW + 1) + ",.*Auto").test(m)) await fail("reminder " + (k + 1) + " says: " + m);
          if (!await nudged()) await fail("reminder " + (k + 1) + " does not shake the Send Wave button");
        }
      }
      if (await g.ev(() => waveIdx) !== idleW) await fail("with Auto off a wave came by itself");
      log("idle reminders " + toasts.length);
    } catch (e) {
      await fail(e.message.split("\n")[0]);
    }
    const p = await g.problems();
    if (p.length) await fail(p.join(" | "));
    await g.close();
  });
  await browser.close();
  R.finish("nag", fails, { steps }, t0);
})().catch(e => { console.error(e); process.exit(1); });

// (polish 358) The first stand of Erebuni on a phone, by touch: lighter and unranked until Erebuni is first won, through
// a reload and through "Try again", with its coach back after a reload in the lesson.
async function firstStand(g, T) {
  const { fail, log, waitStep, text, wording, said } = T;
  const stand = () => g.ev(() => ({ step: tut ? TUT_STEPS[tut.i].id : null, gentle: tutGentle, flag: localStorage.getItem("hs_tutorial_done"),
    hp1: tutorialHp(1), hp2: tutorialHp(2), hp5: tutorialHp(5), ranked: battleRanked(), wave: waveIdx, towers: towers.length }));
  // (lighter by its numbers and off the boards. tutGentle is the coach's own flag: a first stand without the coach, or one
  // resumed, is marked in its run's numbers and leaves that flag alone, as the menus after it need)
  const light = (s) => s.hp1 === 0.3 && s.hp2 === 0.5 && s.hp5 === 0.8 && s.ranked === false;
  const begin = async () => {
    await g.toMap();
    await g.ev(() => { localStorage.setItem("hs_chapters_seen", JSON.stringify(CHAPTERS.map(C => C.id))); curDiff = prefDiff = 1; openCampaignMap(0); selectMapLevel(0); showBrief(); });
    await g.frames(2);
    await g.wait(400);
    await g.ev(() => $("startBtn").scrollIntoView({ block: "nearest" }));
    const lbl = await g.ev(() => $("startBtn").textContent);
    await g.press("#startBtn");
    await g.page.waitForFunction(() => overlayEl.classList.contains("hidden") && !gameOver, null, { timeout: 15000 }).catch(() => { throw new Error("Begin the Stand did not start the battle"); });
    await g.frames(3);
    return lbl;
  };
  // the page reloaded (as a phone drops a tab) and the run resumed from the map by its own button
  const resume = async () => {
    await g.page.reload({ timeout: 120000 });
    await g.page.waitForFunction(() => typeof menuMode !== "undefined" && typeof Town !== "undefined" && typeof Nardi !== "undefined" && document.readyState === "complete", null, { timeout: 120000 });
    await g.frames(3);
    await g.toMap();
    await g.wait(300);
    await g.ev(() => $("resumeBtn").scrollIntoView({ block: "nearest" }));
    await g.press("#resumeBtn");
    await g.page.waitForFunction(() => overlayEl.classList.contains("hidden") && !gameOver, null, { timeout: 15000 }).catch(() => { throw new Error("Resume did not bring the battle back"); });
    await g.frames(3);
    await g.wait(450);   // (a phone's bubble takes no press for 350 ms after it comes up)
  };
  const build = async () => {
    await g.press('#shop .card[data-type="archer"]');
    const pad = await g.ev(() => PADS[tut && tut.pad >= 0 ? tut.pad : tutBestPad()]);
    const pp = await g.worldToClient(pad[0], pad[1], 4);
    await g.tapAt(pp.x, pp.y);
    await g.frames(1);
    if (!await g.ev(() => towers.length)) await g.tapAt(pp.x, pp.y);
    await g.page.waitForFunction(() => towers.length > 0, null, { timeout: 5000 }).catch(() => { throw new Error("the archers were not built on the pad"); });
    await g.frames(2);
  };
  // Send Wave pressed: the wave as it comes, beside what the lighter stand and the full one would bring
  const send = async () => {
    await g.ev(() => { window.__starts = []; if (!window.__track0) { window.__track0 = track; track = function (n, p) { if (n === "battle_start") window.__starts.push(p); return window.__track0.apply(this, arguments); }; } });
    await g.press("#waveBtn");
    await g.page.waitForFunction(() => phase === "wave" && enemies.length > 0, null, { timeout: 15000 }).catch(() => { throw new Error("Send Wave brought no wave"); });
    return g.ev(() => { const e = enemies[0], u = eraUnit(e.type); return { wave: waveIdx, foes: spawnQueue.length + enemies.length, hp: e.maxHp,
      light: foeHp(e.type, u, waveIdx, true), full: foeHp(e.type, u, waveIdx, false), all: waveGroups(waveIdx).reduce((a, x) => a + x.n, 0), start: window.__starts[0] || null }; });
  };

  // ---- the coached stand, and the coach's names for the towers ----
  const lbl = await begin();
  if (!/Tutorial/.test(lbl)) await fail("Erebuni's chronicle does not offer the tutorial: \"" + lbl + "\"");
  await waitStep("welcome"); await g.wait(400); await g.press("#coach .cNext");
  await waitStep("gold"); await g.wait(400); await g.press("#coach .cNext");
  await waitStep("shop");
  const names = await g.ev(() => ({ phone: isPhone(), tiles: trayTypes().map(k => document.querySelector('#shop .card[data-type="' + k + '"] .nm').textContent.trim()), whole: trayTypes().map(k => towerName(k)),
    kinds: (() => { const d = document.createElement("div"); d.innerHTML = TUT_STEPS.find(S => S.id === "kinds").html(); return d.textContent; })() }));
  const shopSays = await text();
  if (!names.phone) await fail("852x393 is not a phone to the page");
  if (names.tiles.join() === names.whole.join()) await fail("the phone's tiles carry the whole names: the coach's names are not checked (" + names.tiles.join(", ") + ")");
  if (!shopSays.includes("the " + names.tiles[0] + " (archers)")) await fail("the tray's step does not call the archers by their tile's word \"" + names.tiles[0] + "\": " + shopSays);
  for (let k = 0; k < names.tiles.length; k++) {
    const nm = names.tiles[k];
    if (!names.kinds.includes(nm + ": ") || (names.whole[k] !== nm && names.kinds.includes(names.whole[k]))) await fail("the five towers' step does not call \"" + names.whole[k] + "\" by its tile's word \"" + nm + "\": " + names.kinds);
  }
  await build();
  await waitStep("wave");
  const s0 = await stand();
  if (!light(s0)) await fail("the coached stand is not the lighter, unranked one: " + JSON.stringify(s0));

  // ---- a reload in the lesson: Resume brings the coach back at Send Wave, the stand still lighter ----
  await resume();
  const s1 = await stand();
  if (!light(s1)) await fail("after a reload in the lesson the resumed stand is not the lighter one: " + JSON.stringify(s1));
  if (s1.step !== "wave" || s1.flag !== "0") await fail("after a reload in the lesson the coach did not come back at the Send Wave step: " + JSON.stringify(s1));
  else said.push(["wave", await text()]);
  const w1 = await send();
  if (w1.wave !== 1 || w1.hp !== w1.light || !(w1.light < w1.full) || !(w1.foes < w1.all)) await fail("wave 1 after the resume is not the lighter one: " + JSON.stringify(w1));
  await wording(said);
  log("resumed in the lesson: " + JSON.stringify(s1) + " " + JSON.stringify(w1));

  // ---- the lesson put away, the first wave held; a reload after the lesson keeps the stand lighter ----
  if (await g.ev(() => !!tut)) {
    await g.wait(450);
    await g.press("#coach .cSkip");
    if (await g.ev(() => !!tut)) { await g.wait(150); await g.press("#coach .cSkip"); }
  }
  if (await g.ev(() => !!tut)) await fail("two taps on Skip tutorial did not end the lesson");
  // (a page that brought no coach back after the reload never ended its lesson: counted as seen here, so that "Try
  // again" below is the stand without the coach on every page, and fails there for its strength and nothing else)
  await g.ev(() => { if (!tut) localStorage.setItem("hs_tutorial_done", "1"); });
  await g.ev(() => { towers.forEach(t => { t.level = 2; }); setSpeed(4); });   // the wave must not cost the stand; 4x to save the wait
  await g.page.waitForFunction(() => phase === "idle" && waveIdx === 1 && enemies.length === 0, null, { timeout: 90000 }).catch(() => { throw new Error("wave 1 was never cleared"); });
  await g.ev(() => setSpeed(1));
  await resume();
  const s2 = await stand();
  if (!light(s2) || s2.step !== null || s2.wave !== 1) await fail("after a reload past the lesson the resumed stand is not the lighter one: " + JSON.stringify(s2));
  const w2 = await send();
  if (w2.wave !== 2 || w2.hp !== w2.light || !(w2.light < w2.full) || !(w2.foes < w2.all)) await fail("wave 2 after the resume is not the lighter one: " + JSON.stringify(w2));
  if (!w2.start || w2.start.resumed !== true || w2.start.ranked !== false || w2.start.tutorial !== true) {
    // (a resumed battle is told at its resume, not at this horn: read it as the page would tell it)
    const p = await g.ev(() => { const p = battleStartProps(true); return { ranked: p.ranked, tutorial: p.tutorial }; });
    if (p.ranked !== false || p.tutorial !== true) await fail("the resumed first stand would be told as ranked: " + JSON.stringify(p));
  }
  log("resumed after the lesson: " + JSON.stringify(s2) + " " + JSON.stringify(w2));

  // ---- the stand lost (the last defender, the tower and the hero held still, in the game's own loop), then Try again ----
  await g.ev(() => { lives = 1; towers.forEach(t => { t.cd = 1e9; }); if (hero) { hero.alive = false; hero.respawn = 600; hero.engaged = []; } setSpeed(4); });
  await g.page.waitForFunction(() => gameOver && !overlayEl.classList.contains("hidden"), null, { timeout: 90000 }).catch(() => { throw new Error("the stand was never lost"); });
  await g.wait(1200);
  await g.ev(() => $("startBtn").scrollIntoView({ block: "nearest" }));
  const again = await g.ev(() => $("startBtn").textContent);
  if (!/^Try again/.test(again)) await fail("the defeat page's button reads: " + again);
  await g.press("#startBtn");
  await g.frames(3); await g.wait(500);
  await g.ev(() => $("startBtn").scrollIntoView({ block: "nearest" }));
  await g.press("#startBtn");
  await g.page.waitForFunction(() => overlayEl.classList.contains("hidden") && !gameOver, null, { timeout: 15000 }).catch(() => { throw new Error("Try again did not lead to a new battle"); });
  await g.frames(3);
  const s3 = await stand();
  if (!light(s3) || s3.step !== null || s3.wave !== 0) await fail("Try again after a lost first battle is not the lighter, unranked stand: " + JSON.stringify(s3));
  // (polish 358) a Standard battle is fought for a board, so it is never the lighter stand, won Erebuni or not
  const std = await g.ev(() => { const was = standardBattle; standardBattle = true; const r = firstStandLight(); standardBattle = was; return r; });
  if (std !== false) await fail("a Standard battle on an Erebuni never won would be the lighter, unranked stand");
  await build();
  const w3 = await send();
  if (w3.wave !== 1 || w3.hp !== w3.light || !(w3.light < w3.full) || !(w3.foes < w3.all)) await fail("wave 1 of the second try is not the lighter one: " + JSON.stringify(w3));
  if (!w3.start || w3.start.ranked !== false || w3.start.tutorial !== true) await fail("the second try's battle_start: " + JSON.stringify(w3.start));
  log("try again: " + JSON.stringify(s3) + " " + JSON.stringify(w3));

  // ---- Erebuni won (the last wave's field cleared in the game's own loop): the next battle there is whole and ranked ----
  await g.ev(() => { lives = 17; waveIdx = totalWaves(); phase = "wave"; spawnQueue = []; enemies = []; syncHud(); });
  await g.page.waitForFunction(() => gameOver && levelConquered(0), null, { timeout: 15000 }).catch(() => { throw new Error("the staged last wave did not win Erebuni"); });
  // the stand is over and its lightness with it: the next battlefield's chronicle lists every tower that battlefield
  // has. Tushpa's, opened by this win, has the Garrison Post (the page's flag, left set after a lighter stand begun
  // without the coach, cut that list to the classic five)
  const nextTray = await g.ev(() => { const k = [curLevel, curEra]; curLevel = levelIndexOf("tushpa"); curEra = LEVELS[curLevel].era; const t = trayTypes().join(); curLevel = k[0]; curEra = k[1]; return t; });
  if (!/(^|,)post(,|$)/.test(nextTray)) await fail("after a first stand won without the coach the next battlefield's towers are cut to the classic five: " + nextTray);
  await g.page.reload({ timeout: 120000 });
  await g.page.waitForFunction(() => typeof menuMode !== "undefined" && typeof Town !== "undefined" && typeof Nardi !== "undefined" && document.readyState === "complete", null, { timeout: 120000 });
  await g.frames(3);
  const lbl2 = await begin();
  if (/Tutorial/.test(lbl2)) await fail("a won Erebuni's chronicle offers the tutorial: " + lbl2);
  const s4 = await stand();
  if (s4.gentle !== false || s4.hp1 !== 1 || s4.hp5 !== 1 || s4.ranked !== true || s4.step !== null) await fail("after Erebuni is won the next battle there is not at full strength and ranked: " + JSON.stringify(s4));
  await build();
  const w4 = await send();
  if (w4.wave !== 1 || w4.hp !== w4.full || w4.foes !== w4.all) await fail("wave 1 of a won Erebuni is not the whole one: " + JSON.stringify(w4));
  if (!w4.start || w4.start.ranked !== true || w4.start.tutorial !== false) await fail("a won Erebuni's battle_start: " + JSON.stringify(w4.start));
  log("after the win: " + JSON.stringify(s4) + " " + JSON.stringify(w4));
}
