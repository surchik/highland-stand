#!/bin/bash
# One round of independent review of the game's screens: review.sh <round dir> [page]
# Captures the pack (capture.sh), then asks two fresh reviewers (new `claude -p` sessions that have seen nothing of the
# making) to score it from brief.md. Replies land in <round dir>/a.json and b.json. Reviewers run inside the pack.
set -u
rd=$1; here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$rd"; pack=$rd/pack
bash "$here/capture.sh" "$pack" > "$rd/capture.log" 2>&1
one() {
  who=$1
  (cd "$pack" && timeout 1800 claude -p "$(cat "$here/brief.md")

PACK = $pack" --allowedTools "Read,Glob" > "$rd/$who.txt" 2> "$rd/$who.err")
  python3 - "$rd/$who.txt" "$rd/$who.json" <<'P'
import json, re, sys
t = open(sys.argv[1]).read()
m = re.search(r"\{.*\}", t, re.S)
try: j = json.loads(m.group(0))
except Exception: j = {"error": "no JSON in the reply", "raw": t[-600:]}
json.dump(j, open(sys.argv[2], "w"), ensure_ascii=False, indent=1)
print(sys.argv[2].split("/")[-1], {k: j.get(k) for k in ("visual", "layout", "clarity", "mobile", "polish", "story", "overall")} if "error" not in j else j["error"])
P
}
one a & one b & wait
echo REVIEW DONE
