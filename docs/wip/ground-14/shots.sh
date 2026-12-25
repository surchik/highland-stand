#!/bin/bash
# shots.sh <page> <out dir> "<fields>": five pictures a field: day, dusk, night, close-up, phone
export NODE_PATH=$(npm root -g); P=$1; O=$2; mkdir -p $O; R=/home/user/highland-stand
declare -A N=([erebuni]=10 [tushpa]=12 [avarayr]=14 [dvin]=11 [tashir]=12 [sevan]=15 [ani]=18 [mari]=12 [sis]=20 [gyumri]=13 [halidzor]=14 [van]=18 [musadagh]=16 [sardarapat]=20 [stepanakert92]=14 [shushi]=14 [stepanakert23]=12)
s() { SHOT_FILE=$P timeout 180 node $R/tools/shot.js "shot=battle&nohud&open&$2" $O/$1.png 1600 900 >$O/.$1.log 2>&1 || echo "FAILED $1: $(tail -1 $O/.$1.log)"; }
f() { SHOT_TOUCH=1 SHOT_DSF=3 SHOT_INSETS=59,59,21 SHOT_FILE=$P timeout 180 node $R/tools/shot.js "shot=battle&open&$2" $O/$1.png 852 393 >$O/.$1.log 2>&1 || echo "FAILED $1: $(tail -1 $O/.$1.log)"; }
for l in $3; do n=${N[$l]}; d=$(( (n+2)/4 )); [ $d -lt 3 ] && d=3
s $l-1day "lv=$l&wave=$d"; s $l-2dusk "lv=$l&wave=$(( n*6/10 ))"; s $l-3night "lv=$l&wave=$(( n*19/20 ))"; s $l-4close "lv=$l&wave=$d&zoom=2.3&cx=640&cy=480"; f $l-5phone "lv=$l&wave=$d"; done
ls $O/*.png | wc -l
