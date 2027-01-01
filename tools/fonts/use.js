// The face the tests and the review pictures are drawn in. The page asks for Palatino, which iPhones, Macs and Windows have and a
// test machine does not: until polish 390 it was drawn in Liberation Serif here, 7 to 9% narrower, and what fitted here did not
// always fit there. Required before a browser is launched. HS_FACE=noto: an Android phone's serif (wider still); HS_FACE=none:
// whatever the machine has. A FONTCONFIG_FILE already set is left alone.
const path = require("path"), face = process.env.HS_FACE || "palatino";
if (face !== "none" && !process.env.FONTCONFIG_FILE) process.env.FONTCONFIG_FILE = path.join(__dirname, face + ".conf");
