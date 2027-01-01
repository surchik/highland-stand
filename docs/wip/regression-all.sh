#!/bin/bash
# The full regression of one page, one job after another (about 60 minutes; run nothing else beside it: the self-tests
# have a time budget). Usage: bash docs/wip/regression-all.sh <folder for the logs>, from the repository's root.
# The last line is the verdict, and the exit code is the number of jobs that failed: up to polish 390 it ended with the
# suites' "16/16 passed" and 0 even when a self-test above them had failed
export NODE_PATH=$(npm root -g); L=${1:?a folder for the logs}; mkdir -p "$L"; P=$PWD/index.html; BAD=()
SIZES=--sizes=ses,i15h,i15s,maxh,i15c,maxc
# job <name> <filter for the lines to show> <command...>: its log in $L/<name>.log, its failure kept for the verdict
job() { local n=$1 f=$2; shift 2; "$@" > "$L/$n.log" 2>&1; local c=$?; grep -E "$f" "$L/$n.log" | cut -c1-300 | sed "s/^/$n: /"; [ $c -eq 0 ] || { BAD+=("$n"); echo "$n: exit code $c"; }; }
M=$(md5sum < index.html); echo "page ${M%% *}"
job parse . node deploy/check-page.js index.html
job unit RESULT node tools/platform/unit.js "$P"
job sql RESULT node tools/platform/sql-tests.js
for s in 1 3 2; do job s$s "^suite $s: (PASS|FAIL)" timeout 560 node tools/selftest.js --suite=$s "$P"; done
job fix RESULT node tools/run-fixtures.js check "$P"
job iph RESULT node tools/regress/iphone.js "$P" $SIZES
HS_FACE=noto job iph-noto RESULT node tools/regress/iphone.js "$P" $SIZES
job p0 RESULT node tools/platform/p0.js "$P" --only=plain
job runall "PASS|FAIL|SUMMARY" node tools/regress/run-all.js "$P" --quick --log="$L/runall"
[ "$M" = "$(md5sum < index.html)" ] || BAD+=("the page changed while it was tested")
if [ ${#BAD[@]} -eq 0 ]; then echo "REGRESSION PASS"; else echo "REGRESSION FAIL: ${BAD[*]}"; fi
exit ${#BAD[@]}
