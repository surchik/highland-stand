// press.js <page> ...: price boards while a wave runs. mouse: a press where a put-away board stood does nothing, the lot is still found,
// the pointer brings the board back. finger on a screen that also has a pointer: the first tap shows the price, the second buys.
// hero: the gold piece stays when he stands by. coach: the boards stand while the coach speaks of them
const { chromium } = require("playwright"), path = require("path");
(async () => { const b = await chromium.launch(); for (const f of process.argv.slice(2)) { const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), err = []; p.on("pageerror", e => err.push(e.message));
  await p.goto("file://" + path.resolve(f) + "?shot=battle&nohud&open&lv=gyumri&wave=12"); await p.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 180000 });
  const r = await p.evaluate(() => { resetGame(); overlayEl.classList.add("hidden"); waveIdx = 4; startWave(); gold = 5000; hero.x = -500; draw(photo.time); draw(photo.time); const R = canvas.getBoundingClientRect(), C = (x, y) => [x * scale + offX + R.left, y * scale + offY + R.top];
    const out = plots.map((plot, i) => { const v = plotSignView(plot, ctx.getTransform()), q = proj(plot[0], plot[1]), bd = C(v.spot[0], v.spot[1] - 28 * v.ks), lot = C(q.x, q.y); return { i, bd, lot, overBoard: plotUnderPointer({ clientX: bd[0], clientY: bd[1] }), overLot: plotUnderPointer({ clientX: lot[0], clientY: lot[1] }), rect: !!plotSignRects.get(plot) }; });
    const t = out[0]; pointerClient = { clientX: t.lot[0], clientY: t.lot[1] }; draw(photo.time); draw(photo.time); const hover = !!plotSignRects.get(plots[0]); pointerClient = null; draw(photo.time);
    const tap = type => { canvas.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: t.lot[0], clientY: t.lot[1], pointerType: type, pointerId: 5, isPrimary: true })); draw(photo.time); return [plots.length, gold, !!plotSignRects.get(plots[0])]; };
    const start = [plots.length, gold], tap1 = tap("touch"), tap2 = tap("touch");
    let drawn = 0; const D = drawPlotToken; drawPlotToken = (...a) => { if (ctx.globalAlpha > 0.9) drawn++; return D(...a); };
    const v = plotSignView(plots[0], ctx.getTransform()), g = unprojGround(v.spot[0], v.spot[1] + 45); hero.x = g.x; hero.y = g.y; draw(photo.time); const byHero = drawn; hero.x = -500;
    let coach = null; try { tut = { i: TUT_STEPS.findIndex(x => x.id === "plots") }; coach = plots.filter(plotBoardDown).length; } catch (e) { coach = e.message; } tut = null;
    return { lots: out.length, boardCaught: out.filter(o => o.overBoard === o.i).length, lotCaught: out.filter(o => o.overLot === o.i).length, boardsUp: out.filter(o => o.rect).length, hover, start, tap1, tap2, piecesByHero: byHero + " of " + plots.length, boardsDownForCoach: coach }; });
  console.log(path.basename(f), JSON.stringify(r), err); await p.close(); } await b.close(); })();
