// sets.js — 5 beat tiruan demo Bookshelf 87qq6Mzz2D8 (9:16).
// Dunia 3D BERTEKSTUR dari kode (P5): aspal retak + kerikil, ladang petak
// sampai cakrawala, pohon + bayangan, bayangan awan melayang, mobil 3D,
// gergaji beton 3D, interior mobil 3D. JANGAN flat-SVG.
// Karakter SAMA semua beat: topi merah-putih, kemeja kotak hijau, kacamata,
// rambut cokelat, wajah putih (tetap putih di malam hari — sprite 2D tak kena
// cahaya, seperti rig Alexander).
import * as THREE from 'three';
import { mulberry32, clamp } from './rig.js';
import { skeletonWorld } from './char2d.js';
import {
  canvasTex, asphaltTexture, fieldTexture, grassTexture, concreteTexture,
  windshieldTexture,
  makeSun, makeParticles, addGround, addTree, addWall, M,
} from './world.js';

export const CHAR_DEFS = {
  // Gaya demo: topi merah-putih, kemeja kotak hijau, dasi kecil — TANPA kacamata.
  worker: { cloth: { color: '#3E7A4A', trim: '#F6F2DA', check: true, pants: '#1A1A1A' }, feat: { hair: 'dark', hairColor: '#5A3A1A', cap: true } },
};

// Karakter TIDAK lagi sprite 3D: skeleton 3D dihitung di sini (posisi dunia
// + yaw), digambar 2D di overlay oleh main.js SETELAH proyeksi kamera
// (char2d.js) — jadi ikut perspektif/parallax 3D, bukan stiker layar.
export function placeChar(scene, spec, t, u, blink, sunSide) {
  const w = skeletonWorld(spec);
  const rec = { ...w, spec, t, u, sunSide, blink };
  (scene.userData.overlayChars = scene.userData.overlayChars || []).push(rec);
  return rec;
}

// Dua gauge bundar berdial (dashboard B3 + B5): muka putih, ring gelap,
// jarum oranye + jarum menyala di malam hari.
export function makeGauge(x, y, z, night = false, ry = 0, scale = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(scale);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.028, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0x1A1A1A, roughness: 0.5 }));
  g.add(ring);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.145, 24),
    new THREE.MeshStandardMaterial({
      color: night ? 0xFFF6D8 : 0xF6F2DA, roughness: 0.4,
      emissive: night ? 0xFFEE88 : 0x000000, emissiveIntensity: night ? 0.9 : 0,
    }));
  g.add(face);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.11, 0.01),
    new THREE.MeshStandardMaterial({ color: night ? 0xFF7A1A : 0xC1272D, emissive: night ? 0xFF5500 : 0x000000, emissiveIntensity: night ? 1 : 0 }));
  needle.position.set(0.03, 0.04, 0.012); needle.rotation.z = -0.7; g.add(needle);
  const hub = new THREE.Mesh(new THREE.CircleGeometry(0.025, 12),
    new THREE.MeshStandardMaterial({ color: 0x1A1A1A }));
  hub.position.z = 0.014; g.add(hub);
  return g;
}

// Langit: warna latar + cakram matahari/bulan + awan (seeded).
export function addSky(scene, cfg, sunCfg) {
  const skyCol = sunCfg.sky ?? cfg.sky ?? 0x87CEEB;
  scene.background = new THREE.Color(skyCol);
  const a = (sunCfg.az ?? 90) * Math.PI / 180, e = (sunCfg.el ?? 30) * Math.PI / 180;
  const de = (sunCfg.discEl ?? sunCfg.el ?? 30) * Math.PI / 180;
  const night = (sunCfg.int ?? 2) <= 0.2;
  if ((sunCfg.el ?? 30) > 2) {
    const disc = new THREE.Mesh(new THREE.SphereGeometry(sunCfg.discSize ?? (night ? 1.6 : 2.4), 16, 12),
      new THREE.MeshBasicMaterial({ color: night ? 0xF6F2DA : (sunCfg.disc ?? 0xFFE9A8), fog: false }));
    disc.position.set(Math.cos(de) * Math.sin(a) * 62, Math.sin(de) * 62 + 4, Math.cos(de) * Math.cos(a) * 62);
    scene.add(disc);
  }
  if (night) { // bintang
    const r = mulberry32(99);
    const starG = new THREE.BufferGeometry();
    const pos = new Float32Array(180 * 3);
    for (let i = 0; i < 180; i++) {
      pos[i * 3] = (r() - 0.5) * 120; pos[i * 3 + 1] = 12 + r() * 40; pos[i * 3 + 2] = -20 - r() * 50;
    }
    starG.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(starG, new THREE.PointsMaterial({ color: 0xFFFFFF, size: 0.5, fog: false })));
  }
  if (cfg.clouds !== false && (sunCfg.int ?? 2) > 0.3) {
    // Awan LEMBUT berlapis (demo d_06: gumpalan putih besar, bukan 3 bola pipih)
    const r = mulberry32(cfg.seg * 31 + 5);
    const cm = new THREE.MeshBasicMaterial({ color: sunCfg.cloudCol ?? 0xFFFFFF, transparent: true, opacity: 0.92, fog: false });
    for (let i = 0; i < 6; i++) {
      const cl = new THREE.Group();
      const n = 5 + Math.floor(r() * 2);
      for (let j = 0; j < n; j++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(1.5 + r() * 1.3, 12, 10), cm);
        s.scale.y = 0.5; s.position.set(j * 1.9 - n * 0.95 + (r() - 0.5), r() * 0.8, (r() - 0.5) * 1.6); cl.add(s);
      }
      // awan dekat sumbu jalan (x ±30) supaya masuk frame, bukan di tepi jauh;
      // y 15-25 + z -30..-55 supaya gumpalannya utuh di langit (ronde 3: y 20+
      // hanya menyisakan selipis di tepi atas)
      cl.position.set((r() - 0.5) * 60, 15 + r() * 10, -30 - r() * 25);
      scene.add(cl);
    }
    // satu gumpal awan SEARAH MATAHARI (penting untuk B4 senja: kamera
    // menghadap -x ke arah matahari az 270 — awan acak di sumbu jalan tidak
    // pernah masuk frame dari sudut samping itu)
    {
      const a = (sunCfg.az ?? 90) * Math.PI / 180;
      const cl = new THREE.Group();
      for (let j = 0; j < 5; j++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(1.8 + r() * 1.6, 12, 10), cm);
        s.scale.y = 0.45; s.position.set(j * 2.0 - 4 + (r() - 0.5), r() * 0.8, (r() - 0.5) * 1.6); cl.add(s);
      }
      cl.position.set(Math.sin(a) * 55, 10 + r() * 3, Math.cos(a) * 55);
      scene.add(cl);
    }
  }
  if (cfg.fog !== false) scene.fog = new THREE.Fog(skyCol, 45, 110);
}

// Bayangan awan melayang di ladang: elips gelap transparan di tanah.
function cloudShadows(scene, t, seed = 7) {
  const r = mulberry32(seed);
  const mat = new THREE.MeshBasicMaterial({ color: 0x1A2A1A, transparent: true, opacity: 0.16, depthWrite: false });
  for (let i = 0; i < 3; i++) {
    const sh = new THREE.Mesh(new THREE.CircleGeometry(5 + r() * 3, 20), mat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(-14 + r() * 28 + t * (0.4 + i * 0.15) - 4, 0.05, -18 + i * 12 + r() * 4);
    sh.scale.set(1.6, 1, 1);
    scene.add(sh);
  }
}

// Jalan tol bertekstur sepanjang sumbu Z + ladang di kiri-kanan.
function highwayBase(scene, cfg, t, u, gold = false) {
  // ladang kiri (hijau) + kanan (kuning), petak-petak sampai cakrawala
  const left = addGround(scene, { w: 34, d: 110, tex: fieldTexture(37, false) });
  left.position.set(-19.5, 0, -25);
  const right = addGround(scene, { w: 34, d: 110, tex: fieldTexture(41, gold) });
  right.position.set(19.5, 0, -25);
  // aspal + marka
  const roadTex = asphaltTexture(31); roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping; roadTex.repeat.set(1, 8);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 110),
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 1 }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, -25); road.receiveShadow = true; scene.add(road);
  const lineM = new THREE.MeshBasicMaterial({ color: 0xF7CF3D });
  for (let z = -72; z < 28; z += 6) { // garis tengah kuning putus-putus
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 2.6), lineM);
    dash.rotation.x = -Math.PI / 2; dash.position.set(0, 0.04, z); scene.add(dash);
  }
  const edgeM = new THREE.MeshBasicMaterial({ color: 0xF6F2DA });
  for (const ex of [-2.55, 2.55]) {
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 110), edgeM);
    edge.rotation.x = -Math.PI / 2; edge.position.set(ex, 0.04, -25); scene.add(edge);
  }
  // bahu jalan kerikil
  const shM = new THREE.MeshStandardMaterial({ color: 0x8A7A5A, roughness: 1 });
  for (const sx of [-3.4, 3.4]) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 110), shM);
    sh.rotation.x = -Math.PI / 2; sh.position.set(sx, 0.01, -25); sh.receiveShadow = true; scene.add(sh);
  }
}

function guardrail(scene, z0, z1, bendAt = null, bendU = 0, side = 1, railCol = 0xC8CCD4) {
  // rel baja di tepi jalan (side +1 = kanan x=3.6, -1 = kiri x=-3.6): tiang + rel ganda
  const postM = M(0x8A8F99, 0.6), railM = M(railCol, 0.65);
  const rx = 3.6 * side;
  const n = Math.floor((z1 - z0) / 3);
  for (let i = 0; i <= n; i++) {
    const z = z0 + i * 3;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.9, 0.16), postM);
    post.position.set(rx, 0.45, z); post.castShadow = true; scene.add(post);
  }
  // rel: segmen-segmen (biar bisa menekuk di titik tabrakan)
  for (let i = 0; i < n; i++) {
    const z = z0 + i * 3 + 1.5;
    const seg = new THREE.Group(); seg.position.set(rx, 0.95, z);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 3.1), railM);
    rail.castShadow = true; seg.add(rail);
    if (bendAt !== null && Math.abs(z - bendAt) < 3.2) {
      seg.rotation.y = bendU * 0.55 * (z < bendAt ? 1 : -1);
      seg.position.x = rx - bendU * 0.7 * side;
    }
    scene.add(seg);
  }
}

// Mobil 3D (oranye-cokelat, seperti f_068): bodi + kap miring + kabin kaca
// miring + atap + roda dengan lengkung roda — bukan kotak polos.
export function makeCar({ color = 0xB85A28, dent = 0 } = {}) {
  const g = new THREE.Group();
  const bodyM = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.25 });
  const glassM = new THREE.MeshStandardMaterial({ color: 0x5A6A78, roughness: 0.2, metalness: 0.1 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, 3.8), bodyM);
  body.position.y = 0.58; body.castShadow = true; g.add(body);
  // kap depan miring ke bawah (bukan kotak tegak)
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.28, 0.95), bodyM);
  hood.position.set(0, 0.82, -1.55); hood.rotation.x = 0.16; hood.castShadow = true; g.add(hood);
  // kabin kaca: depan miring (kaca depan), atap datar di atasnya
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.58, 1.9), glassM);
  cabin.position.set(0, 1.18, 0.35); cabin.castShadow = true; g.add(cabin);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.62, 0.06), glassM);
  windshield.position.set(0, 1.22, -0.62); windshield.rotation.x = -0.38; g.add(windshield);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.09, 1.9), bodyM);
  roof.position.set(0, 1.51, 0.35); roof.castShadow = true; g.add(roof);
  // bumper depan/belakang
  const bumperM = new THREE.MeshStandardMaterial({ color: 0x3A3A3E, roughness: 0.7 });
  for (const bz of [-1.92, 1.92]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 0.14), bumperM);
    b.position.set(0, 0.32, bz); g.add(b);
  }
  // lengkung roda (setengah torus gelap di sisi bodi) + roda
  const archM = new THREE.MeshStandardMaterial({ color: 0x1A1A1A, roughness: 0.95 });
  const wheelG = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 14);
  const wheelM = new THREE.MeshStandardMaterial({ color: 0x1A1A1A, roughness: 0.95 });
  const hubM = new THREE.MeshStandardMaterial({ color: 0xC8CCD4, roughness: 0.4, metalness: 0.5 });
  for (const [wx, wz] of [[-1.0, 1.25], [1.0, 1.25], [-1.0, -1.25], [1.0, -1.25]]) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.09, 8, 14, Math.PI), archM);
    arch.position.set(wx * 0.96, 0.42, wz); arch.rotation.y = Math.PI / 2; g.add(arch);
    const wh = new THREE.Mesh(wheelG, wheelM);
    wh.rotation.z = Math.PI / 2; wh.position.set(wx, 0.36, wz); wh.castShadow = true; g.add(wh);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.30, 12), hubM);
    hub.rotation.z = Math.PI / 2; hub.position.set(wx, 0.36, wz); g.add(hub);
  }
  // lampu depan (emissive) + belakang merah
  const hlM = new THREE.MeshStandardMaterial({ color: 0xFFF6C8, emissive: 0xFFEE88, emissiveIntensity: 2.2 });
  for (const hx of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), hlM);
    hl.position.set(hx, 0.62, -1.92); g.add(hl);
  }
  const tlM = new THREE.MeshStandardMaterial({ color: 0xAA1111, emissive: 0xCC0000, emissiveIntensity: 1.2 });
  for (const hx of [-0.62, 0.62]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.08), tlM);
    tl.position.set(hx, 0.66, 1.92); g.add(tl);
  }
  if (dent > 0) { // penyok depan kanan setelah tabrakan
    const dentM = new THREE.MeshStandardMaterial({ color: 0x5A2A10, roughness: 0.9 });
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.35), dentM);
    d.position.set(0.55, 0.6, -1.85); d.rotation.y = 0.3; g.add(d);
    const crumple = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x3A3A3A, roughness: 0.7, metalness: 0.5 }));
    crumple.position.set(0.5, 0.85, -1.9); crumple.rotation.z = 0.4; g.add(crumple);
  }
  g.userData.headlights = g.children.filter((ch) => ch.geometry && ch.geometry.type === 'SphereGeometry');
  return g;
}

function headlightBeams(scene, car) {
  // Hanya SpotLight (sorot di jalan) — kerucut tembus pandang DIHAPUS ronde 3:
  // dari POV dalam mobil, dinding kerucut menyilang kaca depan jadi bentuk X.
  // POLISH R2c: sudut sorot 0.60 -> 0.45 — kerucut 0.60 menelan rel (x 3.6)
  // sampai jarak dekat; 0.45 tetap menutupi jalan (±2.7 m) sampai z -13.
  for (const hx of [-0.62, 0.62]) {
    const spot = new THREE.SpotLight(0xFFE9A8, 50, 30, 0.45, 0.5, 1.2);
    spot.position.set(car.position.x + hx, 0.62, car.position.z - 1.9);
    spot.target.position.set(car.position.x + hx * 2, 0, car.position.z - 14);
    scene.add(spot); scene.add(spot.target);
  }
}

// Gergaji beton GENGGAM sungguhan (f_040 / d_03 panel 2) — BUKAN donat raksasa.
// Bilah bundar abu-abu r=0.34 (berputar), bodi oranye di belakang bilah,
// motor putih, pelindung oranye setengah, gagang belakang + gagang depan.
// anchors = {handL, handR} (Vector3 dunia dari skeleton pekerja): gagang
// DILETAKKAN di titik genggam itu, jadi tangan 2D mendarat tepat di gagang.
// bladeCentre: Vector3 dunia pusat bilah. Normal bilah menghadap kamera
// (+x+z) supaya muka bilah terbaca, bukan sisi tipisnya.
function makeSaw(scene, bladeCentre, t, anchors) {
  const g = new THREE.Group();
  g.position.copy(bladeCentre);
  g.rotation.y = -2.09; // normal bilah -> arah kamera B2 (depan-kiri)
  const orange = new THREE.MeshStandardMaterial({ color: 0xFF7A1A, roughness: 0.5 });
  const white = new THREE.MeshStandardMaterial({ color: 0xF6F2DA, roughness: 0.6 });
  // bodi oranye di belakang bilah (sisi -x lokal)
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.30), orange);
  body.position.set(-0.30, 0.14, 0); body.castShadow = true; g.add(body);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.30, 12), white);
  motor.rotation.z = Math.PI / 2; motor.position.set(-0.30, 0.20, 0); g.add(motor);
  const vent = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.10, 0.31),
    new THREE.MeshStandardMaterial({ color: 0xE86A10, roughness: 0.6 }));
  vent.position.set(-0.30, 0.02, 0); g.add(vent);
  // pelindung atas bilah: setengah torus tipis di bidang YZ
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.045, 8, 18, Math.PI), orange);
  guard.rotation.y = Math.PI / 2; guard.position.set(0, 0.02, 0); g.add(guard);
  // bilah berputar (cakram menghadap +x lokal, sumbu putar X)
  const blade = new THREE.Group(); blade.position.set(0.02, 0.02, 0);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.035, 28),
    new THREE.MeshStandardMaterial({ color: 0xB8BEC8, roughness: 0.35, metalness: 0.15 }));
  disc.rotation.z = Math.PI / 2; disc.castShadow = true; blade.add(disc);
  // alur melingkar di muka bilah (seperti f_040)
  for (const rr of [0.14, 0.21, 0.27]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.008, 6, 28),
      new THREE.MeshStandardMaterial({ color: 0x8A9098, roughness: 0.4, metalness: 0.2 }));
    ring.rotation.y = Math.PI / 2; blade.add(ring);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 12),
    new THREE.MeshStandardMaterial({ color: 0xE8ECF2, roughness: 0.3, metalness: 0.6 }));
  hub.rotation.z = Math.PI / 2; blade.add(hub);
  for (let i = 0; i < 14; i++) { // gigi bilah di bidang YZ
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x6A7078, metalness: 0.2, roughness: 0.4 }));
    const a = (i / 14) * Math.PI * 2;
    tooth.position.set(0, Math.cos(a) * 0.31, Math.sin(a) * 0.31); tooth.rotation.x = -a; blade.add(tooth);
  }
  blade.rotation.x = t * 22; // bilah BERPUTAR
  g.add(blade);
  scene.add(g);
  // --- gagang DI TITIK GENGGAM (dunia, tak ikut rotasi grup): silinder hitam
  // pendek + lengan oranye pendek ke bodi, supaya tangan 2D yang digambar di
  // titik yang sama benar-benar tampak menggenggam gergaji.
  const gripM = new THREE.MeshStandardMaterial({ color: 0x1A1A1A, roughness: 0.7 });
  for (const key of ['handL', 'handR']) {
    const a = anchors && anchors[key];
    if (!a) continue;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 10), gripM);
    grip.position.copy(a); grip.rotation.z = 0.5; grip.rotation.x = 0.4; grip.castShadow = true;
    scene.add(grip);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.30), orange);
    arm.position.lerpVectors(a, bladeCentre, 0.45); arm.lookAt(bladeCentre); scene.add(arm);
  }
  g.userData.blade = blade;
  return g;
}

// ---------------------------------------------------------------- set builders
function setHighway(scene, cfg, t, u) {
  highwayBase(scene, cfg, t, u, false);
  addTree(scene, 5.5, -10, 1.0, 3); // satu pohon BESAR di tepi jalan (d_06)
  addTree(scene, -5.2, -14, 0.8, 8);
  addTree(scene, 7.5, -26, 0.9, 12); // pohon kedua dijauhkan (ronde 1: menumpuk)
  addTree(scene, -6.0, 2, 0.7, 15);
  addTree(scene, 7.5, -34, 1.1, 21); // pohon jauh di horizon
  cloudShadows(scene, t, 7);
  makeParticles(scene, { n: 40, area: [24, 5, 20], color: 0xFFF2C8, size: 0.09, kind: 'dust', seed: cfg.seg * 3 });
}

function setSaw(scene, cfg, t, u) {
  highwayBase(scene, cfg, t, u, false);
  addTree(scene, 7.2, -9, 0.75, 4); // POLISH R2: pohon digeser +2.2 x / -1 z —
  // (5,-8) TERNYATA tepat di garis kamera->kepala (batang di belakang kepala
  // di semua u); di (7.2,-9) batang ~1.5 m di samping garis pandang itu.
  cloudShadows(scene, t, 11);
  // trotoar beton BERTEKSTUR di tepi jalan + alur potong yang tumbuh
  const curbTex = concreteTexture(19); curbTex.wrapS = curbTex.wrapT = THREE.RepeatWrapping; curbTex.repeat.set(1, 4);
  const curb = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 10),
    new THREE.MeshStandardMaterial({ map: curbTex, roughness: 1 }));
  curb.position.set(1.9, 0.17, 0); curb.receiveShadow = true; curb.castShadow = true; scene.add(curb);
  const cutLen = clamp(u * 1.4, 0, 1) * 1.8; // alur PENDEK di belakang bilah
  const cut = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, cutLen),
    new THREE.MeshStandardMaterial({ color: 0x3A3A3E, roughness: 1 }));
  cut.position.set(1.86, 0.355, 0.62 - cutLen / 2); scene.add(cut);
  // gergaji GENGGAM di titik potong; gagang di titik genggam skeleton pekerja
  const ch = (cfg.chars || [])[0];
  const anchors = ch ? skeletonWorld(ch).joints : null;
  makeSaw(scene, new THREE.Vector3(1.86, 0.40, 0.62), t, anchors);
  // percikan + debu TIGHT di titik potong (ujung bawah bilah) — bukan se-frame
  makeParticles(scene, { n: 28, area: [0.8, 0.8, 0.8], color: 0xFFB347, size: 0.14, kind: 'ember', seed: 21 });
  const sparks = scene.children[scene.children.length - 1];
  if (sparks) sparks.position.set(1.86, 0.15, 0.62);
  makeParticles(scene, { n: 24, area: [2, 1, 2], color: 0xC9BFA0, size: 0.16, kind: 'dust', seed: 22 });
  const dust = scene.children[scene.children.length - 1];
  if (dust) dust.position.set(1.86, 0.3, 0.62);
}

function setInterior(scene, cfg, t, u) {
  // Interior mobil 3D BERDEPTH (f_053): pengemudi menghadap -x (kiri frame),
  // kamera dari sisi kanan-depan (+x,+z) lewat "jendela" — dashboard
  // melintang di kiri dengan 2 GAUGE, setir di depan dada, kaca depan di
  // belakang dashboard menampilkan jalan siang 3D (tekstur prosedural),
  // kursi kulit cokelat di belakang pengemudi, panel pintu RENDAH di bawah.
  scene.background = new THREE.Color(0x2A2E33);
  addGround(scene, { w: 14, d: 12, color: 0x24282D });
  addWall(scene, 0, -2.1, 8, 3.2, 0.3, 0x4A5058); // dinding jauh (diterangkan ronde 3)
  // (TIDAK ada dinding +x: kamera B3 ada di sisi itu — dinding di sana
  // menutupi seluruh frame jadi hitam, bug ronde 1.)
  // --- kaca depan: dunia siang di luar (x=-2.6), bingkai gelap di tepinya
  const wsTex = windshieldTexture(23);
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2.5),
    new THREE.MeshBasicMaterial({ map: wsTex }));
  ws.rotation.y = Math.PI / 2; ws.position.set(-2.6, 1.55, 0); scene.add(ws);
  const frameM = M(0x1A1A1A, 0.6);
  for (const bz of [-2.45, 2.45]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 0.12), frameM);
    bar.position.set(-2.58, 1.55, bz); scene.add(bar);
  }
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 5.0), frameM);
  topBar.position.set(-2.58, 2.85, 0); scene.add(topBar);
  // tiang-A dihapus (ronde 2: batang diagonal hitam memotong kaca depan);
  // bingkai kaca depan sudah cukup dari bar tepi + bar atas.
  // --- dashboard melintang (x=-1.35) + 2 gauge bundar di mukanya (+x)
  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 3.4), M(0x22262B, 0.8));
  dash.position.set(-1.35, 1.14, 0); dash.castShadow = true; scene.add(dash);
  const dashTop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 3.4), M(0x2E3339, 0.8));
  dashTop.position.set(-1.35, 1.38, 0); scene.add(dashTop);
  scene.add(makeGauge(-1.08, 1.22, -0.28, false, Math.PI / 2));
  scene.add(makeGauge(-1.08, 1.22, 0.28, false, Math.PI / 2));
  // kaca spion tengah di atas kaca depan
  const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.55), M(0x1A1A1A, 0.5));
  mirror.position.set(-2.3, 2.35, 0); scene.add(mirror);
  // --- setir (r 0.30, bidang YZ) di depan pengemudi + kolom ke dashboard
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.035, 10, 28), M(0x1A1A1A, 0.6));
  wheel.position.set(-0.62, 1.02, 0); wheel.rotation.y = Math.PI / 2; wheel.rotation.x = 0.12;
  wheel.castShadow = true; scene.add(wheel);
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.52, 0.05), M(0x1A1A1A, 0.6));
  spoke.position.set(-0.62, 1.02, 0); spoke.rotation.x = 0.5; scene.add(spoke);
  const hubW = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 12), M(0x2A2E33, 0.6));
  hubW.rotation.z = Math.PI / 2; hubW.position.set(-0.62, 1.02, 0); scene.add(hubW);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.55, 8), M(0x1A1A1A, 0.6));
  column.position.set(-0.95, 1.08, 0); column.rotation.z = 1.1; scene.add(column);
  // --- kursi kulit cokelat — POLISH RONDE 2b: ronde 2a MASIH monolit karena
  // kamera dekat (+x) melihat muka lebar sandaran (0.58) + headrest (0.32)
  // yang puncaknya setinggi kepala. Kini LEBIH KECIL LAGI + LEBIH RENDAH:
  // sandaran 0.62x0.42 (puncak y ~1.13, di bawah bahu pengemudi 1.40),
  // headrest 0.20x0.26 di y 1.24 (puncak ~1.30, di bawah kepala 1.40),
  // dudukan 0.70x0.50. Kursi kini jelas LEBIH RENDAH dari pengemudi.
  const leather = new THREE.MeshStandardMaterial({ color: 0x7A4A26, roughness: 0.55 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.16, 0.50), leather);
  seat.position.set(0.08, 0.40, 0); seat.castShadow = true; scene.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.42), leather);
  back.position.set(0.35, 0.82, 0); back.rotation.z = -0.15; back.castShadow = true; scene.add(back);
  const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.12, 0.26), leather);
  headrest.position.set(0.43, 1.24, 0); headrest.rotation.z = -0.15; scene.add(headrest);
  for (const pz of [-0.08, 0.08]) { // tiang sandaran kepala (penghubung, bukan melayang)
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.03), M(0x3A3A3A, 0.6));
    post.position.set(0.41, 1.18, pz); scene.add(post);
  }
  // kopi TUMPAH: noda cokelat di kursi, tumbuh setelah u>0.35
  const spillK = clamp((u - 0.35) / 0.3, 0, 1);
  if (spillK > 0) {
    const spill = new THREE.Mesh(new THREE.CircleGeometry(0.20 * spillK, 18),
      new THREE.MeshStandardMaterial({ color: 0x3A2210, roughness: 0.25 }));
    spill.rotation.x = -Math.PI / 2; spill.position.set(0.08, 0.485, 0.05); scene.add(spill);
    const drip = new THREE.Mesh(new THREE.CircleGeometry(0.10 * spillK, 14),
      new THREE.MeshStandardMaterial({ color: 0x3A2210, roughness: 0.25 }));
    drip.rotation.x = -Math.PI / 2; drip.position.set(-0.10, 0.485, -0.10); scene.add(drip);
  }
  // --- panel pintu RENDAH di sisi kamera (+z) + gagang pintu 3D
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x9AA2AC, roughness: 0.5, metalness: 0.2 }));
  door.position.set(0, 0.32, 1.35); door.castShadow = true; scene.add(door);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.45, 10), M(0x5A5E66, 0.4));
  handle.rotation.z = Math.PI / 2; handle.position.set(0.7, 0.60, 1.28); scene.add(handle);
  // lampu kabin hangat supaya wajah tetap terbaca
  const cabinLight = new THREE.PointLight(0xFFE9C8, 9, 7, 1.6);
  cabinLight.position.set(0.5, 2.4, 0.5); scene.add(cabinLight);
}

function setDrive(scene, cfg, t, u) {
  highwayBase(scene, cfg, t, u, true); // ladang keemasan senja
  addTree(scene, -7.0, -2, 1.1, 7); // pohon BESAR di sisi JAUH jalan — satu-satunya arah yang masuk fov sempit B4 (kamera menghadap -x)
  addTree(scene, 5.0, -10, 0.9, 6);
  addTree(scene, -5.4, -18, 0.8, 9);
  cloudShadows(scene, t, 13);
  // mobil melaju sepanjang jalan (z: +6 -> -6), bayangan panjang ke timur
  const car = makeCar({});
  car.position.set(0, 0, 6 - u * 12);
  car.rotation.y = 0; // menghadap -z = arah jalan (sebelumnya PI = mundur)
  scene.add(car);
  guardrail(scene, -30, 20, null, 0, -1); // rel di sisi JAUH (kiri) — kamera
  // tracking di kanan tidak terhalang slab rel di depan bawah frame (ronde 1)
}

function setCrash(scene, cfg, t, u) {
  // B5 = POV DARI DALAM MOBIL (d_02/d_03 panel 3): kamera di kepala pengemudi,
  // dashboard siluet + 2 gauge MENYALA di bawah frame, setir di bawah tengah,
  // kaca depan MEMBUKA ke jalan malam 3D sungguhan (aspal + guardrail + bulan
  // + lampu jalan + sorot lampu depan). Tabrakan = rel menekuk MASUK ke
  // bingkai kaca depan + kamera bergoyang (shakeAt di main.js).
  highwayBase(scene, cfg, t, u, false);
  addTree(scene, -6.5, -12, 0.9, 6);
  const crashK = clamp((u - 0.72) / 0.28, 0, 1); // 0 sebelum tabrakan, 1 sesudah
  // --- jalan malam: guardrail kanan + lampu jalan + bulan
  // R2c: rel malam 0x70767E -> 0x2E3238. Bukti hitung: sorot 120 di jarak
  // ~5 m memberi irradiance ~17 — albedo 0x70 (lin ~0.16) meledak jadi
  // putih (17×0.16/π ≈ 0.87); albedo 0x2E (lin ~0.025) jadi abu gelap
  // (~0.14). Hanya pemanggilan crash yang memakai warna ini; B4 tetap
  // default 0xC8CCD4.
  guardrail(scene, -30, 20, -3, crashK, 1, 0x2E3238);
  // genangan sorot lampu di aspal: bidang gradien (terang dekat, memudar jauh
  // + ke tepi) — jalan malam demo terang memantulkan sorot, bukan aspal mati.
  {
    const poolTex = canvasTex(256, 512, (c, w, h) => {
      const g = c.createLinearGradient(0, h, 0, 0);
      g.addColorStop(0, 'rgba(255,233,168,0.55)'); g.addColorStop(0.6, 'rgba(255,233,168,0.22)');
      g.addColorStop(1, 'rgba(255,233,168,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'destination-in';
      const side = c.createLinearGradient(0, 0, w, 0);
      side.addColorStop(0, 'rgba(0,0,0,0)'); side.addColorStop(0.25, 'rgba(0,0,0,1)');
      side.addColorStop(0.75, 'rgba(0,0,0,1)'); side.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = side; c.fillRect(0, 0, w, h);
    });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 13),
      new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.055, -8.5); scene.add(pool);
  }
  const lampM = new THREE.MeshStandardMaterial({ color: 0xFFF2B0, emissive: 0xFFE9A8, emissiveIntensity: 2.4 });
  const poleM = M(0x3A3F45, 0.6);
  for (const [lx, lz] of [[-3.6, -8], [3.9, -16], [-3.6, -24], [3.9, -32], [-3.6, -40]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.6, 8), poleM);
    pole.position.set(lx, 2.3, lz); scene.add(pole);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), lampM);
    lamp.position.set(lx + (lx < 0 ? 0.5 : -0.5), 4.6, lz); scene.add(lamp);
  }
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1.4, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xF6F2DA, fog: false }));
  moon.position.set(-14, 14, -55); scene.add(moon);
  // sorot lampu depan dari kap mobil (di depan kamera)
  headlightBeams(scene, { position: new THREE.Vector3(0, 0, 0.9) });
  // --- interior shell di sekitar kamera: dashboard + gauge + setir + atap
  // POLISH R2 — setir UTUH: akar masalahnya bukan cuma dashboard tinggi,
  // tapi setir TERBENAM DI DALAM dashboard (pusat z -1.0 di dalam kedalaman
  // box dashboard z -0.90..-1.40; separuh bawahnya di dalam box). Perbaikan:
  // (a) dashboard DIRENDAHKAN (y 0.82 -> 0.66, top 1.01 -> 0.85) + dimundurkan
  // (z -1.15 -> -1.20) supaya pita hitam tidak menelan sepertiga frame;
  // (b) setir DIMAJUKAN ke depan muka dashboard (z -1.0 -> -0.92) + dinaikkan
  // (y 0.95 -> 1.00) — lingkaran penuh kini di depan dashboard, bukan di
  // dalamnya; (c) jari-jari LENGKAP: 3 diameter (0 / ±1.05 rad) + hub.
  // R2b: r 0.33 -> 0.29 + dashboard dimundurkan (z -1.20 -> -1.28) — setir
  // v2a kebesaran (~80% lebar frame vs demo ~55%); kini ~60%.
  // Gauge ikut turun bersama dashboard (y 0.88 -> 0.78), posisi x/z sama.
  const dash = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.38, 0.5), M(0x1E2126, 0.85));
  dash.position.set(0, 0.66, -1.28); dash.castShadow = true; scene.add(dash);
  scene.add(makeGauge(-0.30, 0.78, -1.00, true, 0, 0.6));
  scene.add(makeGauge(0.30, 0.78, -1.00, true, 0, 0.6));
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.035, 10, 28), M(0x2A2E33, 0.5));
  wheel.position.set(0, 1.00, -0.92); wheel.rotation.x = -0.22; wheel.castShadow = true; scene.add(wheel);
  for (const rz of [0, 1.05, -1.05]) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.52, 0.05), M(0x2A2E33, 0.5));
    spoke.position.set(0, 1.00, -0.92); spoke.rotation.z = rz; scene.add(spoke);
  }
  const hubW = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.09, 12), M(0x22262B, 0.6));
  hubW.rotation.x = Math.PI / 2 - 0.22; hubW.position.set(0, 1.00, -0.92); scene.add(hubW);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8), M(0x141414, 0.6));
  column.position.set(0, 0.78, -1.12); column.rotation.x = 0.9; scene.add(column);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 2.2), M(0x16181C, 0.9));
  roof.position.set(0, 2.30, -0.6); scene.add(roof);
  for (const px of [-1.12, 1.12]) { // tiang-A membingkai kaca depan
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.05, 0.13), M(0x16181C, 0.9));
    pillar.position.set(px, 1.48, -1.15); pillar.rotation.z = -px * 0.18; scene.add(pillar);
  }
  const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.12, 0.05), M(0x2A2E33, 0.5));
  mirror.position.set(0, 1.95, -1.25); scene.add(mirror);
  // rel yang menekuk MASUK ke kaca depan saat tabrakan — POLISH R2: potongan
  // LEBIH BESAR (tebal 0.07->0.12, tinggi 0.22->0.34, panjang 2.6->3.4) dan
  // GELAP/METALIK (0x565B63, metalness 0.7 — bukan putih menyala 0x8A8F99),
  // ujungnya masuk sampai x ~0.3 (tengah bingkai kaca depan), bukan cuma
  // menempel di tepi kanan. Setir r 0.33 yang lebih besar menjaga sebagian
  // rim tetap di frame saat goyang.
  // R2c: baja 0x3A3E45 -> 0x23262B, rough 0.7, metal 0.25 — perhitungan
  // sama: di dalam kerucut sorot jarak 2-3 m, albedo 0x3A masih memantul
  // terang; 0x23 jatuh ke abu gelap.
  if (crashK > 0) {
    const bentM = new THREE.MeshStandardMaterial({ color: 0x0B0D0F, roughness: 1.0, metalness: 0.0 });
    const bent = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 3.4), bentM);
    bent.position.set(3.6 - crashK * 2.7, 0.85, -3.2);
    bent.rotation.y = crashK * 0.55; bent.castShadow = true; scene.add(bent);
    const bent2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 2.4), bentM);
    bent2.position.set(2.2 - crashK * 1.9, 0.82, -4.4);
    bent2.rotation.y = -crashK * 0.45; scene.add(bent2);
    const bent3 = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.28, 1.6), bentM);
    bent3.position.set(1.4 - crashK * 1.1, 0.95, -3.6);
    bent3.rotation.y = crashK * 0.9; bent3.rotation.z = 0.25; scene.add(bent3);
    makeParticles(scene, { n: 30, area: [1.0, 0.8, 1.0], color: 0xFFB347, size: 0.14, kind: 'ember', seed: 31 });
    const sparks = scene.children[scene.children.length - 1];
    if (sparks) sparks.position.set(1.8, 0.8, -3.2);
  }
  // lampu kabin redup (wajah tangan tetap terbaca, dunia tetap gelap)
  const cabinLight = new THREE.PointLight(0xFFE9C8, 1.2, 4, 1.8);
  cabinLight.position.set(0, 1.6, 0.2); scene.add(cabinLight);
}

const SET_BUILDERS = {
  highway: setHighway, saw: setSaw, interior: setInterior,
  drive: setDrive, crash: setCrash,
};

export function buildScene(scene, cfg, t, u) {
  const sunCfg = cfg.sun;
  const { sun } = makeSun(scene, sunCfg);
  addSky(scene, cfg, sunCfg);
  (SET_BUILDERS[cfg.set] || setHighway)(scene, cfg, t, u);
  const blink = (t % 4.2) < 0.14;
  const sunSide = Math.sin((sunCfg.az ?? 90) * Math.PI / 180) >= 0 ? 1 : -1;
  for (const ch of cfg.chars || []) placeChar(scene, ch, t, u, blink, sunSide);
  return { sun, sunSide, chars: scene.userData.overlayChars || [] };
}
