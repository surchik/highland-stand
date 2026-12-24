#!/bin/bash
# packs2.sh <page>: takes both sets of pictures of <page> and lays out the two blind judgings
set -e; S0=/tmp/claude-0/s/522468275694/scratchpad; S=$S0/ground; P=$1
rm -rf $S/pk-final4 $S/pk21; bash $S/shots.sh $P $S/pk-final4
(cd /home/user/highland-stand && SHOT_FILE=$P bash tools/review/gfx-capture.sh $S/pk21)
# the victory page and the battle with the HUD vary by themselves from run to run: both packs get the same file
cp $S0/gfx-l/pk-new15f/17-*.png $S0/gfx-l/pk-new15f/18-*.png $S/pk21/
lay() { rm -rf $3/s1 $3/s2; mkdir -p $3/s1/A $3/s1/B $3/s2/A $3/s2/B; cp $1/*.png $3/s1/A/; cp $2/*.png $3/s1/B/; cp $1/*.png $3/s2/B/; cp $2/*.png $3/s2/A/; find $3 -exec touch -d "2026-12-23 08:00" {} +; }
lay $S/pk-base $S/pk-final4 $S/judge2; lay $S0/gfx-l/pk-new15f $S/pk21 $S/whole2
ls $S/judge2/s1/*/ $S/whole2/s2/*/ | grep -c png
for f in $S/pk21/*.png; do cmp -s $f $S0/gfx-l/pk-new15f/$(basename $f) || echo "differs: $(basename $f)"; done
