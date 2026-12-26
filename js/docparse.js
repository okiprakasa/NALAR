// =====================================================================
// Pembaca dokumen di browser: PDF (Nadine), Word, Excel, PowerPoint, TXT
// + pengenal jenis dokumen + pengurai undangan / nota dinas
// Semua diproses di browser pengguna; tidak ada file yang dikirim ke pihak ketiga.
// Uji: node --test tests/docparse.test.mjs
// =====================================================================
import { bacaIsiNaskah, jenisNaskah, naskahMeragukan, naskahTertutup } from './naskah.js';

const CDN = {
  pdfjs: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  pdfjsWorker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
  mammoth: 'https://cdn.jsdelivr.net/npm/mammoth@1.13.1/mammoth.browser.min.js',
  jszip: 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
  xlsx: 'pustaka/xlsx-0.20.3.min.js', // salinan dari cdn.sheetjs.com; versi di npm berhenti di 0.18.5 yang punya celah
  tesseract: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',
  tesseractWorker: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js',
  tesseractCore: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1',
  tesseractBahasa: 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/ind@1.0.0/4.0.0_best_int',
};
/** Sidik isi pustaka: browser menolak menjalankannya bila isinya di CDN berubah. Ganti versi berarti ganti sidiknya, dan alamatnya di CSP index.html. */
const SIDIK = {
  pdfjs: 'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e',
  mammoth: 'sha384-bQoq4ieEm8Csj50AInBmWbAeEP4t5EXnDZS9LUXf3XyBh09kWLkOpaMb7BxarpIL',
  jszip: 'sha384-+mbV2IY1Zk/X1p/nWllGySJSUN8uMs+gUAN10Or95UBH0fpj6GfKgPmgC5EXieXG',
  xlsx: 'sha384-EnyY0/GSHQGSxSgMwaIPzSESbqoOLSexfnSMN2AP+39Ckmn92stwABZynq1JyzdT',
  tesseract: 'sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F',
};
const loaded = {};
export function loadScript(key, globalName) {
  if (window[globalName]) return Promise.resolve(window[globalName]);
  loaded[key] ??= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.integrity = SIDIK[key]; s.crossOrigin = 'anonymous'; s.src = CDN[key];
    s.onload = () => res(window[globalName]);
    s.onerror = () => { delete loaded[key]; s.remove(); rej(new Error(`Gagal memuat pustaka ${key}`)); }; // boleh dicoba lagi setelah daring
    document.head.append(s);
  });
  return loaded[key];
}

const MAX_CHARS = 250000;
const ext = (name) => (name.match(/\.([^.]+)$/)?.[1] || '').toLowerCase();

/**
 * Ekstrak teks dari file. Mengembalikan { text, note, tertutup, pasti }.
 * tertutup: naskah bertanda rahasia atau terbatas; teksnya sengaja tidak dikembalikan.
 * pasti: false bila tanda itu tidak bisa dipastikan, karena isinya tidak terbaca atau dibaca dari gambar. Pengguna harus memastikannya sendiri.
 */
export async function extractText(file, { maks = MAX_CHARS, lapor = () => {} } = {}) {
  const e = ext(file.name);
  const lembar = ['xlsx', 'xlsm', 'xls', 'csv'].includes(e);
  let text = ''; let note = ''; let kepala = ''; let pasti = true; let tertutup = false;
  try {
    if (e === 'pdf') ({ text, note, pasti, tertutup } = await pdfText(file, lapor));
    else if (e === 'docx') ({ text, kepala, tertutup } = await docxText(file));
    else if (e === 'pptx') text = await pptxText(file);
    else if (lembar) text = await xlsxText(file);
    else if (['txt', 'md', 'vtt', 'srt', 'json'].includes(e)) text = await file.text();
    else if (['doc', 'ppt'].includes(e)) note = `Format lama .${e} tidak dapat dibaca; simpan ulang sebagai .${e}x agar isinya ikut dianalisis.`;
    else note = 'Isi file ini tidak dibaca (bukan dokumen teks).';
  } catch (err) {
    text = ''; note = 'Gagal membaca isi: ' + (err.message || err);
  }
  text = (text || '').replace(/\u0000/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  // Di salindia dan lembar kerja, "Terbatas" yang berdiri sendiri bisa hanya isi tabel, jadi cukup ditanyakan. "Rahasia" tetap ditolak.
  const isi = lembar ? text.replace(/[",]+/g, '\n') : text; const bisaTabel = lembar || e === 'pptx';
  if (tertutup || naskahTertutup(kepala) || naskahTertutup(bisaTabel ? isi.replace(/^[ \t]*terbatas[ \t]*$/gim, '') : isi)) return { text: '', note: 'Bertanda rahasia atau terbatas.', tertutup: true, pasti: true };
  if (naskahMeragukan(isi) || (bisaTabel && naskahTertutup(isi))) { pasti = false; note = [note, 'Ada tulisan "Terbatas" di dalamnya.'].filter(Boolean).join(' '); }
  if (text.length > maks) { text = text.slice(0, maks); note = [note, `Isi sangat panjang; hanya ${maks.toLocaleString('id-ID')} karakter pertama yang disimpan.`].filter(Boolean).join(' '); }
  return { text, note, tertutup: false, pasti: pasti && Boolean(text) };
}

/**
 * Sebagian PDF memakai huruf tanpa peta karakter: tampilannya benar, tetapi teksnya keluar sebagai tanda baca acak.
 * Dinilai per halaman, karena kop dan lampirannya sering tetap terbaca.
 */
export function teksAcak(teks) {
  const baris = teks.split('\n').map((b) => b.replace(/\s/g, '')).filter((b) => b.length >= 3);
  const acak = baris.filter((b) => (b.match(/[!"#$%&'*+<=>?@[\\\]^`{|}~\p{Cc}\p{Co}\uFFFD]/gu) || []).length / b.length >= 0.15).length;
  return acak >= 4 && acak / baris.length >= 0.2;
}
/** Tulisan tanda tangan elektronik tetap berupa teks walau isi halamannya gambar. */
const KAKI_TTE = /Dokumen ini telah ditandatangani[\s\S]*?(?:\(BSSN\)|Negara)\.?/gi;
const OCR_MAKS = 20;

async function pdfText(file, lapor) {
  const pdfjs = await loadScript('pdfjs', 'pdfjsLib');
  pdfjs.GlobalWorkerOptions.workerSrc = CDN.pdfjsWorker;
  // isEvalSupported: false menutup celah PDF.js sebelum 4.2.67 (CVE-2024-4367): PDF jahat bisa menjalankan skrip. Jangan dihapus.
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
  try {
    const pages = []; const semua = []; const perluOcr = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const teks = susunBaris((await page.getTextContent()).items);
      const acak = teksAcak(teks);
      if (acak || (teks.replace(KAKI_TTE, '').trim().length < 250 && await adaGambar(page, pdfjs.OPS))) perluOcr.push({ i, acak });
      semua.push(teks);
      pages.push(acak ? '' : teks); // huruf acak tidak pernah disimpan
    }
    let dariGambar = 0; let gagal = 0; let galat = ''; let ragu = false;
    // Diperiksa sebelum OCR, karena teks halaman yang memuat tandanya bisa dibuang (huruf acak) atau digantikan hasil OCR
    let tertutup = naskahTertutup(semua.join('\n\n'));
    for (const [n, { i, acak }] of perluOcr.entries()) {
      if (tertutup) break;
      if (n >= OCR_MAKS || galat) { gagal++; continue; }
      lapor(`membaca gambar halaman ${n + 1} dari ${Math.min(perluOcr.length, OCR_MAKS)}`);
      try {
        const hasil = await ocrHalaman(await doc.getPage(i));
        if (naskahTertutup(hasil)) { tertutup = true; break; }
        if (hasil.length > pages[i - 1].length) { pages[i - 1] = hasil; dariGambar++; } else { ragu = true; if (acak) gagal++; }
      } catch (err) { console.error(err); galat = err.message || String(err); gagal++; }
    }
    const text = pages.join('\n\n');
    const note = [
      dariGambar ? `${dariGambar} halaman dibaca dari gambar (OCR); angka dan nomor bisa salah baca.` : '',
      gagal ? `${gagal} halaman tidak terbaca${galat ? ' karena pembaca gambar gagal dimuat' : ''}.` : '',
      !text.trim() && !gagal ? 'PDF ini tidak berisi tulisan yang bisa dibaca.' : '',
    ].filter(Boolean).join(' ');
    return { text, note, pasti: !dariGambar && !gagal && !ragu, tertutup };
  } finally { doc.destroy(); }
}

/** Potongan teks PDF dikelompokkan per baris menurut letaknya. */
function susunBaris(items) {
  const rows = [];
  for (const it of items) {
    if (!it.str) continue;
    const y = Math.round(it.transform[5]); const x = it.transform[4];
    let row = rows.find((r) => Math.abs(r.y - y) <= 2);
    if (!row) { row = { y, items: [] }; rows.push(row); }
    row.items.push({ x, s: it.str, w: it.width || 0 });
  }
  rows.sort((a, b) => b.y - a.y);
  return rows.map((r) => {
    r.items.sort((a, b) => a.x - b.x);
    let line = ''; let end = null;
    for (const it of r.items) {
      if (end != null && it.x - end > 1.5 && !line.endsWith(' ') && !it.s.startsWith(' ')) line += ' ';
      line += it.s; end = it.x + it.w;
    }
    return line.replace(/\s+/g, ' ').trim();
  }).filter(Boolean).join('\n');
}
async function adaGambar(page, OPS) {
  const gambar = [OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageMaskXObject, OPS.paintJpegXObject, OPS.paintImageXObjectRepeat];
  return (await page.getOperatorList()).fnArray.some((f) => gambar.includes(f));
}

// ---------------------------------------------------------------------
// OCR: halaman yang hanya berupa gambar atau hurufnya acak. Berjalan di browser; yang diunduh hanya pustaka dan data bahasanya.
// ---------------------------------------------------------------------
let pembacaGambar = null; let pemakai = 0; let jedaTutup;
/** Satu pembaca dipakai bersama, dan baru dilepas setelah beberapa saat tidak ada yang memakainya. */
async function ocrHalaman(page) {
  pemakai++; clearTimeout(jedaTutup);
  try { return await bacaGambar(page); } finally {
    if (!--pemakai) jedaTutup = setTimeout(async () => { const p = pembacaGambar; pembacaGambar = null; try { await (await p)?.terminate(); } catch { /* memang gagal dimuat */ } }, 15000);
  }
}
async function bacaGambar(page) {
  pembacaGambar ??= loadScript('tesseract', 'Tesseract').then(async (T) => {
    const w = await T.createWorker('ind', 1, { workerPath: CDN.tesseractWorker, corePath: CDN.tesseractCore, langPath: CDN.tesseractBahasa });
    await w.setParameters({ tessedit_pageseg_mode: '6' });
    return w;
  });
  let w;
  try { w = await pembacaGambar; } catch (err) { pembacaGambar = null; throw err; }
  const dasar = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(200 / 72, 2600 / Math.max(dasar.width, dasar.height)) });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
  try {
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    return (await w.recognize(canvas)).data.text.trim();
  } finally { canvas.width = 0; canvas.height = 0; }
}

/** kepala: isi header dan footer Word, termasuk tanda airnya. Mammoth melewatkannya, padahal cap rahasia sering ada di sana. */
async function docxText(file) {
  const data = await file.arrayBuffer();
  const [mammoth, JSZip] = await Promise.all([loadScript('mammoth', 'mammoth'), loadScript('jszip', 'JSZip')]);
  const zip = await JSZip.loadAsync(data);
  const kepala = await Promise.all(Object.keys(zip.files).filter((n) => /^word\/(?:header|footer)\d*\.xml$/.test(n)).map(async (n) => {
    const xml = await zip.file(n).async('string');
    return [...paragrafXml(xml), ...[...xml.matchAll(/<v:textpath\b[^>]*\bstring="([^"]*)"/gi)].map((m) => m[1])].join('\n');
  }));
  // Mammoth menyambung baris yang dipisah Shift+Enter ("RAHASIA" lalu "RISALAH" menjadi satu kata), jadi tandanya dicari juga di XML-nya
  const badan = await zip.file('word/document.xml')?.async('string');
  return { text: (await mammoth.extractRawText({ arrayBuffer: data })).value, kepala: kepala.join('\n'), tertutup: Boolean(badan) && naskahTertutup(paragrafXml(badan).join('\n\n')) };
}
const paragrafXml = (xml) => [...new DOMParser().parseFromString(xml.replace(/<w:(?:br|cr)\b[^>]*\/>/g, '<w:t>\n</w:t>'), 'application/xml').getElementsByTagNameNS('*', 'p')]
  .map((p) => [...p.getElementsByTagNameNS('*', 't')].map((t) => t.textContent).join('').trim()).filter(Boolean);

async function pptxText(file) {
  const JSZip = await loadScript('jszip', 'JSZip');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const slides = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/(\d+)\.xml$/)[1]) - Number(b.match(/(\d+)\.xml$/)[1]));
  const out = [];
  for (let i = 0; i < slides.length; i++) {
    const paras = paragrafXml(await zip.file(slides[i]).async('string'));
    if (paras.length) out.push(`--- Slide ${i + 1} ---\n${paras.join('\n')}`);
  }
  return out.join('\n\n');
}

async function xlsxText(file) {
  const XLSX = await loadScript('xlsx', 'XLSX');
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  return wb.SheetNames.map((n) => {
    const csv = XLSX.utils.sheet_to_csv(wb.Sheets[n], { blankrows: false });
    const lines = csv.split('\n').filter((l) => l.replace(/,/g, '').trim());
    return `--- Sheet: ${n} ---\n${lines.slice(0, 600).join('\n')}${lines.length > 600 ? `\n… (${lines.length - 600} baris lagi)` : ''}`;
  }).join('\n\n');
}

// ---------------------------------------------------------------------
// Pengenal jenis dokumen
// ---------------------------------------------------------------------
const WAKTU = String.raw`\[?(\d{1,2}:\d{2}(?::\d{2})?)(?:[.,]\d+)?\]?`;
/** Sebagian aplikasi menempelkan ucapan langsung di belakang waktunya: "00:03Selamat pagi". */
const TS_LINE = new RegExp(String.raw`^\s*${WAKTU}(?:\s+\S|(?=[-–]?\p{L}))`, 'u');
const detik = (t) => t.split(':').reduce((n, x) => n * 60 + Number(x), 0);
export function looksLikeTranscript(text) {
  const lines = text.split('\n').filter((l) => l.trim());
  if (lines.length < 5) return false;
  const ts = lines.filter((l) => TS_LINE.test(l) || l.includes('-->')).length;
  if (ts >= 5 && ts / lines.length > 0.25) return true;
  // Transkrip PDF terpotong lebar halaman, jadi baris berwaktu hanya sebagian kecil. Cirinya: waktunya terus maju.
  const waktu = lines.map((l) => TS_LINE.exec(l)?.[1]).filter(Boolean).map(detik);
  return waktu.length >= 20 && waktu.length / lines.length > 0.05 && waktu.filter((w, i) => !i || w >= waktu[i - 1]).length / waktu.length > 0.9;
}

/** Transkrip per ucapan: { ts, sp, text }. Hanya untuk tampilan; teks aslinya tidak diubah. */
export function parseTranscript(text) {
  const out = []; let pendingTs = '';
  const label = String.raw`(?:Speaker|Pembicara|Narasumber|Peserta)\s*\d+`;
  const reA = new RegExp(String.raw`^${WAKTU}\s+(${label})\s*[:\-]?\s*(.*)$`, 'i');
  const reLabel = new RegExp(String.raw`^(${label})\s+${WAKTU}$`, 'i');
  const reB = new RegExp(String.raw`^(?:${WAKTU}\s+(?:[-–]\s*)?)?([^:\n\d][^:\n]{0,47}):\s+(.+)$`);
  // Tanpa spasi pemisah atau tanpa waktu, hanya yang tampak seperti nama (berawalan huruf besar) yang dianggap pembicara
  const NAMA = String.raw`((?:[\p{Lu}][\p{L}\p{N}.,'’_/-]*)(?:\s+[\p{Lu}\d(-][\p{L}\p{N}.,'’_/()-]*){0,4})`;
  const reNempel = new RegExp(String.raw`^${WAKTU}(?:[-–]\s*)?${NAMA}:\s+(.+)$`, 'u'); const reNama = new RegExp(String.raw`^${NAMA}:\s+\S`, 'u');
  const reTs = new RegExp(String.raw`^${WAKTU}(?:\s+|[-–]?(?=\p{L}))(.+)$`, 'u');
  const lines = text.replace(/\r/g, '').split('\n').map((l) => l.trim());
  const berwaktu = lines.filter((l) => TS_LINE.test(l) || reLabel.test(l) || l.includes('-->')).length >= 5;
  let mulai = false; // sudah melewati baris berwaktu yang pertama
  for (const line of lines) {
    if (!line || line === 'WEBVTT' || /^\d+$/.test(line)) continue;
    if (line.includes('-->')) { pendingTs = (line.match(/(\d{1,2}:\d{2}(?::\d{2})?)/) || [])[1] || ''; mulai = true; continue; }
    let m;
    if ((m = line.match(reLabel))) { out.push({ ts: m[2], sp: m[1].replace(/\s+/g, ' '), text: '' }); mulai = true; continue; }
    const punyaWaktu = Boolean(pendingTs) || TS_LINE.test(line);
    // Di transkrip berwaktu, baris tanpa waktu adalah sambungan ucapan sebelumnya
    if (berwaktu && mulai && !punyaWaktu && !reNama.test(line)) {
      const akhir = out.at(-1);
      if (akhir) { akhir.text += (akhir.text ? (/[.?!]$/.test(akhir.text) ? '\n' : ' ') : '') + line; continue; }
    }
    mulai ||= punyaWaktu;
    if ((m = line.match(reA))) out.push({ ts: m[1], sp: m[2].replace(/\s+/g, ' '), text: m[3] });
    else if ((m = line.match(reNempel))) out.push({ ts: m[1], sp: m[2], text: m[3] });
    else if ((m = line.match(reB)) && m[2].trim().split(/\s+/).length <= 5) out.push({ ts: m[1] || pendingTs, sp: m[2].trim(), text: m[3] });
    else if ((m = line.match(reTs))) out.push({ ts: m[1], sp: '', text: m[2] });
    else out.push({ ts: pendingTs, sp: '', text: line });
    pendingTs = '';
  }
  return out;
}

/** Mengembalikan jenis: transkrip | undangan | daftar_hadir | materi | foto | rekaman | lainnya */
export function classifyDocument(name, mime, text) {
  const n = name.toLowerCase(); const e = ext(name);
  const head = (text || '').slice(0, 5000);
  if ((mime || '').startsWith('image/')) return 'foto';
  if ((mime || '').startsWith('audio/') || (mime || '').startsWith('video/')) return 'rekaman';
  if (text && looksLikeTranscript(text)) return 'transkrip';
  if (/transkrip|transcript/.test(n) && ['txt', 'docx', 'vtt', 'srt'].includes(e)) return 'transkrip';
  if (/daftar\s*(hadir|peserta)|absensi|presensi/.test(n) || /^\s*daftar\s+(hadir|peserta)/im.test(head.slice(0, 600))) return 'daftar_hadir';
  if (/laporan|notulen|notulensi|berita acara/.test(n) || /dengan hormat kami laporkan|kami laporkan hal-hal/i.test(head)) return 'lainnya';
  if (/undangan|\bund[-_ ]|nota dinas|^nd[ _-]/.test(n)) return 'undangan';
  if (/mengundang\s+(?:Saudara|Bapak|Ibu)|Undangan\s+Rapat|Nomor\s*:\s*UND-|NOTA DINAS/i.test(head)) return 'undangan';
  if (/laporan|notulen|notulensi|berita acara/.test(n)) return 'lainnya';
  if (['pptx', 'ppt', 'xlsx', 'xls', 'pdf', 'docx', 'doc'].includes(e)) return 'materi';
  return 'lainnya';
}

// ---------------------------------------------------------------------
// Pengurai undangan / nota dinas (format Nadine / satu.kemenkeu)
// ---------------------------------------------------------------------
const BULAN = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];
const HARI = 'Senin|Selasa|Rabu|Kamis|Jumat|Jum\'at|Sabtu|Minggu';
const RE_TGL = new RegExp(`(\\d{1,2})\\s+(${BULAN.join('|')})\\s+(\\d{4})`, 'i');
export function tanggalToISO(s) {
  const m = (s || '').match(RE_TGL);
  if (!m) return null;
  const mo = BULAN.indexOf(m[2].toLowerCase()) + 1;
  return `${m[3]}-${String(mo).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
}
const clean = (s) => (s || '').replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').trim();
const timeFmt = (s) => s ? s.replace('.', ':').padStart(5, '0') : null;

/** Baris "Nomor" milik surat, bukan "Nomor 2-4" pada alamat di kopnya atau nomor peraturan. */
const barisNomor = (teks) => [...teks.matchAll(/^[ \t]*Nomor\s*:?\s*([^\n]+)/gim)].map((m) => m[1].replace(/^:\s*/, ''))
  .find((b) => /^\[@|^[A-Z]{1,6}\s?-\s?\d+\s*\/|^[^\s/]+\s?\/.*\d/i.test(b));
/** Nomor saja, tanpa kota dan tanggal di belakangnya: "B/12/CTH/XI/2026 Jakarta, 4 November 2026". */
function rapiNomor(baris) {
  const s = baris.replace(/\s*\/\s*/g, '/').replace(/^([A-Z]{1,6})\s?-\s?(?=\d)/i, '$1-');
  const m = /^.*?\/(?:19|20)\d{2}(?![\d/])(?:\s*\(Rev\w*\.?\s*\d*\))?/i.exec(s);
  return clean(m ? m[0] : s.replace(RE_TGL, '\n').split('\n')[0].replace(/\s+(?:\p{Lu}[\p{L} ]+,|tanggal)\s*$/u, ''));
}

export function parseInvitation(raw) {
  const text = raw.replace(/\r/g, '').replace(/ /g, ' ');
  const flat = text.replace(/\n+/g, '\n');
  const r = {};
  // Nomor & tanggal surat (Nadine: "Nomor : UND-4/BC.02/... 22 September 2026")
  const nomorLine = barisNomor(flat);
  if (nomorLine) {
    const tgl = nomorLine.match(RE_TGL);
    r.nomor = rapiNomor(nomorLine);
    if (tgl) r.tanggal_surat = clean(tgl[0]);
  }
  if (!r.tanggal_surat) {
    const t = flat.slice(0, 1500).match(new RegExp(`(?:Jakarta|Tanggal\\s*:?)\\s*,?\\s*(${RE_TGL.source})`, 'i'));
    if (t) r.tanggal_surat = clean(t[1]);
  }
  r.sifat = clean(flat.match(/Sifat\s*:?\s*([^\n]+)/i)?.[1]);
  r.lampiran = clean(flat.match(/Lampiran\s*:?\s*([^\n]+)/i)?.[1]);
  // Label di awal baris didahulukan, supaya "kami sampaikan hal-hal sebagai berikut" tidak terbaca sebagai perihal
  const akhirHal = String.raw`([\s\S]*?)\n\s*(?:Y[ti]h\b\.?|Yang terhormat|Kepada|Tanggal\s*:|Sehubungan|Dengan hormat|Menindaklanjuti|Dalam rangka)`;
  const hal = flat.match(new RegExp(String.raw`^[ \t]*(?:Peri)?hal\b(?!-)\s*:?\s*${akhirHal}`, 'im')) ?? flat.match(new RegExp(String.raw`\bHal\b(?!-)\s*:?\s*${akhirHal}`, 'i'));
  r.hal = clean(hal?.[1]);
  // Penerima
  const yth = flat.match(/Y[ti]h\.?\s*:?\s*([\s\S]*?)\n\s*(?:Dari\s*:|Sehubungan|Dengan hormat|Dalam rangka|Menindaklanjuti|Berdasarkan|Bersama ini)/i);
  if (yth) {
    const body = yth[1].replace(/\n(?!\s*\d+\.)/g, ' ');
    r.yth = body.split(/\s*(?:^|\s)\d+\.\s+/).map(clean).filter((s) => s && s !== ':');
    if (!r.yth.length) r.yth = [clean(yth[1])];
  } else r.yth = [];
  r.dari = clean(flat.match(/\nDari\s*:?\s*([^\n]+)/i)?.[1]);
  // Konteks pembuka
  const ctx = flat.match(/((?:Sehubungan|Dalam rangka|Menindaklanjuti|Berdasarkan|Bersama ini)[\s\S]*?)(?:\bpada\s*:|\bsebagai berikut\s*:|\n\s*hari)/i);
  r.konteks = clean(ctx?.[1]);
  // Hari/tanggal pelaksanaan (setelah konteks)
  const after = ctx ? flat.slice(ctx.index + ctx[0].length - 10) : flat;
  const hari = after.match(new RegExp(`(${HARI})\\s*,?\\s*(${RE_TGL.source})`, 'i')) || flat.match(new RegExp(`(${HARI})\\s*,?\\s*(${RE_TGL.source})`, 'i'));
  if (hari) { r.hari_tanggal = clean(`${hari[1]}, ${hari[2]}`); r.tanggal = tanggalToISO(hari[2]); }
  const jam = after.match(/(\d{1,2}[.:]\d{2})\s*(WIB|WITA|WIT)?\s*(?:s\.?\s*d\.?|sampai(?: dengan)?|-|–)\s*(selesai|\d{1,2}[.:]\d{2})\s*(WIB|WITA|WIT)?/i);
  if (jam) {
    r.jam_mulai = timeFmt(jam[1]);
    r.jam_selesai = /selesai/i.test(jam[3]) ? null : timeFmt(jam[3]);
    r.zona = jam[2] || jam[4] || 'WIB';
    r.waktu_teks = clean(jam[0]);
  }
  const tempat = after.match(/(?:tempat(?:\s*\/\s*media)?|media|lokasi)\s*:?\s*:?\s*([\s\S]*?)\n\s*(?:agenda|acara|pakaian|catatan|Mengingat|Demikian|Atas perhatian)/i);
  if (tempat) {
    const t = tempat[1].split('\n').map((s) => s.trim()).filter(Boolean);
    r.tempat = clean(t.filter((l) => !/^https?:\/\//.test(l)).join(' ').replace(/^:\s*/, ''));
    r.tautan = t.find((l) => /^https?:\/\//.test(l)) || (tempat[1].match(/https?:\/\/\S+/) || [])[0] || null;
  }
  const agenda = after.match(/(?:agenda|acara)\s*:?\s*:?\s*([\s\S]*?)\n\s*(?:Mengingat|Demikian|Atas perhatian|Sehubungan dengan hal|Narahubung|Contact|Untuk informasi|a\.n\.|Tembusan|Kepala|Direktur)/i);
  if (agenda) {
    let lines = agenda[1].split('\n').map((l) => l.trim()).filter(Boolean);
    if (/^pimpinan rapat/i.test(lines[0] || '')) {
      // tata letak Nadine: label bertumpuk lalu nilai bertumpuk
      const vals = lines.filter((l) => !/^pimpinan rapat$/i.test(l) && l !== ':' && l !== '::');
      r.agenda = clean(vals[0]); r.pimpinan = clean(vals[1]);
    } else {
      const pim = lines.findIndex((l) => /^pimpinan rapat/i.test(l));
      if (pim > 0) { r.pimpinan = clean(lines[pim].replace(/^pimpinan rapat\s*:?/i, '')); lines = lines.slice(0, pim); }
      r.agenda = clean(lines.join(' ')).replace(/^:\s*/, '');
    }
  }
  r.pimpinan ||= clean(flat.match(/pimpinan rapat\s*:\s*([^\n]+)/i)?.[1]) || null;
  // Penandatangan
  const ttd = flat.match(/([\s\S]{0,300})\n\s*Ditandatangani secara elektronik\s*\n\s*([^\n]+)/i);
  if (ttd) {
    const lines = ttd[1].split('\n').map((l) => l.trim()).filter(Boolean);
    const jab = [];
    for (let i = lines.length - 1; i >= 0 && jab.length < 4; i--) {
      const l = lines[i];
      if (l.length > 75 || /[.!]$/.test(l) && !/^(a\.n|plh|plt)\.?/i.test(l) || /Demikian|terima kasih|kerja sama|tanggung jawab/i.test(l)) break;
      jab.unshift(l);
    }
    const an = jab.findIndex((l) => /^a\.n\./i.test(l));
    if (an >= 0) { r.pengirim_atas_nama = clean(jab[an].replace(/^a\.n\.\s*/i, '')); jab.splice(an, 1); }
    r.pengirim_jabatan = clean(jab.join(' '));
    r.pengirim_nama = clean(ttd[2]);
  }
  r.kop = clean(flat.split('\n').slice(0, 3).join(' / '));
  // Judul rapat yang diusulkan
  r.judul_rapat = clean((r.hal || '').replace(/^Undangan\s+/i, '')) || null;
  if (r.judul_rapat && !/^rapat|^sharing|^diskusi|^pertemuan|^koordinasi|^focus|^fgd|^webinar|^pelatihan|^kegiatan/i.test(r.judul_rapat)) r.judul_rapat = 'Rapat ' + r.judul_rapat;
  r.jenis = /NOTA DINAS/i.test(flat.slice(0, 600)) ? 'Nota Dinas' : /^\s*UND-|Nomor\s*:\s*UND-/im.test(flat) ? 'Undangan' : 'Surat';
  r.referensi = r.nomor ? `${r.jenis} Nomor ${r.nomor}${r.tanggal_surat ? ` tanggal ${r.tanggal_surat}` : ''}${r.hal ? ` hal ${r.hal}` : ''}` : null;
  return r;
}

/** Kepala peraturan: "INSTRUKSI MENTERI CONTOH / NOMOR 3 TAHUN 2026 / TENTANG / JUDUL". Judulnya berhenti di baris pembuka naskahnya. Hanya huruf besar, supaya peraturan yang dikutip di isi surat tidak ikut. */
const KEPALA_ATURAN = /^[ \t]*((?:UNDANG-UNDANG|PERATURAN|KEPUTUSAN|INSTRUKSI)[A-Z ,\n]{0,120}?)\s+NOMOR\s*:?\s*([^\n]{1,60}?)\s+TENTANG\s+([\s\S]{5,600}?)\n\s*(?:DENGAN RAHMAT|D(?:ALAM RANGKA|alam rangka)|M(?:ENIMBANG|enimbang|ENGINGAT|engingat)|MENTERI|PRESIDEN|GUBERNUR|DIREKTUR|KEPALA|SEKRETARIS)\b/m;
const JUDUL_KECIL = new Set(['dan', 'atau', 'di', 'ke', 'dari', 'yang', 'untuk', 'dengan', 'pada', 'atas', 'dalam', 'tentang', 'serta', 'oleh', 'sebagai', 'terhadap', 'kepada']);
/** Judul peraturan berhuruf besar semua ditulis biasa. Singkatan tidak bisa dibedakan, jadi pengguna memeriksanya. */
const judulBiasa = (s) => (/[a-z]/.test(s) ? s : s.toLowerCase().split(' ').map((k, i) => (i && JUDUL_KECIL.has(k) ? k : k.replace(/\p{L}/u, (c) => c.toUpperCase()))).join(' '));

/** Tanggal surat hanya dari kepalanya: baris nomor, "Kota, tanggal", atau baris "Tanggal". Tanggal acara dan tanggal surat lain di isinya tidak ikut. */
function tanggalKepala(teks) {
  const kepala = teks.slice(0, 2500).split(/\n\s*(?:Sehubungan|Menindaklanjuti|Menanggapi|Dengan hormat|Dalam rangka|Berdasarkan|Bersama ini|Memperhatikan|Merujuk|Berkenaan|Dengan ini|Kami|Hari)\b|\n[^\n]*\bmengundang\b/i)[0];
  const tgl = RE_TGL.source;
  const kota = [...kepala.matchAll(new RegExp(`(?:^|\\s)(\\p{L}[\\p{L} ]{2,30}),\\s*(${tgl})[ \\t]*$`, 'gimu'))].find((m) => !/(?:senin|selasa|rabu|kamis|jum'?at|sabtu|minggu)$/i.test(m[1]))?.[2];
  return tanggalToISO(RE_TGL.exec(barisNomor(kepala) ?? '')?.[0] ?? kota ?? new RegExp(`^[ \\t]*Tanggal\\s*:?\\s*(${tgl})`, 'im').exec(kepala)?.[1]);
}

/**
 * Isian naskah dari teks surat: nomor, hal, tanggal, jenis, urgensi, dan nomor surat yang dirujuk. Yang tidak terbaca bernilai null.
 * Teksnya sudah harus lewat extractText, yang menahan naskah rahasia atau terbatas.
 */
export function bacaSurat(teks) {
  const p = parseInvitation(teks); const { rujukan } = bacaIsiNaskah(teks);
  const nomor = p.nomor && !p.nomor.startsWith('[@') ? p.nomor.toUpperCase() : null;
  const aturan = p.nomor ? null : KEPALA_ATURAN.exec(teks.slice(0, 4000));
  if (aturan) {
    const pada = /(?:ditetapkan|dikeluarkan)\s+di[^\n]*\s+pada\s+tanggal\s*:?\s*([^\n]+)/i.exec(teks);
    return { nomor: `${judulBiasa(clean(aturan[1]).replace(/\s+REPUBLIK INDONESIA\b/i, ''))} Nomor ${judulBiasa(clean(aturan[2]))}`, hal: judulBiasa(clean(aturan[3])).slice(0, 600), tanggal: tanggalToISO(pada?.[1]), jenis: 'aturan', urgensi: 'biasa', rujukan };
  }
  const hal = p.hal?.slice(0, 600) || null; let jenis = hal ? jenisNaskah(hal) : 'lain';
  // "Hal: Rapat Koordinasi" baru terbaca sebagai undangan dari isinya
  if (jenis === 'lain' && p.tanggal && /\bmengundang\b|\bmengharapkan kehadiran\b|\bdimohon kehadiran\b/i.test(teks)) jenis = 'undangan';
  const urgensi = /sangat segera|segera|penting/i.exec(p.sifat || '')?.[0].toLowerCase() ?? 'biasa';
  return { nomor, hal, tanggal: tanggalKepala(teks), jenis, urgensi, rujukan };
}

/** Pihak yang mengundang dan yang diundang, dari hasil parseInvitation. Yang tidak terbaca bernilai null. diundang: satu baris satu pihak. */
export function pihakUndangan({ dari, yth } = {}) {
  const diundang = (yth || []).map((x) => clean(x)?.replace(/^[;,.]+|[;,.]+$/g, '').trim()).filter((x) => x && x.length <= 300);
  return { pengundang: dari && dari.length <= 200 && !dari.startsWith(':') ? dari : null, diundang: diundang.length ? [...new Set(diundang)].slice(0, 100).join('\n') : null };
}

/** Daftar hadir (ekspor aplikasi kehadiran Kemenkeu: No | Nama | Email | No. Hp | Unit | Jenis | Waktu) */
export function parseAttendance(text) {
  const start = text.search(/\bNo\.?\s+Nama\b/i);
  const t = start >= 0 ? text.slice(start).replace(/^[^\n]*\n/, '') : text;
  const recs = t.split(/\n(?=\d{1,3}\s+\S)/).map((x) => x.trim()).filter((x) => /^\d{1,3}\s/.test(x));
  return recs.map((r) => {
    const toks = r.replace(/^\d{1,3}\s+/, '').split(/\s+/);
    const name = []; let i = 0;
    while (i < toks.length && !toks[i].includes('@') && (/^[A-Z][\p{L}.'’,-]*$/u.test(toks[i]) || /^(dan|bin|binti|van|de|al)$/.test(toks[i]))) name.push(toks[i++]);
    let email = '';
    while (i < toks.length && /^[a-z0-9._%+@-]+$/i.test(toks[i]) && !/^[A-Z][a-z]+$/.test(toks[i]) && !/^\+?\d{8,}$|^-$/.test(toks[i])) {
      email += toks[i++]; if (/\.(id|com|net|org|ac\.id|go\.id)$/.test(email) && email.includes('@')) break;
    }
    if (i < toks.length && (/^\+?\d[\d-]{6,}$/.test(toks[i]) || toks[i] === '-')) i++;
    const rest = toks.slice(i).join(' ');
    const m = rest.match(/^(.*?)\s*\b(Offline|Online|Daring|Luring|Hybrid|Hadir)\b/i);
    const unit = (m ? m[1] : rest.replace(/\s\d{1,2}[:.]\d{2}\s*$/, '')).trim();
    return { name: name.join(' ').replace(/,$/, ''), email: email.includes('@') ? email : null, organization: unit || null,
      attendance: /online|daring/i.test(m?.[2] || '') ? 'daring' : 'hadir' };
  }).filter((p) => p.name.length > 2 && p.name.length < 80);
}
