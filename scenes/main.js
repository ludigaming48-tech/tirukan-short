// main.js — bootstrap render SATU frame deterministik.
// ?seg=N&frame=F  (frame ke-F di dalam segmen N, 30 fps)
// ?t=detik        (waktu absolut video -> segmen dicari dari timeline)
// Timing dari audio/voice_timeline.json (ASLI); fallback timeline-provisional.json.
// VO dari data.js. Overlay 2D: subtitle kecil putih + outline hitam
// (gaya demo — tanpa watermark, bar, caption besar, pill, atau tag).
import * as THREE from 'three';
import { SEGMENTS } from './data.js';
import { buildScene } from './sets.js';
import { projectChar, drawChar2D } from './char2d.js';
import { smooth, clamp, lerp } from './rig.js';

const W = 1080, H = 1920, FPS = 30;
const NSEG = 5;

function params() {
  const q = new URLSearchParams(location.search);
  return { seg: q.get('seg') ? parseInt(q.get('seg'), 10) : null, frame: q.get('frame') ? parseInt(q.get('frame'), 10) : 0, t: q.get('t') ? parseFloat(q.get('t')) : null };
}

async function loadTimeline() {
  for (const url of ['../audio/voice_timeline.json', './timeline-provisional.json']) {
    try {
      const r = await fetch(url);
      if (r.ok) { const j = await r.json(); if (j.segments && j.segments.length === NSEG) return j; }
    } catch (e) { /* coba berikutnya */ }
  }
  throw new Error('timeline tidak ditemukan');
}

function wrapText(c, text, maxW) {
  const words = text.split(/\s+/);
  const lines = [''];
  for (const w of words) {
    const test = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + w : w;
    if (c.measureText(test).width > maxW && lines[lines.length - 1]) lines.push(w);
    else lines[lines.length - 1] = test;
  }
  return lines;
}

// Subtitle: maks 2 baris, fit-to-width (font mengecil 30 -> 18 sampai muat).
function fitSubtitle(c, text, maxW) {
  for (let fs = 34; fs >= 20; fs -= 2) {
    c.font = `600 ${fs}px Georgia, serif`;
    const lines = wrapText(c, text, maxW);
    if (lines.length <= 2) return { lines, fs };
  }
  c.font = '600 18px Georgia, serif';
  const lines = wrapText(c, text, maxW);
  return { lines: lines.slice(0, 2), fs: 18 };
}

function fitCaption(c, text, maxW) {
  for (let fs = 68; fs >= 30; fs -= 2) {
    c.font = `900 ${fs}px Georgia, serif`;
    if (c.measureText(text).width <= maxW) return fs;
  }
  return 30;
}

function drawOverlay(cfg, seg, tLocal, u, projectedChars) {
  const cv = document.getElementById('overlay');
  const c = cv.getContext('2d');
  c.clearRect(0, 0, W, H);
  // --- karakter 2D di atas skeleton 3D (P1): sendi sudah diproyeksikan
  // lewat kamera final di main() — digambar di sini, DI BAWAH subtitle,
  // SEBELUM komposit __framePNG (jadi ikut ke frame final + CDP).
  for (const pc of projectedChars || []) {
    try { drawChar2D(c, pc, u, tLocal, pc.sunSide ?? 1); } catch (e) { console.error('drawChar gagal:', e); }
  }
  const fade = cfg.fade ? cfg.fade * u : 0; // S31/S41/S42: peta + teks meredup bersama
  // --- redup peta (di atas WebGL, di bawah teks)
  if (fade > 0) {
    if (cfg.seg === 31) { // meredup dari timur (kanan) ke barat (kiri)
      const g = c.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(0,0,0,${fade})`);
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    } else {
      c.fillStyle = `rgba(0,0,0,${fade})`; c.fillRect(0, 0, W, H);
    }
  }
  const textAlpha = 1 - fade;
  c.save();
  c.globalAlpha = textAlpha;

  // --- subtitle gaya demo: teks putih kecil + outline hitam, TANPA bar
  const sub = fitSubtitle(c, cfg.vo, 960);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `600 ${sub.fs}px Georgia, serif`;
  const lh = sub.fs + 12;
  const y0 = 1690 - (sub.lines.length - 1) * lh / 2;
  c.lineJoin = 'round';
  c.strokeStyle = 'rgba(0,0,0,0.9)'; c.lineWidth = 6;
  c.fillStyle = '#FFFFFF';
  sub.lines.forEach((ln, i) => {
    c.strokeText(ln, W / 2, y0 + i * lh);
    c.fillText(ln, W / 2, y0 + i * lh);
  });
  c.restore();
}

async function main() {
  const p = params();
  let tl;
  try { tl = await loadTimeline(); }
  catch (e) { document.title = 'ERROR: ' + e.message; window.__ready = true; return; }

  let segN = p.seg, tAbs;
  if (p.t !== null) {
    tAbs = p.t;
    const found = tl.segments.find((s) => tAbs >= s.start && tAbs < s.end);
    segN = found ? found.seg : (tAbs >= tl.vo_end ? NSEG : 1);
  }
  if (!segN || segN < 1 || segN > NSEG) segN = 1;
  const seg = tl.segments[segN - 1];
  const cfg = SEGMENTS[segN - 1];
  const tLocal = p.t !== null ? clamp(tAbs - seg.start, 0, seg.dur) : clamp(p.frame / FPS, 0, seg.dur);
  const u = clamp(tLocal / seg.dur, 0, 1);

  // --- renderer + scene
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const built = buildScene(scene, { ...cfg, seg: segN }, tLocal, u);

  // --- kamera keyframe (P7): smoothstep, TIDAK PERNAH diam + napas halus
  // B1-ONLY (1 Des 2026, freeze pembuka 0-1,0 dtk di v2): smoothstep
  // turunannya 0 di u=0 -> ~15 frame pertama B1 nyaris identik; digabung
  // hold lead-in 15f (desain, JANGAN diubah) jadi freeze 1,0 dtk (v1 = 0).
  // Blend linear 80% memberi kecepatan awal > 0 sejak frame 1: dk/du >= 0,8
  // (Δk/frame >= 0,0031, ~2x laju ambang freezedetect yang terukur di v2:
  // gerak baru terbaca di B1 f15-f17, Δk/frame ~0,0015). k(0,5)=0,5 dan
  // k(1)=1 tetap sama, jadi framing tengah/akhir B1 hampir tak berubah
  // (geser maks |Δk| ~0,08 di u~0,25/0,75). Segmen lain tetap smoothstep.
  const k = segN === 1 ? 0.2 * smooth(u) + 0.8 * u : smooth(u);
  const cam = new THREE.PerspectiveCamera(cfg.cam.fov, W / H, 0.1, 300);
  const breathe = Math.sin(tLocal * 0.5) * 0.06;
  cam.position.set(
    lerp(cfg.cam.p0[0], cfg.cam.p1[0], k) + breathe,
    lerp(cfg.cam.p0[1], cfg.cam.p1[1], k) + breathe * 0.5,
    lerp(cfg.cam.p0[2], cfg.cam.p1[2], k),
  );
  cam.lookAt(
    lerp(cfg.cam.t0[0], cfg.cam.t1[0], k),
    lerp(cfg.cam.t0[1], cfg.cam.t1[1], k),
    lerp(cfg.cam.t0[2], cfg.cam.t1[2], k),
  );
  // B5 tabrakan: kamera bergoyang setelah shakeAt (u), amplitudo naik.
  if (cfg.cam.shakeAt !== undefined && u >= cfg.cam.shakeAt) {
    const k2 = clamp((u - cfg.cam.shakeAt) / (1 - cfg.cam.shakeAt), 0, 1);
    const amp = 0.35 * k2;
    cam.position.x += Math.sin(tLocal * 41) * amp;
    cam.position.y += Math.sin(tLocal * 53 + 1.7) * amp * 0.7;
    cam.rotateZ(Math.sin(tLocal * 47) * 0.02 * k2);
  }
  // CAM-ANTIGRAVITY (30 Nov 2026): roll/Dutch per segmen dari data.js.
  // 0/absen = tanpa roll (kompatibel mundur: segmen lama tanpa field roll aman).
  if (cfg.cam.roll) cam.rotateZ(cfg.cam.roll);
  renderer.render(scene, cam);
  // Proyeksikan skeleton 3D karakter lewat kamera FINAL (termasuk shake +
  // roll) — karakter 2D ikut perspektif/parallax kamera 3D.
  const projectedChars = (built.chars || []).map((ch) => {
    try { return projectChar(cam, ch); } catch (e) { console.error('projectChar gagal:', e); return null; }
  }).filter(Boolean);
  drawOverlay(cfg, seg, tLocal, u, projectedChars);
  // --- tangkap frame final DI DALAM page (anti balapan screenshot):
  // gabung canvas WebGL + overlay 2D ke satu canvas offscreen, simpan dataURL.
  // `chrome --screenshot` menangkap permukaan compositor yang pada GPU Vulkan
  // bisa belum dipresentasikan saat virtual-time habis -> PNG PUTIH 1920x1080
  // (Colab 30 Nov 2026, padahal judul sudah READY). toDataURL membaca piksel
  // langsung dari canvas (preserveDrawingBuffer: true), jadi tidak bergantung
  // pada compositor sama sekali. render-frames.mjs mengambilnya lewat CDP.
  try {
    const shot = document.createElement('canvas');
    shot.width = W; shot.height = H;
    const sx = shot.getContext('2d');
    sx.drawImage(renderer.domElement, 0, 0);
    sx.drawImage(document.getElementById('overlay'), 0, 0);
    window.__framePNG = shot.toDataURL('image/png');
    // Validasi isi: mean brightness dari canvas (0 = hitam total, 255 = putih).
    // Frame hitam murni 1080x1920 dari toDataURL ~48 KB — nyaris lolos ambang
    // ukuran 50 KB, jadi render-frames.mjs memvalidasi mean ini juga.
    // (Colab bayu 1 Des 2026: f_0030.png 48.138 B HITAM TOTAL padahal judul READY.)
    try {
      const small = document.createElement('canvas');
      small.width = 54; small.height = 96;
      const sc = small.getContext('2d');
      sc.drawImage(shot, 0, 0, 54, 96);
      const d = sc.getImageData(0, 0, 54, 96).data;
      let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2];
      window.__frameMean = Math.round(s / (d.length / 4) / 3);
    } catch (e2) { window.__frameMean = null; }
  } catch (e) {
    window.__framePNG = null; window.__frameError = String(e);
    console.error('komposit gagal:', e);
  }
  // Waktu dari navigasi sampai READY (ms) — render-frames.mjs mencatatnya,
  // supaya lambatnya kompilasi shader frame pertama di T4 terukur, bukan tebakan.
  window.__readyMs = Math.round(performance.now());
  document.title = `READY seg=${segN} t=${tLocal.toFixed(2)} u=${u.toFixed(2)} total_dur=${tl.total_dur}`;
  window.__ready = true;
}

window.addEventListener('error', (e) => { document.title = 'ERROR: ' + e.message; window.__ready = true; });
main();
