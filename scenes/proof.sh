#!/usr/bin/env bash
# Render proof frame per beat (1 frame di tengah beat) + momen tabrakan B5.
# Server root = folder tirukan-87qq6Mzz2D8/ (port 8933) supaya
# ../audio/voice_timeline.json terjangkau bila sudah ada.
# Penggunaan: ./proof.sh [beat ...]  (tanpa argumen = semua 5 beat + tabrakan)
set -u
BASE="$HOME/workspace/tirukan-87qq6Mzz2D8"
CHROME="$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"
PORT=8934
# frame tengah beat (durasi provisional: B1 8, B2 9, B3 8, B4 7, B5 8 dtk)
declare -A F=( [1]=120 [2]=135 [3]=120 [4]=105 [5]=120 )
SEGS="${*:-1 2 3 4 5}"
if ! curl -s -o /dev/null "http://127.0.0.1:$PORT/scenes/render.html"; then
  # setsid = lepas total dari shell ini (lihat render-all.sh: server `nohup &`
  # biasa membuat bash menunggu dan skrip menggantung setelah frame selesai).
  (cd "$BASE" && setsid nohup python3 -m http.server $PORT >/tmp/http8934.log 2>&1 < /dev/null &)
  sleep 1
fi
mkdir -p "$BASE/proof"
for S in $SEGS; do
  SS=$(printf "%02d" "$S")
  OUT="$BASE/proof/proof-b$SS.png"
  TITLE=$("$CHROME" --headless=new --no-sandbox --use-angle=swiftshader --enable-unsafe-swiftshader \
    --window-size=1080,1920 --hide-scrollbars --virtual-time-budget=15000 \
    --dump-dom "http://127.0.0.1:$PORT/scenes/render.html?seg=$S&frame=${F[$S]:-120}" 2>/dev/null \
    | grep -o "<title>[^<]*</title>")
  "$CHROME" --headless=new --no-sandbox --use-angle=swiftshader --enable-unsafe-swiftshader \
    --window-size=1080,1920 --hide-scrollbars --virtual-time-budget=15000 \
    --screenshot="$OUT" "http://127.0.0.1:$PORT/scenes/render.html?seg=$S&frame=${F[$S]:-120}" 2>/dev/null
  echo "b$SS frame=${F[$S]:-120} size=$(stat -c%s "$OUT") $TITLE"
done
# momen tabrakan B5: frame 200 (t=6.67 dtk, u=0.83 — sesudah shakeAt 0.72)
OUT="$BASE/proof/proof-b05-crash.png"
TITLE=$("$CHROME" --headless=new --no-sandbox --use-angle=swiftshader --enable-unsafe-swiftshader \
  --window-size=1080,1920 --hide-scrollbars --virtual-time-budget=15000 \
  --dump-dom "http://127.0.0.1:$PORT/scenes/render.html?seg=5&frame=200" 2>/dev/null \
  | grep -o "<title>[^<]*</title>")
"$CHROME" --headless=new --no-sandbox --use-angle=swiftshader --enable-unsafe-swiftshader \
  --window-size=1080,1920 --hide-scrollbars --virtual-time-budget=15000 \
  --screenshot="$OUT" "http://127.0.0.1:$PORT/scenes/render.html?seg=5&frame=200" 2>/dev/null
echo "b05-crash frame=200 size=$(stat -c%s "$OUT") $TITLE"
