#!/bin/bash
# packs.sh <polish> <old pics dir> <new pics dir>: two blind sets out of the day, night, close-up and phone pictures (dusk is left out); set s1 has the old page as A, s2 as B
set -e; G=/tmp/claude-0/s/522468275694/scratchpad/g14; J=$G/judge$1; rm -rf $J; mkdir -p $J/s1/A $J/s1/B $J/s2/A $J/s2/B
for f in $2/*.png; do n=$(basename $f); case $n in *2dusk*) continue;; esac; [ -f $3/$n ] || { echo "missing $n"; exit 1; }; cp $f $J/s1/A/; cp $3/$n $J/s1/B/; cp $f $J/s2/B/; cp $3/$n $J/s2/A/; done
cp /home/user/highland-stand/docs/wip/ground-14/judge-brief.md $J/brief.md; find $J -exec touch -d "2026-12-23 08:00" {} +; ls $J/s1/A | wc -l
