#!/usr/bin/env bash
# assemble.sh — rakit video final tiruan Bookshelf 87qq6Mzz2D8 dari frame + VO.
#
# Input : frames/b1..b5/*.png atau *.jpg (1080x1920 @30fps, urutan beat B1..B5)
#         — frame .jpg dari artifact GitHub Actions (konversi PNG->JPEG q:v 3
#         supaya artifact muat di jatah 500 MB; ffmpeg image2 memilih decoder
#         dari EKSTENSI, bukan isi file — jadi symlink HARUS memakai ekstensi
#         asli sumbernya, bukan .png untuk semuanya; terverifikasi 1 Des 2026:
#         JPEG bernama f_00000.png gagal "Invalid PNG signature")
#         audio/voice_full.wav (VO, total_dur dari audio/voice_timeline.json)
#         audio/music/music-bed.mp3 (musik latar, loop)
#         audio/sfx/*.mp3 + audio/sfx-plan.tsv (SFX di detik absolut,
#         kolom dipisah "|": file|start|gain_db|dur|skip|catatan)
# Output: tirukan-87qq6Mzz2D8-final-9x16.mp4 (H.264 1080x1920 30fps + AAC,
#         loudnorm 2-pass -14 LUFS)
#         tirukan-87qq6Mzz2D8-final-9x16.loudnorm.json (hasil ukur loudnorm)
#
# Alur audio: VO (0 dB) + musik (-23 dB, loop) + SFX (per sfx-plan.tsv, adelay
# detik absolut) -> mix.wav -> loudnorm ukur -> encode final dengan loudnorm
# linear=true. Video: frame b1..b5 disusun berurutan jadi satu sekuens, DILENGKAPI
# holds sinkron VO dari voice_timeline.json — lead-in sebelum B1 (frame pertama
# B1 ditahan), jeda 0,3 dtk antar beat (frame terakhir beat ditahan), tail
# setelah B5 — supaya tiap beat mulai TEPAT di detik VO-nya. Tanpa holds ini
# visual lari sampai 1,7 dtk lebih awal dari VO di B5 (terukur 1 Des 2026:
# B5 video 32,182 dtk vs VO 33,882 dtk). tpad tetap jadi jaring pengaman bila
# frame masih kurang dari total_dur*30; bila lebih, video dipotong ke total_dur.
#
# Idempotent: boleh dijalankan ulang; output ditimpa, temp dibersihkan.
# Gagal jelas (exit != 0 + pesan ERROR) bila prasyarat / frame / audio kurang.
set -u
BASE="$(cd "$(dirname "$0")/.." && pwd)"
# Semua path bisa dioverride env (untuk tes pipeline tanpa menyentuh folder asli):
FRAMES="${FRAMES:-$BASE/frames}"
SEQ="${SEQ:-$BASE/.assemble-seq}"
VO="${VO:-$BASE/audio/voice_full.wav}"
MUSIC="${MUSIC:-$BASE/audio/music/music-bed.mp3}"
PLAN="${PLAN:-$BASE/audio/sfx-plan.tsv}"
TIMELINE="${TIMELINE:-$BASE/audio/voice_timeline.json}"
OUT="${OUT:-$BASE/tirukan-87qq6Mzz2D8-final-9x16.mp4}"
LOUDJSON="${LOUDJSON:-$BASE/tirukan-87qq6Mzz2D8-final-9x16.loudnorm.json}"
TMP="$(mktemp -d /tmp/tirukan-assemble.XXXXXX)"
MIX="$TMP/mix.wav"
trap 'rm -rf "$TMP" "$SEQ"' EXIT

fail() { echo "ERROR: $*" >&2; exit 1; }
note() { echo "== $*"; }

# ---------- 1. prasyarat ----------
for c in ffmpeg ffprobe python3; do
  command -v "$c" >/dev/null || fail "$c tidak ditemukan di PATH"
done
[ -f "$VO" ] || fail "VO tidak ada: $VO"
[ -f "$MUSIC" ] || fail "musik latar tidak ada: $MUSIC"
[ -f "$PLAN" ] || fail "rencana SFX tidak ada: $PLAN"
[ -f "$TIMELINE" ] || fail "timeline VO tidak ada: $TIMELINE"
[ -d "$FRAMES" ] || fail "folder frame tidak ada: $FRAMES"
TOTAL_DUR="$(python3 -c "import json;print(json.load(open('$TIMELINE'))['total_dur'])")"
VO_DUR="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$VO")"
note "VO: ${VO_DUR} dtk | musik: $(basename "$MUSIC") | target video: ${TOTAL_DUR} dtk"
python3 - "$VO_DUR" "$TOTAL_DUR" <<'PYEOF'
import sys
vo, tot = float(sys.argv[1]), float(sys.argv[2])
assert abs(vo - tot) < 0.5, "durasi voice_full.wav %.2f != total_dur timeline %.2f" % (vo, tot)
print("VO cocok dengan timeline: %.2f dtk" % vo)
PYEOF
[ $? -eq 0 ] || fail "VO tidak cocok dengan timeline"

# ---------- 2. susun urutan frame absolut (dengan holds sinkron VO) ----------
note "menyusun urutan frame b1..b5 ..."
rm -rf "$SEQ"; mkdir -p "$SEQ"
# Holds dari timeline: LEAD (lead-in sblm B1), G1..G4 (jeda antar beat),
# TAILH (tail stlh B5). Fallback 0 semua (perilaku lama) bila tak terbaca.
read -r LEAD G1 G2 G3 G4 TAILH <<< "$(python3 - "$TIMELINE" <<'PYEOF'
import json, sys
try:
    tl = json.load(open(sys.argv[1]))
    segs = tl['segments']
    lead = round(segs[0]['start'] * 30)
    gaps = [round((segs[i+1]['start'] - (segs[i]['start'] + segs[i]['dur'])) * 30) for i in range(len(segs)-1)]
    tail = round((tl['total_dur'] - tl['vo_end']) * 30)
    print(lead, *gaps, tail)
except Exception:
    print('0 0 0 0 0 0')
PYEOF
)"
GAPS=("$G1" "$G2" "$G3" "$G4")
note "holds sinkron VO (frame): lead=$LEAD gap=${GAPS[*]} tail=$TAILH"
# Ekstensi ditentukan dari frame pertama B1 (dipakai juga untuk lead-in).
FIRST_B1="$(find "$FRAMES/b1" -maxdepth 1 -type f \( -iname '*.png' -o -iname '*.jpg' -o -iname '*.jpeg' \) -print0 | sort -zV | tr '\0' '\n' | head -1)"
[ -n "$FIRST_B1" ] || fail "tidak ada frame di $FRAMES/b1"
SEQEXT="$(echo "${FIRST_B1##*.}" | tr 'A-Z' 'a-z')"; [ "$SEQEXT" = "jpeg" ] && SEQEXT="jpg"
i=0
hold() { # hold <file> <jumlah> — tahan 1 frame sebanyak N frame
  local f="$1" n="$2" k
  for ((k=0; k<n; k++)); do ln -s "$f" "$SEQ/f_$(printf '%05d' "$i").$SEQEXT"; i=$((i+1)); done
}
[ "$LEAD" -gt 0 ] && hold "$FIRST_B1" "$LEAD"
bi=0
for b in b1 b2 b3 b4 b5; do
  d="$FRAMES/$b"
  [ -d "$d" ] || fail "folder beat tidak ada: $d"
  n=0; LAST=""
  while IFS= read -r -d '' png; do
    [ -s "$png" ] || fail "frame kosong: $png"
    ext="$(echo "${png##*.}" | tr 'A-Z' 'a-z')"
    case "$ext" in png|jpg|jpeg) [ "$ext" = "jpeg" ] && ext="jpg";; *) fail "ekstensi frame tidak didukung: $png";; esac
    [ "$ext" = "$SEQEXT" ] || fail "ekstensi frame campur ($ext vs $SEQEXT) — samakan dulu"
    LAST="$png"
    ln -s "$png" "$SEQ/f_$(printf '%05d' "$i").$ext"
    i=$((i+1)); n=$((n+1))
  done < <(find "$d" -maxdepth 1 -type f \( -iname '*.png' -o -iname '*.jpg' -o -iname '*.jpeg' \) -print0 | sort -zV)
  [ "$n" -gt 0 ] || fail "tidak ada frame di $d"
  echo "  $b: $n frame"
  # jeda antar beat: tahan frame terakhir beat ini (bukan B5 — tail di bawah)
  if [ "$bi" -lt 4 ] && [ "${GAPS[$bi]}" -gt 0 ]; then hold "$LAST" "${GAPS[$bi]}"; fi
  bi=$((bi+1))
done
# tail setelah B5: tahan frame terakhir (tpad di bawah menahan sisanya bila kurang)
[ "$TAILH" -gt 0 ] && hold "$LAST" "$TAILH"
NSEQ="$i"
NEED="$(python3 -c "import math;print(math.ceil(float('$TOTAL_DUR')*30))")"
note "total frame: $NSEQ (butuh $NEED untuk ${TOTAL_DUR} dtk @30fps) | ekstensi: $SEQEXT"
# cek dimensi frame pertama
DIM="$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "$SEQ/f_00000.$SEQEXT")"
[ "$DIM" = "1080,1920" ] || fail "dimensi frame bukan 1080x1920 (dapat: $DIM)"
# tpad bila frame kurang; -t memotong bila frame lebih
if [ "$NSEQ" -lt "$NEED" ]; then
  PAD="$(python3 -c "print(round(float('$TOTAL_DUR') - $NSEQ/30.0, 3))")"
  note "frame kurang $((NEED-NSEQ)) — tahan frame terakhir ${PAD} dtk"
  VFILTER="tpad=stop_mode=clone:stop_duration=${PAD},fps=30"
else
  VFILTER="fps=30"
fi

# ---------- 3. baca rencana SFX ----------
# Format plan: dipisah "|" (BUKAN tab — bash `read` menggabungkan field kosong
# bila pemisahnya tab/spasi). Kolom: file | start_detik | gain_db |
# dur_detik (kosong=utuh) | skip_detik (kosong=0, potong awal file) | catatan
declare -a SFX_FILES SFX_START SFX_GAIN SFX_DUR SFX_SKIP
while IFS='|' read -r f start gain dur skip _rest; do
  f="$(echo "$f" | sed 's/^ *//;s/ *$//')"; start="$(echo "$start" | tr -d ' ')"
  gain="$(echo "$gain" | tr -d ' ')"; dur="$(echo "$dur" | tr -d ' ')"; skip="$(echo "$skip" | tr -d ' ')"
  [ -z "$f" ] && continue
  case "$f" in \#*) continue;; esac
  [ -f "$BASE/audio/sfx/$f" ] || fail "file SFX tidak ada: audio/sfx/$f (baris rencana: $f)"
  SFX_FILES+=("$f"); SFX_START+=("$start"); SFX_GAIN+=("$gain"); SFX_DUR+=("$dur"); SFX_SKIP+=("$skip")
done < "$PLAN"
note "SFX: ${#SFX_FILES[@]} penempatan dari $PLAN"

# ---------- 4. mix audio -> mix.wav ----------
note "mix audio: VO + musik loop + ${#SFX_FILES[@]} SFX..."
INPUTS=(-i "$VO" -stream_loop -1 -t "$TOTAL_DUR" -i "$MUSIC")
for f in "${SFX_FILES[@]}"; do INPUTS+=(-i "$BASE/audio/sfx/$f"); done

db2lin() { awk -v db="$1" 'BEGIN{printf "%.5f", 10^(db/20)}'; }
FC="[0:a]aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=${TOTAL_DUR},volume=1.0[vo];"
FC+="[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=$(db2lin -23)[mus];"
LABELS="[vo][mus]"
idx=2
for i in "${!SFX_FILES[@]}"; do
  g="$(db2lin "${SFX_GAIN[$i]}")"
  ms="$(awk -v s="${SFX_START[$i]}" 'BEGIN{printf "%d", s*1000+0.5}')"
  chain="aresample=48000,aformat=channel_layouts=stereo,volume=${g}"
  sk="${SFX_SKIP[$i]:-0}"
  if [ -n "${SFX_DUR[$i]}" ]; then
    en="$(awk -v s="$sk" -v d="${SFX_DUR[$i]}" 'BEGIN{printf "%.3f", s+d}')"
    chain="${chain},atrim=${sk}:${en},asetpts=PTS-STARTPTS"
  elif [ "$sk" != "0" ] && [ -n "$sk" ]; then
    chain="${chain},atrim=${sk},asetpts=PTS-STARTPTS"
  fi
  chain="${chain},adelay=${ms}|${ms}[s${i}]"
  FC+="[$idx:a]${chain};"
  LABELS+="[s${i}]"
  idx=$((idx+1))
done
NIN=$((2 + ${#SFX_FILES[@]}))
FC+="${LABELS}amix=inputs=${NIN}:normalize=0:duration=longest,apad=whole_dur=${TOTAL_DUR},atrim=0:${TOTAL_DUR}[mixout]"
ffmpeg -v error -y "${INPUTS[@]}" -filter_complex "$FC" -map "[mixout]" \
  -c:a pcm_s16le -ar 48000 "$MIX" || fail "mix audio gagal"
MIX_DUR="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$MIX")"
note "mix.wav jadi: ${MIX_DUR} dtk"

# ---------- 5. loudnorm pass 1 (ukur) ----------
note "loudnorm pass 1: ukur mix.wav (target I=-14 LUFS, TP=-2, LRA=11)..."
ffmpeg -v info -i "$MIX" -vn -af "loudnorm=I=-14:TP=-2:LRA=11:print_format=json" \
  -f null - 2> "$TMP/loudnorm1.log" || fail "loudnorm pass 1 gagal"
python3 - "$TMP/loudnorm1.log" "$TMP/measured.json" <<'PYEOF'
import json, re, sys
log = open(sys.argv[1], encoding="utf-8", errors="ignore").read()
m = re.search(r"\{[^}]*\"input_i\"[^}]*\}", log)
if not m:
    sys.exit("tidak menemukan JSON loudnorm di log")
d = json.loads(m.group(0))
need = ["input_i", "input_tp", "input_lra", "input_thresh", "target_offset"]
for k in need:
    if k not in d:
        sys.exit("field loudnorm hilang: " + k)
json.dump({k: d[k] for k in need}, open(sys.argv[2], "w"))
print("ukur: input_i=%s input_tp=%s input_lra=%s thresh=%s offset=%s" % tuple(d[k] for k in need))
PYEOF
[ -f "$TMP/measured.json" ] || fail "gagal parse hasil ukur loudnorm"
read -r MI MTP MLRA MTH OFF < <(python3 -c "
import json; d=json.load(open('$TMP/measured.json'))
print(d['input_i'], d['input_tp'], d['input_lra'], d['input_thresh'], d['target_offset'])")
note "terukur: I=$MI TP=$MTP LRA=$MLRA thresh=$MTH offset=$OFF"

# ---------- 6. encode final ----------
note "encode final -> $OUT ..."
ffmpeg -v error -y -framerate 30 -start_number 0 -i "$SEQ/f_%05d.$SEQEXT" -i "$MIX" \
  -filter_complex "[0:v]${VFILTER}[vout];[1:a]loudnorm=I=-14:TP=-2:LRA=11:measured_I=${MI}:measured_TP=${MTP}:measured_LRA=${MLRA}:measured_thresh=${MTH}:offset=${OFF}:linear=true[aout]" \
  -map "[vout]" -map "[aout]" -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -r 30 \
  -c:a aac -b:a 192k -t "$TOTAL_DUR" -movflags +faststart "$OUT" \
  || fail "encode final gagal"
[ -f "$OUT" ] || fail "file output tidak terbentuk"

# ---------- 7. verifikasi ----------
note "verifikasi $OUT ..."
DUR="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT")"
W="$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate -of csv=p=0 "$OUT")"
ASTREAMS="$(ffprobe -v error -select_streams a -show_entries stream=codec_name -of csv=p=0 "$OUT" | wc -l)"
python3 - "$DUR" "$TOTAL_DUR" <<'PYEOF'
import sys
d, tot = float(sys.argv[1]), float(sys.argv[2])
assert abs(d - tot) <= 0.6, "durasi %s tidak sesuai target %.2f (+/-0,6)" % (d, tot)
print("durasi OK: %s dtk (target %.2f)" % (d, tot))
PYEOF
[ $? -eq 0 ] || fail "durasi final $DUR dtk tidak sesuai $TOTAL_DUR dtk"
echo "video: $W | stream audio: $ASTREAMS"
[ "$ASTREAMS" -ge 1 ] || fail "tidak ada stream audio di output"
case "$W" in 1080,1920,30/1) echo "resolusi+fps OK: 1080x1920 @30";; *) fail "resolusi/fps bukan 1080x1920@30 (dapat: $W)";; esac

ffmpeg -v info -i "$OUT" -vn -af "loudnorm=I=-14:TP=-2:LRA=11:print_format=json" \
  -f null - 2> "$TMP/loudnorm-final.log" || fail "ukur loudness final gagal"
FINAL_LUFS="$(python3 -c "
import json,re
log=open('$TMP/loudnorm-final.log',encoding='utf-8',errors='ignore').read()
m=re.search(r'\{[^}]*\"input_i\"[^}]*\}',log)
print(json.loads(m.group(0))['input_i'] if m else '??')")"
echo "loudness final terukur: $FINAL_LUFS LUFS (target -14)"
python3 - "$FINAL_LUFS" "$LOUDJSON" "$TMP/measured.json" <<'PYEOF'
import json, sys
final = float(sys.argv[1])
assert -15.0 <= final <= -13.0, "loudness final %.2f di luar -14 +/-1 LUFS" % final
meas = json.load(open(sys.argv[3]))
json.dump({"target": {"I": -14, "TP": -2, "LRA": 11},
           "pass1_measured": meas,
           "final_measured_I_LUFS": final}, open(sys.argv[2], "w"), indent=1)
print("loudness final OK: %.2f LUFS" % final)
PYEOF
[ $? -eq 0 ] || fail "loudness final $FINAL_LUFS LUFS di luar -14 +/-1 — cek $LOUDJSON"

if [ "${SKIP_QC:-0}" != "1" ]; then
  note "QC blackdetect + freezedetect (peringatan saja)..."
  ffmpeg -v info -i "$OUT" -vf "blackdetect=d=0.5:pic_th=0.98:pix_th=0.10,freezedetect=n=0.003:d=1.0" \
    -an -f null - 2> "$TMP/qc.log" || echo "PERINGATAN: QC decode gagal"
  grep -c "black_start" "$TMP/qc.log" | xargs echo "segmen hitam terdeteksi:"
  grep -c "freeze_start" "$TMP/qc.log" | xargs echo "segmen beku terdeteksi:"
  echo "(frame dummy/test bisa memicu freeze — abaikan bila sumber frame dummy; adegan malam B5 bisa positif palsu)"
else
  echo "QC black/freeze dilewati (SKIP_QC=1)"
fi

SIZE="$(du -h "$OUT" | cut -f1)"
echo "SELESAI: $OUT ($SIZE) — H.264 1080x1920@30 + AAC, loudness $FINAL_LUFS LUFS"
echo "Laporan ukur: $LOUDJSON"
