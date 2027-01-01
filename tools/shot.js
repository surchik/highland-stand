// Photo harness capture: node tools/shot.js "<query>" out.png [width height]
// e.g. node tools/shot.js "shot=towers&lv=3" /tmp/t.png (lv also takes a battlefield's id: lv=ani)
// An out file named .jpg is a JPEG at quality 88 (the share picture, og.jpg)
const path = require("path");
require("./fonts/use");   // (Palatino's widths, as a phone draws the page)
const { chromium } = require(process.env.PW_PATH || "playwright");
(async () => {
  const [query, out, w, h] = process.argv.slice(2);
  const browser = await chromium.launch();
  // SHOT_TOUCH=1: a phone's touch screen (pointer: coarse, no hover), as the review pack's phone screens are taken
  const touch = process.env.SHOT_TOUCH === "1" ? { hasTouch: true, isMobile: true } : {};
  // SHOT_DSF=3: the pixels a phone really has (an iPhone 15 is 852x393 points at 3x: 2556x1179 pixels)
  const dsf = +(process.env.SHOT_DSF || 0) ? { deviceScaleFactor: +process.env.SHOT_DSF } : {};
  const page = await browser.newPage(Object.assign({ viewport: { width: +(w || 1600), height: +(h || 900) } }, touch, dsf));
  // SHOT_INSETS=l,r,b: the safe-area insets a phone held sideways reports from the Home Screen (an iPhone 15: 59,59,21),
  // set as tools/regress/lib.js sets them, so a review picture is laid out as the device lays the page out
  if (process.env.SHOT_INSETS) {
    const [l, r, b] = process.env.SHOT_INSETS.split(",").map(Number);
    await page.addInitScript(ins => {
      const set = () => { const st = document.documentElement.style; st.setProperty("--sat", "0px"); st.setProperty("--sab", ins.b + "px"); st.setProperty("--sal", ins.l + "px"); st.setProperty("--sar", ins.r + "px"); };
      if (document.documentElement) set();
      else new MutationObserver((m, ob) => { if (document.documentElement) { ob.disconnect(); set(); } }).observe(document, { childList: true });
    }, { l: l || 0, r: r || 0, b: b || 0 });
  }
  const errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto("file://" + (process.env.SHOT_FILE || path.resolve(__dirname, "..", "index.html")) + "?" + query);
  await page.waitForFunction(() => /^PHOTO_/.test(document.title), null, { timeout: 120000 });
  const title = await page.title();
  await page.screenshot(/\.jpe?g$/i.test(out) ? { path: out, type: "jpeg", quality: 88 } : { path: out });
  console.log(title, errs.length ? "ERRORS: " + errs.join(" | ") : "");
  await browser.close();
  process.exit(title === "PHOTO_READY" && !errs.length ? 0 : 1);
})();
