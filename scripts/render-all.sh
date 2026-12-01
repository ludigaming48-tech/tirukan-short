#!/usr/bin/env bash
# render-all.sh — driver render penuh tiruan Bookshelf 87qq6Mzz2D8 (5 beat, 1080x1920).
# 1) nyalakan http server (root = folder tirukan-87qq6Mzz2D8/, port 8934)
# 2) panggil render-frames.mjs (Node, tanpa dependensi berbayar)
# 3) cek tiap PNG >50 KB (frame hitam/hampir kosong ketahuan di sini)
#
# Lokal (CPU SwiftShader, lambat — hanya untuk tes segmen pendek):
#   ./render-all.sh --seg 1
#   MAXF=3 ./render-all.sh --seg 5
# Colab T4 (parent dispatch; setup driver Vulkan dulu per skill colab-gpu-render):
#   CHROME_PATH=/usr/bin/google-chrome-stable ANGLE=vulkan ./render-all.sh --seg all
#   CHROME_PATH=/usr/bin/google-chrome-stable ANGLE=vulkan ./render-all.sh --seg 3
# Tes 1 frame (dipakai README Colab langkah 3 — baca string renderer dari log):
#   CHROME_PATH=/usr/bin/google-chrome-stable ANGLE=vulkan ./render-all.sh --seg 1 --frames 30-30
#
# ANGKA: total_dur=42,402 dtk x 30 fps = 1.272 frame VIDEO; render per beat
# menghasilkan 1.192 frame (B1 259 + B2 257 + B3 222 + B4 228 + B5 226).
# Sisanya 80 frame = lead-in 0,5 dtk (15) + jeda 0,3 dtk x 4 (36) + tail 1,0 dtk
# (30) — diisi frame TAHAN (hold/tpad) oleh scripts/assemble.sh saat assemble.
set -u
BASE="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${PORT:-8934}"
OUT="${OUT:-$BASE/frames}"
CHROME_PATH="${CHROME_PATH:-$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome}"
ANGLE="${ANGLE:-swiftshader}"

# --- parse argumen: --seg N | --seg=N | N | all [--frames F | --frames F-G] ---
SEG="all"; FRAMES=""
while [ $# -gt 0 ]; do
  case "$1" in
    --seg)      [ $# -ge 2 ] || { echo "ERROR: --seg butuh nilai"; exit 2; }; SEG="$2"; shift 2 ;;
    --seg=*)    SEG="${1#--seg=}"; shift ;;
    --frames)   [ $# -ge 2 ] || { echo "ERROR: --frames butuh nilai"; exit 2; }; FRAMES="$2"; shift 2 ;;
    --frames=*) FRAMES="${1#--frames=}"; shift ;;
    -h|--help)  sed -n '2,20p' "$0"; exit 0 ;;
    *)          SEG="$1"; shift ;;
  esac
done
[ -z "$SEG" ] && SEG="all"

command -v node >/dev/null || { echo "ERROR: node tidak ditemukan"; exit 1; }
command -v curl >/dev/null || { echo "ERROR: curl tidak ditemukan"; exit 1; }
[ -x "$CHROME_PATH" ] || { echo "ERROR: Chrome tidak ditemukan di CHROME_PATH=$CHROME_PATH"; exit 1; }
case "$ANGLE" in swiftshader|vulkan) ;; *) echo "ERROR: ANGLE harus swiftshader|vulkan (dapat: $ANGLE)"; exit 2 ;; esac

if ! curl -s -o /dev/null "http://127.0.0.1:$PORT/scenes/render.html"; then
  echo "menyalakan http server di $BASE (port $PORT)..."
  # setsid = lepas total dari shell ini. Server hasil `nohup ... &` biasa tetap
  # jadi anak bash dan bash MENUNGGU-nya saat skrip selesai — skrip menggantung
  # ~8 menit setelah frame terakhir tertulis (terverifikasi lokal 1 Des 2026;
  # proof.sh mengalami hal yang sama). Dengan setsid server jadi anak init.
  (cd "$BASE" && setsid nohup python3 -m http.server "$PORT" >/tmp/http8934.log 2>&1 < /dev/null &)
  for _ in $(seq 1 20); do
    curl -s -o /dev/null "http://127.0.0.1:$PORT/scenes/render.html" && break
    sleep 0.5
  done
fi
curl -s -o /dev/null "http://127.0.0.1:$PORT/scenes/render.html" \
  || { echo "ERROR: http server port $PORT tidak jalan (cek /tmp/http8934.log)"; exit 1; }
curl -s "http://127.0.0.1:$PORT/audio/voice_timeline.json" | head -c 200; echo

EXTRA=()
[ -n "$FRAMES" ] && EXTRA+=(--frames "$FRAMES")
CHROME_PATH="$CHROME_PATH" ANGLE="$ANGLE" PORT="$PORT" \
  node "$BASE/scripts/render-frames.mjs" --seg "$SEG" --out "$OUT" "${EXTRA[@]}"
RC=$?

echo "--- cek PNG ---"
if [ ! -d "$OUT" ]; then echo "ERROR: folder output $OUT tidak ada — render tidak jalan"; exit 1; fi
BAD=$(find "$OUT" -name '*.png' -size -50k | head -20)
N=$(find "$OUT" -name '*.png' | wc -l)
SMALL=$(find "$OUT" -name '*.png' -size -50k | wc -l)
echo "total PNG: $N | <50 KB (mencurigakan): $SMALL"
[ -n "$BAD" ] && { echo "$BAD"; echo "ULANG segmen yang berisi file di atas dengan: $0 --seg <nomor>"; }
exit $RC
