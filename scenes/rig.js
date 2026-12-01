// rig.js — Bookshelf P1/P3/P4: skeleton 3D (pose sendi) + gambar 2D per frame.
// Manusia = sprite canvas 2D yang digambar ulang dari pose skeleton tiap frame
// (TANPA character sheet). Kuda & gajah = grup primitif three.js dengan sendi
// yang berputar (kaki, leher, belalai). Deterministik: PRNG ber-seed, tanpa
// Math.random / Date.now di state scene.
import * as THREE from 'three';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- pose table
// Sudut derajat dari vertikal ke bawah; + = ke depan/luar (pandangan depan).
// arm/leg: {a: sudut bahu/pinggul, b: tekuk siku/lutut}.
const POSES = {
  stand:  { lean: 0,  head: 0, armL: { a: 14, b: 10 }, armR: { a: -14, b: 10 }, legL: { a: 5, b: 3 },  legR: { a: -5, b: 3 } },
  walk:   { lean: 6,  head: 0, armL: { a: 32, b: 20 }, armR: { a: -28, b: 20 }, legL: { a: 30, b: 18 }, legR: { a: -24, b: 28 } },
  sit:    { lean: -4, head: 0, armL: { a: 34, b: 62 }, armR: { a: -34, b: 62 }, legL: { a: 82, b: -78 }, legR: { a: 78, b: -82 } },
  sitCross:{ lean: -2, head: 0, armL: { a: 30, b: 55 }, armR: { a: -30, b: 55 }, legL: { a: 70, b: -55, cross: 1 }, legR: { a: -70, b: -55, cross: -1 } },
  kneel:  { lean: 12, head: 8, armL: { a: 40, b: 40 }, armR: { a: -20, b: 30 }, legL: { a: 2, b: -95 }, legR: { a: 72, b: -70 } },
  ride:   { lean: 8,  head: 0, armL: { a: 78, b: 15 }, armR: { a: -55, b: 25 }, legL: { a: 62, b: -55 }, legR: { a: -62, b: -55 } },
  rideSpear:{ lean: 4, head: -4, armL: { a: 78, b: 15 }, armR: { a: -155, b: 12 }, legL: { a: 62, b: -55 }, legR: { a: -62, b: -55 } },
  sword:  { lean: -6, head: -6, armL: { a: 40, b: 25 }, armR: { a: -158, b: 14 }, legL: { a: 12, b: 6 }, legR: { a: -14, b: 10 } },
  point:  { lean: 4,  head: 0, armL: { a: 16, b: 10 }, armR: { a: -88, b: 4 },  legL: { a: 6, b: 3 },  legR: { a: -8, b: 4 } },
  bow:    { lean: 42, head: 20, armL: { a: 30, b: 8 }, armR: { a: -30, b: 8 },  legL: { a: 4, b: 2 },  legR: { a: -4, b: 2 } },
  stagger:{ lean: 16, head: 12, armL: { a: 25, b: 15 }, armR: { a: -128, b: 95 }, legL: { a: 14, b: 8 }, legR: { a: -10, b: 6 } },
  cup:    { lean: 0,  head: -4, armL: { a: 20, b: 30 }, armR: { a: -95, b: 70 }, legL: { a: 5, b: 3 },  legR: { a: -5, b: 3 } },
  drive:  { lean: -6, head: -2, armL: { a: 82, b: 12 }, armR: { a: -82, b: 12 }, legL: { a: 82, b: -78 }, legR: { a: 78, b: -82 } },
  saw:    { lean: 18, head: 10, armL: { a: 58, b: 22 }, armR: { a: -58, b: 22 }, legL: { a: 2, b: -95 }, legR: { a: 72, b: -70 } },
  cradle: { lean: 8,  head: 10, armL: { a: 55, b: 78 }, armR: { a: -55, b: 78 }, legL: { a: 5, b: 3 },  legR: { a: -5, b: 3 } },
  reach:  { lean: 10, head: 0, armL: { a: 78, b: 8 }, armR: { a: -78, b: 8 },  legL: { a: 6, b: 3 },  legR: { a: -6, b: 3 } },
  salute: { lean: 0,  head: 0, armL: { a: 12, b: 10 }, armR: { a: -125, b: 100 }, legL: { a: 5, b: 3 }, legR: { a: -5, b: 3 } },
  shieldWall: { lean: 4, head: 0, armL: { a: 60, b: 30 }, armR: { a: -60, b: 20 }, legL: { a: 8, b: 5 }, legR: { a: -8, b: 5 } },
  lie:    { lie: true },
  fall:   { lie: true, sprawl: true },
};

// ---------------------------------------------------------------- 2D drawing
// Gambar stickman 2D di canvas 256x384 dari pose + ekspresi + cahaya (P2/P3/P4).
// o: {pose, expr:{brow, browTilt, eye, mouth, mouthCurve}, cloth:{color, trim,
//    cloak, wrap(-1..1), armor}, feat:{hair, beard, crown, helmet, skin},
//    sunSide (-1 kiri .. +1 kanan), prop:'sword'|'spear'|'scroll'|'cup'|'baby'|null}
export function drawHuman(cv, o) {
  const c = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  c.clearRect(0, 0, W, H);
  const pose = { armL: { a: 0, b: 0 }, armR: { a: 0, b: 0 }, legL: { a: 0, b: 0 }, legR: { a: 0, b: 0 }, ...(POSES[o.pose] || POSES.stand) };
  const expr = o.expr || {};
  const brow = expr.brow ?? 0, browTilt = expr.browTilt ?? 0;
  const eye = expr.eye ?? 1, mouth = expr.mouth ?? 0.25, mCurve = expr.mouthCurve ?? 0;
  const cloth = o.cloth || {};
  const clothCol = cloth.color || '#A02E2D', trim = cloth.trim || '#F7CF3D';
  const wrap = clamp(cloth.wrap || 0, -1, 1);
  const feat = o.feat || {};
  const skin = feat.skin || '#FDFDF6';
  const sunSide = o.sunSide ?? 0.6; // +1 = cahaya dari kanan
  const R = Math.PI / 180;

  // --- posisi sendi (pandangan depan, kepala di atas)
  const cx0 = 128, shoulderY = 118, hipY = 208, kneeY = 288, footY = 360;
  const lean = (pose.lean || 0) * R;
  const headX = cx0 + Math.sin(lean) * 52, headY = 66 + (1 - Math.cos(lean)) * 20;
  const shX = cx0 + Math.sin(lean) * 26, shY = shoulderY;
  const hipX = cx0, hipY2 = hipY;

  function limb(x0, y0, aDeg, bDeg, len1, len2, side) {
    const a = (aDeg * side) * R, b = ((aDeg + bDeg) * side) * R;
    const x1 = x0 + Math.sin(a) * len1, y1 = y0 + Math.cos(a) * len1;
    const x2 = x1 + Math.sin(b) * len2, y2 = y1 + Math.cos(b) * len2;
    return [[x0, y0], [x1, y1], [x2, y2]];
  }
  function strokePath(pts, w, col) {
    c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.stroke();
  }

  c.save();
  if (pose.lie) {
    // --- berbaring: gambar tegak lalu putar canvas 90 derajat
    c.translate(128, 200); c.rotate(Math.PI / 2 * (pose.sprawl ? 0.94 : 1)); c.translate(-128, -200);
  }

  // --- jubah / pakaian membungkus tubuh (P4): garis & kancing bergeser dgn wrap
  const wob = wrap * 14; // geser pola saat tubuh berputar
  const comp = 1 - Math.abs(wrap) * 0.25; // kompresi di tepi
  c.fillStyle = clothCol;
  c.beginPath();
  c.moveTo(shX - 24 * comp + wob, shY - 8);
  c.quadraticCurveTo(shX - 32 * comp + wob, hipY2 + 30, hipX - 21 * comp + wob, hipY2 + 74);
  c.lineTo(hipX + 21 * comp + wob, hipY2 + 74);
  c.quadraticCurveTo(shX + 32 * comp + wob, hipY2 + 30, shX + 24 * comp + wob, shY - 8);
  c.closePath(); c.fill();
  if (cloth.check) { // kemeja kotak hijau (tiruan demo): grid kotak gelap/terang
    c.save(); c.clip();
    c.strokeStyle = 'rgba(20,70,35,0.55)'; c.lineWidth = 2.5;
    for (let gx = -40; gx <= 40; gx += 13) { c.beginPath(); c.moveTo(cx0 + gx + wob, shY - 8); c.lineTo(cx0 + gx + wob, hipY2 + 74); c.stroke(); }
    for (let gy = shY; gy <= hipY2 + 74; gy += 14) { c.beginPath(); c.moveTo(shX - 40 + wob, gy); c.lineTo(shX + 40 + wob, gy); c.stroke(); }
    c.restore();
  }
  // lipatan kain mengikuti cahaya + arah putar
  c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2;
  for (let i = -1; i <= 1; i++) {
    c.beginPath();
    c.moveTo(shX + i * 16 + wob, shY + 6);
    c.quadraticCurveTo(shX + i * 20 + wob + wrap * 6, hipY2 + 30, hipX + i * 14 + wob, hipY2 + 66);
    c.stroke();
  }
  // kancing / garis emas tengah (bergeser dgn wrap, terkompresi di tepi)
  c.strokeStyle = trim; c.lineWidth = 3;
  c.beginPath(); c.moveTo(cx0 + wob, shY + 2); c.lineTo(cx0 + wob, hipY2 + 60); c.stroke();
  c.fillStyle = trim;
  for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(cx0 + wob, shY + 16 + i * 20, 3, 0, 7); c.fill(); }
  if (cloth.armor) { // cuirass: pelat dada logam
    c.fillStyle = '#C8CCD4'; c.beginPath();
    c.ellipse(cx0 + wob, shY + 30, 30 * comp, 26, 0, 0, 7); c.fill();
    c.strokeStyle = '#8A8F99'; c.lineWidth = 2; c.stroke();
  }
  // jubah berkibar ke belakang (saat berlari / angin)
  if (cloth.cloak) {
    c.fillStyle = cloth.cloak;
    c.beginPath();
    c.moveTo(shX - 20 + wob, shY + 4);
    c.quadraticCurveTo(shX - 78 - (o.flutter || 0) * 22, shY + 40, shX - 66 - (o.flutter || 0) * 26, hipY2 + 66);
    c.quadraticCurveTo(shX - 30, hipY2 + 50, shX - 22 + wob, shY + 22);
    c.closePath(); c.fill();
  }

  // --- kaki (di atas jubah bawah agar sandal terlihat)
  const legL = limb(hipX - 12, hipY2 + 60, pose.legL.a, pose.legL.b, 62, 62, 1);
  const legR = limb(hipX + 12, hipY2 + 60, pose.legR.a, pose.legR.b, 62, 62, -1);
  if (pose.legL.cross) { legL[1][0] += 26; legL[2][0] += 34; }
  if (pose.legR.cross) { legR[1][0] -= 26; legR[2][0] -= 34; }
  strokePath(legL, 7, cloth.pants || '#1A1A1A'); strokePath(legR, 7, cloth.pants || '#1A1A1A');
  // sandal
  c.fillStyle = '#7A5A2E';
  c.beginPath(); c.ellipse(legL[2][0] + 4, legL[2][1] + 2, 12, 5, 0, 0, 7); c.fill();
  c.beginPath(); c.ellipse(legR[2][0] - 4, legR[2][1] + 2, 12, 5, 0, 0, 7); c.fill();

  // --- lengan
  const armL = limb(shX - 30, shY + 4, pose.armL.a, pose.armL.b, 52, 48, 1);
  const armR = limb(shX + 30, shY + 4, pose.armR.a, pose.armR.b, 52, 48, -1);
  strokePath(armL, 7, clothCol); strokePath(armR, 7, clothCol);
  // tangan (kulit)
  c.fillStyle = skin;
  c.beginPath(); c.arc(armL[2][0], armL[2][1], 8, 0, 7); c.fill();
  c.beginPath(); c.arc(armR[2][0], armR[2][1], 8, 0, 7); c.fill();

  // --- kepala + wajah (P2: shading ikut matahari; P3: ekspresi blend)
  const hx = headX, hy = headY;
  // leher
  c.strokeStyle = skin; c.lineWidth = 14;
  c.beginPath(); c.moveTo(shX, shY - 4); c.lineTo(hx, hy + 22); c.stroke();
  // wajah putih bersih
  const fg = c.createLinearGradient(hx - 30, 0, hx + 30, 0);
  if (sunSide >= 0) { fg.addColorStop(0, '#E9E4D2'); fg.addColorStop(0.55, '#FDFDF6'); fg.addColorStop(1, '#FFFFFF'); }
  else { fg.addColorStop(0, '#FFFFFF'); fg.addColorStop(0.45, '#FDFDF6'); fg.addColorStop(1, '#E9E4D2'); }
  c.fillStyle = fg;
  c.beginPath(); c.arc(hx, hy, 30, 0, 7); c.fill();
  // highlight tepi sisi cahaya
  c.strokeStyle = 'rgba(255,244,200,0.9)'; c.lineWidth = 3;
  c.beginPath(); c.arc(hx, hy, 29, sunSide >= 0 ? -1.1 : Math.PI - 1.1, sunSide >= 0 ? 1.1 : Math.PI + 1.1); c.stroke();
  // rambut
  // 'dark' tanpa hairColor = cokelat gelap (bukan emas): sebelumnya default
  // '#D8A928' membuat SEMUA tokoh berambut 'dark' (Filipus, Darius, Porus,
  // prajurit Persia, pelayan, pekerja, pedagang, kadet) berambut pirang
  // seperti Aleksander (verifikasi visual S28, 30 Nov).
  c.fillStyle = feat.hairColor || (feat.hair === 'dark' ? '#2A1A0E' : '#D8A928');
  if (feat.hair === 'curly') {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (1.08 + i * 0.10);
      c.beginPath(); c.arc(hx + Math.cos(a) * 27, hy + Math.sin(a) * 27 - 2, 9, 0, 7); c.fill();
    }
  } else if (feat.hair === 'white') {
    c.beginPath(); c.arc(hx, hy - 8, 30, Math.PI, 0); c.fill();
  } else if (feat.hair === 'dark') {
    c.beginPath(); c.arc(hx, hy - 6, 30, Math.PI * 0.95, Math.PI * 2.05); c.fill();
  } else if (feat.hair === 'bun') {
    c.beginPath(); c.arc(hx, hy - 8, 29, Math.PI, 0); c.fill();
    c.beginPath(); c.arc(hx, hy - 34, 9, 0, 7); c.fill();
  }
  if (feat.cap) { // topi merah-putih (tiruan demo d_03/f_053)
    c.fillStyle = '#C1272D';
    c.beginPath(); c.arc(hx, hy - 10, 31, Math.PI, 0); c.fill();
    c.fillStyle = '#F6F2DA';
    c.beginPath(); c.arc(hx, hy - 10, 31, Math.PI * 1.5, Math.PI * 2); c.fill(); // separuh kanan putih
    c.fillStyle = '#C1272D'; c.beginPath(); c.ellipse(hx, hy - 38, 10, 7, 0, 0, 7); c.fill();
    c.fillStyle = '#8A1A1E'; c.fillRect(hx - 32, hy - 14, 64, 5); // lis topi
  }
  if (feat.glasses) { // kacamata hitam bulat (angka literal: eyeDX baru didefinisikan di bawah)
    c.strokeStyle = '#1A1A1A'; c.lineWidth = 3;
    c.beginPath(); c.arc(hx - 12, hy - 2, 9, 0, 7); c.stroke();
    c.beginPath(); c.arc(hx + 12, hy - 2, 9, 0, 7); c.stroke();
    c.beginPath(); c.moveTo(hx - 3, hy - 2); c.lineTo(hx + 3, hy - 2); c.stroke();
    c.beginPath(); c.moveTo(hx - 21, hy - 4); c.lineTo(hx - 30, hy - 8); c.stroke();
    c.beginPath(); c.moveTo(hx + 21, hy - 4); c.lineTo(hx + 30, hy - 8); c.stroke();
  }
  if (feat.beard) { // jenggot putih Aristoteles / Filipus
    c.fillStyle = '#EDEDE4';
    c.beginPath(); c.moveTo(hx - 24, hy + 6);
    c.quadraticCurveTo(hx, hy + 62, hx + 24, hy + 6);
    c.quadraticCurveTo(hx, hy + 26, hx - 24, hy + 6); c.fill();
  }
  if (feat.crown) {
    c.fillStyle = '#F7CF3D'; c.strokeStyle = '#B8860B'; c.lineWidth = 2;
    c.beginPath();
    c.moveTo(hx - 26, hy - 18); c.lineTo(hx - 26, hy - 34); c.lineTo(hx - 13, hy - 24);
    c.lineTo(hx, hy - 38); c.lineTo(hx + 13, hy - 24); c.lineTo(hx + 26, hy - 34);
    c.lineTo(hx + 26, hy - 18); c.closePath(); c.fill(); c.stroke();
  }
  if (feat.helmet) {
    c.fillStyle = '#B9BEC8';
    c.beginPath(); c.arc(hx, hy - 6, 31, Math.PI, 0); c.fill();
    c.fillStyle = '#A02E2D'; c.fillRect(hx - 4, hy - 52, 8, 22); // jambul
  }
  // mata (perubahan bentuk disembunyikan dalam kedipan: eye->0 saat blink)
  const eyeY = hy - 2, eyeDX = 12;
  c.fillStyle = '#1A1A1A';
  if (eye > 0.05) {
    c.beginPath(); c.ellipse(hx - eyeDX, eyeY, 4.5, 5.5 * eye, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(hx + eyeDX, eyeY, 4.5, 5.5 * eye, 0, 0, 7); c.fill();
  } else { // mata tertutup = garis (kedipan)
    c.strokeStyle = '#1A1A1A'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(hx - eyeDX - 5, eyeY); c.lineTo(hx - eyeDX + 5, eyeY); c.stroke();
    c.beginPath(); c.moveTo(hx + eyeDX - 5, eyeY); c.lineTo(hx + eyeDX + 5, eyeY); c.stroke();
  }
  // alis: bergerak DULU sebelum mulut (P3) — brow & browTilt dari ekspresi
  c.strokeStyle = '#3A2E1A'; c.lineWidth = 3.5;
  const bY = eyeY - 12 + brow;
  c.beginPath(); c.moveTo(hx - eyeDX - 7, bY - browTilt); c.lineTo(hx - eyeDX + 7, bY + browTilt); c.stroke();
  c.beginPath(); c.moveTo(hx + eyeDX - 7, bY + browTilt); c.lineTo(hx + eyeDX + 7, bY - browTilt); c.stroke();
  // mulut kecil GELAP + kumis (demo) — bukan mulut merah besar
  const mY = hy + 14, mOpen = clamp(mouth, 0, 1);
  c.fillStyle = '#2A1A0E';
  c.beginPath(); c.ellipse(hx, mY - 6, 8, 2.5, 0, 0, 7); c.fill();
  c.strokeStyle = '#3A2210'; c.lineWidth = 3;
  c.beginPath();
  if (mOpen < 0.12) {
    c.moveTo(hx - 8, mY - mCurve * 4); c.quadraticCurveTo(hx, mY + mCurve * -6, hx + 8, mY - mCurve * 4);
  } else {
    c.ellipse(hx, mY, 7, 2 + mOpen * 6, 0, 0, 7);
    c.fillStyle = '#5A2A20'; c.fill();
  }
  c.stroke();

  // --- properti di tangan (digambar 2D per frame; objek besar 3D ada di sets.js)
  const handR = armR[2], handL = armL[2];
  if (o.prop === 'sword') {
    c.save(); c.translate(handR[0], handR[1]); c.rotate(-0.9);
    const g = c.createLinearGradient(0, 0, 0, -110);
    g.addColorStop(0, '#E8ECF2'); g.addColorStop(1, '#FFFFFF');
    c.fillStyle = g; c.fillRect(-4, -112, 8, 100);
    c.strokeStyle = '#9AA0AA'; c.lineWidth = 1.5; c.strokeRect(-4, -112, 8, 100);
    c.fillStyle = '#F7CF3D'; c.fillRect(-14, -14, 28, 7); // gagang
    c.fillStyle = '#6B4A1A'; c.fillRect(-4, -14, 8, 16);
    c.restore();
  } else if (o.prop === 'spear') {
    c.save(); c.translate(handR[0], handR[1]); c.rotate(-0.35);
    c.strokeStyle = '#7A5A2E'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(0, 60); c.lineTo(0, -150); c.stroke();
    c.fillStyle = '#D7DDE6';
    c.beginPath(); c.moveTo(0, -178); c.lineTo(-7, -148); c.lineTo(7, -148); c.closePath(); c.fill();
    c.restore();
  } else if (o.prop === 'scroll') {
    c.fillStyle = '#F6F2DA'; c.strokeStyle = '#B09A5A'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(handL[0], handL[1] - 6, 16, 22, 0.3, 0, 7); c.fill(); c.stroke();
    c.strokeStyle = '#8A7A4A'; c.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(handL[0] - 10, handL[1] - 16 + i * 8); c.lineTo(handL[0] + 10, handL[1] - 14 + i * 8); c.stroke(); }
  } else if (o.prop === 'thermos') { // termos hijau (f_053)
    c.fillStyle = '#2E7A4A'; c.beginPath(); c.roundRect(handR[0] - 8, handR[1] - 26, 16, 30, 5); c.fill();
    c.strokeStyle = '#1E5A34'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#C8CCD4'; c.fillRect(handR[0] - 8, handR[1] - 32, 16, 7);
    c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(handR[0] - 4, handR[1] - 22); c.lineTo(handR[0] - 4, handR[1] - 2); c.stroke();
  } else if (o.prop === 'cup') {
    c.fillStyle = '#F7CF3D'; c.beginPath(); c.arc(handR[0], handR[1] - 12, 10, 0, 7); c.fill();
    c.strokeStyle = '#B8860B'; c.lineWidth = 2; c.stroke();
  } else if (o.prop === 'baby') {
    c.fillStyle = '#F6F2DA'; c.strokeStyle = '#C9BFA0'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(cx0, shY + 52, 22, 13, 0, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#FDFDF6'; c.beginPath(); c.arc(cx0 - 12, shY + 46, 8, 0, 7); c.fill();
  }
  c.restore();
  return cv;
}

// Sprite manusia: canvas 256x384 -> THREE.Sprite, digambar ulang per frame.
export class HumanSprite {
  constructor(opts) {
    this.opts = opts;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 256; this.canvas.height = 384;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthWrite: false }));
    const s = opts.scale || 1;
    this.sprite.scale.set(1.7 * s, 2.55 * s, 1);
    this.sprite.position.set(opts.x || 0, (opts.y || 0) + 1.28 * s, opts.z || 0);
    this.sprite.renderOrder = 5;
  }
  // t: detik lokal segmen; u: progres 0..1; blinkPhase: 0..1 (kedipan tiap ~4 dtk)
  update(t, u, blink) {
    const o = { ...this.opts };
    // ekspresi: transisi alis dulu (6-10 frame), mata ganti di dalam kedipan (P3)
    const e0 = this.opts.expr0 || {}, e1 = this.opts.expr || {};
    const k = smooth(clamp((u - 0.15) / 0.5, 0, 1)); // transisi di tengah segmen
    o.expr = {
      brow: lerp(e0.brow ?? 0, e1.brow ?? 0, k),
      browTilt: lerp(e0.browTilt ?? 0, e1.browTilt ?? 0, k),
      eye: blink ? 0 : lerp(e0.eye ?? 1, e1.eye ?? 1, k),
      mouth: lerp(e0.mouth ?? 0.25, e1.mouth ?? 0.25, k),
      mouthCurve: lerp(e0.mouthCurve ?? 0, e1.mouthCurve ?? 0, k),
    };
    o.flutter = this.opts.flutter ? Math.sin(t * 3.1) * 0.5 + 0.5 : 0;
    drawHuman(this.canvas, o);
    this.tex.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- kuda (3D)
export function makeHorse({ color = 0x4A3524, mane = 0x2A1D10, scale = 1, phase = 0, gait = 'stand' } = {}) {
  // Warna default: cokelat tua (bukan 0x1A1A1A). 0x1A1A1A + ACES =
  // badan kuda rgb(0,0,0) tanpa detail apa pun di semua frame (S05/S15/S23/
  // S24 terukur 30 Nov). 0x33261A masih terlalu gelap di sisi yang membelakangi
  // matahari — S36 terukur 30 Nov: badan kuda galop gumpalan hitam pekat tanpa
  // shading, sementara kuda 0x4A3A28 di frame yang sama terbaca cokelat jelas.
  // 0x4A3524 = albedo ~0,29: tetap "kuda hitam" tapi sisi bayangan terbaca
  // cokelat. Surai lebih gelap dari badan supaya kontrasnya kebaca.
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
  const dark = new THREE.MeshStandardMaterial({ color: mane, roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.85, 20, 14), mat);
  body.scale.set(1.7, 0.95, 0.85); body.position.y = 1.55; body.castShadow = true; g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.15, 12), mat);
  neck.position.set(1.15, 2.15, 0); neck.rotation.z = -0.7; neck.castShadow = true; g.add(neck);
  const head = new THREE.Group(); head.position.set(1.62, 2.62, 0);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.34), mat); skull.castShadow = true; head.add(skull);
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.28), mat); muzzle.position.set(0.42, -0.08, 0); head.add(muzzle);
  const earG = new THREE.ConeGeometry(0.09, 0.3, 8);
  const e1 = new THREE.Mesh(earG, mat); e1.position.set(-0.1, 0.32, 0.1); head.add(e1);
  const e2 = new THREE.Mesh(earG, mat); e2.position.set(-0.1, 0.32, -0.1); head.add(e2);
  g.add(head); g.userData.head = head;
  const maneMesh = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.1), dark);
  maneMesh.position.set(0.95, 2.5, 0); maneMesh.rotation.z = -0.7; g.add(maneMesh);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 1.0, 8), dark);
  tail.position.set(-1.45, 1.15, 0); tail.rotation.z = 1.05; g.add(tail); // ekor menggantung ke bawah, bukan antena
  // kaki: pivot di bahu/pinggul, dua segmen (P1: lutut menekuk seperti sendi)
  const legs = [];
  const legPos = [[0.95, 0.28], [0.95, -0.28], [-0.95, 0.28], [-0.95, -0.28]];
  for (let i = 0; i < 4; i++) {
    const pivot = new THREE.Group(); pivot.position.set(legPos[i][0], 1.35, legPos[i][1]);
    const up = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.75, 8), mat);
    up.position.y = -0.37; up.castShadow = true; pivot.add(up);
    const knee = new THREE.Group(); knee.position.y = -0.75; pivot.add(knee);
    const lo = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.65, 8), mat);
    lo.position.y = -0.32; lo.castShadow = true; knee.add(lo);
    g.add(pivot); legs.push({ pivot, knee });
  }
  g.userData.legs = legs; g.userData.gait = gait; g.userData.phase = phase;
  g.scale.setScalar(scale);
  return g;
}
export function poseHorse(horse, t, gait) {
  const legs = horse.userData.legs, ph = horse.userData.phase + t * (gait === 'gallop' ? 5.5 : gait === 'walk' ? 2.2 : 0);
  if (gait === 'lie') { // berbaring (S24: Busefalus mati) — guling ke samping (sumbu X):
    // badan tetap membujur, kaki mengarah ke kamera (terlipat), kepala di tanah.
    horse.rotation.x = 1.45; horse.rotation.z = 0; horse.position.y = 0.7;
    for (let i = 0; i < 4; i++) { legs[i].pivot.rotation.z = 0.4; legs[i].knee.rotation.z = 0.9; }
    horse.userData.head.rotation.z = 0.3;
    return;
  }
  const amp = gait === 'gallop' ? 0.75 : gait === 'walk' ? 0.4 : gait === 'rear' ? 0 : 0.06;
  if (gait === 'rear') {
    // Berdiri tegak (S04): badan ikut miring ke atas (~24°), bukan cuma kaki
    // depan yang terangkat — tanpa ini kuda terbaca sebagai oval hitam
    // horizontal (verifikasi visual 30 Nov). Rotasi dihitung terhadap poros
    // kaki belakang supaya tapak belakang tetap menapak di tanah.
    const s = horse.scale.x || 1;
    horse.rotation.z = 0.42;
    horse.position.x += 0.49 * s;
    horse.position.y = 0.55 * s;
  }
  for (let i = 0; i < 4; i++) {
    const off = (i % 2 === 0 ? 0 : Math.PI) + (i < 2 ? 0 : Math.PI * 0.5);
    const sw = Math.sin(ph + off) * amp;
    legs[i].pivot.rotation.z = gait === 'rear' && i < 2 ? -1.1 : sw;
    legs[i].knee.rotation.z = Math.max(0, Math.cos(ph + off)) * amp * 0.9 + (gait === 'rear' && i < 2 ? 0.9 : 0);
  }
  horse.userData.head.rotation.z = gait === 'rear' ? -0.45 : gait === 'gallop' ? 0.25 : 0;
  horse.position.y = gait === 'gallop' ? Math.abs(Math.sin(ph)) * 0.18 : 0;
}

// ---------------------------------------------------------------- gajah (3D)
export function makeElephant({ scale = 1, phase = 0, color = 0x8A7A68 } = {}) {
  // Warna default 0x8A7A68 (abu-cokelat gajah, albedo ~0,54). 0x6E6258 + malam
  // S21 (amb 0,4) = badan gajah nyaris rgb(0,0,0) tanpa detail — gajah 3D
  // (MeshStandardMaterial, ikut cahaya) tidak seperti sprite prajurit yang
  // tidak kena cahaya, jadi butuh albedo lebih terang di scene malam.
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x4A423A, roughness: 0.95 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 14), mat);
  body.scale.set(1.5, 1.05, 0.95); body.position.y = 2.1; body.castShadow = true; g.add(body);
  const head = new THREE.Group(); head.position.set(2.1, 2.7, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.85, 18, 12), mat); skull.castShadow = true; head.add(skull);
  // belalai: rantai 4 segmen (sendi)
  const trunk = [];
  let parent = head, py = -0.25, px = 0.7;
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Group(); seg.position.set(px, py, 0); parent.add(seg);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22 - i * 0.035, 0.19 - i * 0.035, 0.62, 10), mat);
    m.position.y = -0.3; m.castShadow = true; seg.add(m);
    trunk.push(seg); parent = seg; py = -0.6; px = 0;
  }
  g.userData.trunk = trunk;
  // gading
  const tuskG = new THREE.ConeGeometry(0.12, 0.9, 10);
  const tuskM = new THREE.MeshStandardMaterial({ color: 0xF2EAD8, roughness: 0.5 });
  for (const z of [0.42, -0.42]) {
    const t = new THREE.Mesh(tuskG, tuskM); t.position.set(0.85, -0.45, z);
    t.rotation.z = -1.9; head.add(t);
  }
  // telinga besar
  const earG = new THREE.SphereGeometry(0.55, 12, 10);
  for (const z of [0.55, -0.55]) {
    const e = new THREE.Mesh(earG, dark); e.scale.set(0.9, 1.1, 0.18);
    e.position.set(-0.15, 0.1, z); head.add(e);
    (g.userData.ears = g.userData.ears || []).push(e);
  }
  g.add(head); g.userData.head = head;
  for (const [x, z] of [[1.5, 0.55], [1.5, -0.55], [-1.5, 0.55], [-1.5, -0.55]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 1.5, 10), mat);
    leg.position.set(x, 0.75, z); leg.castShadow = true; g.add(leg);
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 1.1, 8), dark);
  tail.position.set(-2.2, 1.6, 0); tail.rotation.z = 0.3; g.add(tail);
  g.userData.phase = phase;
  g.scale.setScalar(scale);
  return g;
}
export function poseElephant(el, t) {
  const ph = el.userData.phase + t * 0.9;
  el.userData.trunk.forEach((s, i) => { s.rotation.z = 0.22 + Math.sin(ph + i * 0.55) * 0.16; });
  (el.userData.ears || []).forEach((e, i) => { e.rotation.y = Math.sin(ph * 0.7 + i * 2) * 0.22; });
  el.position.y = Math.abs(Math.sin(ph * 0.5)) * 0.06;
}
