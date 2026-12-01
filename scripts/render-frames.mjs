// render-frames.mjs — render penuh frame-by-frame via Chromium headless.
// Node murni, tanpa dependensi berbayar. Dipakai di Colab T4 (parent dispatch)
// maupun lokal (fallback). Satu segmen = satu folder, jadi segmen yang gagal
// bisa diulang tanpa mengulang semua.
//
// TANGKAPAN LEWAT CDP (bukan `chrome --screenshot`) — sejak 30 Nov 2026:
// `--screenshot` menangkap permukaan compositor; pada GPU Vulkan (Colab T4)
// frame pertama bisa BELUM dipresentasikan saat `--virtual-time-budget` habis,
// sehingga PNG keluar PUTIH 1920x1080 padahal judul halaman sudah READY
// (judul hanya membuktikan draw call dieksekusi, bukan frame dipresentasikan).
// main.js kini menyimpan frame final sebagai `window.__framePNG` (dataURL hasil
// gabung canvas WebGL + overlay 2D di dalam page); skrip ini mengambilnya lewat
// CDP setelah `window.__ready === true`, jadi tidak bergantung pada compositor.
// JANGAN kembali ke --screenshot, dan JANGAN pakai flag
// --run-all-compositor-stages-before-draw (membunuh proses GPU, exit 8704).
//
// 1 Des 2026 (Colab bayu): gerbang tes gagal 2x "timeout menunggu __ready
// (90 dtk)" + f_0030.png 48.138 B HITAM TOTAL, padahal halaman yang sama
// mencapai READY lewat --dump-dom. Penyebab pasti (dari kode, bukan tebakan):
// (1) timeout 90 dtk terlalu pendek untuk kompilasi shader frame pertama di
// T4 + tiap eval CDP bisa menggantung 60 dtk di belakang main thread yang
// sibuk; (2) loop lama menelan SEMUA error diam-diam (termasuk sesi CDP mati)
// tanpa log apa pun; (3) timeout TIDAK memicu restart Chrome; (4) file
// ditulis SEBELUM validasi ukuran, dan ukuran saja tidak bisa membedakan
// frame hitam (toDataURL kanvas hitam murni 1080x1920 ~48 KB — terukur lokal
// 64.238 karakter dataURL ≈ 48,2 KB). Perbaikan: timeout 300 dtk
// (READY_TIMEOUT_MS), poll eval 5 dtk, log progres tiap 10 dtk, tangkap
// console/exception/crash CDP ke frames/cdp-debug.log, gagal-cepat bila
// navigasi tidak sampai render.html, restart Chrome bila timeout / frame
// hitam-putih / CDP mati, validasi mean brightness (__frameMean dari main.js),
// tulis file SETELAH semua validasi lolos.
//
// Penggunaan:
//   CHROME_PATH=/usr/bin/google-chrome-stable ANGLE=vulkan \
//     node render-frames.mjs --seg 1,2,3 --out /content/frames
//   node render-frames.mjs --seg all --out ./frames        (lokal, swiftshader)
//   node render-frames.mjs --seg 15 --out ./frames         (ulang 1 segmen)
// Env:
//   CHROME_PATH  path chrome (default: playwright chromium VM ini)
//   ANGLE        swiftshader (lokal) | vulkan (Colab T4)
//   PORT         port http server (default 8934; server dinyalakan render-all.sh)
//   DBG_PORT     port remote-debugging CDP (default 9333; ubah bila paralel)
//   BASE_URL     override URL dasar render.html
import { spawn } from 'node:child_process';
import { mkdirSync, existsSync, statSync, readFileSync, writeFileSync, rmSync, appendFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url));
const ALEX = join(HERE, '..'); // folder tirukan-87qq6Mzz2D8/
const CHROME = process.env.CHROME_PATH
  || '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const ANGLE = process.env.ANGLE || 'swiftshader';
const PORT = process.env.PORT || '8934';
const DBG_PORT = Number(process.env.DBG_PORT || 9333);
const BASE = process.env.BASE_URL || `http://127.0.0.1:${PORT}/scenes/render.html`;

const argv = process.argv.slice(2);
const args = {};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith('--')) continue;
  const [k, v] = a.replace(/^--/, '').split('=');
  args[k] = v ?? (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true);
}
const OUT = args.out || join(ALEX, 'frames');
const FPS = 30;

// Tunggu __ready: 90 dtk TERBUKTI terlalu pendek di Colab T4 (bayu, 1 Des 2026:
// "timeout menunggu __ready (90 dtk)" 2x, padahal halaman yang sama mencapai
// READY lewat --dump-dom). Kompilasi shader frame pertama 1080x1920 di ANGLE/
// Vulkan bisa memblokir main thread puluhan detik — selama itu CDP eval tidak
// bisa jalan, jadi loop lama menelan error diam-diam tanpa log apa pun.
// Sekarang: timeout default 300 dtk + log progres tiap 10 dtk (judul, URL,
// error terakhir) + tangkap console/exception CDP ke frames/cdp-debug.log.
const READY_TIMEOUT_MS = Number(process.env.READY_TIMEOUT_MS || 300000);
const READY_LOG_MS = Number(process.env.READY_LOG_MS || 10000);
const MIN_PNG_BYTES = Number(process.env.MIN_PNG_BYTES || 50000);

// Log diagnosis CDP (progres tunggu __ready + console/exception halaman).
// Ditulis ke frames/cdp-debug.log DAN ke stdout — supaya kegagalan Colab
// berikutnya BISA didiagnosis dari output sel, bukan ditebak.
function debugLog(line) {
  const msg = `[${new Date().toISOString()}] ${line}`;
  try { mkdirSync(OUT, { recursive: true }); appendFileSync(join(OUT, 'cdp-debug.log'), msg + '\n'); } catch { /* log gagal — jangan matikan render */ }
}

// --frames F      : hanya frame ke-F (di dalam tiap segmen yang dipilih)
// --frames F-G    : hanya frame F..G (inklusif). Dipakai untuk tes 1 frame
//                   (README Colab langkah 3: --seg 1 --frames 30-30).
// MAXF=N tetap berlaku sebagai batas jumlah frame dari awal rentang.
let frameStart = 0, frameEnd = Infinity;
if (args.frames !== undefined && args.frames !== true) {
  const m = String(args.frames).match(/^(\d+)(?:-(\d+))?$/);
  if (!m) { console.error(`--frames tidak valid: "${args.frames}" (pakai F atau F-G)`); process.exit(2); }
  frameStart = Number(m[1]);
  frameEnd = m[2] !== undefined ? Number(m[2]) : frameStart;
  if (frameEnd < frameStart) { console.error(`--frames tidak valid: ${frameStart}-${frameEnd}`); process.exit(2); }
}
const MAXF = Number(process.env.MAXF || Infinity);
if (Number.isFinite(MAXF)) frameEnd = Math.min(frameEnd, frameStart + MAXF - 1);

function timeline() {
  // VO asli bila sudah ada, fallback provisional (BEATS.md: JANGAN untuk render final).
  for (const f of [join(ALEX, 'audio', 'voice_timeline.json'), join(ALEX, 'scenes', 'timeline-provisional.json')]) {
    try { return JSON.parse(readFileSync(f, 'utf-8')); } catch (e) { /* coba berikutnya */ }
  }
  throw new Error('timeline tidak ditemukan (audio/voice_timeline.json / scenes/timeline-provisional.json)');
}
const tl = timeline();
// CATATAN ANGKA: total_dur=494 dtk x 30 fps = 14.820 frame VIDEO, tetapi yang
// dirender per segmen hanya 14.248 frame (jumlah round(seg.dur*30)). Sisanya
// 572 frame adalah celah antar-segmen (0,4 dtk x 41) + lead-in 1,0 dtk +
// tail 1,612 dtk — diisi frame TAHAN (hold) oleh scripts/build-frame-sequence.py
// saat assemble, supaya video tetap 494 dtk dan sinkron dengan VO.
const segFrames = (s) => Math.round(s.dur * FPS);
console.log(`total_dur=${tl.total_dur} dtk vo_end=${tl.vo_end} angle=${ANGLE} frames_rentang=${frameStart}-${Number.isFinite(frameEnd) ? frameEnd : 'akhir'}`);

let segs = [];
if (!args.seg || args.seg === 'all') segs = tl.segments.map((s) => s.seg);
else segs = String(args.seg).split(',').flatMap((p) => {
  const [a, b] = p.split('-').map(Number);
  if (b) return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  return [Number(p)];
});
for (const n of segs) {
  if (!Number.isInteger(n) || n < 1 || n > tl.segments.length || tl.segments[n - 1]?.seg !== n) {
    console.error(`segmen tidak valid: "${n}" (pilih 1-${tl.segments.length} atau all)`);
    process.exit(2);
  }
}
const totalFrames = segs.reduce((t, n) => t + Math.max(0, Math.min(segFrames(tl.segments[n - 1]), frameEnd + 1) - frameStart), 0);
console.log(`segmen dipilih: ${segs.join(',')} — frame dirender: ${totalFrames}`);

const angleFlags = ANGLE === 'vulkan'
  ? ['--use-angle=vulkan', '--enable-features=Vulkan',
    '--disable-vulkan-surface', '--enable-unsafe-webgpu', '--use-gl=angle']
  : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- klien CDP minimal di atas WebSocket global (Node 22+) ---
class CDP {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.id = 0;
    this.pending = new Map();
    this.events = []; // event CDP tanpa id (console, exception, crash) — untuk diagnosis
    this.onEvent = null; // (method, params) — dipasang startChrome
    this.ready = new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = () => rej(new Error('WebSocket CDP gagal tersambung')); });
    this.ws.onmessage = (ev) => {
      let m;
      try { m = JSON.parse(ev.data); } catch { return; }
      if (m.id !== undefined && this.pending.has(m.id)) {
        const { res, rej } = this.pending.get(m.id);
        this.pending.delete(m.id);
        m.error ? rej(new Error(m.error.message || JSON.stringify(m.error))) : res(m.result);
      } else if (m.id === undefined && m.method) {
        // Event (tanpa id): console, exception, targetCrashed, navigasi, dsb.
        // Kode lama MEMBUANG semua event ini — halaman yang error di konteks CDP
        // jadi tidak terlihat sama sekali (kandidat c kegagalan Colab 1 Des).
        if (this.events.length < 500) this.events.push({ t: Date.now(), method: m.method, params: m.params });
        try { this.onEvent?.(m.method, m.params); } catch { /* abaikan */ }
      }
    };
    this.ws.onclose = () => {
      for (const { rej } of this.pending.values()) rej(new Error('WebSocket CDP tertutup'));
      this.pending.clear();
    };
  }
  // timeoutMs per panggilan: polling __ready memakai 5 dtk (main thread yang
  // sedang kompilasi shader tidak bisa menjawab eval — tanpa ini tiap poll
  // menggantung 60 dtk dan loop hanya sempat ~1,5x iterasi sebelum deadline 90 dtk).
  async call(method, params = {}, timeoutMs = 60000) {
    await this.ready;
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
      setTimeout(() => {
        if (this.pending.has(id)) { this.pending.delete(id); rej(new Error(`CDP timeout: ${method}`)); }
      }, timeoutMs);
    });
  }
  async eval(expr, timeoutMs = 60000) {
    const r = await this.call('Runtime.evaluate', { expression: expr, returnByValue: true }, timeoutMs);
    if (r.exceptionDetails) throw new Error('eval gagal: ' + JSON.stringify(r.exceptionDetails).slice(0, 300));
    return r.result?.value;
  }
  get alive() { return this.ws.readyState === 1; } // 1 = OPEN
  close() { try { this.ws.close(); } catch { /* abaikan */ } }
}

async function getJson(path) {
  const res = await fetch(`http://127.0.0.1:${DBG_PORT}${path}`);
  if (!res.ok) throw new Error(`CDP http ${path}: ${res.status}`);
  return res.json();
}

// Hapus profil Chrome sementara — tahan banting. rmSync rekursif bisa kena
// balapan ENOTEMPTY (Chrome masih menulis di Default/ saat proses di-SIGKILL —
// 1 Des 2026: 5/10 job Actions gagal PERSIS di sini, padahal semua frame SUDAH
// dirender; uncaught exception membuat exit code 1 dan artifact tak terunggah).
// Profil ada di /tmp dan dibersihkan runner; gagal hapus = abaikan saja.
async function rmProfile(profile) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try { rmSync(profile, { recursive: true, force: true }); return; }
    catch { await sleep(1000); }
  }
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* abaikan — /tmp dibersihkan runner */ }
}

// Satu Chrome per segmen (isolasi: bila GPU process mati di tengah segmen,
// segmen berikut mulai dari Chrome baru). Profil sementara dihapus tiap segmen.
async function startChrome(segN) {
  const profile = join(tmpdir(), `tirukan-chrome-${process.pid}-${segN}`);
  await rmProfile(profile);
  const child = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--hide-scrollbars',
    '--window-size=1080,1920', `--remote-debugging-port=${DBG_PORT}`,
    `--user-data-dir=${profile}`, '--disable-dev-shm-usage',
    ...angleFlags,
  ], { stdio: 'ignore' });
  try {
    let up = false;
    for (let i = 0; i < 100; i++) {
      try { await getJson('/json/version'); up = true; break; } catch { await sleep(300); }
    }
    if (!up) throw new Error('Chrome CDP tidak menyala (port ' + DBG_PORT + ')');
    const targets = await getJson('/json/list');
    const page = targets.find((t) => t.type === 'page');
    if (!page) throw new Error('target page CDP tidak ada');
    const cdp = new CDP(page.webSocketDebuggerUrl);
    await cdp.call('Page.enable');
    await cdp.call('Runtime.enable');
    // Tangkap console/exception/crash halaman — sebelumnya event CDP dibuang
    // semua, jadi halaman yang error di konteks CDP tidak terlihat (1 Des 2026).
    cdp.onEvent = (method, params) => {
      try {
        if (method === 'Runtime.exceptionThrown') {
          const d = params.exceptionDetails || {};
          debugLog(`[cdp] EXCEPTION: ${(d.text || '')} ${(d.exception?.description || d.exception?.value || '')}`.slice(0, 500));
        } else if (method === 'Runtime.consoleAPICalled' && (params.type === 'error' || params.type === 'warning')) {
          const txt = (params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
          debugLog(`[cdp] console.${params.type}: ${txt}`.slice(0, 500));
        } else if (method === 'Inspector.targetCrashed') {
          debugLog('[cdp] TARGET CRASHED (renderer mati)');
        }
      } catch { /* abaikan */ }
    };
    try { await cdp.call('Log.enable'); } catch { /* domain Log tidak ada di build ini */ }
    return { child, cdp, profile };
  } catch (e) {
    try { child.kill('SIGKILL'); } catch { /* abaikan */ }
    await rmProfile(profile);
    throw e;
  }
}

async function stopChrome(session) {
  if (!session) return;
  try { session.cdp.close(); } catch { /* abaikan */ }
  try { session.child.kill('SIGKILL'); } catch { /* abaikan */ }
  await rmProfile(session.profile);
}

// Tangkap 1 frame: navigasi -> tunggu __ready -> ambil __framePNG -> tulis PNG.
// Validasi: signature PNG, dimensi 1080x1920, ukuran >= MIN_PNG_BYTES,
// DAN mean brightness 2..250 (frame hitam murni 1080x1920 dari toDataURL
// ~48 KB — nyaris lolos ambang ukuran; Colab bayu 1 Des 2026: f_0030.png
// 48.138 B HITAM TOTAL padahal judul READY). File ditulis SETELAH semua
// validasi lolos — sebelumnya file ditulis dulu baru dicek, sehingga frame
// rusak bisa tertinggal di disk dan membingungkan diagnosis berikutnya.
async function captureFrame(cdp, url, out, ctx) {
  await cdp.call('Page.navigate', { url });
  const t0 = Date.now();
  const expectRender = url.includes('render.html');
  let lastErr = '', lastTitle = '', lastHref = '';
  let lastLog = 0;
  for (;;) {
    const elapsed = Date.now() - t0;
    let ready = false;
    try {
      // Poll singkat (5 dtk): bila main thread sedang kompilasi shader,
      // eval menggantung — tanpa timeout singkat, satu iterasi bisa makan 60 dtk
      // dan loop tidak pernah sempat mengecek deadline.
      ready = await cdp.eval('window.__ready === true', 5000);
    } catch (e) {
      lastErr = e.message || String(e);
      // Sesi CDP mati (target/renderer crash) = BUKAN "halaman belum siap".
      // Kode lama menelan ini sebagai "tunggu" lalu timeout buta 90 dtk.
      if (!cdp.alive || /WebSocket CDP tertutup|Target closed|Session closed|tertutup/i.test(lastErr)) {
        throw new Error(`CDP mati saat menunggu __ready (${Math.round(elapsed / 1000)} dtk): ${lastErr}`);
      }
      // "Cannot find context" / "CDP timeout" = navigasi belum commit atau
      // main thread sibuk (kompilasi shader) — tunggu, bukan gagal.
    }
    if (!ready) {
      try {
        lastTitle = await cdp.eval('document.title || ""', 5000);
        if (typeof lastTitle === 'string' && lastTitle.startsWith('ERROR')) throw new Error(lastTitle);
      } catch (e) {
        if (e.message && e.message.startsWith('ERROR')) throw e;
        // abaikan — konteks belum siap
      }
      try { lastHref = await cdp.eval('location.href || ""', 5000); } catch { /* abaikan */ }
    }
    if (ready) break;
    // Log progres tiap 10 dtk — kegagalan Colab 1 Des 2026 diam total 90 dtk.
    if (elapsed - lastLog >= READY_LOG_MS) {
      lastLog = elapsed;
      const line = `[b${ctx.segN} f${ctx.f}] menunggu __ready ${Math.round(elapsed / 1000)}s — title="${String(lastTitle).slice(0, 80)}" href="${String(lastHref).slice(0, 120)}" lastErr="${String(lastErr).slice(0, 120)}"`;
      console.log(line);
      debugLog(line);
    }
    // Navigasi tidak sampai = target CDP salah — gagal cepat, jangan tunggu 300 dtk.
    if (expectRender && elapsed > 15000 && lastHref && !String(lastHref).includes('render.html')) {
      throw new Error(`navigasi tidak sampai render.html (href="${lastHref}" — target CDP salah?)`);
    }
    if (elapsed > READY_TIMEOUT_MS) {
      throw new Error(`timeout menunggu __ready (${Math.round(READY_TIMEOUT_MS / 1000)} dtk) — title="${String(lastTitle).slice(0, 80)}" href="${String(lastHref).slice(0, 120)}" lastErr="${String(lastErr).slice(0, 120)}"`);
    }
    await sleep(500);
  }
  const readyMs = await cdp.eval('typeof window.__readyMs === "number" ? window.__readyMs : null');
  if (typeof readyMs === 'number') {
    const line = `[b${ctx.segN} f${ctx.f}] __ready dalam ${(readyMs / 1000).toFixed(1)} dtk`;
    console.log(line);
    debugLog(line);
  }
  const dataUrl = await cdp.eval('window.__framePNG || null');
  const mean = await cdp.eval('typeof window.__frameMean === "number" ? window.__frameMean : null');
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) {
    let fe = '';
    try { fe = await cdp.eval('window.__frameError || ""'); } catch { /* abaikan */ }
    throw new Error('__framePNG kosong' + (fe ? ': ' + fe : ''));
  }
  const buf = Buffer.from(dataUrl.slice('data:image/png;base64,'.length), 'base64');
  if (buf.length < 8 || buf.toString('ascii', 1, 4) !== 'PNG') throw new Error('bukan PNG valid');
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  if (w !== 1080 || h !== 1920) throw new Error(`dimensi salah ${w}x${h} (harap 1080x1920)`);
  if (buf.length < MIN_PNG_BYTES) throw new Error(`PNG terlalu kecil (${buf.length} B) — kemungkinan frame hitam/putih`);
  // Validasi isi (bukan cuma ukuran): mean dihitung main.js dari canvas komposit.
  if (typeof mean === 'number') {
    if (mean <= 2) throw new Error(`__framePNG HITAM (mean=${mean}) — komposit gagal / konteks WebGL hilang`);
    if (mean >= 250) throw new Error(`__framePNG PUTIH (mean=${mean}) — frame belum dipresentasikan`);
  }
  writeFileSync(out, buf);
  return buf.length;
}

const looksDead = (e) => !e || /WebSocket CDP|tertutup|ECONNREFUSED|socket hang up|CDP timeout/i.test(e.message || '');

// Perlu Chrome baru: koneksi mati ATAU timeout __ready ATAU frame hitam/putih.
// Kode lama HANYA restart bila looksDead — timeout 90 dtk (Colab 1 Des 2026)
// TIDAK cocok polanya, jadi percobaan ke-2 memakai sesi Chrome yang sama yang
// mungkin sudah mati/rusak, dan gagal identik. Timeout + frame hitam/putih
// sama-sama gejala proses GPU/renderer bermasalah → Chrome segar.
const needsRestart = (e) => looksDead(e)
  || /timeout menunggu __ready|__framePNG HITAM|__framePNG PUTIH|CDP mati|navigasi tidak sampai/i.test(e.message || '');

let done = 0, failed = [];
for (const segN of segs) {
  const seg = tl.segments[segN - 1];
  const dir = join(OUT, `b${segN}`); // b1..b5 — cocok dengan assemble.sh
  mkdirSync(dir, { recursive: true });
  const nFrames = segFrames(seg);
  const f0 = Math.min(frameStart, nFrames - 1);
  const f1 = Math.min(frameEnd, nFrames - 1);
  let session = null;
  try {
    session = await startChrome(segN);
  } catch (e) {
    console.error(`GAGAL b${segN}: Chrome tidak bisa dinyalakan: ${e.message}`);
    for (let f = f0; f <= f1; f++) failed.push(`b${segN} f${f}: chrome tidak menyala (${e.message})`);
    console.log(`b${segN} selesai (frame ${f0}-${f1} dari ${nFrames}) — 0 OK, Chrome mati`);
    continue;
  }
  for (let f = f0; f <= f1; f++) {
    const out = join(dir, `f_${String(f).padStart(4, '0')}.png`);
    if (existsSync(out) && statSync(out).size > 50000) { done++; continue; } // lanjutkan, jangan ulang
    const url = `${BASE}?seg=${segN}&frame=${f}`;
    let ok = false, lastErr = null;
    for (let attempt = 0; attempt < 2 && !ok; attempt++) {
      try {
        if (!session.cdp.alive) throw new Error('WebSocket CDP tertutup');
        await captureFrame(session.cdp, url, out, { segN, f });
        ok = true;
      } catch (e) {
        lastErr = e;
        // Bila koneksi CDP/Chrome mati ATAU timeout __ready ATAU frame
        // hitam/putih, nyalakan Chrome baru sekali lalu coba lagi frame ini.
        if (attempt === 0 && (needsRestart(e) || !session.cdp.alive)) {
          console.error(`b${segN} f${f}: restart Chrome (${e.message}) — nyalakan ulang...`);
          await stopChrome(session);
          try { session = await startChrome(segN); } catch (e2) { lastErr = e2; break; }
        }
      }
    }
    if (ok) done++;
    else {
      failed.push(`b${segN} f${f}: ${lastErr ? lastErr.message : 'gagal'}`);
      console.error(`GAGAL b${segN} f${f}: ${lastErr ? lastErr.message : 'gagal'}`);
    }
    if (done % 200 === 0) console.log(`... ${done}/${totalFrames} frame OK`);
  }
  await stopChrome(session);
  console.log(`b${segN} selesai (frame ${f0}-${f1} dari ${nFrames})`);
}
console.log(`SELESAI: ${done}/${totalFrames} frame OK, gagal: ${failed.length}`);
if (failed.length) {
  console.log('Gagal (ulang dengan --seg <nomor>):');
  failed.slice(0, 30).forEach((f) => console.log('  ' + f));
  process.exit(1);
}
