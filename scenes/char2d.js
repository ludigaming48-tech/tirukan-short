// char2d.js — Karakter stick 2D gaya Rick Clips di atas skeleton 3D (P1).
// Skeleton hidup di ruang 3D (sendi Vector3, yaw, posisi dunia). Tiap frame
// sendi DIPROYEKSIKAN lewat kamera aktif (THREE.Vector3.project) lalu
// karakter DIGAMBAR ULANG sebagai vector 2D di canvas overlay 1080x1920.
// Karena titik-titiknya hasil proyeksi kamera, karakter ikut perspektif,
// parallax, dan pergerakan kamera 3D — BUKAN stiker datar yang ditempel di
// layar. Dunia, gergaji, setir, dashboard tetap objek 3D sungguhan.
// Gaya demo (d_02/d_03/f_040/f_053): lengan+kaki GARIS HITAM TIPIS, wajah
// bulat PUTIH + cell shading satu sisi mengikuti matahari (P2) + highlight
// tipis, mata TITIK hitam, KUMIS + mulut kecil gelap, topi merah-putih,
// kemeja kotak hijau + dasi kecil gelap. TANPA kacamata, TANPA mulut merah
// besar, tubuh LANGSING (bukan kotak). Pakaian membungkus tubuh (P4): pola
// kotak + dasi bergeser/terkompresi saat berputar (wrap).
import * as THREE from 'three';
import { clamp, lerp, smooth } from './rig.js';

// ------------------------------------------------------------ skeleton lokal
// Koordinat lokal (meter), origin di tanah / permukaan jok, +z = arah hadap,
// +x = kanan karakter, +y = atas. Pose: sendi-sendi kunci saja.
const POSES_LOCAL = {
  // Berlutut menghadap gergaji (B2) — POLISH RONDE 2: lutut BENAR-BENAR
  // menyentuh trotoar. Pinggul turun 0.62 -> 0.45; lutut kiri DI TANAH
  // (y 0.05) dengan tulang kering rebah ke belakang (kaki kiri datar di
  // trotoar, z -0.42); kaki kanan menapak (kaki datar z 0.48, lutut tertekuk
  // ke depan y 0.38). Badan tetap condong, tangan turun ke gagang (y ~0.45).
  saw: {
    hip: [0, 0.45, 0], chest: [0.03, 0.82, 0.05], neck: [0.05, 0.90, 0.07], head: [0.10, 1.12, 0.12],
    shoulderL: [-0.15, 0.82, 0.03], shoulderR: [0.17, 0.82, 0.05],
    elbowL: [-0.22, 0.62, 0.30], handL: [-0.08, 0.46, 0.52],
    elbowR: [0.24, 0.60, 0.32], handR: [0.10, 0.44, 0.55],
    hipL: [-0.09, 0.45, -0.02], kneeL: [-0.10, 0.05, -0.05], footL: [-0.12, 0.05, -0.42],
    hipR: [0.09, 0.45, 0.02], kneeR: [0.13, 0.38, 0.32], footR: [0.15, 0.05, 0.48],
  },
  // Duduk mengemudi (B3): lutut tertekuk ke depan, tangan kiri di setir,
  // tangan kanan memegang termos di dada. Origin di permukaan jok.
  drive: {
    hip: [0, 0.08, 0], chest: [0.02, 0.50, 0.03], neck: [0.03, 0.58, 0.05], head: [0.06, 0.82, 0.08],
    shoulderL: [-0.15, 0.50, 0.02], shoulderR: [0.16, 0.50, 0.04],
    elbowL: [-0.22, 0.55, 0.35], handL: [-0.16, 0.72, 0.62],
    elbowR: [0.20, 0.48, 0.12], handR: [0.14, 0.45, 0.28],
    hipL: [-0.09, 0.08, -0.02], kneeL: [-0.10, 0.02, 0.42], footL: [-0.10, -0.48, 0.50],
    hipR: [0.09, 0.08, 0.02], kneeR: [0.10, 0.02, 0.40], footR: [0.10, -0.48, 0.52],
  },
  // Berdiri (cadangan).
  stand: {
    hip: [0, 0.95, 0], chest: [0, 1.32, 0], neck: [0, 1.42, 0], head: [0, 1.62, 0],
    shoulderL: [-0.16, 1.32, 0], shoulderR: [0.16, 1.32, 0],
    elbowL: [-0.24, 1.05, 0.05], handL: [-0.28, 0.80, 0.08],
    elbowR: [0.24, 1.05, 0.05], handR: [0.28, 0.80, 0.08],
    hipL: [-0.09, 0.95, 0], kneeL: [-0.10, 0.50, 0.02], footL: [-0.10, 0.04, 0.06],
    hipR: [0.09, 0.95, 0], kneeR: [0.10, 0.50, -0.02], footR: [0.10, 0.04, -0.04],
  },
};

// spec: {pose, x, y, z, yaw (rad), scale, kind}
// kind 'hands': bukan badan penuh — hanya dua tangan di setir (POV B5).
//   spec.wheel = {cx, cy, cz, r} (pusat + jari-jari setir, ruang dunia).
export function skeletonWorld(spec) {
  if (spec.kind === 'hands') {
    const w = spec.wheel || { cx: 0, cy: 0.82, cz: -0.85, r: 0.34 };
    // 10 & 2 o'clock di rim setir.
    const handL = new THREE.Vector3(w.cx - w.r * 0.866, w.cy + w.r * 0.5, w.cz);
    const handR = new THREE.Vector3(w.cx + w.r * 0.866, w.cy + w.r * 0.5, w.cz);
    return { kind: 'hands', joints: { handL, handR }, spec };
  }
  const local = POSES_LOCAL[spec.pose || 'stand'] || POSES_LOCAL.stand;
  const s = spec.scale || 1;
  const yaw = spec.yaw || 0;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const ox = spec.x || 0, oy = spec.y || 0, oz = spec.z || 0;
  const joints = {};
  for (const [name, p] of Object.entries(local)) {
    const lx = p[0] * s, ly = p[1] * s, lz = p[2] * s;
    joints[name] = new THREE.Vector3(
      ox + cy * lx + sy * lz,
      oy + ly,
      oz - sy * lx + cy * lz,
    );
  }
  return { kind: 'char', joints, spec };
}

// Proyeksikan sendi dunia ke layar 1080x1920 lewat kamera final (sudah
// termasuk shake + roll). Titik di belakang kamera -> null.
export function projectChar(cam, charWorld) {
  const W = 1080, H = 1920;
  const pts = {};
  const v = new THREE.Vector3();
  for (const [name, p] of Object.entries(charWorld.joints)) {
    v.copy(p).project(cam);
    // project() tidak menandai titik di belakang kamera secara andal bila
    // z>1 saja; cek juga arah pandang (dot produk).
    const dir = new THREE.Vector3();
    cam.getWorldDirection(dir);
    const to = new THREE.Vector3().copy(p).sub(cam.position);
    if (v.z > 1 || to.dot(dir) <= 0) { pts[name] = null; continue; }
    pts[name] = { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H };
  }
  return { kind: charWorld.kind, pts, spec: charWorld.spec, sunSide: charWorld.sunSide ?? 1 };
}

// ------------------------------------------------------------ gambar 2D
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function line(c, a, b, w, col) {
  if (!a || !b) return;
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
}
function circle(c, p, r, fill) {
  if (!p) return;
  c.fillStyle = fill; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill();
}

// Ekspresi: blend expr0 -> expr di tengah segmen (alis dulu, mata ganti
// dalam kedipan — P3), sama polanya dengan HumanSprite.
function blendExpr(spec, u, blink) {
  const e0 = spec.expr0 || {}, e1 = spec.expr || {};
  const k = smooth(clamp((u - 0.15) / 0.5, 0, 1));
  return {
    brow: lerp(e0.brow ?? 0, e1.brow ?? 0, k),
    browTilt: lerp(e0.browTilt ?? 0, e1.browTilt ?? 0, k),
    eye: blink ? 0 : lerp(e0.eye ?? 1, e1.eye ?? 1, k),
    mouth: lerp(e0.mouth ?? 0.25, e1.mouth ?? 0.25, k),
    mouthCurve: lerp(e0.mouthCurve ?? 0, e1.mouthCurve ?? 0, k),
  };
}

export function drawChar2D(c, projected, u, t, sunSide) {
  const { pts, spec } = projected;
  if (spec.kind === 'hands') { drawHandsWheel(c, pts); return; }
  const need = ['hip', 'chest', 'neck', 'head', 'shoulderL', 'shoulderR', 'hipL', 'hipR'];
  if (need.some((n) => !pts[n])) return;
  const expr = blendExpr(spec, u, (t % 4.2) < 0.14);
  const wrap = clamp(spec.wrap ?? 0, -1, 1);
  // Skala gambar dari lebar bahu proyeksi (ikut perspektif: makin jauh
  // makin kecil — inilah depth-nya, bukan ukuran tetap di layar).
  const shW = Math.max(dist(pts.shoulderL, pts.shoulderR), 8);
  const torsoLen = dist(pts.chest, pts.hip);
  const headR = clamp(Math.max(shW * 0.62, torsoLen * 0.24), 15, 72);
  const lw = clamp(headR * 0.17, 4, 9); // garis anggota: TIPIS (demo)
  const INK = '#141414';

  // --- kaki (di belakang torso bawah)
  line(c, pts.hipL, pts.kneeL, lw, INK);
  line(c, pts.kneeL, pts.footL, lw, INK);
  line(c, pts.hipR, pts.kneeR, lw, INK);
  line(c, pts.kneeR, pts.footR, lw, INK);
  // sepatu: elips gelap kecil di ujung kaki
  for (const f of [pts.footL, pts.footR]) {
    if (!f) continue;
    c.fillStyle = '#1A1A1A';
    c.beginPath(); c.ellipse(f.x, f.y, headR * 0.22, headR * 0.11, 0.2, 0, 7); c.fill();
  }

  // --- torso: kemeja kotak hijau (P4) — segi empat bahu->pinggul, LANGSING
  const q = [pts.shoulderL, pts.shoulderR, pts.hipR, pts.hipL];
  c.save();
  c.beginPath();
  c.moveTo(q[0].x, q[0].y);
  for (let i = 1; i < 4; i++) c.lineTo(q[i].x, q[i].y);
  c.closePath();
  c.fillStyle = '#3E7A4A'; c.fill();
  c.clip();
  // pola kotak: garis gelap/terang, bergeser dgn wrap + terkompresi di tepi
  const step = Math.max(headR * 0.34, 9);
  const shift = wrap * step * 0.45;
  const minX = Math.min(...q.map((p) => p.x)) - step, maxX = Math.max(...q.map((p) => p.x)) + step;
  const minY = Math.min(...q.map((p) => p.y)) - step, maxY = Math.max(...q.map((p) => p.y)) + step;
  c.strokeStyle = 'rgba(18,62,32,0.65)'; c.lineWidth = Math.max(2, headR * 0.05);
  for (let x = minX + shift; x <= maxX; x += step) { c.beginPath(); c.moveTo(x, minY); c.lineTo(x, maxY); c.stroke(); }
  for (let y = minY; y <= maxY; y += step) { c.beginPath(); c.moveTo(minX, y); c.lineTo(maxX, y); c.stroke(); }
  c.strokeStyle = 'rgba(255,255,255,0.14)'; c.lineWidth = 1;
  for (let x = minX + shift + step / 2; x <= maxX; x += step) { c.beginPath(); c.moveTo(x, minY); c.lineTo(x, maxY); c.stroke(); }
  // lipatan kain halus mengikuti cahaya
  c.strokeStyle = 'rgba(0,0,0,0.22)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo((pts.shoulderL.x + pts.shoulderR.x) / 2 - shW * 0.2, pts.chest.y);
  c.lineTo((pts.hipL.x + pts.hipR.x) / 2 - shW * 0.15, pts.hip.y); c.stroke();
  c.restore();
  // outline torso tipis
  c.strokeStyle = 'rgba(20,40,25,0.5)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(q[0].x, q[0].y);
  for (let i = 1; i < 4; i++) c.lineTo(q[i].x, q[i].y);
  c.closePath(); c.stroke();
  // dasi kecil gelap (P4: bergeser dgn wrap) + kancing
  const cx = (pts.chest.x + pts.hip.x) / 2 + wrap * headR * 0.25;
  const cyTop = pts.chest.y + headR * 0.08, cyBot = pts.chest.y + torsoLen * 0.62;
  c.fillStyle = '#4A2620';
  c.beginPath();
  c.moveTo(cx - headR * 0.10, cyTop); c.lineTo(cx + headR * 0.10, cyTop);
  c.lineTo(cx + headR * 0.07, cyBot); c.lineTo(cx, cyBot + headR * 0.14);
  c.lineTo(cx - headR * 0.07, cyBot); c.closePath(); c.fill();
  c.fillStyle = '#F6F2DA';
  for (let i = 0; i < 2; i++) {
    circle(c, { x: cx, y: pts.chest.y + torsoLen * (0.30 + i * 0.28) }, Math.max(2.5, headR * 0.06), '#F6F2DA');
  }

  // --- lengan (garis tipis; tangan putih menutup ujungnya)
  const armFar = pts.shoulderL, armNear = pts.shoulderR;
  line(c, armFar, pts.elbowL, lw, INK);
  line(c, pts.elbowL, pts.handL, lw, INK);
  line(c, armNear, pts.elbowR, lw, INK);
  line(c, pts.elbowR, pts.handR, lw, INK);

  // --- termos hijau di tangan yang memegang (B3, propHand 'R'/'L')
  if (spec.prop === 'thermos') {
    const hp = spec.propHand === 'L' ? pts.handL : pts.handR;
    if (hp) {
      const tw = headR * 0.42, th = headR * 0.85;
      c.save(); c.translate(hp.x, hp.y - th * 0.42);
      c.fillStyle = '#2E7A4A';
      c.beginPath(); c.roundRect(-tw / 2, 0, tw, th, tw * 0.25); c.fill();
      c.strokeStyle = '#1E5A34'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#C8CCD4'; c.fillRect(-tw / 2, -headR * 0.16, tw, headR * 0.16);
      c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(-tw * 0.2, headR * 0.1); c.lineTo(-tw * 0.2, th - headR * 0.1); c.stroke();
      c.restore();
    }
  }
  // tangan: lingkaran putih kecil (kulit) — menutupi ujung garis lengan
  // DAN titik genggam (di atas gagang gergaji / rim setir 3D).
  circle(c, pts.handL, lw * 1.15, '#FDFDF6');
  circle(c, pts.handR, lw * 1.15, '#FDFDF6');

  // --- leher + kepala
  line(c, pts.neck, pts.head, headR * 0.28, '#FDFDF6');
  const hx = pts.head.x, hy = pts.head.y;
  // wajah putih + cell shading satu sisi mengikuti matahari (P2)
  const g = c.createLinearGradient(hx - headR, 0, hx + headR, 0);
  if (sunSide >= 0) {
    g.addColorStop(0, '#E4DFCB'); g.addColorStop(0.55, '#FDFDF6'); g.addColorStop(1, '#FFFFFF');
  } else {
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.45, '#FDFDF6'); g.addColorStop(1, '#E4DFCB');
  }
  c.fillStyle = g;
  c.beginPath(); c.arc(hx, hy, headR, 0, 7); c.fill();
  // highlight tipis di tepi sisi cahaya
  c.strokeStyle = 'rgba(255,244,200,0.95)'; c.lineWidth = Math.max(2, headR * 0.07);
  c.beginPath();
  c.arc(hx, hy, headR - 1, sunSide >= 0 ? -1.0 : Math.PI - 1.0, sunSide >= 0 ? 1.0 : Math.PI + 1.0);
  c.stroke();
  // topi merah-putih mengikuti kemiringan kepala (vektor leher->kepala)
  const tilt = Math.atan2(hx - pts.neck.x, -(hy - pts.neck.y)) * 0.6;
  c.save(); c.translate(hx, hy); c.rotate(tilt);
  c.fillStyle = '#C1272D';
  c.beginPath(); c.arc(0, -headR * 0.12, headR * 1.06, Math.PI, 0); c.fill();
  c.fillStyle = '#F6F2DA'; // panel putih di tengah-kanan topi (demo)
  c.beginPath(); c.arc(0, -headR * 0.12, headR * 1.06, -Math.PI * 0.62, -Math.PI * 0.08); c.fill();
  c.fillStyle = '#C1272D';
  c.beginPath(); c.arc(0, -headR * 1.12, headR * 0.20, 0, 7); c.fill(); // pompom
  c.fillStyle = '#8A1A1E';
  c.fillRect(-headR * 1.02, -headR * 0.22, headR * 2.04, headR * 0.10); // lis
  c.restore();
  // mata titik hitam (kedipan = garis)
  const eyeY = hy - headR * 0.02, eyeDX = headR * 0.34;
  c.fillStyle = '#1A1A1A';
  if (expr.eye > 0.05) {
    c.beginPath(); c.ellipse(hx - eyeDX, eyeY, headR * 0.085, headR * 0.10 * expr.eye, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(hx + eyeDX, eyeY, headR * 0.085, headR * 0.10 * expr.eye, 0, 0, 7); c.fill();
  } else {
    c.strokeStyle = '#1A1A1A'; c.lineWidth = Math.max(2, headR * 0.06);
    c.beginPath(); c.moveTo(hx - eyeDX - headR * 0.12, eyeY); c.lineTo(hx - eyeDX + headR * 0.12, eyeY); c.stroke();
    c.beginPath(); c.moveTo(hx + eyeDX - headR * 0.12, eyeY); c.lineTo(hx + eyeDX + headR * 0.12, eyeY); c.stroke();
  }
  // alis (bergerak dulu sebelum mulut — P3)
  c.strokeStyle = '#3A2E1A'; c.lineWidth = Math.max(2.5, headR * 0.08);
  const bY = eyeY - headR * 0.30 + expr.brow * headR * 0.02;
  const bT = expr.browTilt * headR * 0.02;
  c.beginPath(); c.moveTo(hx - eyeDX - headR * 0.16, bY - bT); c.lineTo(hx - eyeDX + headR * 0.16, bY + bT); c.stroke();
  c.beginPath(); c.moveTo(hx + eyeDX - headR * 0.16, bY + bT); c.lineTo(hx + eyeDX + headR * 0.16, bY - bT); c.stroke();
  // kumis kecil gelap + mulut kecil gelap (bukan merah besar)
  c.fillStyle = '#2A1A0E';
  c.beginPath(); c.ellipse(hx, hy + headR * 0.30, headR * 0.22, headR * 0.07, 0, 0, 7); c.fill();
  const mY = hy + headR * 0.52, mOpen = clamp(expr.mouth, 0, 1);
  if (mOpen < 0.12) {
    c.strokeStyle = '#3A2210'; c.lineWidth = Math.max(2, headR * 0.06);
    c.beginPath();
    c.moveTo(hx - headR * 0.16, mY - expr.mouthCurve * headR * 0.10);
    c.quadraticCurveTo(hx, mY - expr.mouthCurve * headR * 0.22, hx + headR * 0.16, mY - expr.mouthCurve * headR * 0.10);
    c.stroke();
  } else {
    c.fillStyle = '#5A2A20';
    c.beginPath(); c.ellipse(hx, mY, headR * 0.14, headR * (0.06 + mOpen * 0.14), 0, 0, 7); c.fill();
  }
}

// POV B5: hanya dua tangan pengemudi di setir + lengan bawah dari tepi frame.
function drawHandsWheel(c, pts) {
  const { handL, handR } = pts;
  if (!handL || !handR) return;
  const lw = 7;
  // lengan bawah naik dari tepi bawah layar ke tiap tangan
  line(c, { x: handL.x - 90, y: 1920 }, handL, lw, '#141414');
  line(c, { x: handR.x + 90, y: 1920 }, handR, lw, '#141414');
  // tangan putih menggenggam rim (lingkaran menutupi rim 3D di titik itu)
  circle(c, handL, 13, '#FDFDF6');
  circle(c, handR, 13, '#FDFDF6');
  c.strokeStyle = 'rgba(20,20,20,0.6)'; c.lineWidth = 2;
  c.beginPath(); c.arc(handL.x, handL.y, 13, 0, 7); c.stroke();
  c.beginPath(); c.arc(handR.x, handR.y, 13, 0, 7); c.stroke();
}
