#!/bin/bash
# whole-packs.sh <new page>: the usual 21 pictures of polish 362 (before the fourteen fields) and of <new page>, laid out twice with the labels swapped
set -e; S0=/tmp/claude-0/s/522468275694/scratchpad; G=$S0/g14; W=$G/whole; cd /home/user/highland-stand; export NODE_PATH=$(npm root -g)
rm -rf $W; mkdir -p $W/{s1,s2}/{A,B}; git show 21c2969:index.html > $G/p362.html
SHOT_FILE=$G/p362.html bash tools/review/gfx-capture.sh $W/old; SHOT_FILE=$1 bash tools/review/gfx-capture.sh $W/new
cp $W/old/*.png $W/s1/A/; cp $W/new/*.png $W/s1/B/; cp $W/old/*.png $W/s2/B/; cp $W/new/*.png $W/s2/A/; cp $S0/ground/whole2/brief.md $W/
find $W/s1 $W/s2 $W/brief.md -exec touch -d "2026-12-24 08:00" {} +
for f in $W/new/*.png; do cmp -s $f $W/old/$(basename $f) && echo "same: $(basename $f)"; done; ls $W/s*/*/ | grep -c png
