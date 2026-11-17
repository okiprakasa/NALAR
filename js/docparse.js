// =====================================================================
// Pembaca dokumen di browser: PDF (Nadine), Word, Excel, PowerPoint, TXT
// + pengenal jenis dokumen + pengurai undangan / nota dinas
// Semua diproses di browser pengguna; tidak ada file yang dikirim ke pihak ketiga.
// =====================================================================

const CDN = {
  pdfjs: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  pdfjsWorker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
  mammoth: 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js',
  jszip: 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
  xlsx: 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
};
const loaded = {};
export function loadScript(key, globalName) {
  if (window[globalName]) return Promise.resolve(window[globalName]);
  loaded[key] ??= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = CDN[key];
    s.onload = () => res(window[globalName]);
    s.onerror = () => rej(new Error(`Gagal memuat pustaka ${key}`));
    document.head.append(s);
  });
  return loaded[key];
}

const MAX_CHARS = 250000;
const ext = (name) => (name.match(/\.([^.]+)$/)?.[1] || '').toLowerCase();

/** Ekstrak teks dari file. Mengembalikan { text, note } */
export async function extractText(file) {
  const e = ext(file.name);
  let text = ''; let note = '';
  try {
    if (e === 'pdf') text = await pdfText(file);
    else if (e === 'docx') text = await docxText(file);
    else if (e === 'pptx') text = await pptxText(file);
    else if (['xlsx', 'xlsm', 'xls', 'csv'].includes(e)) text = await xlsxText(file);
    else if (['txt', 'md', 'vtt', 'srt', 'json'].includes(e)) text = await file.text();
    else if (['doc', 'ppt'].includes(e)) note = `Format lama .${e} tidak dapat dibaca; simpan ulang sebagai .${e}x agar isinya ikut dianalisis.`;
    else note = 'Isi file ini tidak dibaca (bukan dokumen teks).';
  } catch (err) {
    note = 'Gagal membaca isi: ' + (err.message || err);
  }
  text = (text || '').replace(/\u0000/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (text.length > MAX_CHARS) { text = text.slice(0, MAX_CHARS); note = 'Isi sangat panjang; hanya 250.000 karakter pertama yang disimpan.'; }
  if (e === 'pdf' && !text && !note) note = 'PDF tidak berisi teks (kemungkinan hasil pindai/gambar).';
  return { text, note };
}

async function pdfText(file) {
  const pdfjs = await loadScript('pdfjs', 'pdfjsLib');
  pdfjs.GlobalWorkerOptions.workerSrc = CDN.pdfjsWorker;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const tc = await (await doc.getPage(i)).getTextContent();
    // kelompokkan per baris berdasarkan posisi vertikal
    const rows = [];
    for (const it of tc.items) {
      if (!it.str) continue;
      const y = Math.round(it.transform[5]); const x = it.transform[4];
      let row = rows.find((r) => Math.abs(r.y - y) <= 2);
      if (!row) { row = { y, items: [] }; rows.push(row); }
      row.items.push({ x, s: it.str, w: it.width || 0 });
    }
    rows.sort((a, b) => b.y - a.y);
    pages.push(rows.map((r) => {
      r.items.sort((a, b) => a.x - b.x);
      let line = ''; let end = null;
      for (const it of r.items) {
        if (end != null && it.x - end > 1.5 && !line.endsWith(' ') && !it.s.startsWith(' ')) line += ' ';
        line += it.s; end = it.x + it.w;
      }
      return line.replace(/\s+/g, ' ').trim();
    }).filter(Boolean).join('\n'));
  }
  return pages.join('\n\n');
}

async function docxText(file) {
  const mammoth = await loadScript('mammoth', 'mammoth');
  const r = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return r.value;
}

async function pptxText(file) {
  const JSZip = await loadScript('jszip', 'JSZip');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const slides = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/(\d+)\.xml$/)[1]) - Number(b.match(/(\d+)\.xml$/)[1]));
  const out = [];
  for (let i = 0; i < slides.length; i++) {
    const xml = new DOMParser().parseFromString(await zip.file(slides[i]).async('string'), 'application/xml');
    const paras = [...xml.getElementsByTagNameNS('*', 'p')]
      .map((p) => [...p.getElementsByTagNameNS('*', 't')].map((t) => t.textContent).join('').trim()).filter(Boolean);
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
const TS_LINE = /^\s*\[?\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d+)?\]?\s+\S/;
export function looksLikeTranscript(text) {
  const lines = text.split('\n').filter((l) => l.trim());
  if (lines.length < 5) return false;
  const ts = lines.filter((l) => TS_LINE.test(l) || l.includes('-->')).length;
  return ts >= 5 && ts / lines.length > 0.25;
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
  if (/mengundang\s+Saudara|Undangan\s+Rapat|Nomor\s*:\s*UND-|NOTA DINAS/i.test(head)) return 'undangan';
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

export function parseInvitation(raw) {
  const text = raw.replace(/\r/g, '').replace(/ /g, ' ');
  const flat = text.replace(/\n+/g, '\n');
  const r = {};
  // Nomor & tanggal surat (Nadine: "Nomor : UND-4/BC.02/... 22 September 2026")
  const nomorLine = flat.match(/Nomor\s*:?\s*([^\n]+)/i);
  if (nomorLine) {
    const line = nomorLine[1];
    const tgl = line.match(RE_TGL);
    r.nomor = clean(tgl ? line.slice(0, tgl.index) : line).replace(/^:\s*/, '');
    if (tgl) r.tanggal_surat = clean(tgl[0]);
  }
  if (!r.tanggal_surat) {
    const t = flat.slice(0, 1500).match(new RegExp(`(?:Jakarta|Tanggal\\s*:?)\\s*,?\\s*(${RE_TGL.source})`, 'i'));
    if (t) r.tanggal_surat = clean(t[1]);
  }
  r.sifat = clean(flat.match(/Sifat\s*:?\s*([^\n]+)/i)?.[1]);
  r.lampiran = clean(flat.match(/Lampiran\s*:?\s*([^\n]+)/i)?.[1]);
  const hal = flat.match(/\bHal\s*:?\s*([\s\S]*?)\n\s*(?:Yth\.?|Kepada|Tanggal\s*:|Sehubungan|Dengan hormat)/i);
  r.hal = clean(hal?.[1]);
  // Penerima
  const yth = flat.match(/Yth\.?\s*:?\s*([\s\S]*?)\n\s*(?:Dari\s*:|Sehubungan|Dengan hormat|Dalam rangka|Menindaklanjuti|Berdasarkan|Bersama ini)/i);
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
