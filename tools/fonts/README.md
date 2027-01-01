# Test fonts

For the tests and the review pictures only; nothing here is shipped in the page.

- `palatino/`: TeX Gyre Pagella (GUST Font License), a free face with Palatino's widths. It stands in for the `"Palatino Linotype", Palatino` the page asks for. The default.
- `noto/`: Noto Serif (SIL Open Font License), what an Android phone falls back to. `HS_FACE=noto`.
- `use.js` chooses between them for every browser started by `tools/regress/lib.js`, `tools/shot.js`, `tools/selftest.js` and `tools/run-fixtures.js`. `HS_FACE=none` gives the machine's own fonts, as before.

It is a stand-in: widths agree with Palatino's, the heights of its lines may differ a little from Apple's and Microsoft's cuts.
