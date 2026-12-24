// Memakai pratinjau NALAR seperti orang biasa: melihat layar, mengetuk, mengetik, menggulir. Dipakai agen penguji-awam.
// Yang dilaporkan hanya yang tampak di layar, bukan susunan kodenya. Tanpa pustaka tambahan; perlu Node.js 22+ dan Google Chrome.
//   node alat/coba.mjs mulai [--laptop] [--sesi=nama]   membuka Beranda di HP (360x740) atau laptop (1366x768)
//   node alat/coba.mjs lihat
//   node alat/coba.mjs ketuk "Tulisan" [2]              tulisan yang tampak; angka = urutan ke-berapa bila ada beberapa
//   node alat/coba.mjs ketuk 120,300                    titik pada gambar, untuk ikon tanpa tulisan
//   node alat/coba.mjs ketik "teks"  |  hapus  |  enter  |  pilih "Isi pilihan"
//   node alat/coba.mjs gulir bawah|atas  |  kembali  |  selesai
// Sebelumnya jalankan: node alat/pratinjau.mjs (data fiktif, semua simpanan ditolak). Alamat lain tidak bisa dibuka.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ALAMAT = 'http://localhost:8899/';
const args = process.argv.slice(2);
const sesi = (args.find((a) => a.startsWith('--sesi='))?.slice(7) || 'awam').replace(/[^\w-]/g, '');
const laptop = args.includes('--laptop');
const [perintah, isi = '', ke = ''] = args.filter((a) => !/^--(laptop|sesi=.*|penjaga)$/.test(a));
const folder = join(tmpdir(), `coba-nalar-${sesi}`), catatan = join(folder, 'sesi.json');
const jeda = (ms) => new Promise((s) => setTimeout(s, ms));

if (args.includes('--penjaga')) await penjaga(); else await suruh();

// ---------- Perintah dari terminal, diteruskan ke penjaga ----------
async function suruh() {
  const berhenti = (p) => { console.error(p); process.exit(2); };
  if (!['mulai', 'lihat', 'ketuk', 'ketik', 'hapus', 'enter', 'pilih', 'gulir', 'kembali', 'selesai'].includes(perintah)) berhenti('Perintah: mulai, lihat, ketuk, ketik, hapus, enter, pilih, gulir, kembali, selesai');
  const kirim = async (badan) => {
    if (!existsSync(catatan)) berhenti('Belum dimulai. Jalankan: node alat/coba.mjs mulai');
    const { port } = JSON.parse(readFileSync(catatan));
    try { return await (await fetch(`http://127.0.0.1:${port}`, { method: 'POST', body: JSON.stringify(badan) })).text(); } catch { rmSync(catatan, { force: true }); return berhenti('Sesi sudah berakhir. Jalankan "mulai" lagi.'); }
  };
  if (perintah === 'mulai') {
    try { await fetch(ALAMAT); } catch { berhenti('Pratinjau belum berjalan. Jalankan dulu: node alat/pratinjau.mjs'); }
    if (existsSync(catatan)) { const { port } = JSON.parse(readFileSync(catatan)); await fetch(`http://127.0.0.1:${port}`, { method: 'POST', body: '{"perintah":"selesai"}' }).catch(() => {}); rmSync(catatan, { force: true }); }
    mkdirSync(folder, { recursive: true });
    spawn(process.execPath, [fileURLToPath(import.meta.url), '--penjaga', `--sesi=${sesi}`, ...(laptop ? ['--laptop'] : [])], { detached: true, stdio: 'ignore' }).unref();
    for (let i = 0; i < 100 && !existsSync(catatan); i++) await jeda(150);
    if (!existsSync(catatan)) berhenti('Chrome tidak bisa dibuka. Bila letaknya lain, isi CHROME_PATH.');
    console.log(await kirim({ perintah: 'lihat' }));
  } else console.log(await kirim({ perintah, isi, ke }));
}

// ---------- Penjaga: memegang satu jendela Chrome sampai "selesai" atau 20 menit tanpa perintah ----------
async function penjaga() {
  const [L, T] = laptop ? [1366, 768] : [360, 740];
  const jalur = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find((p) => p && existsSync(p));
  if (!jalur) process.exit(1);
  const profil = mkdtempSync(join(tmpdir(), 'coba-chrome-')), gambar = mkdtempSync(join(folder, 'gambar-'));
  const chrome = spawn(jalur, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profil}`, '--no-first-run', '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const tutup = () => { rmSync(catatan, { force: true }); chrome.once('exit', () => { try { rmSync(profil, { recursive: true, force: true, maxRetries: 5 }); } catch { /* dibersihkan sistem */ } process.exit(0); }); chrome.kill(); setTimeout(() => process.exit(0), 4000).unref(); };
  const ujung = await new Promise((s) => { let t = ''; chrome.stderr.on('data', (d) => { t += d; const m = /ws:\/\/\S+/.exec(t); if (m) s(m[0]); }); });
  const ws = new WebSocket(ujung); await new Promise((s) => { ws.onopen = s; });
  let nomor = 0; const janji = new Map(); let berkas = false;
  ws.onmessage = ({ data }) => { const p = JSON.parse(data); if (p.id) { const j = janji.get(p.id); janji.delete(p.id); p.error ? j.g(new Error(p.error.message)) : j.s(p.result); } else if (p.method === 'Page.fileChooserOpened') berkas = true; };
  const kirim = (method, params = {}, sessionId) => new Promise((s, g) => { const id = ++nomor; janji.set(id, { s, g }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  const { targetId } = await kirim('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await kirim('Target.attachToTarget', { targetId, flatten: true });
  const k = (m, p) => kirim(m, p, sessionId);
  const js = async (f, ...a) => { const r = await k('Runtime.evaluate', { expression: `(${f})(...${JSON.stringify(a)})`, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
  await k('Page.enable'); await k('Page.setInterceptFileChooserDialog', { enabled: true });
  await k('Emulation.setDeviceMetricsOverride', { width: L, height: T, deviceScaleFactor: 1, mobile: !laptop });
  await k('Page.addScriptToEvaluateOnNewDocument', { source: 'window.print = () => { window.sedangCetak = true; };' });
  await k('Page.navigate', { url: ALAMAT });

  /** Tulisan yang benar-benar tampak di layar, beserta letaknya. Dijalankan di dalam halaman. */
  function tampak() {
    const hasil = [];
    const catat = (e, teks, kotak) => {
      const x = kotak.left + kotak.width / 2, y = kotak.top + kotak.height / 2;
      if (!teks || kotak.width < 2 || kotak.height < 2 || x < 0 || y < 0 || x > innerWidth || y > innerHeight) return;
      const atas = document.elementFromPoint(x, y); if (!atas || !(atas === e || e.contains(atas) || atas.contains(e))) return;
      hasil.push({ teks, x, y, pilihan: e.tagName === 'SELECT' });
    };
    const jalan = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = jalan.nextNode());) { const teks = n.data.trim().replace(/\s+/g, ' '), e = n.parentElement; if (!teks || e.closest('option, script, style, .sr-only')) continue; const r = document.createRange(); r.selectNodeContents(n); catat(e, teks, r.getClientRects()[0] || r.getBoundingClientRect()); }
    for (const e of document.querySelectorAll('input, textarea, select')) catat(e, (e.tagName === 'SELECT' ? e.selectedOptions[0]?.text : e.type === 'password' ? '•'.repeat(e.value.length) : e.value || e.placeholder || '').trim(), e.getBoundingClientRect());
    return hasil;
  }
  const dipilih = () => { const e = window.pilihanTerbuka; return e?.isConnected ? [...e.options].map((o) => o.text) : null; };
  let foto = 0, ketukan = 0;
  async function lapor(pesan = '') {
    for (let i = 0; i < 30; i++) { await jeda(i ? 150 : 350); if (await js(() => !!document.querySelector('#app')?.children.length && !document.querySelector('.spinner'))) break; }
    const nama = join(gambar, `${String(++foto).padStart(3, '0')}.png`);
    writeFileSync(nama, Buffer.from((await k('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    const catatanLain = [];
    if (berkas) { berkas = false; catatanLain.push('Jendela pilih file dari perangkat terbuka (tidak tampak di gambar).'); }
    if (await js(() => { const c = window.sedangCetak; window.sedangCetak = false; return !!c; })) catatanLain.push('Jendela cetak terbuka (tidak tampak di gambar).');
    const daftar = await js(dipilih); if (daftar) catatanLain.push(`Daftar pilihan terbuka: ${daftar.join(' | ')}. Pakai: pilih "…"`);
    const sisa = await js(() => { const m = [...document.querySelectorAll('.modal-backdrop')].pop(), e = m || document.documentElement; return { bawah: Math.round(e.scrollHeight - e.clientHeight - e.scrollTop), atas: Math.round(e.scrollTop) }; });
    return [pesan, ...catatanLain, `Gambar: ${nama}`, `Ketukan sejauh ini: ${ketukan}. ${sisa.bawah > 4 ? 'Layar masih bisa digulir ke bawah.' : 'Sudah di paling bawah.'}`, `Tulisan di layar: ${[...new Set((await js(tampak)).map((x) => x.teks))].join(' | ')}`].filter(Boolean).join('\n');
  }
  async function kerjakan({ perintah: p, isi: a, ke: urut }) {
    if (p === 'lihat') return lapor();
    if (p === 'ketuk') {
      let titik = /^\d+,\s*\d+$/.test(a) ? a.split(',').map(Number) : null;
      if (!titik) {
        const semua = await js(tampak), rapi = (t) => t.toLowerCase().trim(), cari = rapi(a);
        let cocok = semua.filter((x) => rapi(x.teks) === cari); if (!cocok.length) cocok = semua.filter((x) => rapi(x.teks).includes(cari));
        const kena = cocok[(Number(urut) || 1) - 1];
        if (!kena) return `Tulisan "${a}" tidak tampak di layar sekarang.${cocok.length ? ` Hanya ada ${cocok.length}.` : ' Mungkin perlu digulir, atau memang tidak ada.'}`;
        titik = [kena.x, kena.y]; if (cocok.length > 1 && !urut) semua.pesan = `Ada ${cocok.length} tulisan yang cocok; yang diketuk nomor 1.`;
        a = semua.pesan || '';
      } else a = '';
      const [x, y] = titik; if (x >= L || y >= T) return `Titik di luar layar (${L}x${T}).`;
      ketukan++;
      const pilihan = await js((x, y) => { const e = document.elementFromPoint(x, y)?.closest('select'); window.pilihanTerbuka = e && !e.disabled ? e : null; if (e) e.focus(); return !!e; }, x, y);
      if (!pilihan) for (const type of ['mousePressed', 'mouseReleased']) await k('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      return lapor(a);
    }
    if (p === 'pilih') {
      const ok = await js((t) => { const e = window.pilihanTerbuka; const o = e?.isConnected && [...e.options].find((q) => q.text.toLowerCase().includes(t.toLowerCase())); if (!o) return false; e.value = o.value; window.pilihanTerbuka = null; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; }, a);
      return ok ? lapor() : 'Tidak ada pilihan itu. Ketuk dulu kotak pilihannya.';
    }
    if (p === 'ketik' || p === 'hapus') {
      if (!await js(() => document.activeElement?.matches('input, textarea'))) return 'Belum ada kotak isian yang aktif. Ketuk dulu kotaknya.';
      if (p === 'hapus') { await js(() => document.activeElement.select?.()); a = ''; }
      if (await js(() => /^(date|time)$/.test(document.activeElement.type))) { const ok = await js((v) => { const e = document.activeElement; e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return e.value === v; }, a); return lapor(ok ? '' : 'Isi tanggal sebagai 2026-12-31 dan jam sebagai 09:30.'); }
      if (a) await k('Input.insertText', { text: a }); else for (const type of ['keyDown', 'keyUp']) await k('Input.dispatchKeyEvent', { type, key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
      return lapor();
    }
    if (p === 'enter') { for (const type of ['keyDown', 'keyUp']) await k('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'keyDown' ? { text: '\r' } : {}) }); return lapor(); }
    if (p === 'gulir') { await js((d) => { const m = [...document.querySelectorAll('.modal-backdrop')].pop(); (m || document.scrollingElement).scrollBy({ top: d, behavior: 'instant' }); }, (a === 'atas' ? -1 : 1) * Math.round(T * .7)); return lapor(); }
    if (p === 'kembali') { ketukan++; await js(() => history.back()); return lapor(); }
    return 'Perintah tidak dikenal.';
  }
  let usai = setTimeout(tutup, 20 * 60_000), antre = Promise.resolve();
  const srv = http.createServer(async (q, r) => {
    let b = ''; for await (const x of q) b += x; const m = JSON.parse(b || '{}');
    clearTimeout(usai); usai = setTimeout(tutup, 20 * 60_000);
    if (m.perintah === 'selesai') { r.end(`Selesai. ${ketukan} ketukan. Gambar tersimpan di ${gambar}`); return void setTimeout(tutup, 100); }
    antre = antre.then(() => kerjakan(m)).catch((e) => `Gagal: ${e.message}`); r.end(await antre);
  });
  srv.listen(0, '127.0.0.1', () => writeFileSync(catatan, JSON.stringify({ port: srv.address().port })));
}
