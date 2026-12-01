#!/usr/bin/env bash
# render-chunk.sh — driver render 1 chunk untuk GitHub Actions (CPU SwiftShader).
#
# Dipakai workflow render-tirukan.yml; BUKAN render-all.sh. render-all.sh
# menggantung di do_wait sampai http server mati — bash menunggu background
# job-nya saat exit (terverifikasi lokal 1 Des 2026: 3 frame selesai ~30 dtk,
# tapi skrip baru keluar setelah 5m31s, begitu server di-kill). Skrip ini
# mematikan server secara eksplisit SETELAH node selesai (sebelum exit),
# jadi langkah Actions keluar cepat.
#
# Penggunaan:
#   CHROME_PATH=/usr/bin/google-chrome-stable ./scripts/render-chunk.sh \
#       --seg 1 --frames 30-129 --out out/tirukan-b1a
# Env: PORT (default 8934), CHROME_PATH (wajib di Actions), ANGLE
#      (default swiftshader), SKIP_JPEG=1 (mode test: jangan konversi ke JPEG).
set -u
BASE="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${PORT:-8934}"
ANGLE="${ANGLE:-swiftshader}"
CHROME_PATH="${CHROME_PATH:-$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome}"
SKIP_JPEG="${SKIP_JPEG:-0}"
SEG=""; FRAMES=""; OUT=""
while [ $# -gt 0 ]; do
  case "$1" in
    --seg) SEG="$2"; shift 2 ;;
    --seg=*) SEG="${1#--seg=}"; shift ;;
    --frames) FRAMES="$2"; shift 2 ;;
    --frames=*) FRAMES="${1#--frames=}"; shift ;;
    --out) OUT="$2"; shift 2 ;;
    --out=*) OUT="${1#--out=}"; shift ;;
    *) echo "ERROR: argumen tidak dikenal: $1"; exit 2 ;;
  esac
done
[ -n "$SEG" ] && [ -n "$FRAMES" ] && [ -n "$OUT" ] || { echo "ERROR: butuh --seg N --frames F-G --out DIR"; exit 2; }
command -v node >/dev/null || { echo "ERROR: node tidak ditemukan"; exit 1; }
command -v ffmpeg >/dev/null || { echo "ERROR: ffmpeg tidak ditemukan"; exit 1; }
[ -x "$CHROME_PATH" ] || { echo "ERROR: Chrome tidak ditemukan di CHROME_PATH=$CHROME_PATH"; exit 1; }

# 1) server (bila belum jalan) — disown supaya keluar dari job table bash.
if ! curl -s -o /dev/null "http://127.0.0.1:$PORT/scenes/render.html"; then
  echo "menyalakan http server di $BASE (port $PORT)..."
  (cd "$BASE" && setsid nohup python3 -m http.server "$PORT" >/tmp/http8934.log 2>&1 < /dev/null &)
  disown || true
  for _ in $(seq 1 40); do
    curl -s -o /dev/null "http://127.0.0.1:$PORT/scenes/render.html" && break
    sleep 0.5
  done
fi
curl -s -o /dev/null "http://127.0.0.1:$PORT/scenes/render.html" \
  || { echo "ERROR: http server port $PORT tidak jalan (cek /tmp/http8934.log)"; exit 1; }
curl -s "http://127.0.0.1:$PORT/audio/voice_timeline.json" | head -c 200; echo

# 2) render via CDP script (SwiftShader — JANGAN Vulkan/ANGLE; shader scene
#    TIDAK VALID di ANGLE/Vulkan/T4: "Shader Error 1282", "Internal Vulkan
#    error (-13)", frame hitam + main() tak selesai dalam 300 dtk, 1 Des 2026).
CHROME_PATH="$CHROME_PATH" ANGLE="$ANGLE" PORT="$PORT" \
  node "$BASE/scripts/render-frames.mjs" --seg "$SEG" --frames "$FRAMES" --out "$OUT"
RC=$?

# 3) matikan server eksplisit SEBELUM exit (jangan andalkan bash; pola pkill
#    aman di sini: perintah ini jalan dari file .sh, bukan dari baris perintah
#    yang memuat pola — beda dengan bug sel 4 notebook Colab).
pkill -f "http.server 893[4]" 2>/dev/null || true
sleep 1

# 4) PNG -> JPEG q:v 3 (~kualitas 85, pola Burj) supaya artifact muat di jatah
#    500 MB akun Free: PNG 1080x1920 ~940 KB x 1192 = ~1,1 GB; JPEG q3
#    ~158 KB x 1192 = ~188 MB (terukur lokal 1 Des 2026). assemble.sh menerima
#    .jpg — symlink memakai ekstensi asli sumbernya (ffmpeg image2 memilih
#    decoder dari ekstensi, bukan isi file).
if [ "$SKIP_JPEG" != "1" ]; then
  echo "--- konversi PNG -> JPEG (q:v 3) ---"
  N=0; SMALL=0
  for png in "$OUT"/b*/f_*.png; do
    [ -f "$png" ] || continue
    jpg="${png%.png}.jpg"
    ffmpeg -v error -y -i "$png" -q:v 3 "$jpg" || { echo "ERROR: konversi gagal: $png"; exit 1; }
    rm -f "$png"
    N=$((N+1))
    SZ=$(stat -c%s "$jpg")
    [ "$SZ" -lt 15000 ] && SMALL=$((SMALL+1))
  done
  echo "JPEG: $N file | <15 KB (mencurigakan): $SMALL"
  [ "$N" -gt 0 ] || { echo "ERROR: tidak ada PNG yang dikonversi"; exit 1; }
  [ "$SMALL" -eq 0 ] || echo "PERINGATAN: $SMALL JPEG <15 KB — cek manual"
fi

exit $RC
