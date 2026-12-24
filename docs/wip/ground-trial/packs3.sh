#!/bin/bash
# packs3.sh <page>: pictures of the corrected ground against those of the ground before the correction
set -e; S=/tmp/claude-0/s/522468275694/scratchpad/ground; rm -rf $S/pk-final5 $S/judge3/s1 $S/judge3/s2; bash $S/shots.sh $1 $S/pk-final5
mkdir -p $S/judge3/s1/A $S/judge3/s1/B $S/judge3/s2/A $S/judge3/s2/B; cp $S/judge1/brief.md $S/judge3/
cp $S/pk-final4/*.png $S/judge3/s1/A/; cp $S/pk-final5/*.png $S/judge3/s1/B/; cp $S/pk-final4/*.png $S/judge3/s2/B/; cp $S/pk-final5/*.png $S/judge3/s2/A/
find $S/judge3 -exec touch -d "2026-12-23 08:00" {} +; ls $S/judge3/s1/*/ | grep -c png
