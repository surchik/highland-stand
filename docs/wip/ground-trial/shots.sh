#!/bin/bash
# shots.sh <page> <out dir>: the ground trial's 15 pictures (three fields: day, dusk, night, close-up, phone)
export NODE_PATH=$(npm root -g); P=$1; O=$2; mkdir -p $O; R=/home/user/highland-stand
s() { SHOT_FILE=$P node $R/tools/shot.js "shot=battle&nohud&open&$2" $O/$1.png 1600 900 >$O/.$1.log 2>&1 || echo "FAILED $1: $(tail -1 $O/.$1.log)"; }
f() { SHOT_TOUCH=1 SHOT_DSF=3 SHOT_INSETS=59,59,21 SHOT_FILE=$P node $R/tools/shot.js "shot=battle&open&$2" $O/$1.png 852 393 >$O/.$1.log 2>&1 || echo "FAILED $1: $(tail -1 $O/.$1.log)"; }
s 01-erebuni-day "lv=erebuni&wave=3"; s 02-erebuni-dusk "lv=erebuni&wave=6"; s 03-erebuni-night "lv=erebuni&wave=10"; s 04-erebuni-close "lv=erebuni&wave=3&zoom=2.3&cx=560&cy=470"; f 05-erebuni-phone "lv=erebuni&wave=3"
s 06-sis-day "lv=sis&wave=5"; s 07-sis-dusk "lv=sis&wave=12"; s 08-sis-night "lv=sis&wave=18"; s 09-sis-close "lv=sis&wave=5&zoom=2.3&cx=900&cy=440"; f 10-sis-phone "lv=sis&wave=5"
s 11-stepanakert-day "lv=stepanakert23&wave=3"; s 12-stepanakert-dusk "lv=stepanakert23&wave=6"; s 13-stepanakert-night "lv=stepanakert23&wave=12"; s 14-stepanakert-close "lv=stepanakert23&wave=3&zoom=2.3&cx=640&cy=560"; f 15-stepanakert-phone "lv=stepanakert23&wave=3"
ls $O/*.png | wc -l
