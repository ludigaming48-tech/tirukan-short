# BEATS — Tiruan PERSIS demo tutorial Bookshelf 87qq6Mzz2D8

> Sumber: `~/workspace/goals/yt-6-long-form-history-channel/hidden_files/study-87qq6Mzz2D8/`
> Demo yang ditiru = klip vertikal 9:16 di dalam tutorial 0:16–0:51 ("Here's a video I made myself" + side-by-side OTHERS vs MINE).
> Verifikasi firsthand (frame demo diekstrak dari tut.webm):
> - `ref-demo/d_01.jpg` (16 dtk): kartu "YouTube Guru" + stempel "NOTHING CLOSE" (intro, BUKAN bagian demo).
> - `ref-demo/d_03.jpg` (~24 dtk): panel "MADE BY ME" — karakter (topi merah-putih, kemeja kotak hijau, kacamata) pegang benda bulat hitam bersumbu; karakter yang sama BERLUTUT dengan gergaji beton oranye memotong trotoar; POV mengemudi malam (dashboard, setir, bulan, jalan).
> - `ref-demo/d_06.jpg` (~36 dtk): OTHERS vs MINE — jalan tol dari atas, ladang, pohon, bayangan awan (bandingkan `frames/f_008.jpg`).
> - `frames/f_040.jpg`: "HOLDING REAL 3D OBJECTS" — gergaji beton 3D oranye, bilah berputar, tangan stickman menggenggam.
> - `frames/f_053.jpg`: "ALMOST ANYTHING" — karakter di dalam mobil lewat jendela: wajah putih bulat, rambut cokelat, kacamata, ekspresi khawatir, shading satu sisi, termos hijau, kursi kulit cokelat, gagang pintu 3D.
> - `frames/f_068.jpg`: "THE WORLD REACTS" — malam, mobil di jalan tol, lampu depan, "a car crashes, the rail bends, the car gets dented, the camera shakes".
> - `frames/f_079.jpg`: hanya kartu bab "PART 7 CAMERA & SOUND", bukan frame demo.
> Format final: **1080×1920, 9:16, 30 fps, ~40 detik (1200 frame)**, VO Inggris gaya Rick Clips (kalimat pendek, ~2,5 kata/dtk, ~100 kata), caption besar di layar, SFX rekaman asli di frame tepat, musik di bawah VO.

## Karakter (SAMA di semua beat — tiru d_03/f_053)

- Stickman 2D: wajah putih bulat bersih, rambut cokelat, kacamata hitam, topi merah-putih, kemeja kotak hijau + dasi/kancing, lengan/kaki garis hitam tebal.
- Wajah: cell shading SATU sisi mengikuti arah matahari + highlight tipis di tepi; ekspresi campur + transisi (alis dulu, mata ganti di dalam kedipan).
- Pakaian membungkus tubuh 3D: garis/kancing bergeser + terkompresi saat berputar; kilau + lipatan ikut cahaya.

## Dunia (3D bertekstur dari kode three.js — JANGAN flat-SVG)

- Jalan tol bertekstur (aspal retak + kerikil + marka kuning), ladang hijau/kuning sampai cakrawala, pohon + bayangan, awan melempar bayangan yang melayang.
- SATU matahari directional + shadow map; siang → senja → malam; wajah karakter tetap putih di malam hari.
- Kamera keyframe halus, TIDAK PERNAH diam (smoothstep + napas halus); zoom ke objek yang disebut VO lalu ease kembali.

## Shot list (5 beat)

| Beat | Waktu | Visual | Kamera | VO (Inggris) | Caption layar | SFX |
|---|---|---|---|---|---|---|
| B1 | 0–8 dtk | Jalan tol dari atas, ladang hijau/kuning, satu pohon besar di tepi jalan, awan + bayangan awan melayang di ladang | High-angle dari atas jalan, slow push-in ke bawah sepanjang jalan | "Look at this road. Straight, quiet, nothing for miles. One worker, one saw, and one very long day ahead." | ONE ROAD | Angin padang pelan, burung jauh |
| B2 | 8–17 dtk | Pekerja BERLUTUT di tepi jalan, gergaji beton 3D oranye memotong trotoar; bilah berputar, alur muncul di jalan, percikan + debu | Low side-angle sejajar jalan, slow zoom ke gergaji lalu ease keluar | "He kneels down and cuts the road open, right down the middle. Sparks fly. Dust everywhere. The road never saw it coming." | CUTTING THE ROAD | Gergaji beton (buzz) + percikan potong |
| B3 | 17–25 dtk | Di dalam mobil lewat jendela samping: pekerja duduk (lutut tertekuk, tangan di setir), termos hijau di tangan, kopi TUMPAH membasahi kursi kulit cokelat; ekspresi kaget + khawatir | Lewat jendela samping, close-up wajah + termos, push-in pelan ke tumpahan | "Back in the car, he reaches for his coffee — and it spills all over the seat. Of course it does. It's that kind of day." | COFFEE DOWN | Tumpahan cairan + gelas berdenting |
| B4 | 25–32 dtk | Mobil melaju di jalan tol, matahari terbenam: langit oranye, bayangan panjang, ladang keemasan | Side tracking shot mengikuti mobil, kamera melayang pelan | "The sun goes down, the sky turns orange, and he just keeps driving. No rush. Nowhere to be." | SUNSET | Mesin mobil + angin jalan |
| B5 | 32–40 dtk | Malam gelap, lampu depan menyinari jalan; mobil menabrak guardrail → rel menekuk, mobil penyok, kamera BERGOYANG | High rear-angle di belakang mobil, lalu shake saat tabrakan | "Then night falls. The headlights cut through the dark — and the guardrail cuts through his car." | THE ROAD FIGHTS BACK | Tabrakan + logam menekuk |

## Timing

- Durasi target per beat: B1 8 dtk, B2 9 dtk, B3 8 dtk, B4 7 dtk, B5 8 dtk = **40 dtk, 1200 frame**.
- Timeline FINAL dibangun dari durasi WAV VO asli (`audio/voice_timeline.json`, pola `build_voice_alexander.py`: lead + jeda antar segmen); `timeline-provisional.json` hanya untuk proof awal — JANGAN dipakai untuk render final.
- SFX ditempatkan di detik absolut per `audio/sfx-plan.tsv`.

## Referensi visual (bandingkan sebelum kirim)

- B1 ↔ `ref-demo/d_06.jpg` + `frames/f_008.jpg` (MINE): jalan bertekstur, ladang hijau, pohon + bayangan, awan + bayangan awan.
- B2 ↔ `frames/f_040.jpg`: gergaji 3D oranye, tangan menggenggam, trotoar bertekstur.
- B3 ↔ `frames/f_053.jpg`: wajah putih + shading satu sisi, kacamata, termos hijau, interior 3D.
- B5 ↔ `frames/f_068.jpg`: malam + lampu depan + jalan tol + guardrail.
