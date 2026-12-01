# tirukan-short

Render video vertikal 9:16 (1080x1920 @30fps, 42,402 dtk, 1192 frame) — tiruan demo
video tutorial Bookshelf "How to GENUINELY make Rick Clips Quality Videos with
only Claude" (https://youtu.be/87qq6Mzz2D8), dibangun dengan langkah-langkah
tutorial itu: karakter 3D + 2D, dunia dari kode, satu matahari (siang → senja →
malam), kamera mengikuti VO, SFX nyata, musik di bawah VO.

## Kenapa GitHub Actions

Colab T4 gagal 3x (1 Des 2026): shader scene TIDAK VALID di backend
ANGLE/Vulkan/T4 (`Shader Error 1282 - VALIDATE_STATUS false`, `Internal Vulkan
error (-13)`) — frame hitam, `main()` tak selesai dalam 300 dtk. Runner Actions
tidak punya GPU; render memakai SwiftShader (CPU), yang TERBUKTI jalan
(proof 6/6 lokal, frame tes byte-identik). Gratis (repo publik).

## Pakai

1. Actions → "Render tirukan chunks" → Run workflow → `mode: test` (3 frame
   B1 30-32; frame 30 harus byte-identik render lokal).
2. Bila test lolos → Run workflow → `mode: full` (10 job paralel, 1192 frame).
3. Download 10 artifact `tirukan-t-*.zip` → gabung jadi `frames/b1..b5/*.jpg`
   → rakit di VM: `./scripts/assemble.sh` (VO + SFX + musik sudah di proyek
   utama `~/workspace/tirukan-87qq6Mzz2D8/`, tidak di repo ini).

## Isi repo

- `scenes/` — three.js v0.160 (vendored) + render.html + main.js + sets/world.
- `scripts/render-frames.mjs` — render per frame via CDP (ambil `__framePNG`
  dari page; JANGAN `--screenshot`, JANGAN `--run-all-compositor-stages-before-draw`).
- `scripts/render-chunk.sh` — driver 1 chunk untuk Actions (server + render +
  PNG→JPEG q:v 3 + matikan server eksplisit; JANGAN pakai `render-all.sh` di
  Actions — ia menggantung sampai http server mati).
- `scripts/assemble.sh` — rakit mp4 final dari frame + audio (dijalankan di VM).
- `audio/voice_timeline.json` — timeline VO asli (total_dur 42,402).
- `BEATS.md` — daftar shot per beat.

## Beat

B1 jalan layang (259) · B2 gergaji jalan oranye (257) · B3 di mobil, termos hijau,
kopi tumpah (222) · B4 berkendara, siang→senja (228) · B5 malam, tabrakan rel (226).
