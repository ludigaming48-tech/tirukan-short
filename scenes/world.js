// world.js — Bookshelf P5/P6: dunia dibangun dari kode (primitif + tekstur
// prosedural canvas), SATU matahari DirectionalLight + shadow map, partikel
// deterministik (debu/hujan/daun/bara), properti set (kolom, pohon, kapal,
// gerbang, kuil, mercusuar, tenda, api).
import * as THREE from 'three';
import { mulberry32 } from './rig.js';

export function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Tanah kraft bertekstur: bintik + retak halus (P5: bukan warna datar).
export function groundTexture(seed = 7, base = '#B28D50', speck = '#8F6F3A') {
  return canvasTex(512, 512, (c, w, h) => {
    const r = mulberry32(seed);
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = r() > 0.5 ? speck : '#C9A869';
      c.globalAlpha = 0.12 + r() * 0.25;
      c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
    }
    c.globalAlpha = 0.35; c.strokeStyle = '#7A5E2E'; c.lineWidth = 1;
    for (let i = 0; i < 14; i++) { // retak
      let x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y);
      for (let j = 0; j < 5; j++) { x += (r() - 0.5) * 46; y += (r() - 0.5) * 46; c.lineTo(x, y); }
      c.stroke();
    }
    c.globalAlpha = 1;
  });
}

export function grassTexture(seed = 11) {
  return canvasTex(512, 512, (c, w, h) => {
    const r = mulberry32(seed);
    c.fillStyle = '#5E8A46'; c.fillRect(0, 0, w, h);
    // bilah rumput TEGAK berlapis (demo d_05: rumput bertekstur, bukan bidang)
    for (let i = 0; i < 5200; i++) {
      c.fillStyle = ['#4E7A38', '#6FA055', '#7FAE62', '#3E6A2C'][Math.floor(r() * 4)];
      c.globalAlpha = 0.35 + r() * 0.45;
      const x = r() * w, y = r() * h;
      c.fillRect(x, y, 1.5, 5 + r() * 9);
    }
    // helai panjang sesekali (siluet rumput tinggi di depan)
    c.globalAlpha = 0.5; c.strokeStyle = '#6FA055'; c.lineWidth = 1.5;
    for (let i = 0; i < 260; i++) {
      const x = r() * w, y = r() * h;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (r() - 0.5) * 8, y - 8, x + (r() - 0.5) * 14, y - 14 - r() * 10); c.stroke();
    }
    c.globalAlpha = 1;
  });
}

// Beton trotoar: abu terang + bintik + retak halus (B2 — bukan bidang datar).
export function concreteTexture(seed = 19) {
  return canvasTex(512, 512, (c, w, h) => {
    const r = mulberry32(seed);
    c.fillStyle = '#B9B9B1'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {
      c.fillStyle = r() > 0.5 ? '#9E9E96' : '#CFCFC7';
      c.globalAlpha = 0.15 + r() * 0.3;
      c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
    }
    c.globalAlpha = 0.4; c.strokeStyle = '#8A8A82'; c.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) {
      let x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y);
      for (let j = 0; j < 5; j++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 50; c.lineTo(x, y); }
      c.stroke();
    }
    // sambungan panel beton
    c.globalAlpha = 0.55; c.strokeStyle = '#7E7E76'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, h * 0.5); c.lineTo(w, h * 0.5); c.stroke();
    c.globalAlpha = 1;
  });
}

// Pemandangan lewat kaca depan (B3, siang): langit + cakrawala + jalan yang
// menghilang ke titik lenyap + ladang kiri-kanan. Digambar dari kode (P5).
export function windshieldTexture(seed = 23) {
  return canvasTex(512, 384, (c, w, h) => {
    const r = mulberry32(seed);
    const sky = c.createLinearGradient(0, 0, 0, h * 0.55);
    sky.addColorStop(0, '#7FB8E8'); sky.addColorStop(1, '#CFE8F5');
    c.fillStyle = sky; c.fillRect(0, 0, w, h * 0.55);
    // awan lembut
    c.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 6; i++) {
      const x = r() * w, y = 20 + r() * 110;
      for (let j = 0; j < 4; j++) { c.beginPath(); c.ellipse(x + j * 26 - 36, y + (r() - 0.5) * 10, 26 + r() * 14, 12 + r() * 6, 0, 0, 7); c.fill(); }
    }
    // cakrawala: pepohonan jauh + ladang
    c.fillStyle = '#5E8A46'; c.fillRect(0, h * 0.52, w, h * 0.48);
    c.fillStyle = '#C9A84A'; c.fillRect(w * 0.62, h * 0.52, w * 0.38, h * 0.48);
    c.fillStyle = '#4E7A38';
    for (let i = 0; i < 26; i++) { c.beginPath(); c.arc(r() * w, h * 0.52 + r() * 8, 5 + r() * 9, 0, 7); c.fill(); }
    // jalan: trapesium ke titik lenyap di tengah cakrawala
    c.fillStyle = '#3A3A3E';
    c.beginPath();
    c.moveTo(w * 0.42, h * 0.54); c.lineTo(w * 0.58, h * 0.54);
    c.lineTo(w * 0.86, h); c.lineTo(w * 0.14, h); c.closePath(); c.fill();
    c.fillStyle = '#F7CF3D';
    for (let i = 0; i < 5; i++) {
      const y0 = h * (0.58 + i * 0.085), hh = 4 + i * 5, ww = 3 + i * 3;
      c.fillRect(w * 0.5 - ww / 2, y0, ww, hh);
    }
    c.fillStyle = '#F6F2DA';
    c.fillRect(w * 0.16, h * 0.55, 4, h * 0.45); c.fillRect(w * 0.83, h * 0.55, 4, h * 0.45);
  });
}

export function sandTexture(seed = 13) {
  return canvasTex(512, 512, (c, w, h) => {
    const r = mulberry32(seed);
    c.fillStyle = '#D9B978'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) {
      c.fillStyle = r() > 0.5 ? '#C9A869' : '#E8CC8F';
      c.globalAlpha = 0.15 + r() * 0.3;
      c.beginPath(); c.arc(r() * w, r() * h, 1 + r() * 2.5, 0, 7); c.fill();
    }
    // garis angin di pasir
    c.globalAlpha = 0.18; c.strokeStyle = '#B89858'; c.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const y = r() * h; c.beginPath(); c.moveTo(0, y);
      c.bezierCurveTo(w * 0.3, y + 14, w * 0.7, y - 14, w, y + 6); c.stroke();
    }
    c.globalAlpha = 1;
  });
}

export function waterTexture(seed = 17) {
  const t = canvasTex(512, 512, (c, w, h) => {
    const r = mulberry32(seed);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#2A7A78'); g.addColorStop(1, '#0E4948');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 2;
    for (let i = 0; i < 46; i++) {
      const x = r() * w, y = r() * h, len = 20 + r() * 60;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + len / 2, y + 4, x + len, y); c.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Peta dunia kuno (P5: digambar dari kode, bukan ditempel): laut teal, daratan
// kraft, Yunani hijau, Persia merah, India emas, rute titik-titik.
export function mapTexture(seed = 23, opts = {}) {
  return canvasTex(1024, 640, (c, w, h) => {
    const r = mulberry32(seed);
    c.fillStyle = '#0E4948'; c.fillRect(0, 0, w, h);
    // gelombang halus di laut
    c.strokeStyle = 'rgba(255,255,255,0.10)'; c.lineWidth = 2;
    for (let i = 0; i < 60; i++) {
      const x = r() * w, y = r() * h;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 18, y + 5, x + 40, y); c.stroke();
    }
    // daratan: bentuk kasar Eurasia kuno (barat kiri -> timur kanan)
    c.fillStyle = '#B28D50';
    c.beginPath();
    c.moveTo(60, 300); c.lineTo(180, 210); c.lineTo(330, 190); c.lineTo(520, 150);
    c.lineTo(760, 140); c.lineTo(950, 200); c.lineTo(980, 320); c.lineTo(880, 430);
    c.lineTo(640, 470); c.lineTo(420, 520); c.lineTo(200, 480); c.lineTo(90, 400);
    c.closePath(); c.fill();
    // Yunani (hijau, barat), Persia (merah, tengah), India (emas, timur)
    c.fillStyle = '#558A48';
    c.beginPath(); c.ellipse(185, 330, 95, 70, -0.3, 0, 7); c.fill();
    c.fillStyle = '#A02E2D';
    c.beginPath(); c.ellipse(430, 300, 150, 95, 0.1, 0, 7); c.fill();
    c.fillStyle = '#D8A928';
    c.beginPath(); c.ellipse(760, 330, 120, 85, 0.2, 0, 7); c.fill();
    // garis pantai gelap
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 3;
    c.beginPath(); c.ellipse(185, 330, 95, 70, -0.3, 0, 7); c.stroke();
    c.beginPath(); c.ellipse(430, 300, 150, 95, 0.1, 0, 7); c.stroke();
    c.beginPath(); c.ellipse(760, 330, 120, 85, 0.2, 0, 7); c.stroke();
    // kota-kota (dot krem)
    const cities = [[150, 300], [230, 280], [330, 250], [430, 290], [540, 260], [640, 300], [740, 320], [850, 300]];
    c.fillStyle = '#F6F2DA';
    for (const [x, y] of cities) { c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); }
    // label wilayah
    c.fillStyle = 'rgba(246,242,218,0.92)'; c.font = 'bold 26px Georgia, serif'; c.textAlign = 'center';
    c.fillText('YUNANI', 185, 335); c.fillText('PERSIA', 430, 305); c.fillText('INDIA', 760, 335);
    c.font = 'bold 20px Georgia, serif'; c.fillStyle = 'rgba(246,242,218,0.75)';
    c.fillText('MAKEDONIA', 150, 262); c.fillText('BABEL', 545, 408);
    // rute titik-titik Makedonia -> India (digambar ulang per frame di sets.js
    // sebagai mesh emas agar bisa menyala berurutan; di sini garis pudar dasar)
    c.strokeStyle = 'rgba(247,207,61,0.55)'; c.lineWidth = 4; c.setLineDash([2, 12]);
    c.beginPath(); c.moveTo(150, 300);
    c.bezierCurveTo(280, 240, 420, 260, 540, 280);
    c.bezierCurveTo(640, 295, 720, 310, 830, 300); c.stroke();
    c.setLineDash([]);
    // zigzag dekoratif tepi (palet lane)
    c.strokeStyle = 'rgba(246,242,218,0.35)'; c.lineWidth = 2;
    for (let x = 20; x < w - 20; x += 34) {
      c.beginPath(); c.moveTo(x, 18); c.lineTo(x + 17, 30); c.lineTo(x + 34, 18); c.stroke();
      c.beginPath(); c.moveTo(x, h - 18); c.lineTo(x + 17, h - 30); c.lineTo(x + 34, h - 18); c.stroke();
    }
    if (opts.cracks) { // peta retak (S30/S32)
      c.strokeStyle = 'rgba(20,10,5,0.7)'; c.lineWidth = 3;
      for (let i = 0; i < 7; i++) {
        let x = 480 + r() * 120, y = 280 + r() * 80; c.beginPath(); c.moveTo(x, y);
        for (let j = 0; j < 6; j++) { x += (r() - 0.5) * 90; y += (r() - 0.5) * 70; c.lineTo(x, y); }
        c.stroke();
      }
    }
  });
}

// ------------------------------------------------------------- matahari (P6)
// SATU DirectionalLight. az: derajat (90=timur, 270=barat), el: elevasi.
// + HemisphereLight sebagai fill langit/tanah (BUKAN matahari kedua): tanpa
// ini, semua permukaan vertikal yang membelakangi matahari jadi hitam pekat
// (terukur 30 Nov: bangku S03 rgb(24,28,24), dedaunan rgb(2,12,2), roda
// kereta S10 rgb(8,5,1)) karena ACES menekan sisi bayangan. Intensitas
// hemisphere mengikuti amb supaya malam tetap gelap.
export function makeSun(scene, { az = 90, el = 30, int = 2.0, col = 0xFFF2D0, amb = 0.7, ambCol = 0x8090A0 } = {}) {
  const a = az * Math.PI / 180, e = el * Math.PI / 180;
  const sun = new THREE.DirectionalLight(col, int);
  sun.position.set(Math.cos(e) * Math.sin(a) * 28, Math.sin(e) * 28 + 2, Math.cos(e) * Math.cos(a) * 28);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -22; sun.shadow.camera.right = 22;
  sun.shadow.camera.top = 22; sun.shadow.camera.bottom = -22;
  sun.shadow.camera.far = 80; sun.shadow.bias = -0.0005;
  scene.add(sun);
  const ambient = new THREE.AmbientLight(ambCol, amb);
  scene.add(ambient);
  const hemi = new THREE.HemisphereLight(0xBFD4E6, 0x8A7A5A, amb * 0.85);
  scene.add(hemi);
  return { sun, ambient, hemi };
}

// ------------------------------------------------------------- partikel
// Posisi deterministik dari t (tidak ada state acak berjalan).
export function makeParticles(scene, { n = 120, area = [30, 8, 30], color = 0xD9C08A, size = 0.12, kind = 'dust', seed = 5 } = {}) {
  const r = mulberry32(seed);
  const pos = new Float32Array(n * 3), base = [];
  for (let i = 0; i < n; i++) {
    base.push([(r() - 0.5) * area[0], r() * area[1], (r() - 0.5) * area[2], 0.2 + r() * 0.8]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  // Titik BULAT lembut (tekstur radial), bukan kotak: PointsMaterial tanpa
  // map merender kotak — di S03/S05 kotak-kotak itu terbaca seperti artefak
  // kompresi di langit.
  const dot = canvasTex(64, 64, (c, w, h) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  const mat = new THREE.PointsMaterial({ color, size, map: dot, transparent: true, opacity: 0.75, depthWrite: false, alphaTest: 0.01 });
  const pts = new THREE.Points(geo, mat);
  pts.userData.update = (t) => {
    for (let i = 0; i < n; i++) {
      const [bx, by, bz, sp] = base[i];
      if (kind === 'rain') { // jatuh cepat, ulang dari atas
        const y = area[1] - ((t * 9 * sp + by * 7) % area[1]);
        pos[i * 3] = bx + t * 1.2; pos[i * 3 + 1] = y; pos[i * 3 + 2] = bz;
      } else if (kind === 'ember') { // naik + bergoyang
        pos[i * 3] = bx + Math.sin(t * 2 + i) * 0.4;
        pos[i * 3 + 1] = (by + t * 0.7 * sp) % area[1];
        pos[i * 3 + 2] = bz + Math.cos(t * 1.7 + i) * 0.3;
      } else if (kind === 'leaf') {
        pos[i * 3] = bx + Math.sin(t * 0.8 + i * 1.3) * 1.2;
        pos[i * 3 + 1] = by - (t * 0.35 * sp) % (area[1] + 2) + 2;
        pos[i * 3 + 2] = bz + Math.cos(t * 0.6 + i) * 0.8;
      } else { // debu: melayang pelan
        pos[i * 3] = bx + Math.sin(t * 0.5 + i) * 0.8;
        pos[i * 3 + 1] = by + Math.sin(t * 0.3 + i * 2) * 0.4;
        pos[i * 3 + 2] = bz + Math.cos(t * 0.4 + i) * 0.8;
      }
    }
    geo.attributes.position.needsUpdate = true;
  };
  pts.userData.update(0);
  scene.add(pts);
  return pts;
}

// ------------------------------------------------------------- properti set
export const M = (c, r = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
export function addGround(scene, { w = 60, d = 40, tex = null, color = 0xB28D50, y = 0 } = {}) {
  const mat = tex ? new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })
    : new THREE.MeshStandardMaterial({ color, roughness: 1 });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  g.rotation.x = -Math.PI / 2; g.position.y = y; g.receiveShadow = true;
  scene.add(g); return g;
}
export function addColumn(scene, x, z, h = 5, { color = 0xE8DCC0 } = {}) {
  const grp = new THREE.Group(); grp.position.set(x, 0, z);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, h, 12), M(color, 0.9));
  shaft.position.y = h / 2; shaft.castShadow = true; shaft.receiveShadow = true; grp.add(shaft);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.28, 1.0), M(color, 0.9));
  cap.position.y = h + 0.14; cap.castShadow = true; grp.add(cap);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.3, 0.95), M(0xC9BFA0, 0.9));
  base.position.y = 0.15; grp.add(base);
  scene.add(grp); return grp;
}
export function addTree(scene, x, z, s = 1, seed = 3) {
  // Pohon BESAR bervolume (demo d_05/d_06): batang TEBAL + cabang + 5 kanopi
  // bola bervariasi (bukan satu blob) — terbaca 3D dari semua sudut.
  const r = mulberry32(seed + Math.floor(x * 10) + Math.floor(z * 7));
  const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.scale.setScalar(s);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 3.4, 10), M(0x5A3A16, 1));
  trunk.position.y = 1.7; trunk.castShadow = true; grp.add(trunk);
  // cabang miring ke kanopi
  for (const [bx, bz, rz, rx] of [[0.5, 0.2, -0.7, 0.1], [-0.5, -0.15, 0.7, -0.1], [0.1, 0.5, -0.15, -0.7]]) {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.6, 8), M(0x5A3A16, 1));
    br.position.set(bx, 3.4, bz); br.rotation.z = rz; br.rotation.x = rx; br.castShadow = true; grp.add(br);
  }
  const greens = [0x4E7A38, 0x5E8A46, 0x6FA055, 0x42682E, 0x557F3C];
  const blobs = [[0, 4.6, 0, 1.55], [1.15, 4.0, 0.3, 1.15], [-1.1, 4.1, -0.25, 1.2], [0.3, 5.3, -0.3, 1.05], [-0.4, 3.9, 0.7, 0.95]];
  for (let i = 0; i < blobs.length; i++) {
    const [bx, by, bz, br2] = blobs[i];
    const f = new THREE.Mesh(new THREE.SphereGeometry(br2 * (0.92 + r() * 0.16), 14, 12),
      M(greens[i % greens.length], 1));
    f.position.set(bx, by, bz);
    f.castShadow = true; f.receiveShadow = true; grp.add(f);
  }
  scene.add(grp); return grp;
}
export function addWall(scene, x, z, w, h, d, color = 0xC9BFA0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(color, 0.95));
  m.position.set(x, h / 2, z);
  // dinding TIDAK melempar bayangan ke dalam ruangan (kalau tidak, separuh
  // lantai interior jadi hitam legam); tetap menerima bayangan.
  m.castShadow = false; m.receiveShadow = true;
  scene.add(m); return m;
}
export function addShip(scene, x, z, ry = 0, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(s);
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.55, 4.6, 10, 1, false, 0, Math.PI), M(0x6B4A1A, 0.9));
  hull.rotation.z = Math.PI / 2; hull.rotation.y = Math.PI / 2; hull.scale.set(1, 1, 0.62);
  hull.position.y = 0.55; hull.castShadow = true; g.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.4, 8), M(0x5A3E16, 0.9));
  mast.position.y = 2.6; mast.castShadow = true; g.add(mast);
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.4),
    new THREE.MeshStandardMaterial({ color: 0xF6F2DA, roughness: 1, side: THREE.DoubleSide }));
  sail.position.set(0, 3.1, 0.35); sail.rotation.y = 0.35; sail.castShadow = true; g.add(sail);
  const prow = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.9, 8), M(0xF7CF3D, 0.6));
  prow.rotation.z = -Math.PI / 2; prow.position.set(2.5, 0.9, 0); g.add(prow);
  scene.add(g); return g;
}
export function addFire(scene, x, y, z, s = 1, seed = 9) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.5, 10),
    new THREE.MeshStandardMaterial({ color: 0xFF7A1A, emissive: 0xFF5500, emissiveIntensity: 1.6, transparent: true, opacity: 0.92 }));
  cone.position.y = 0.75; g.add(cone);
  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.9, 8),
    new THREE.MeshStandardMaterial({ color: 0xFFD23D, emissive: 0xFFB300, emissiveIntensity: 2.2 }));
  inner.position.y = 0.5; g.add(inner);
  const light = new THREE.PointLight(0xFF8A2A, 30, 18, 1.6);
  light.position.y = 1.2; g.add(light);
  g.userData.light = light; g.userData.seed = seed;
  scene.add(g); return g;
}
export function flickerFire(fire, t) {
  const s = fire.userData.seed;
  fire.userData.light.intensity = 26 + Math.sin(t * 7 + s) * 5 + Math.sin(t * 13.7 + s * 2) * 3;
  fire.scale.y = 1 + Math.sin(t * 9 + s) * 0.08;
}
export function addLantern(scene, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.42, 8),
    new THREE.MeshStandardMaterial({ color: 0xFFB347, emissive: 0xFF9A1A, emissiveIntensity: 1.4, transparent: true, opacity: 0.95 }));
  g.add(body);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 8), M(0x6B4A1A, 0.7)); cap.position.y = 0.3; g.add(cap);
  const light = new THREE.PointLight(0xFFB347, 8, 9, 1.8); g.add(light);
  scene.add(g); return g;
}
export function addBanner(scene, x, z, color = 0xA02E2D, t = 0) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.4, 8), M(0x5A3E16, 0.9));
  pole.position.set(x, 2.2, z); pole.castShadow = true; scene.add(pole);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.7),
    new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide }));
  cloth.position.set(x + 0.58, 3.4, z);
  cloth.rotation.y = Math.sin(t * 1.5 + x) * 0.12;
  cloth.castShadow = true; scene.add(cloth); return cloth;
}
// Barisan prajurit sederhana (3D, geometri bersama) — phalanx / garis Persia.
export function makeArmy(scene, { rows = 3, cols = 8, spacing = 1.1, x0 = 0, z0 = 0, color = 0x558A48, spear = true, scale = 1 } = {}) {
  const g = new THREE.Group();
  const bodyG = new THREE.CapsuleGeometry(0.22, 0.7, 4, 8);
  const helmG = new THREE.ConeGeometry(0.24, 0.4, 8);
  const shieldG = new THREE.CylinderGeometry(0.3, 0.3, 0.06, 12);
  const spearG = new THREE.CylinderGeometry(0.035, 0.035, 2.6, 6);
  const bodyM = M(color, 0.85), helmM = M(0x8A8F99, 0.5), shieldM = M(color === 0xA02E2D ? 0x7A1F1E : 0x3E6A34, 0.8);
  const spearM = M(0x7A5A2E, 0.9);
  for (let r = 0; r < rows; r++) for (let cI = 0; cI < cols; cI++) {
    const s = new THREE.Group();
    s.position.set(x0 + cI * spacing, 0, z0 + r * spacing);
    const b = new THREE.Mesh(bodyG, bodyM); b.position.y = 0.85; b.castShadow = true; s.add(b);
    const hm = new THREE.Mesh(helmG, helmM); hm.position.y = 1.55; s.add(hm);
    const sh = new THREE.Mesh(shieldG, shieldM); sh.rotation.x = Math.PI / 2; sh.rotation.z = Math.PI / 2;
    sh.position.set(0.3, 0.95, 0.1); s.add(sh);
    if (spear) {
      const sp = new THREE.Mesh(spearG, spearM); sp.position.set(-0.28, 1.5, 0); sp.rotation.z = -0.15; sp.castShadow = true; s.add(sp);
    }
    g.add(s);
  }
  g.scale.setScalar(scale);
  scene.add(g); return g;
}

// Aspal jalan tol bertekstur: retak + kerikil + noda (tiruan d_06/f_008).
export function asphaltTexture(seed = 31) {
  return canvasTex(512, 512, (c, w, h) => {
    const r = mulberry32(seed);
    c.fillStyle = '#3A3A3E'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4200; i++) {
      c.fillStyle = r() > 0.5 ? '#2A2A2E' : '#4A4A50';
      c.globalAlpha = 0.15 + r() * 0.3;
      c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
    }
    c.globalAlpha = 0.5; c.strokeStyle = '#1E1E22'; c.lineWidth = 1.5;
    for (let i = 0; i < 18; i++) { // retak aspal
      let x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y);
      for (let j = 0; j < 6; j++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; c.lineTo(x, y); }
      c.stroke();
    }
    c.globalAlpha = 0.25; c.fillStyle = '#55555C';
    for (let i = 0; i < 10; i++) { c.beginPath(); c.ellipse(r() * w, r() * h, 20 + r() * 40, 10 + r() * 20, r() * 3, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  });
}
// Ladang hijau/kuning sampai cakrawala: petak-petak warna + alur tanam.
export function fieldTexture(seed = 37, gold = false) {
  return canvasTex(512, 512, (c, w, h) => {
    const r = mulberry32(seed);
    c.fillStyle = gold ? '#C9A84A' : '#5E8A46'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) { // petak ladang
      c.fillStyle = gold ? ['#C9A84A', '#B8983A', '#D9BC5E'][i % 3] : ['#5E8A46', '#4E7A38', '#6FA055', '#7A9A3A'][i % 4];
      c.globalAlpha = 0.85;
      c.fillRect((i % 4) * 128, Math.floor(i / 4) * 170, 128, 170);
    }
    c.globalAlpha = 0.35; c.strokeStyle = gold ? '#8A7028' : '#3E5A28'; c.lineWidth = 2;
    for (let y = 0; y < h; y += 12) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + (r() - 0.5) * 8); c.stroke(); }
    // bilah tegak padat (tekstur rumput/gandum — demo d_05/d_06)
    for (let i = 0; i < 4500; i++) {
      c.fillStyle = gold ? ['#E8CC7A', '#C9A84A', '#D9BC5E'][Math.floor(r() * 3)] : ['#7FAE62', '#5E8A46', '#6FA055'][Math.floor(r() * 3)];
      c.globalAlpha = 0.25 + r() * 0.35;
      c.fillRect(r() * w, r() * h, 1.5, 3 + r() * 6);
    }
    if (gold) { // tangkai gandum tegak + bulir
      c.globalAlpha = 0.6; c.strokeStyle = '#8A7028'; c.lineWidth = 1.5;
      for (let i = 0; i < 320; i++) {
        const x = r() * w, y = r() * h;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 4, y - 12 - r() * 8); c.stroke();
        c.fillStyle = '#E8CC7A'; c.beginPath(); c.ellipse(x, y - 14 - r() * 8, 2.5, 4, 0, 0, 7); c.fill();
      }
    }
    c.globalAlpha = 1;
  });
}
