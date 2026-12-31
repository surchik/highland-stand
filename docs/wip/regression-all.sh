#!/bin/bash
# The full regression of one page, one job after another (about 50 minutes; run nothing else beside it: the self-tests
# have a time budget). Usage: bash docs/wip/regression-all.sh <folder for the logs>, from the repository's root
export NODE_PATH=$(npm root -g); L=${1:?a folder for the logs}; mkdir -p "$L"; P=$PWD/index.html
md5sum index.html; node deploy/check-page.js index.html
node tools/platform/unit.js "$P" 2>&1 | tail -1
node tools/platform/sql-tests.js 2>&1 | tail -1
for s in 1 3 2; do timeout 560 node tools/selftest.js --suite=$s "$P" > "$L/s$s.log" 2>&1; tail -1 "$L/s$s.log" | cut -c1-300; done
node tools/run-fixtures.js check "$P" > "$L/fix.log" 2>&1; grep RESULT "$L/fix.log" | cut -c1-300
node tools/regress/iphone.js "$P" --sizes=ses,i15h,i15s,maxh,i15c,maxc > "$L/iph.log" 2>&1; grep RESULT "$L/iph.log" | cut -c1-300
node tools/platform/p0.js "$P" --only=plain > "$L/p0.log" 2>&1; tail -1 "$L/p0.log" | cut -c1-300
node tools/regress/run-all.js "$P" --quick --log="$L/runall" > "$L/runall.log" 2>&1; grep -E "PASS|FAIL|SUMMARY" "$L/runall.log" | cut -c1-200
md5sum index.html; echo REGRESSION-DONE
