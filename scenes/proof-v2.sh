#!/usr/bin/env bash
# Proof v2: 1 frame per beat di WAKTU ABSOLUT representatif (brief rebuild):
#   B1 t=2   -> seg1 f45    B2 t=13 -> seg2 f107   B3 t=22 -> seg3 f111
#   B4 t=30  -> seg4 f121   B5 t=39 -> seg5 f153   B5 tabrakan t=41 -> seg5 f213
# Jalur CDP render-frames.mjs (terbukti) + server 8934. Output:
#   proof/proof-v2-b01..b05.png + proof-v2-b05-crash.png
# Penggunaan: ./proof-v2.sh  (dari folder scenes/)
set -u
BASE="$HOME/workspace/tirukan-87qq6Mzz2D8"
PORT=8934
TMP=/tmp/proofv2
rm -rf "$TMP"; mkdir -p "$TMP" "$BASE/proof"
if ! curl -s -o /dev/null "http://127.0.0.1:$PORT/scenes/render.html"; then
  (cd "$BASE" && setsid nohup python3 -m http.server $PORT >/tmp/http8934.log 2>&1 < /dev/null &)
  sleep 1
fi
render_one() { # seg frame outname
  node "$BASE/scripts/render-frames.mjs" --seg "$1" --frames "$2-$2" --out "$TMP" 2>&1 | tail -2
  cp "$TMP/b$1/f_$(printf '%04d' "$2").png" "$BASE/proof/$3"
  echo "$3 size=$(stat -c%s "$BASE/proof/$3")"
}
render_one 1 45  proof-v2-b01.png
render_one 2 107 proof-v2-b02.png
render_one 3 111 proof-v2-b03.png
render_one 4 121 proof-v2-b04.png
render_one 5 153 proof-v2-b05.png
render_one 5 213 proof-v2-b05-crash.png
echo "SELESAI proof v2"
