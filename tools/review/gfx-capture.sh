#!/bin/bash
# The graphics pack: gfx-capture.sh <out dir>. The game's art alone, through the photo harness at 1600x900: six
# battlefields across the ages, close-ups of fights (the field at about twice its size, no HUD), the units' and the
# towers' sheets of four ages, a chronicle's mosaic, the campaign map and the victory page. The same set every
# round, so rounds compare.
set -u
out=$1; mkdir -p "$out"
here=$(cd "$(dirname "$0")" && pwd); root=$(cd "$here/../.." && pwd)
scenes=(
  "01-field-erebuni-782bc|shot=battle&lv=erebuni&wave=3&nohud"
  "02-field-avarayr-451|shot=battle&lv=avarayr&wave=4&nohud"
  "03-field-sevan-921|shot=battle&lv=sevan&wave=4&nohud"
  "04-field-sis-1375|shot=battle&lv=sis&wave=5&nohud"
  "05-field-gyumri-1579|shot=battle&lv=gyumri&wave=5&nohud"
  "06-field-musadagh-1915|shot=battle&lv=musadagh&wave=5&open&nohud"
  "07-field-stepanakert-2023|shot=battle&lv=stepanakert23&wave=6&open&nohud"
  "08-closeup-avarayr|shot=battle&lv=avarayr&wave=4&nohud&zoom=2.3&cx=430&cy=400"
  "09-closeup-sevan|shot=battle&lv=sevan&wave=4&nohud&zoom=2.3&cx=640&cy=420"
  "10-closeup-stepanakert|shot=battle&lv=stepanakert23&wave=6&open&nohud&zoom=2.3&cx=640&cy=400"
  "11-units-early|shot=units&lv=avarayr"
  "12-units-late|shot=units&era0=5"
  "13-towers-early|shot=towers&lv=avarayr"
  "14-towers-late|shot=towers&lv=stepanakert23"
  "15-mosaic-chronicle|shot=brief&lv=ani"
  "16-campaign-map|shot=menu"
  "17-victory|shot=victory&lv=sevan"
  "18-battle-with-hud|shot=battle&lv=dvin&wave=6&banner"
  # (polish 357) night, which no round before 195 held: two fields in the last third of their battle and a close-up
  "19-field-night-ani-1064|shot=battle&lv=ani&wave=17&nohud"
  "20-field-night-shushi-2020|shot=battle&lv=shushi&wave=13&open&nohud"
  "21-closeup-night-ani|shot=battle&lv=ani&wave=17&nohud&zoom=2.3&cx=640&cy=400"
)
for s in "${scenes[@]}"; do
  n=${s%%|*}; q=${s#*|}
  node "$root/tools/shot.js" "$q" "$out/$n.png" 1600 900 > "$out/.$n.log" 2>&1 || echo "capture failed: $n ($(tail -1 "$out/.$n.log"))"
done
ls "$out"/*.png | wc -l
