#!/bin/bash
# The review pack: capture.sh <out dir> [page]. A fixed set of the player's screens (the photo harness, tools/shot.js)
# at a desktop window (1600x900) and an iPhone 15 held sideways from the Home Screen (852x393), named so a reviewer
# can say which they mean. The same set every round, so rounds compare.
set -u
out=$1; mkdir -p "$out"
here=$(cd "$(dirname "$0")" && pwd); root=$(cd "$here/../.." && pwd)
scenes=(
  "01-title|shot=menu"
  "02-chronicle|shot=brief&lv=ani"
  "03-battle-early|shot=battle&lv=erebuni&wave=1"
  "04-battle-mid|shot=battle&lv=avarayr&wave=3"
  "05-battle-late|shot=battle&lv=stepanakert92&wave=8&open&lives=6"
  "06-tower-panel|shot=battle&lv=tushpa&wave=3&panel=1"
  "07-commander-banner|shot=battle&lv=dvin&wave=6&banner"
  "08-trick-card|shot=battle&lv=sevan&wave=3&trick=card&card=ambush"
  "09-victory|shot=victory&lv=sevan"
  "10-defeat|shot=defeat&lv=mari"
  "11-council|shot=council&own=2,1,0,1,0"
  "12-daily|shot=daily"
  "13-chronicle-next-page|shot=brief&lv=ani&leaf=1"
  "14-battle-between-waves|shot=battle&lv=erebuni&wave=1&calm"
  # (polish 357) night: the last third of every battle is fought after dark (night begins at 0.66 of the waves) and
  # no round before 195 ever saw it: the latest frame was Stepanakert 1992 at wave 8 of 14, which is dusk
  "15-battle-night|shot=battle&lv=sevan&wave=14"
)
for s in "${scenes[@]}"; do
  n=${s%%|*}; q=${s#*|}
  for sz in "desk 1600 900" "phone 852 393"; do
    set -- $sz
    t=0; [ "$1" = phone ] && t=1
    # (round 22 on: the phone's screens at the phone's own 3x density, as a screenshot taken on the device is)
    d=0; [ "$1" = phone ] && d=3
    # (round 81 on: a phone's screens with the safe-area insets an iPhone 15 reports held sideways from the Home Screen)
    ins=""; [ "$1" = phone ] && ins="59,59,21"
    SHOT_INSETS=$ins SHOT_DSF=$d SHOT_TOUCH=$t node "$root/tools/shot.js" "$q" "$out/$n-$1.png" $2 $3 > "$out/.$n-$1.log" 2>&1 || echo "capture failed: $n $1 ($(tail -1 "$out/.$n-$1.log"))"
  done
done
ls "$out"/*.png | wc -l
