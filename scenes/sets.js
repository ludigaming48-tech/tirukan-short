// sets.js — 5 beat tiruan demo Bookshelf 87qq6Mzz2D8 (9:16).
// Dunia 3D BERTEKSTUR dari kode (P5): aspal retak + kerikil, ladang petak
// sampai cakrawala, pohon + bayangan, bayangan awan melayang, mobil 3D,
// gergaji beton 3D, interior mobil 3D. JANGAN flat-SVG.
// Karakter SAMA semua beat: topi merah-putih, kemeja kotak hijau, kacamata,
// rambut cokelat, wajah putih (tetap putih di malam hari — sprite 2D tak kena
// cahaya, seperti rig Alexander).
import * as THREE from 'three';
import { HumanSprite, mulberry32, clamp } from './rig.js';
import {
  canvasTex, asphaltTexture, fieldTexture, grassTexture,
  makeSun, makeParticles, addGround, addTree, addWall, M,
} from './world.js';

export const CHAR_DEFS = {
  worker: { cloth: { color: '#3E7A4A', trim: '#F6F2DA', check: true, pants: '#1A1A1A' }, feat: { hair: 'dark', hairColor: '#5A3A1A', cap: true, glasses: true } },
};

export function placeChar(scene, spec, t, u, blink, sunSide) {
  const px = Array.isArray(spec.x) ? spec.x[0] + (spec.x[1] - spec.x[0]) * u : (spec.x || 0);
  const pz = Array.isArray(spec.z) ? spec.z[0] + (spec.z[1] - spec.z[0]) * u : (spec.z || 0);
  const def = CHAR_DEFS[spec.kind] || CHAR_DEFS.worker;
  const hs = new HumanSprite({
    ...def, pose: spec.pose || 'stand', scale: spec.scale || def.scale || 1,
    x: px, y: spec.y || 0, z: pz,
    expr: spec.expr, expr0: spec.expr0, prop: spec.prop || null,
    cloth: { ...def.cloth, wrap: spec.wrap ?? 0 },
    sunSide,
  });
  hs.update(t, u, blink);
  scene.add(hs.sprite);
  return hs.sprite;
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
    const r = mulberry32(cfg.seg * 31 + 5);
    const cm = new THREE.MeshBasicMaterial({ color: sunCfg.cloudCol ?? 0xFFFFFF, transparent: true, opacity: 0.9, fog: false });
    for (let i = 0; i < 5; i++) {
      const cl = new THREE.Group();
      for (let j = 0; j < 3; j++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(1.8 + r() * 1.6, 10, 8), cm);
        s.scale.y = 0.45; s.position.set(j * 2.4 - 2.4, r() * 0.4, 0); cl.add(s);
      }
      cl.position.set((r() - 0.5) * 60, 17 + r() * 9, -20 - r() * 25);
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

function guardrail(scene, z0, z1, bendAt = null, bendU = 0) {
  // rel baja di tepi kanan jalan (x=3.6): tiang + rel ganda
  const postM = M(0x8A8F99, 0.6), railM = M(0xC8CCD4, 0.4);
  const n = Math.floor((z1 - z0) / 3);
  for (let i = 0; i <= n; i++) {
    const z = z0 + i * 3;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.9, 0.16), postM);
    post.position.set(3.6, 0.45, z); post.castShadow = true; scene.add(post);
  }
  // rel: segmen-segmen (biar bisa menekuk di titik tabrakan)
  for (let i = 0; i < n; i++) {
    const z = z0 + i * 3 + 1.5;
    const seg = new THREE.Group(); seg.position.set(3.6, 0.95, z);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 3.1), railM);
    rail.castShadow = true; seg.add(rail);
    if (bendAt !== null && Math.abs(z - bendAt) < 3.2) {
      seg.rotation.y = bendU * 0.55 * (z < bendAt ? 1 : -1);
      seg.position.x = 3.6 - bendU * 0.7;
    }
    scene.add(seg);
  }
}

// Mobil 3D (oranye-cokelat, seperti f_068): bodi + kabin + roda + lampu.
export function makeCar({ color = 0xB85A28, dent = 0 } = {}) {
  const g = new THREE.Group();
  const bodyM = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.25 });
  const glassM = new THREE.MeshStandardMaterial({ color: 0x2A3A44, roughness: 0.25, metalness: 0.1 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 3.8), bodyM);
  body.position.y = 0.62; body.castShadow = true; g.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.62, 2.0), glassM);
  cabin.position.set(0, 1.25, 0.25); cabin.castShadow = true; g.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 2.1), bodyM);
  roof.position.set(0, 1.6, 0.25); roof.castShadow = true; g.add(roof);
  const wheelG = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 14);
  const wheelM = new THREE.MeshStandardMaterial({ color: 0x1A1A1A, roughness: 0.95 });
  for (const [wx, wz] of [[-1.0, 1.25], [1.0, 1.25], [-1.0, -1.25], [1.0, -1.25]]) {
    const wh = new THREE.Mesh(wheelG, wheelM);
    wh.rotation.z = Math.PI / 2; wh.position.set(wx, 0.36, wz); wh.castShadow = true; g.add(wh);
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
  // dua kerucut cahaya dari lampu depan + SpotLight
  for (const hx of [-0.62, 0.62]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.8, 6, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xFFF2B0, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false }));
    cone.rotation.x = -Math.PI / 2 - 0.12;
    cone.position.set(car.position.x + hx, 0.55, car.position.z - 3.6);
    scene.add(cone);
    const spot = new THREE.SpotLight(0xFFE9A8, 60, 22, 0.45, 0.5, 1.2);
    spot.position.set(car.position.x + hx, 0.62, car.position.z - 1.9);
    spot.target.position.set(car.position.x + hx * 2, 0, car.position.z - 14);
    scene.add(spot); scene.add(spot.target);
  }
}

// Gergaji beton 3D oranye (f_040): bilah menghadap kamera (+x), bodi di
// belakang bilah (-x), gagang di atas. Bilah berputar pada sumbu X.
function makeSaw(scene, x, z, t) {
  const g = new THREE.Group(); g.position.set(x, 0.55, z); g.rotation.y = -0.35; g.scale.setScalar(1.25);
  const orange = new THREE.MeshStandardMaterial({ color: 0xFF7A1A, roughness: 0.5 });
  const white = new THREE.MeshStandardMaterial({ color: 0xF6F2DA, roughness: 0.6 });
  // bodi di belakang bilah
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.42), orange);
  body.position.set(-0.45, 0.55, 0); body.castShadow = true; g.add(body);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.45, 12), white);
  motor.rotation.z = Math.PI / 2; motor.position.set(-0.45, 0.62, 0); g.add(motor);
  // pelindung atas bilah: setengah torus di bidang YZ
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.09, 8, 16, Math.PI), orange);
  guard.rotation.y = Math.PI / 2; guard.rotation.x = 0; guard.position.set(0.05, 0.15, 0);
  guard.rotation.z = 0; g.add(guard);
  // bilah berputar (cakram menghadap +x, sumbu putar X)
  const blade = new THREE.Group(); blade.position.set(0.05, 0.15, 0);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 28),
    new THREE.MeshStandardMaterial({ color: 0xB8BEC8, roughness: 0.35, metalness: 0.15 }));
  disc.rotation.z = Math.PI / 2; disc.castShadow = true; blade.add(disc);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 12),
    new THREE.MeshStandardMaterial({ color: 0xE8ECF2, roughness: 0.3, metalness: 0.8 }));
  hub.rotation.z = Math.PI / 2; blade.add(hub);
  for (let i = 0; i < 12; i++) { // gigi bilah di bidang YZ
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.07),
      new THREE.MeshStandardMaterial({ color: 0x8A9098, metalness: 0.2, roughness: 0.4 }));
    const a = (i / 12) * Math.PI * 2;
    tooth.position.set(0, Math.cos(a) * 0.56, Math.sin(a) * 0.56); tooth.rotation.x = -a; blade.add(tooth);
  }
  blade.rotation.x = t * 22; // bilah BERPUTAR
  g.add(blade);
  // gagang hitam melengkung di atas bodi
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 8, 14, Math.PI), M(0x1A1A1A, 0.7));
  handle.position.set(-0.45, 0.82, 0); g.add(handle);
  scene.add(g);
  return g;
}

// ---------------------------------------------------------------- set builders
function setHighway(scene, cfg, t, u) {
  highwayBase(scene, cfg, t, u, false);
  addTree(scene, 5.5, -10, 1.5, 3); // satu pohon besar di tepi jalan (d_06)
  addTree(scene, -5.2, -14, 1.2, 8);
  addTree(scene, 6.0, -22, 1.4, 12);
  addTree(scene, -6.0, 2, 1.0, 15);
  cloudShadows(scene, t, 7);
  makeParticles(scene, { n: 40, area: [24, 5, 20], color: 0xFFF2C8, size: 0.09, kind: 'dust', seed: cfg.seg * 3 });
}

function setSaw(scene, cfg, t, u) {
  highwayBase(scene, cfg, t, u, false);
  addTree(scene, 5.0, -8, 1.3, 4);
  cloudShadows(scene, t, 11);
  // trotoar beton di tepi jalan + alur potong yang tumbuh
  const curb = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 10),
    new THREE.MeshStandardMaterial({ color: 0xB8B8B0, roughness: 1 }));
  curb.position.set(1.9, 0.17, 0); curb.receiveShadow = true; curb.castShadow = true; scene.add(curb);
  const cutLen = clamp(u * 1.4, 0, 1) * 3.2; // alur muncul seiring potongan
  const cut = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, cutLen),
    new THREE.MeshStandardMaterial({ color: 0x3A3A3E, roughness: 1 }));
  cut.position.set(1.9, 0.355, 0.6 - cutLen / 2 + 1.2); scene.add(cut);
  makeSaw(scene, 1.9, 0.6, t);
  // percikan + debu di titik potong
  makeParticles(scene, { n: 50, area: [1.5, 1.2, 1.5], color: 0xFFB347, size: 0.14, kind: 'ember', seed: 21 });
  const sparks = scene.children[scene.children.length - 1];
  if (sparks) sparks.position.set(1.9, 0.15, 0.6);
  makeParticles(scene, { n: 40, area: [4, 1.5, 4], color: 0xC9BFA0, size: 0.16, kind: 'dust', seed: 22 });
  const dust = scene.children[scene.children.length - 1];
  if (dust) dust.position.set(1.9, 0.4, 0.6);
}

function setInterior(scene, cfg, t, u) {
  // Interior mobil 3D dilihat lewat jendela samping (f_053). Karakter di
  // tengah menghadap kamera; sandaran kursi DI BELAKANG (-z), setir di depan
  // kiri (-x), panel pintu RENDAH di bawah jendela (+z) — tidak ada yang
  // menutupi wajah.
  scene.background = new THREE.Color(0x2A2E33);
  addGround(scene, { w: 12, d: 10, color: 0x33373C });
  addWall(scene, 0, -2.2, 10, 4, 0.4, 0x4A4E55);
  // kursi kulit cokelat: duduk + sandaran di belakang + sandaran kepala
  const leather = new THREE.MeshStandardMaterial({ color: 0x7A4A26, roughness: 0.55 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 1.4), leather);
  seat.position.set(0, 0.55, 0.3); seat.castShadow = true; scene.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 0.35), leather);
  back.position.set(0, 1.3, -1.0); back.rotation.x = 0.12; back.castShadow = true; scene.add(back);
  const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.3), leather);
  headrest.position.set(0, 2.25, -1.08); scene.add(headrest);
  // kopi TUMPAH: noda cokelat di kursi, tumbuh setelah u>0.35
  const spillK = clamp((u - 0.35) / 0.3, 0, 1);
  if (spillK > 0) {
    const spill = new THREE.Mesh(new THREE.CircleGeometry(0.52 * spillK, 18),
      new THREE.MeshStandardMaterial({ color: 0x3A2210, roughness: 0.25 }));
    spill.rotation.x = -Math.PI / 2; spill.position.set(0.45, 0.74, 0.25); scene.add(spill);
    const drip = new THREE.Mesh(new THREE.CircleGeometry(0.24 * spillK, 14),
      new THREE.MeshStandardMaterial({ color: 0x3A2210, roughness: 0.25 }));
    drip.rotation.x = -Math.PI / 2; drip.position.set(0.1, 0.74, 0.75); scene.add(drip);
  }
  // dashboard gelap di belakang + setir DI TANGAN pengemudi (kanan, di depan
  // dada — tangan 'drive' menggenggam rim atasnya; sebelumnya di kiri jauh
  // sehingga melayang terputus). Kolom setir turun ke dashboard.
  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 2.6), M(0x22262B, 0.8));
  dash.position.set(-1.6, 1.5, 0); dash.castShadow = true; scene.add(dash);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.05, 10, 24), M(0x1A1A1A, 0.6));
  wheel.position.set(0.62, 1.47, 0.3); wheel.rotation.y = 0.5; wheel.castShadow = true; scene.add(wheel);
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.05), M(0x1A1A1A, 0.6));
  spoke.position.set(0.62, 1.47, 0.3); spoke.rotation.z = 0.5; scene.add(spoke);
  const colDir = new THREE.Vector3(-0.27, -0.45, -0.5).normalize();
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 8), M(0x1A1A1A, 0.6));
  column.position.set(0.48, 1.24, 0.05);
  column.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), colDir);
  scene.add(column);
  // panel pintu RENDAH di bawah jendela (+z) + gagang pintu 3D
  const door = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 0.25),
    new THREE.MeshStandardMaterial({ color: 0xC8CCD4, roughness: 0.5, metalness: 0.2 }));
  door.position.set(0, 0.45, 1.5); door.castShadow = true; scene.add(door);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 10), M(0x5A5E66, 0.4));
  handle.rotation.z = Math.PI / 2; handle.position.set(0.8, 0.95, 1.35); scene.add(handle);
  // bingkai jendela: 2 batang vertikal di tepi kiri/kanan + 1 atas
  const frameM = M(0x1A1A1A, 0.6);
  for (const bx of [-2.6, 2.6]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), frameM);
    bar.position.set(bx, 2.1, 1.5); scene.add(bar);
  }
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.12, 0.12), frameM);
  topBar.position.set(0, 3.2, 1.5); scene.add(topBar);
  // lampu kabin hangat kecil supaya wajah tetap terbaca
  const cabinLight = new THREE.PointLight(0xFFE9C8, 6, 7, 1.6);
  cabinLight.position.set(0.5, 3.0, 0.5); scene.add(cabinLight);
}

function setDrive(scene, cfg, t, u) {
  highwayBase(scene, cfg, t, u, true); // ladang keemasan senja
  addTree(scene, 5.0, -10, 1.4, 6);
  addTree(scene, -5.4, -18, 1.2, 9);
  cloudShadows(scene, t, 13);
  // mobil melaju sepanjang jalan (z: +6 -> -6), bayangan panjang ke timur
  const car = makeCar({});
  car.position.set(0, 0, 6 - u * 12);
  car.rotation.y = 0; // menghadap -z = arah jalan (sebelumnya PI = mundur)
  scene.add(car);
  guardrail(scene, -30, 20);
}

function setCrash(scene, cfg, t, u) {
  highwayBase(scene, cfg, t, u, false);
  addTree(scene, -6.5, -12, 1.3, 6);
  const crashK = clamp((u - 0.72) / 0.28, 0, 1); // 0 sebelum tabrakan, 1 sesudah
  const carZ = u < 0.72 ? 5 - (u / 0.72) * 4.2 : 0.8;
  const car = makeCar({ dent: crashK });
  car.position.set(0.4 + crashK * 1.1, 0, carZ);
  car.rotation.y = crashK * 0.55; // menghadap -z; menabrak + berputar ke rel kanan
  if (crashK > 0) car.rotation.z = crashK * 0.06;
  scene.add(car);
  headlightBeams(scene, car);
  guardrail(scene, -30, 20, 0.8, crashK); // rel menekuk di titik tabrakan
  // bulan
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1.4, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xF6F2DA, fog: false }));
  moon.position.set(-16, 13, -55); scene.add(moon);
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
  return { sun, sunSide };
}
