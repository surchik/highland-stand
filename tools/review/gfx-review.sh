#!/bin/bash
# One round of independent graphics review: gfx-review.sh <round dir> [model]
# Captures the graphics pack, then asks two fresh reviewers on the given model (default claude-fable-5-2: the owner
# asked for the graphics to be reviewed on Fable 5.2) to score it from gfx-brief.md. Replies: <round dir>/a.json, b.json.
set -u
rd=$1; model=${2:-claude-fable-5-2}; here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$rd"; pack=$rd/pack
bash "$here/gfx-capture.sh" "$pack" > "$rd/capture.log" 2>&1
one() {
  who=$1
  (cd "$pack" && timeout 2400 claude -p "$(cat "$here/gfx-brief.md")

PACK = $pack" --model "$model" --allowedTools "Read,Glob" > "$rd/$who.txt" 2> "$rd/$who.err")
  python3 - "$rd/$who.txt" "$rd/$who.json" <<'P'
import json, re, sys
t = open(sys.argv[1]).read()
m = re.search(r"\{.*\}", t, re.S)
try: j = json.loads(m.group(0))
except Exception: j = {"error": "no JSON in the reply", "raw": t[-600:]}
json.dump(j, open(sys.argv[2], "w"), ensure_ascii=False, indent=1)
print(sys.argv[2].split("/")[-1], {k: j.get(k) for k in ("identity", "terrain", "figures", "buildings", "readability", "finish", "ui_art", "overall")} if "error" not in j else j["error"])
P
}
one a & one b & wait
echo REVIEW DONE
