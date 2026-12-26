import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY, APP_NAME, ORG_NAME, DOMAIN_EMAIL, WILAYAH_DATA, KONTAK_PRIVASI } from './config.js';
import { VERSI_KETENTUAN, susunKetentuan } from './ketentuan.js';
import { extractText, classifyDocument, bacaSurat, parseInvitation, parseAttendance, parseTranscript, pihakUndangan, tanggalToISO } from './docparse.js';
import { bacaKartu, bacaMetadata, lengkapiNaskah, periksaGembok, kelompokTag, rapiTag, kunciNaskah, kunciUndangan, yangDiganti, naskahTertutup, bacaIsiNaskah, tandaTenggat } from './naskah.js';
import { labelWaktu, rapikanPeristiwa, susunLiniMasa, tataJalur, tebakDokumen, tebakJudul } from './linimasa.js';
import { cocok, penggal, terdekat } from './cari.js';
import { barisAnggota, hanyaDia, kelompokCabang, nilaiPic, pecahPic, singkatTim, susunUnit } from './tim.js';
import { nomorRapat, periksaStatus, perluPosisi, rapatBerikutnya, rapatMendatang, statusDariHal, statusRapat } from './jadwal.js';
import { reportFromData, reportPreview, reportDocx, lampiranTable } from './ndreport.js';

// =====================================================================
// Setup
// =====================================================================
const CONFIGURED = !SUPABASE_URL.includes('YOUR-PROJECT') && !SUPABASE_ANON_KEY.includes('YOUR-ANON');
const sb = CONFIGURED ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
}) : null;
const BUCKET = 'meeting-files';
const $app = document.getElementById('app');
const state = { session: null, profile: null, people: new Map(), orang: [], tim: null, userId: null, settings: {} }; // tim: id topik yang saya ikuti; null bila schema.sql belum mengenal tim
const ui = { tabs: {}, jalur: new Set() }; // jalur: topik yang animasi pembukanya sudah diputar
document.title = APP_NAME;

// =====================================================================
// Label & pilihan
// =====================================================================
const L = {
  role: { pending: 'Menunggu persetujuan', viewer: 'Pembaca', editor: 'Editor / Notulis', pimpinan: 'Pimpinan unit', admin: 'Admin' },
  topicStatus: { aktif: 'Aktif', selesai: 'Selesai', ditunda: 'Ditunda' },
  mode: { luring: 'Luring (tatap muka)', daring: 'Daring (online)', hybrid: 'Hybrid' },
  meetingState: { dijadwalkan: 'Dijadwalkan', ditunda: 'Ditunda', dibatalkan: 'Dibatalkan', berlangsung: 'Belum disahkan', disahkan: 'Sudah disahkan' },
  meetingSchedule: { dijadwalkan: 'Dijadwalkan', ditunda: 'Ditunda', dibatalkan: 'Dibatalkan', berlangsung: 'Sudah berlangsung' },
  partRole: { pimpinan: 'Pimpinan rapat', notulis: 'Notulis', narasumber: 'Narasumber', peserta: 'Peserta', pengamat: 'Pengamat' },
  attendance: { hadir: 'Hadir', daring: 'Hadir daring', izin: 'Izin', tidak_hadir: 'Tidak hadir', diwakilkan: 'Diwakilkan', diundang: 'Diundang (belum dikonfirmasi)' },
  outcome: { dibahas: 'Masih dibahas', diterima: 'Diterima', diterima_revisi: 'Diterima dengan revisi', ditolak: 'Ditolak', ditunda: 'Ditunda' },
  position: { setuju: 'Setuju', setuju_bersyarat: 'Setuju bersyarat', tidak_setuju: 'Tidak setuju', abstain: 'Abstain' },
  decisionKind: { keputusan: 'Keputusan', kesimpulan: 'Kesimpulan' },
  actionStatus: { belum: 'Belum dikerjakan', proses: 'Dalam proses', selesai: 'Selesai', batal: 'Dibatalkan' },
  fileKind: { materi: 'Materi presentasi', undangan: 'Undangan / ND', daftar_hadir: 'Daftar hadir', notulen_ttd: 'Notulen bertanda tangan', foto: 'Foto dokumentasi', rekaman: 'Rekaman', transkrip: 'File transkrip', lainnya: 'Lainnya' },
  letterKind: { undangan: 'Undangan', jadwal: 'Perubahan jadwal', permintaan: 'Permintaan', hasil: 'Hasil', tanggapan: 'Tanggapan', aturan: 'Aturan', lain: 'Lainnya' },
  issueStatus: { terbuka: 'Terbuka', menunggu: 'Menunggu jawaban', terjawab: 'Terjawab', gugur: 'Tidak relevan lagi' },
  docKind: { aturan: 'Aturan', bahan: 'Bahan paparan', laporan: 'Laporan / risalah', konsep: 'Konsep', data: 'Data', lainnya: 'Lainnya' },
  eventPrecision: { hari: 'Tanggalnya pasti', bulan: 'Hanya bulan dan tahunnya', tahun: 'Hanya tahunnya' },
  timeline: { rapat: 'Rapat', naskah: 'Naskah', peristiwa: 'Peristiwa', dokumen: 'Dokumen' },
  letterFrom: { masuk: 'Surat masuk atau disposisi', keluar: 'Konsep' },
  letterUrgency: { biasa: 'Biasa', segera: 'Segera', 'sangat segera': 'Sangat segera', penting: 'Penting' },
  table: { meetings: 'Rapat', meeting_participants: 'Peserta', agenda_items: 'Agenda', proposals: 'Usulan', proposal_positions: 'Sikap peserta', decisions: 'Keputusan', action_items: 'Tindak lanjut', transcripts: 'Transkrip', attachments: 'File', amendments: 'Koreksi', meeting_acknowledgments: 'Paraf', meeting_snapshots: 'Versi yang disahkan', topics: 'Topik', profiles: 'Pengguna', meeting_reports: 'Laporan ND', signed_minutes: 'Notulen bertanda tangan', app_settings: 'Pengaturan', topic_letters: 'Naskah', topic_actions: 'Tindak lanjut topik', topic_events: 'Peristiwa', topic_issues: 'Isu', topic_issue_notes: 'Catatan isu', topic_positions: 'Posisi terkini', topic_documents: 'Dokumen topik', topic_document_files: 'File dokumen topik', topic_letter_files: 'File naskah', meeting_schedules: 'Status rapat', units: 'Unit', topic_members: 'Anggota tim', topic_join_requests: 'Permintaan bergabung' },
  action: { INSERT: 'Menambah', UPDATE: 'Mengubah', DELETE: 'Menghapus' },
};
const opts = (map) => Object.entries(map);
const outcomeClass = { diterima: 'ok', diterima_revisi: 'ok', ditolak: 'bad', ditunda: 'warn', dibahas: 'info' };
const positionClass = { setuju: 'ok', setuju_bersyarat: 'info', tidak_setuju: 'bad', abstain: '' };
const issueClass = { terbuka: 'bad', menunggu: 'warn', terjawab: 'ok', gugur: '' };
const isuTerbuka = (i) => ['terbuka', 'menunggu'].includes(i.status);
const actionClass = { belum: 'warn', proses: 'info', selesai: 'ok', batal: '' };
const stateClass = { dijadwalkan: 'info', ditunda: 'warn', dibatalkan: '', berlangsung: 'warn', disahkan: 'ok' };

// =====================================================================
// Helper DOM
// =====================================================================
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  let value;
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'value') value = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (['checked', 'disabled', 'multiple', 'required', 'open', 'selected'].includes(k)) el[k] = !!v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  add(el, kids);
  if (value !== undefined) el.value = value;
  return el;
}
function add(el, kids) {
  for (const k of [kids].flat(Infinity)) {
    if (k == null || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
  return el;
}
/** Ganti isi elemen; null dilewati dan daftar bersarang diratakan (replaceChildren biasa mencetaknya sebagai teks). */
const setKids = (el, ...kids) => { el.replaceChildren(); return add(el, kids); };
const badge = (text, cls = '') => h('span', { class: `badge ${cls}` }, text);
const btn = (label, onclick, cls = '') => h('button', { type: 'button', class: cls, onclick }, label);
const pre = (text, cls = '') => text ? h('div', { class: `pre ${cls}` }, text) : null;
const empty = (text) => h('div', { class: 'empty' }, text);
/** Status satu rapat (hasil statusRapat). Rapat yang sudah berlangsung ditulis "Belum disahkan", karena itu yang perlu dikerjakan. */
const lencanaRapat = (s) => badge(L.meetingState[s], stateClass[s]);
const sebutRapat = (ke) => (ke ? `Rapat ke-${ke}` : 'Rapat yang dibatalkan');

/** Ikon garis 24x24 yang mengikuti warna teks. */
const ICON = {
  home: 'M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5', search: 'M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM16 16l4.5 4.5',
  admin: 'M12 3.5 19 6v5.5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6Z', user: 'M12 4.5a3.75 3.75 0 1 0 0 7.5 3.75 3.75 0 0 0 0-7.5ZM4.5 20c.8-3.5 3.8-5.2 7.5-5.2s6.7 1.7 7.5 5.2',
  upload: 'M12 15.5V4.5M7.5 9 12 4.5 16.5 9M4.5 15v4.5h15V15', download: 'M12 4.5v11M7.5 11l4.5 4.5 4.5-4.5M4.5 15v4.5h15V15',
  letter: 'M3.5 6h17v12.5h-17ZM3.5 7l8.5 6.5L20.5 7', spark: 'M11 4l1.9 5.6L18.5 11.5l-5.6 1.9L11 19l-1.9-5.6L3.5 11.5l5.6-1.9ZM18.5 16v4M16.5 18h4',
  print: 'M7 9V4.5h10V9M7 16.5H4V9h16v7.5h-3M7 13.5h10v6H7Z', check: 'M5.5 12.5 10 17l8.5-9.5',
  down: 'M6.5 9.5 12 15l5.5-5.5', left: 'M14.5 5.5 8 12l6.5 6.5', right: 'M9.5 5.5 16 12l-6.5 6.5',
  calendar: 'M4.5 6h15v13.5h-15ZM4.5 10.5h15M8.5 3.5v4M15.5 3.5v4', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 7.5V12l3 2',
  pin: 'M12 20.5c4-4.2 6-7.3 6-10.2a6 6 0 0 0-12 0c0 2.9 2 6 6 10.2ZM12 8.2a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z', lock: 'M6 11h12v8.5H6ZM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  eye: 'M2.5 12C5 7.5 8.3 5.5 12 5.5s7 2 9.5 6.5c-2.5 4.5-5.8 6.5-9.5 6.5S5 16.5 2.5 12ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  eyeOff: 'M4 4l16 16M9.5 5.8A9 9 0 0 1 12 5.5c3.7 0 7 2 9.5 6.5a16 16 0 0 1-2.7 3.5M6 7.5A16 16 0 0 0 2.5 12c2.5 4.5 5.8 6.5 9.5 6.5a9 9 0 0 0 3.8-.8M9.9 9.9a3 3 0 0 0 4.2 4.2',
  book: 'M12 6.5C10 5 7 4.5 3.5 4.5V18c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2V4.5C17 4.5 14 5 12 6.5ZM12 6.5V20',
  alert: 'M12 4 21 19.5H3ZM12 10v4.5M12 17v.2', ban: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM6.4 6.4l11.2 11.2',
  data: 'M5 6.5c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3ZM5 6.5v11c0 1.7 3.1 3 7 3s7-1.3 7-3v-11M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3',
  users: 'M9 5a3.2 3.2 0 1 0 0 6.4A3.2 3.2 0 0 0 9 5ZM3 19c.5-3.2 2.8-4.7 6-4.7s5.5 1.5 6 4.7M15.5 5.3a3.2 3.2 0 0 1 0 5.9M17.5 14.7c2 .6 3.2 2 3.5 4.3',
  globe: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM4 12h16M12 4c2.5 2.3 3.5 5 3.5 8s-1 5.7-3.5 8c-2.5-2.3-3.5-5-3.5-8s1-5.7 3.5-8Z',
  archive: 'M3.5 5h17v4h-17ZM5 9v10.5h14V9M10 13h4', chat: 'M4 5h16v11.5h-8.5L7 20v-3.5H4Z', logout: 'M10 4.5H5v15h5M9.5 12H20M16 8l4 4-4 4',
  play: 'M8 5.5v13L18.5 12Z', pause: 'M8.5 6v12M15.5 6v12', paste: 'M8.5 5.5H5.5v14h13v-14h-3M8.5 4h7v3.5h-7ZM9 12h6M9 15.5h4', filter: 'M4 5.5h16l-6.2 7.3v5.7l-3.6-1.8v-3.9Z',
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'icon'); svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICON[name]); svg.append(p);
  return svg;
}
/** Menu untuk tindakan yang jarang dipakai. Isinya tombol atau tautan; null dilewati. */
function menu(label, ...items) {
  const list = items.filter(Boolean); if (!list.length) return null;
  const box = h('details', { class: 'menu no-print' }, h('summary', { class: 'btn' }, label, icon('down')), h('div', { class: 'menu-list' }, list));
  box.addEventListener('click', (e) => { if (e.target.closest('.menu-list')) box.open = false; });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && box.open) { box.open = false; box.firstChild.focus(); } });
  return box;
}
document.addEventListener('click', (e) => document.querySelectorAll('details.menu[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; }));
/** Di layar HP setiap baris tabel ditumpuk menjadi kartu (lihat .stack di style.css); judul kolomnya diambil dari sini. */
function labelTables(root) {
  root.querySelectorAll('main table').forEach((tb) => {
    if (tb.tHead && !tb.closest('.nd-doc')) labelTable(tb);
  });
}
function labelTable(tb) {
  const names = [...tb.tHead.rows[0].cells].map((c) => c.textContent);
  tb.classList.add('stack');
  for (const row of tb.tBodies[0]?.rows || []) [...row.cells].forEach((c, i) => c.setAttribute('data-label', names[i] || ''));
}

function fmtDate(d, long = true) {
  if (!d) return '-';
  const dt = new Date(String(d).length <= 10 ? d + 'T00:00:00' : d);
  return dt.toLocaleDateString('id-ID', long ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' });
}
function fmtDT(d) {
  if (!d) return '-';
  return new Date(d).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
/** Tanggal hari ini menurut jam perangkat, bukan UTC (berbeda sebelum pukul 07.00 WIB) */
const todayISO = () => new Date().toLocaleDateString('sv-SE');
const fmtTime = (t) => (t ? String(t).slice(0, 5) : '');
function fmtSize(b) {
  if (b == null) return '-';
  const u = ['B', 'KB', 'MB', 'GB']; let i = 0; let n = b;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(i ? 1 : 0)} ${u[i]}`;
}
const personName = (id) => (id && state.people.get(id)) || (id ? 'Pengguna ' + String(id).slice(0, 6) : '-');
const short = (s, n = 140) => (!s ? '' : s.length > n ? s.slice(0, n) + '…' : s);

function toast(msg, type = '') {
  const t = h('div', { class: `toast ${type}` }, msg);
  document.getElementById('toast-root').append(t);
  setTimeout(() => t.remove(), type === 'error' ? 7000 : 3500);
}
function errMsg(e) {
  const m = e?.message || String(e);
  if (/row-level security/i.test(m)) return 'Anda tidak memiliki izin untuk tindakan ini.';
  if (/JWT expired/i.test(m)) return 'Sesi berakhir, silakan masuk kembali.';
  if (/Invalid login credentials/i.test(m)) return 'Email atau password salah.';
  if (/Email not confirmed/i.test(m)) return 'Email belum dikonfirmasi. Cek kotak masuk Anda.';
  if (/idx_join_menunggu/.test(m)) return 'Permintaan Anda sudah terkirim dan sedang menunggu jawaban tim.';
  if (/violates foreign key/i.test(m)) return 'Data masih dipakai oleh data lain (mis. peserta sudah tercatat sebagai pengusul/pemutus).';
  return m;
}
const showError = (e) => { console.error(e); toast(errMsg(e), 'error'); };
async function run(p) { const { data, error } = await p; if (error) throw error; return data; }
/** null bila tabel, kolom, atau relasinya belum ada (schema.sql terbaru belum dijalankan di Supabase) */
async function runOptional(p) {
  const { data, error } = await p;
  if (error && ['PGRST205', 'PGRST200', 'PGRST202', '42P01', '42703'].includes(error.code)) return null;
  if (error) throw error;
  return data;
}

async function sha256Hex(input) {
  const data = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const d = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function download(filename, text, type = 'application/json') {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: filename });
  document.body.append(a); a.click(); a.remove();
}
function highlight(text, q) {
  if (!q || !text) return text;
  const out = []; const lower = text.toLowerCase(); const ql = q.toLowerCase(); let i = 0; let j;
  while ((j = lower.indexOf(ql, i)) !== -1) { out.push(text.slice(i, j), h('mark', null, text.slice(j, j + q.length))); i = j + q.length; }
  out.push(text.slice(i));
  return out;
}
/** Seperti highlight, tetapi setiap kata ditandai sendiri-sendiri. */
const tandai = (teks, q) => penggal(teks, q).map((x) => (x.kena ? h('mark', null, x.teks) : x.teks));
function snippet(text, q, radius = 110) {
  if (!text) return '';
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return short(text, radius * 2);
  const s = Math.max(0, i - radius);
  return (s > 0 ? '…' : '') + text.slice(s, i + q.length + radius) + (i + q.length + radius < text.length ? '…' : '');
}

// =====================================================================
// Modal & form
// =====================================================================
function closeModals() { document.getElementById('modal-root').innerHTML = ''; }

/** Layar sentuh: isian tidak difokuskan otomatis bila papan ketiknya akan menutupi yang perlu dibaca dulu. */
const layarSentuh = () => matchMedia('(pointer: coarse)').matches;
function modalShell({ title, body, footer, wide, asForm, onsubmit, onclose, fokus }) {
  const backdrop = h('div', { class: 'modal-backdrop' });
  const tutup = () => { backdrop.remove(); onclose?.(); };
  const modal = h(asForm ? 'form' : 'div', { class: 'modal' + (wide ? ' wide' : ''), onsubmit },
    h('div', { class: 'modal-head' }, h('h3', null, title), h('button', { type: 'button', class: 'btn-sm', onclick: tutup, 'aria-label': 'Tutup' }, '✕')),
    h('div', { class: 'modal-body' }, body),
    footer ? h('div', { class: 'modal-foot' }, footer) : null);
  backdrop.append(modal);
  backdrop.addEventListener('keydown', (e) => { if (e.key === 'Escape') tutup(); });
  document.getElementById('modal-root').append(backdrop);
  setTimeout(() => modal.querySelector(fokus || 'input:not([type=hidden]):not([type=file]),textarea,select')?.focus(), 30);
  return { backdrop, modal, close: () => backdrop.remove() };
}

/** Isian password dengan tombol mata untuk memeriksa ketikan. */
function sandi(input) {
  const b = h('button', { type: 'button', 'aria-label': 'Tampilkan password', 'aria-pressed': 'false', onclick: () => {
    const tampak = input.type === 'password'; input.type = tampak ? 'text' : 'password';
    b.setAttribute('aria-pressed', String(tampak)); b.setAttribute('aria-label', tampak ? 'Sembunyikan password' : 'Tampilkan password'); setKids(b, icon(tampak ? 'eyeOff' : 'eye'));
  } }, icon('eye'));
  return h('div', { class: 'sandi' }, input, b);
}

function fieldEl(f, val, inputs) {
  const id = `f_${String(f.name).replace(/\W+/g, '_')}_${Math.random().toString(36).slice(2, 7)}`;
  let input;
  if (f.type === 'textarea') input = h('textarea', { id, rows: f.rows || 4, placeholder: f.placeholder, value: val ?? '' });
  else if (f.type === 'select') input = h('select', { id, value: val ?? f.default ?? '' }, (f.options || []).map(([v, l]) => h('option', { value: v }, l)));
  else if (['sumber', 'orang', 'pic'].includes(f.type)) input = h('input', { type: 'hidden', value: val ?? '' });
  else if (f.type === 'file') input = h('input', { id, type: 'file', accept: f.accept, multiple: f.multiple });
  else if (f.type === 'checkbox') input = h('input', { id, type: 'checkbox', checked: !!val, style: 'width:auto;margin-top:3px' });
  else input = h('input', { id, type: f.type || 'text', value: val ?? '', placeholder: f.placeholder, autocomplete: f.autocomplete, list: f.list });
  if (f.required) input.required = true;
  inputs[f.name] = input;
  const kotak = f.type === 'password' ? sandi(input) : f.type === 'sumber' ? pilihSumber(f, input, id, inputs) : f.type === 'orang' ? pilihOrang(f, input, id) : f.type === 'pic' ? pilihPic(f, input, id) : input;
  if (f.onchange) input.addEventListener('change', (e) => f.onchange(e, inputs));
  const full = f.full || f.type === 'textarea' || f.type === 'checkbox';
  return h('div', { class: 'field' + (full ? ' full' : '') },
    f.type === 'checkbox'
      ? h('label', { for: id, style: 'display:flex;gap:8px;align-items:flex-start;font-weight:500' }, input, h('span', null, f.label))
      : [h('label', { for: id }, f.label, f.required ? h('span', { class: 'wajib' }, ' *') : null), kotak],
    f.hint ? h('div', { class: 'hint' }, f.hint) : null);
}

/** Form dalam modal. onSubmit(values) dijalankan; bila gagal modal tetap terbuka. lagi: beri tombol untuk mengisi beberapa catatan berturut-turut. */
function formModal({ title, fields, values = {}, submitLabel = 'Simpan', batalLabel = 'Batal', wide, intro, catatan, onSubmit, extra, lagi }) {
  return new Promise((resolve) => {
    const inputs = {};
    let jumlah = 0; let menyimpan = false; let ulang = false;
    // Bila ditutup saat masih menyimpan, hasilnya ditunggu dulu supaya daftar di belakangnya ikut dimuat ulang
    const selesai = () => { if (!menyimpan) resolve(jumlah ? true : null); };
    const batalBtn = h('button', { type: 'button', onclick: () => { shell.close(); selesai(); } }, batalLabel);
    const lagiBtn = lagi ? h('button', { type: 'button', onclick: () => { if (shell.modal.reportValidity()) { ulang = true; shell.modal.requestSubmit(); } } }, 'Simpan dan tambah lagi') : null;
    const submitBtn = h('button', { type: 'submit', class: 'btn-primary' }, submitLabel);
    const body = h('div', null,
      intro ? h('div', { class: 'notice info' }, intro) : null,
      catatan ? h('div', { class: 'notice' }, catatan) : null,
      h('div', { class: 'form-grid' }, fields.map((f) => fieldEl(f, values[f.name], inputs))),
      extra ? extra(inputs) : null);
    const shell = modalShell({
      title, body, wide, asForm: true,
      footer: [batalBtn, lagiBtn, submitBtn], onclose: selesai,
      onsubmit: async (e) => {
        e.preventDefault();
        if (menyimpan) return;
        const lanjut = ulang; ulang = false;
        const out = {};
        for (const f of fields) {
          const el = inputs[f.name];
          if (f.type === 'file') out[f.name] = el.files;
          else if (f.type === 'checkbox') out[f.name] = el.checked;
          else { const v = el.value.trim(); out[f.name] = v === '' ? null : v; }
          if (f.required && f.type === 'checkbox' && !out[f.name]) return toast(`"${f.label}" wajib dicentang`, 'error');
        }
        const sibuk = (ya) => { menyimpan = ya; submitBtn.disabled = ya; submitBtn.textContent = ya ? 'Menyimpan…' : submitLabel; if (lagiBtn) lagiBtn.disabled = ya; };
        sibuk(true);
        try {
          const r = onSubmit ? await onSubmit(out, inputs) : out;
          if (!lanjut || !shell.backdrop.isConnected) { shell.close(); resolve(r ?? out); return; }
          jumlah++; sibuk(false); batalBtn.textContent = 'Selesai'; toast(`${jumlah} tersimpan. Isi berikutnya, atau tekan Selesai.`, 'ok');
          for (const f of fields) if (f.type === 'checkbox') inputs[f.name].checked = !!values[f.name]; else inputs[f.name].value = values[f.name] ?? f.default ?? '';
          for (const f of fields) f.onchange?.({ target: inputs[f.name] }, inputs);
          shell.backdrop.scrollTop = 0; inputs[fields[0].name].focus();
        } catch (err) { showError(err); sibuk(false); if (!shell.backdrop.isConnected) selesai(); }
      },
    });
  });
}

function confirmDialog(message, { okLabel = 'Ya, lanjutkan', danger = false, title = 'Konfirmasi' } = {}) {
  return new Promise((resolve) => {
    const shell = modalShell({
      title, body: pre(message),
      footer: [btn('Batal', () => { shell.close(); resolve(false); }),
        btn(okLabel, () => { shell.close(); resolve(true); }, danger ? 'btn-danger' : 'btn-primary')],
    });
  });
}

// Tabs; semua panel dirender (yang tidak aktif disembunyikan) agar ikut tercetak.
function tabs(key, defs) {
  const active = defs.some((d) => d.id === ui.tabs[key]) ? ui.tabs[key] : defs[0].id;
  const bar = h('div', { class: 'tabs no-print' });
  const panels = h('div');
  for (const d of defs) {
    const b = h('button', { type: 'button', class: d.id === active ? 'active' : '', 'data-id': d.id, 'aria-current': d.id === active ? 'true' : null }, h('span', null, d.label), d.count != null ? h('span', { class: 'count' }, String(d.count)) : null);
    b.addEventListener('click', () => {
      ui.tabs[key] = d.id;
      bar.querySelectorAll('button').forEach((x) => { x.classList.toggle('active', x === b); if (x === b) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); });
      panels.querySelectorAll(':scope > .tab-panel').forEach((p) => p.classList.toggle('hidden', p.dataset.id !== d.id));
    });
    bar.append(b);
    panels.append(h('section', { class: 'tab-panel' + (d.id === active ? '' : ' hidden'), 'data-id': d.id },
      h('h2', { class: 'print-only' }, d.label), d.render()));
  }
  return h('div', { class: 'sections' }, bar, panels);
}

// =====================================================================
// Auth
// =====================================================================
const role = () => state.profile?.role || 'pending';
const isViewer = () => ['viewer', 'editor', 'pimpinan', 'admin'].includes(role());
const isEditor = () => ['editor', 'pimpinan', 'admin'].includes(role());
const isAdmin = () => role() === 'admin';
/** Mengisi topik hanya untuk anggota timnya. Pada skema lama (state.tim null) semua editor boleh. Yang menegakkannya RLS. */
const bisaIsi = (topicId) => isEditor() && (!state.tim || state.tim.has(topicId));
async function loadTim() {
  const rows = await runOptional(sb.from('topic_members').select('topic_id').eq('user_id', state.session.user.id));
  state.tim = rows && new Set(rows.map((r) => r.topic_id));
}
/** Topik yang boleh saya isi, untuk pilihan di formulir. */
async function topikIsian(kolom = 'id,title', urut = 'created_at') {
  const [topics] = await Promise.all([run(sb.from('topics').select(kolom).order(urut, { ascending: false })), loadTim()]);
  return topics.filter((t) => bisaIsi(t.id));
}
const TANPA_TOPIK = 'Belum ada topik yang bisa Anda isi. Buat topik baru, atau minta bergabung ke topik yang ada.';
/** Keterangan sebelum menyimpan. Pada skema lama isinya memang masih terbuka bagi semua pengguna. */
const yangMelihat = () => (state.tim ? 'terlihat oleh tim topik itu, pimpinan unitnya, serta admin' : 'terlihat oleh semua pengguna yang disetujui');
/** Versi ketentuan yang disetujui dicatat di akun login (user_metadata). Ini catatan persetujuan, bukan pembatas akses; akses tetap dijaga RLS. */
const sudahSetuju = () => (state.session?.user?.user_metadata?.ketentuan || '') >= VERSI_KETENTUAN;
const catatanSetuju = () => ({ ketentuan: VERSI_KETENTUAN, ketentuan_pada: new Date().toISOString() });

async function loadProfile() {
  state.profile = null;
  if (!state.session) return;
  if (!sudahSetuju()) { // sesi di perangkat ini bisa tertinggal bila persetujuannya diberikan di perangkat lain
    const { data } = await sb.auth.getUser();
    if (data?.user && state.session) state.session.user = data.user;
  }
  state.profile = await run(sb.from('profiles').select('*').eq('id', state.session.user.id).maybeSingle());
  if (isViewer()) await Promise.all([loadPeople(), loadSettings(), loadTim()]);
}
async function loadSettings() {
  state.settings = (await run(sb.from('app_settings').select('*').eq('id', 1).maybeSingle())) || {};
}
const aiEnabled = () => ['claude', 'gemini'].includes(state.settings?.ai_provider);
async function loadPeople() {
  const rows = await run(sb.from('profiles').select('id, full_name, email, role, jabatan, unit'));
  state.orang = rows.map((r) => ({ ...r, nama: r.full_name || r.email })).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  state.people = new Map(rows.map((r) => [r.id, r.full_name || r.email]));
}

function viewSetup() {
  return h('div', { class: 'center-screen' }, h('div', { class: 'card', style: 'max-width:640px' },
    h('h2', null, 'Konfigurasi belum diisi'),
    h('p', null, 'Aplikasi belum terhubung ke Supabase. Ikuti langkah di README.md:'),
    h('ol', null,
      h('li', null, 'Buat project gratis di supabase.com.'),
      h('li', null, 'Jalankan file supabase/schema.sql di SQL Editor.'),
      h('li', null, 'Isi SUPABASE_URL dan SUPABASE_ANON_KEY di js/config.js.'),
      h('li', null, 'Commit & push ke GitHub, aktifkan GitHub Pages.'))));
}

/** Browser hanya memberi izin memasang lewat peristiwa ini, dan tiap izin hanya bisa dipakai sekali. */
let installPrompt = null;
const showInstall = (on) => document.querySelectorAll('.install').forEach((el) => el.classList.toggle('hidden', !on));
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; showInstall(true); });
window.addEventListener('appinstalled', () => { installPrompt = null; showInstall(false); });
/** Tombol pasang. Di HP selalu tampak karena ada browser yang tidak menawarkan pemasangan; di komputer hanya bila browser menawarkannya. */
function installButton() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return null;
  const android = /Android/.test(navigator.userAgent);
  const ios = !android && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)); // iPad mengaku sebagai Mac
  const phone = android || ios;
  return h('div', { class: 'install' + (phone || installPrompt ? '' : ' hidden') }, btn([icon('download'), 'Pasang aplikasi'], async () => {
    if (installPrompt) {
      const ask = installPrompt; installPrompt = null;
      await ask.prompt();
      if (!phone) showInstall(false);
      return;
    }
    const steps = ios
      ? ['Ketuk tombol Bagikan (kotak dengan panah ke atas). Bila tidak terlihat, ketuk titik tiga dulu.', 'Gulir, lalu pilih “Tambah ke Layar Utama”.', 'Ketuk “Tambah”.']
      : ['Ketuk menu browser (titik tiga di Chrome).', 'Pilih “Tambahkan ke layar utama” atau “Instal aplikasi”.', 'Ikuti petunjuk di layar.'];
    const shell = modalShell({ title: `Pasang ${APP_NAME} di HP`,
      body: [h('ol', { class: 'install-steps' }, steps.map((s) => h('li', null, s))),
        h('p', { class: 'muted small' }, `Bila sudah terpasang, buka lewat ikon ${APP_NAME} di layar HP.`)],
      footer: btn('Mengerti', () => shell.close(), 'btn-primary') });
  }));
}

/** Dibuka di tab baru supaya isian yang sedang diketik tidak hilang. */
const termsLink = (teks, ke = '') => h('a', { href: `#/ketentuan${ke ? `?ke=${ke}` : ''}`, target: '_blank', rel: 'noopener' }, teks);
/** Ketentuan, penafian, dan privasi. Bisa dibaca tanpa masuk. Di HP bagiannya terlipat, jadi daftarnya sekaligus daftar isi. */
function viewTerms(params) {
  const [ringkas, ...bagian] = susunKetentuan({ wilayah: WILAYAH_DATA, kontak: KONTAK_PRIVASI });
  const lebar = matchMedia('(min-width: 1000px)').matches;
  const ke = (id, halus = true) => {
    const el = document.getElementById(`kt-${id}`); if (!el) return;
    if (el.tagName === 'DETAILS') el.open = true;
    el.scrollIntoView({ block: 'start', behavior: halus && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
  };
  if (params.get('ke')) setTimeout(() => ke(params.get('ke'), false), 50);
  const isi = (x) => {
    if (typeof x === 'string') return h('p', null, x);
    if (Array.isArray(x)) return h('ul', null, x.map((t) => h('li', null, t)));
    const [judul, ...baris] = x.tabel;
    return h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, judul.map((t) => h('th', null, t)))), h('tbody', null, baris.map((r) => h('tr', null, r.map((t) => h('td', null, t)))))));
  };
  const lipatan = bagian.map((b) => h('details', { class: 'kt-bagian', id: `kt-${b.id}`, open: lebar },
    h('summary', null, icon(b.ikon), h('div', null, h('h2', null, b.judul), h('small', null, b.sari)), icon('down')),
    h('div', { class: 'kt-isi' }, b.isi.map(isi))));
  const semua = btn('', () => { const buka = !lipatan.every((d) => d.open); lipatan.forEach((d) => { d.open = buka; }); }, 'btn-sm');
  const namai = () => { semua.textContent = lipatan.every((d) => d.open) ? 'Tutup semua' : 'Buka semua'; };
  namai(); lipatan.forEach((d) => d.addEventListener('toggle', namai));
  const tautan = new Map(bagian.map((b) => [`kt-${b.id}`, h('a', { href: `#/ketentuan?ke=${b.id}`, onclick: (e) => { e.preventDefault(); ke(b.id); } }, b.judul)]));
  // Menandai bagian yang sedang dibaca di daftar isi (layar lebar)
  const pengamat = new IntersectionObserver((lihat) => {
    const kini = lihat.find((x) => x.isIntersecting); if (!kini) return;
    tautan.forEach((a, id) => { if (id === kini.target.id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  }, { rootMargin: '-100px 0px -75% 0px' });
  lipatan.forEach((d) => pengamat.observe(d));
  return h('div', { class: 'ketentuan' },
    h('h1', null, 'Ketentuan dan privasi'),
    h('p', { class: 'muted' }, `Berlaku sejak ${new Date(`${VERSI_KETENTUAN}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`),
    h('section', { class: 'kt-ringkas', id: 'kt-ringkas' }, h('h2', null, ringkas.judul),
      h('ul', null, ringkas.isi[0].map((t, i) => h('li', null, icon(ringkas.ikon[i] || 'check'), h('span', null, t))))),
    h('div', { class: 'kt-tata' },
      h('nav', { class: 'daftar-isi no-print', 'aria-label': 'Daftar isi' }, [...tautan.values()]),
      h('div', null, h('div', { class: 'kt-kepala no-print' }, h('h2', null, 'Selengkapnya'), semua), h('div', { class: 'card list' }, lipatan))));
}
window.addEventListener('beforeprint', () => document.querySelectorAll('.kt-bagian').forEach((d) => { d.open = true; }));

/** Meja rapat yang bisa diputar: diseret mengikuti jari, dilepas terus berputar lalu melambat, diketuk berputar sendiri. Saat diam tidak ada proses yang berjalan. */
function mejaPutar() {
  const el = h('img', { class: 'masuk-gambar', src: 'assets/meja-rapat.svg', alt: '', draggable: 'false' });
  const tenang = matchMedia('(prefers-reduced-motion: reduce)');
  let sudut = 0, laju = 0, akhir = null, jarak = 0, gerak = 0; // laju dalam derajat per milidetik
  const putar = (d) => { sudut = (sudut + d) % 360; el.style.rotate = `${sudut}deg`; };
  const arah = (e) => { const r = el.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; };
  const luncur = () => {
    let lalu = performance.now(); cancelAnimationFrame(gerak);
    const langkah = (kini) => {
      const dt = Math.min(kini - lalu, 50); lalu = kini;
      putar(laju * dt); laju *= Math.exp(-dt / 900);
      if (Math.abs(laju) > .004 && el.isConnected) gerak = requestAnimationFrame(langkah);
    };
    gerak = requestAnimationFrame(langkah);
  };
  el.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    cancelAnimationFrame(gerak); el.setPointerCapture(e.pointerId); el.classList.add('dipegang');
    akhir = { a: arah(e), t: e.timeStamp }; laju = 0; jarak = 0;
  });
  el.addEventListener('pointermove', (e) => {
    if (!akhir) return;
    const a = arah(e), d = ((a - akhir.a + 540) % 360) - 180, dt = e.timeStamp - akhir.t; // selisih terpendek, supaya tidak melompat di 180 derajat
    putar(d); jarak += Math.abs(d);
    if (dt > 0) laju = laju * .6 + (d / dt) * .4;
    akhir = { a, t: e.timeStamp };
  });
  const lepas = (e) => {
    if (!akhir) return;
    const diam = e.timeStamp - akhir.t > 80; akhir = null; el.classList.remove('dipegang');
    if (tenang.matches) return;
    if (e.type === 'pointerup' && jarak < 2) laju = .55; else if (diam) laju = 0;
    laju = Math.max(-1.5, Math.min(1.5, laju)); luncur();
  };
  el.addEventListener('pointerup', lepas); el.addEventListener('pointercancel', lepas);
  return el;
}

/** Kerangka halaman sebelum masuk: sisi navy bergambar meja rapat, dan isian di sebelahnya (di HP: di bawahnya). */
const kerangkaMasuk = (...isi) => h('div', { class: 'masuk' },
  h('header', { class: 'masuk-muka' }, mejaPutar(),
    h('div', { class: 'brand' }, h('img', { src: 'assets/logo.png', alt: '' }), h('div', null, APP_NAME, h('small', null, 'Notulen, Agenda, Laporan, dan Arsip Rapat'))),
    h('p', { class: 'slogan' }, 'Runut per topik, sampai jadi keputusan.'),
    h('p', { class: 'slogan-isi' }, 'Ganti PIC di tengah jalan? Riwayat, arah, dan sisa pekerjaannya langsung terbaca.'),
    h('ol', { class: 'alur', 'aria-label': 'Contoh alur satu topik' }, ['Surat', 'Agenda', 'Rapat', 'Keputusan'].map((x, i) => h('li', null, h('i', null, i === 3 ? icon('check') : null), x)))),
  h('main', { class: 'masuk-isi' }, isi,
    h('p', { class: 'credit' }, h('span', null, 'Dikembangkan oleh ', h('b', null, 'Oki Matra Prakasa')), h('a', { href: '#/ketentuan' }, 'Ketentuan dan privasi'))));

const emailDiizinkan = (email) => !DOMAIN_EMAIL || String(email || '').trim().toLowerCase().endsWith(`@${DOMAIN_EMAIL}`);
const isianSetuju = () => ({ name: 'setuju', type: 'checkbox', required: true,
  label: ['Saya sudah membaca dan menyetujui ', termsLink('Ketentuan dan privasi'), ', termasuk ', termsLink('penafiannya', 'penafian')] });

/** Diminta sekali kepada akun yang belum menyetujui ketentuan versi ini: akun lama, atau semua akun setelah VERSI_KETENTUAN diubah. */
function viewConsent() {
  const [ringkas] = susunKetentuan(), inputs = {};
  const pernah = !!state.session.user.user_metadata?.ketentuan;
  const submit = h('button', { type: 'submit', class: 'btn-primary' }, 'Setuju dan lanjutkan');
  const pesan = h('div', { role: 'alert' });
  return kerangkaMasuk(h('div', { class: 'masuk-wadah' }, h('form', {
    onsubmit: async (e) => {
      e.preventDefault();
      setKids(pesan); submit.disabled = true;
      // Setelah tersimpan, onAuthStateChange (USER_UPDATED) memuat halaman yang tadi dituju
      try { await run(sb.auth.updateUser({ data: catatanSetuju() })); } catch (err) { console.error(err); setKids(pesan, h('div', { class: 'notice bad' }, errMsg(err))); submit.disabled = false; }
    },
  },
  h('h1', null, pernah ? 'Ketentuan diperbarui' : 'Sebelum melanjutkan'),
  h('p', { class: 'muted' }, `${pernah ? 'Ada perubahan pada ketentuan NALAR.' : 'NALAR mencatat data pribadi dan isi rapat.'} Baca dulu, lalu beri centang bila setuju. Cukup sekali, kecuali ketentuannya berubah.`),
  h('ul', { class: 'poin' }, ringkas.isi[0].map((t, i) => h('li', null, icon(ringkas.ikon[i] || 'check'), h('span', null, t)))),
  fieldEl(isianSetuju(), false, inputs), pesan, submit,
  h('div', { class: 'masuk-pilihan' }, h('button', { type: 'button', class: 'tautan', onclick: () => sb.auth.signOut() }, 'Tidak setuju, keluar')))));
}

function viewLogin() {
  let mode = 'login', email = '';
  const wadah = h('div', { class: 'masuk-wadah' });
  const pindah = (ke, kabar = '') => { mode = ke; draw(kabar); };
  const tautan = (teks, ke) => h('button', { type: 'button', class: 'tautan', onclick: () => pindah(ke) }, teks);
  const draw = (kabar = '') => {
    const inputs = {};
    const isianEmail = { name: 'email', label: 'Email', type: 'email', required: true, autocomplete: 'email', full: true };
    const { judul, sub, tombol, proses, fields } = {
      login: { judul: 'Masuk', tombol: 'Masuk', proses: 'Memeriksa…',
        fields: [isianEmail, { name: 'password', label: 'Password', type: 'password', required: true, autocomplete: 'current-password', full: true }] },
      signup: { judul: 'Daftar akun baru', sub: 'Akun bisa dipakai setelah disetujui admin.', tombol: 'Daftar', proses: 'Mendaftarkan…',
        fields: [{ name: 'full_name', label: 'Nama lengkap', required: true, autocomplete: 'name', full: true }, { ...isianEmail, hint: DOMAIN_EMAIL && `Hanya email @${DOMAIN_EMAIL}` },
          { name: 'password', label: 'Password', type: 'password', required: true, autocomplete: 'new-password', full: true, hint: 'Minimal 8 karakter' },
          isianSetuju()] },
      reset: { judul: 'Lupa password', sub: 'Tulis email akun Anda. Tautan untuk membuat password baru akan dikirim ke sana.', tombol: 'Kirim tautan', proses: 'Mengirim…', fields: [isianEmail] },
    }[mode];
    const submit = h('button', { type: 'submit', class: 'btn-primary' }, tombol);
    // Kesalahan ditulis di dekat isian dan tetap tampak, supaya tidak terlewat seperti pesan singkat di pojok layar
    const pesan = h('div', { role: 'alert' });
    const salah = (teks) => setKids(pesan, h('div', { class: 'notice bad' }, teks));
    const form = h('form', {
      onsubmit: async (e) => {
        e.preventDefault();
        const v = Object.fromEntries(Object.entries(inputs).map(([k, el]) => [k, el.value.trim()]));
        setKids(pesan); submit.disabled = true; submit.textContent = proses;
        try {
          if (mode === 'login') {
            await run(sb.auth.signInWithPassword({ email: v.email, password: inputs.password.value }));
          } else if (mode === 'signup') {
            if (!emailDiizinkan(v.email)) throw new Error(`Pendaftaran hanya untuk email @${DOMAIN_EMAIL}.`);
            if (inputs.password.value.length < 8) throw new Error('Password minimal 8 karakter');
            const r = await run(sb.auth.signUp({ email: v.email, password: inputs.password.value,
              options: { data: { full_name: v.full_name, ...catatanSetuju() }, emailRedirectTo: location.origin + location.pathname } }));
            if (!r.session) pindah('login', 'Pendaftaran berhasil. Cek email untuk konfirmasi, lalu tunggu persetujuan admin.');
          } else {
            await run(sb.auth.resetPasswordForEmail(v.email, { redirectTo: location.origin + location.pathname }));
            pindah('login', 'Tautan reset password telah dikirim ke email Anda.');
          }
        } catch (err) { console.error(err); salah(errMsg(err)); } finally { submit.disabled = false; submit.textContent = tombol; }
      },
    },
    h('h1', null, judul), sub ? h('p', { class: 'muted' }, sub) : null,
    kabar ? h('div', { class: 'notice ok', role: 'status' }, kabar) : null,
    fields.map((f) => fieldEl(f, f.name === 'email' ? email : '', inputs)),
    pesan, submit,
    mode === 'login' ? h('div', { class: 'masuk-pilihan' }, tautan('Daftar akun baru', 'signup'), tautan('Lupa password?', 'reset'))
      : h('div', { class: 'masuk-pilihan' }, tautan([icon('left'), 'Kembali masuk'], 'login')));
    inputs.email.addEventListener('input', () => { email = inputs.email.value; });
    setKids(wadah, form, mode === 'login' ? installButton() : null);
    // Di HP papan ketik menutupi separuh layar, jadi kursor hanya ditaruh otomatis di komputer
    if (matchMedia('(pointer: fine)').matches) setTimeout(() => Object.values(inputs).find((el) => !el.value)?.focus(), 30);
  };
  draw();
  return kerangkaMasuk(wadah);
}

function viewPending() {
  return kerangkaMasuk(h('div', { class: 'masuk-wadah' },
    h('h1', null, 'Akun menunggu persetujuan'),
    h('p', null, `Halo ${state.profile?.full_name || state.session.user.email}. Akun Anda sudah terdaftar, tetapi admin belum memberikan akses.`),
    h('p', { class: 'muted' }, 'Hubungi admin aplikasi untuk mengaktifkan akun Anda sebagai Pembaca atau Editor.'),
    h('div', { class: 'btn-row' },
      btn('Cek ulang', async () => { await loadProfile(); route(); }, 'btn-primary'),
      btn('Keluar', () => sb.auth.signOut()))));
}

function askNewPassword() {
  formModal({
    title: 'Atur password baru',
    fields: [{ name: 'password', label: 'Password baru (min. 8 karakter)', type: 'password', required: true, full: true }],
    onSubmit: async (v) => {
      if ((v.password || '').length < 8) throw new Error('Password minimal 8 karakter');
      await run(sb.auth.updateUser({ password: v.password }));
      toast('Password berhasil diubah', 'ok');
    },
  });
}

// =====================================================================
// Layout & router
// =====================================================================
function layout(content, active) {
  const link = (href, label, key, ic) => h('a', { href, class: active === key ? 'active' : '', 'aria-current': active === key ? 'page' : null }, icon(ic), label);
  return h('div', null,
    h('header', { class: 'topbar' }, h('div', { class: 'topbar-inner' },
      h('a', { class: 'brand', href: '#/' }, h('img', { class: 'brand-logo', src: 'assets/logo-mark.png', alt: '' }), h('span', null, APP_NAME, h('small', null, 'Arsip rapat'))),
      h('nav', { class: 'nav', 'aria-label': 'Menu utama' },
        link('#/', 'Beranda', 'home', 'home'),
        link('#/search', 'Cari', 'search', 'search'),
        isAdmin() ? link('#/admin', 'Admin', 'admin', 'admin') : null,
        link('#/profile', 'Profil', 'profile', 'user')),
      h('div', { class: 'spacer' }),
      h('div', { class: 'user-chip' },
        h('span', { class: 'user-name' }, state.profile?.full_name || state.session.user.email, h('small', null, L.role[role()])),
        btn('Keluar', () => sb.auth.signOut(), 'btn-sm')))), // di HP pindah ke halaman Profil
    h('main', null, content),
    active === 'terms' ? null : h('footer', { class: 'kaki no-print' }, h('a', { href: '#/ketentuan' }, 'Ketentuan dan privasi')));
}

const routes = [
  [/^\/?$/, viewDashboard, 'home'],
  [/^\/topic\/([\w-]+)$/, viewTopic, 'home'],
  [/^\/meeting\/([\w-]+)$/, viewMeeting, 'home'],
  [/^\/meeting\/([\w-]+)\/print$/, viewPrint, 'print'],
  [/^\/search$/, viewSearch, 'search'],
  [/^\/admin$/, viewAdmin, 'admin'],
  [/^\/profile$/, viewProfile, 'profile'],
  [/^\/ketentuan$/, viewTerms, 'terms'],
];
let routeSeq = 0;
async function route({ keepScroll = false } = {}) {
  const seq = ++routeSeq;
  const y = window.scrollY;
  closeModals();
  if (!CONFIGURED) { $app.replaceChildren(viewSetup()); return; }
  if (/^#\/ketentuan(\?|$)/.test(location.hash) && !(state.session && isViewer() && sudahSetuju())) {
    $app.replaceChildren(h('header', { class: 'topbar umum' }, h('div', { class: 'topbar-inner' },
      h('a', { class: 'brand', href: '#/' }, h('img', { class: 'brand-logo', src: 'assets/logo-mark.png', alt: '' }), h('span', null, APP_NAME, h('small', null, 'Arsip rapat'))),
      h('div', { class: 'spacer' }), h('a', { class: 'btn btn-sm', href: '#/' }, state.session ? 'Kembali' : 'Halaman masuk'))),
    h('main', null, viewTerms(new URLSearchParams(location.hash.split('?')[1] || ''))));
    labelTables($app); window.scrollTo(0, 0); return;
  }
  if (!state.session) { $app.replaceChildren(viewLogin()); return; }
  if (!sudahSetuju()) { $app.replaceChildren(viewConsent()); window.scrollTo(0, 0); return; }
  if (!isViewer()) { $app.replaceChildren(viewPending()); return; }

  let raw = location.hash.replace(/^#/, '');
  if (/access_token=|error=|type=recovery/.test(raw)) { raw = '/'; history.replaceState(null, '', location.pathname + '#/'); }
  const [path, qs] = raw.split('?');
  const params = new URLSearchParams(qs || '');
  const match = routes.find(([re]) => re.test(path || '/'));
  if (!match) { location.hash = '#/'; return; }
  const [re, view, key] = match;
  const args = (path || '/').match(re).slice(1);

  if (!keepScroll) $app.replaceChildren(key === 'print' ? h('div', { class: 'center-screen' }, h('div', { class: 'spinner' }))
    : layout(h('div', { class: 'kerangka', role: 'status', 'aria-label': 'Memuat' }, h('i'), h('i'), h('i'), h('i')), key));
  try {
    const content = await view(...args, params);
    if (seq !== routeSeq) return;
    $app.replaceChildren(key === 'print' ? content : layout(content, key));
    labelTables($app);
    window.scrollTo(0, keepScroll ? y : 0);
  } catch (e) {
    if (seq !== routeSeq) return;
    showError(e);
    $app.replaceChildren(layout(h('div', { class: 'card' }, h('h3', null, 'Gagal memuat halaman'), h('p', { class: 'muted' }, errMsg(e)),
      h('a', { href: '#/' }, '← Kembali ke beranda')), key));
  }
}
const rerender = () => route({ keepScroll: true });
window.addEventListener('hashchange', () => route());

if (CONFIGURED) {
  let lastUser;
  sb.auth.onAuthStateChange((event, session) => {
    state.session = session;
    const uid = session?.user?.id || null;
    if (event === 'PASSWORD_RECOVERY') setTimeout(askNewPassword, 300);
    if (event === 'TOKEN_REFRESHED' || (event === 'SIGNED_IN' && uid === lastUser && state.profile)) return;
    lastUser = uid;
    setTimeout(async () => {
      try { await loadProfile(); } catch (e) { showError(e); }
      route();
    }, 0);
  });
} else route();

// =====================================================================
// Data helpers
// =====================================================================
function topicFields(withTags = false) {
  return [
    { name: 'title', label: 'Judul topik / proyek', required: true, full: true, placeholder: 'mis. Pelatihan Teknis Metode Pengujian CPO TA 2026' },
    { name: 'status', label: 'Status', type: 'select', options: opts(L.topicStatus) },
    { name: 'description', label: 'Deskripsi singkat', type: 'textarea', rows: 2 },
    { name: 'background', label: 'Latar belakang & konteks untuk pendatang baru', type: 'textarea', rows: 6,
      hint: 'Tuliskan mengapa topik ini ada, siapa pemangku kepentingannya, dasar hukum/surat, target akhir, dan istilah penting.' },
    withTags ? { name: 'nadine_tags', label: 'Tag Nadine topik ini', full: true, placeholder: 'mis. TOPIK_A, TOPIK_B', hint: 'Pisahkan dengan koma. Naskah bertag ini langsung diarahkan ke topik ini saat ditempel.' } : null,
  ].filter(Boolean);
}
function meetingFields(topics) {
  return [
    topics ? { name: 'topic_id', label: 'Topik', type: 'select', required: true, options: topics.map((t) => [t.id, t.title]), full: true } : null,
    { name: 'title', label: 'Judul rapat', required: true, full: true },
    { name: 'meeting_date', label: 'Tanggal', type: 'date', required: true },
    { name: 'mode', label: 'Bentuk rapat', type: 'select', options: opts(L.mode) },
    { name: 'start_time', label: 'Jam mulai', type: 'time' },
    { name: 'end_time', label: 'Jam selesai', type: 'time' },
    { name: 'location', label: 'Tempat / tautan rapat', full: true },
    { name: 'chair', label: 'Pimpinan rapat' },
    { name: 'secretary', label: 'Notulis' },
    { name: 'invitation_ref', label: 'Nomor undangan / ND', full: true },
    { name: 'objective', label: 'Tujuan rapat', type: 'textarea', rows: 3 },
    { name: 'summary', label: 'Ringkasan eksekutif', type: 'textarea', rows: 5, hint: 'Inti hasil rapat dalam beberapa kalimat — dibaca pertama oleh pengganti Anda.' },
    { name: 'minutes', label: 'Notulensi lengkap / jalannya rapat', type: 'textarea', rows: 10 },
  ].filter(Boolean);
}
async function newMeeting(topicId, preset = {}, intro = null) {
  const topics = await topikIsian();
  if (!topics.length) { toast(TANPA_TOPIK, 'error'); return; }
  const r = await formModal({
    title: 'Rapat baru', wide: true, intro, fields: meetingFields(topics),
    values: { topic_id: topicId || topics[0].id, meeting_date: todayISO(), mode: 'luring', ...preset },
    onSubmit: (v) => run(sb.from('meetings').insert(v).select('id').single()),
  });
  if (r?.id) location.hash = `#/meeting/${r.id}`;
}
async function newTopic() {
  // id dibuat di sini: database baru memasukkan pembuatnya ke tim setelah barisnya tersimpan, jadi barisnya belum boleh diminta kembali
  const id = crypto.randomUUID(); let dibuat = false; const saya = [state.session.user.id];
  const r = await formModal({
    title: 'Topik / proyek baru', values: { status: 'aktif' },
    fields: [...topicFields(), ...(state.tim ? [
      { name: 'rekan', label: 'Rekan satu tim', type: 'orang', full: true, kecuali: saya, hint: 'Misalnya penerima disposisi lain. Mereka bisa membaca dan mengisi topik ini. Bisa ditambah nanti.' },
      { name: 'atasan', label: 'Atasan yang ikut tim', type: 'orang', full: true, kecuali: saya, hint: 'Haknya sama dengan anggota lain.' }] : [])],
    catatan: state.tim ? 'Judul topik dan nama timnya terlihat oleh semua pengguna NALAR. Jangan menulis hal yang peka di judul.' : null,
    onSubmit: async ({ rekan, atasan, ...v }) => {
      let ada = dibuat;
      if (!ada) { // 23505: percobaan sebelumnya sudah tersimpan, hanya jawabannya yang tidak sampai
        const { error } = await sb.from('topics').insert({ ...v, id });
        if (error && error.code !== '23505') throw error;
        dibuat = true; ada = !!error;
      }
      if (ada) await run(sb.from('topics').update(v).eq('id', id));
      await tambahAnggota(id, idOrang(rekan), idOrang(atasan));
      return { id };
    },
  });
  if (r?.id || dibuat) location.hash = `#/topic/${id}`;
}

// =====================================================================
// Tim topik: anggota, permintaan bergabung, dan topik di luar tim saya
// =====================================================================
const tambahAnggota = async (topicId, rekan, atasan) => {
  const rows = barisAnggota(topicId, rekan, atasan);
  if (rows.length) await run(sb.from('topic_members').upsert(rows, { onConflict: 'topic_id,user_id', ignoreDuplicates: true }));
};
const kirimGabung = (t) => formModal({ title: 'Minta bergabung', submitLabel: 'Kirim permintaan',
  intro: `Permintaan ini dikirim ke tim "${t.title}". Satu anggota cukup untuk menyetujuinya.`,
  fields: [{ name: 'pesan', label: 'Pesan untuk tim', type: 'textarea', rows: 3, placeholder: 'mis. Saya juga menerima disposisi undangannya' }],
  onSubmit: async (v) => { await run(sb.from('topic_join_requests').insert({ topic_id: t.topic_id || t.id, pesan: v.pesan })); toast('Permintaan terkirim', 'ok'); return true; } });
const mintaGabung = (t) => kirimGabung(t).then((r) => r && rerender());
async function jawabPermintaan(r, setuju) {
  const nama = personName(r.user_id);
  if (!setuju && !await confirmDialog(`Tolak permintaan ${nama}? Ia masih bisa meminta lagi.`, { okLabel: 'Tolak permintaan' })) return;
  try { await run(sb.rpc('answer_join_request', { p_id: r.id, p_setuju: setuju })); toast(setuju ? `${nama} sekarang anggota tim` : 'Permintaan ditolak', 'ok'); } catch (e) { showError(e); }
  rerender();
}
const orangInfo = (id) => { const o = state.orang.find((x) => x.id === id); return [o?.jabatan, o?.unit].filter(Boolean).join(', '); };
/** judul: Map id topik ke judulnya, bila daftarnya memuat beberapa topik. */
function kartuPermintaan(rows, judul) {
  if (!rows.length) return null;
  return h('div', { class: 'card no-print jump' }, h('h3', null, `Permintaan bergabung (${rows.length})`),
    rows.map((r) => h('div', { class: 'baris-isu' },
      h('div', null, h('span', { class: 'who' }, personName(r.user_id)), judul ? [' ingin bergabung ke ', h('a', { href: `#/topic/${r.topic_id}?tab=team` }, judul.get(r.topic_id) || 'topik ini')] : null,
        r.pesan ? h('div', { class: 'pre' }, r.pesan) : null, h('div', { class: 'meta-line' }, [orangInfo(r.user_id), fmtDT(r.created_at)].filter(Boolean).join(' · '))),
      h('div', { class: 'btn-row' }, btn('Tolak', () => jawabPermintaan(r, false), 'btn-sm'), btn('Setujui', () => jawabPermintaan(r, true), 'btn-sm btn-primary')))));
}
/** Topik di luar tim saya: judul dan nama timnya saja, kecuali peran saya memang boleh membukanya. */
function topikLain(rows, ditolak) {
  const LANGKAH = matchMedia('(max-width: 640px)').matches ? 3 : 8; let batas = LANGKAH;
  const box = h('div', { class: 'card list' }); const lagi = btn('', () => { batas += LANGKAH; gambar(); });
  const cari = h('input', { type: 'search', 'aria-label': 'Cari topik lain', placeholder: 'Judul atau nama anggota', oninput: () => { batas = LANGKAH; gambar(); } });
  const baris = (t) => { const tolak = ditolak.get(t.id);
    return h('div', { class: 'list-row topik-lain' }, h('div', null,
      t.bisa_dibuka ? h('a', { class: 'who', href: `#/topic/${t.id}` }, t.title) : h('div', { class: 'who' }, t.title),
      h('div', { class: 'meta-line' }, `Tim: ${singkatTim(t.anggota)}`),
      tolak && !t.sudah_minta ? h('div', { class: 'meta-line' }, `Permintaan Anda ditolak ${personName(tolak.decided_by)}, ${fmtDate(tolak.decided_at?.slice(0, 10), false)}.`) : null),
      t.sudah_minta ? badge('Menunggu jawaban tim', 'warn') : t.bisa_dibuka ? null : btn('Minta bergabung', () => mintaGabung(t).catch(showError), 'btn-sm')); };
  const gambar = () => { const cocokan = rows.filter((t) => cocok(cari.value, t.title, t.anggota)); const sisa = cocokan.length - batas;
    setKids(box, cocokan.length ? cocokan.slice(0, batas).map(baris) : empty('Tidak ada yang cocok.'));
    lagi.classList.toggle('hidden', sisa <= 0); lagi.textContent = `Tampilkan ${Math.min(LANGKAH, sisa)} lagi (sisa ${sisa})`; };
  gambar();
  return h('div', null, h('h2', null, 'Topik lain'), rows.length > LANGKAH ? h('div', { class: 'cari-kotak cari-topik' }, icon('search'), cari) : null, box, lagi);
}
/** Halaman topik bagi yang belum menjadi anggota, misalnya lewat tautan dari rekan. */
async function viewTopicTertutup(id) {
  const t = (await runOptional(sb.rpc('topic_directory')) || []).find((x) => x.id === id);
  return h('div', null, h('div', { class: 'breadcrumb' }, h('a', { href: '#/' }, 'Beranda'), ' / Topik'),
    t ? [h('h1', null, t.title), h('div', { class: 'card', style: 'max-width:640px' }, h('h3', null, 'Anda belum menjadi anggota tim topik ini'),
      h('p', null, 'Isinya hanya terbuka bagi timnya. Untuk membukanya, minta bergabung. Satu anggota cukup untuk menyetujui.'),
      h('dl', { class: 'kv' }, h('dt', null, 'Dibuat oleh'), h('dd', null, t.pembuat || '-'), h('dt', null, 'Tim'), h('dd', null, (t.anggota || []).join(', ') || 'Belum ada anggota. Hubungi admin.')),
      h('div', { class: 'btn-row gap-top' }, t.sudah_minta ? badge('Menunggu jawaban tim', 'warn') : btn('Minta bergabung', () => mintaGabung(t).catch(showError), 'btn-primary')))]
      : h('div', { class: 'card' }, empty('Topik ini tidak ditemukan. Mungkin sudah dihapus.')));
}
/** Untuk pimpinan dan admin yang bisa membaca tetapi bukan anggota. */
function bukanAnggota(topic, sudahMinta) {
  if (!isEditor() || bisaIsi(topic.id)) return null;
  const masuk = async () => { try { await tambahAnggota(topic.id, [state.session.user.id]); toast('Anda sekarang anggota tim', 'ok'); rerender(); } catch (e) { showError(e); } };
  return h('div', { class: 'notice info final-note no-print' }, h('div', null, 'Anda bisa membaca topik ini, tetapi belum bisa mengisinya karena bukan anggota timnya.'),
    isAdmin() ? btn('Jadikan saya anggota', masuk) : sudahMinta ? badge('Menunggu jawaban tim', 'warn') : btn('Minta bergabung', () => mintaGabung(topic).catch(showError)));
}
function tabTim(T) {
  if (!T.tim) return lettersNotReady();
  const { topic } = T; const saya = state.session.user.id; const kelola = T.editable || isAdmin();
  const tambah = () => formModal({ title: 'Tambah anggota tim', submitLabel: 'Tambahkan', intro: 'Anggota bisa membaca seluruh isi topik ini, termasuk yang sudah lama. Akun berperan Pembaca tetap hanya bisa membaca.',
    fields: [{ name: 'rekan', label: 'Anggota', type: 'orang', full: true, kecuali: T.tim.map((a) => a.user_id) }, { name: 'atasan', label: 'Atasan', type: 'orang', full: true, kecuali: T.tim.map((a) => a.user_id), hint: 'Haknya sama dengan anggota lain.' }],
    onSubmit: async (v) => { if (!v.rekan && !v.atasan) throw new Error('Pilih orangnya dulu.'); await tambahAnggota(topic.id, idOrang(v.rekan), idOrang(v.atasan)); toast('Anggota ditambahkan', 'ok'); return true; } }).then((r) => r && rerender());
  const keluarkan = async (a) => {
    const diri = a.user_id === saya; const nama = personName(a.user_id);
    if (!await confirmDialog(diri ? 'Keluar dari tim topik ini? Setelah keluar, Anda perlu diundang atau meminta bergabung lagi untuk mengisinya.'
      : `Keluarkan ${nama} dari tim? Ia tidak bisa lagi mengisi topik ini. Catatan yang pernah dibuatnya tetap ada.`, { danger: true, okLabel: diri ? 'Keluar dari tim' : 'Keluarkan' })) return;
    try { await run(sb.from('topic_members').delete().eq('id', a.id)); toast(diri ? 'Anda sudah keluar dari tim' : `${nama} dikeluarkan dari tim`, 'ok'); if (diri) location.hash = '#/'; else rerender(); } catch (e) { showError(e); }
  };
  const riwayat = async () => {
    const rows = await run(sb.from('audit_log').select('id,action,old_data,new_data,actor_email,at').eq('table_name', 'topic_members')
      .or(`new_data->>topic_id.eq.${topic.id},old_data->>topic_id.eq.${topic.id}`).order('id', { ascending: false }).limit(200));
    const shell = modalShell({ title: 'Riwayat tim', body: rows.length ? rows.map((r) => h('div', { class: 'baris-isu' }, h('div', null, h('span', { class: 'who' }, personName((r.new_data || r.old_data)?.user_id)), r.action === 'DELETE' ? ' dikeluarkan' : ' ditambahkan',
      h('div', { class: 'meta-line' }, `${fmtDT(r.at)}, oleh ${r.actor_email || 'sistem'}`)))) : empty('Belum ada catatan.'), footer: btn('Tutup', () => shell.close()) });
  };
  return h('div', null, kelola ? kartuPermintaan(T.permintaan) : null,
    h('div', { class: 'card' },
      h('div', { class: 'card-head' }, h('h3', null, 'Tim topik'), h('div', { class: 'btn-row no-print' }, btn('Riwayat tim', () => riwayat().catch(showError), 'btn-sm'), kelola ? btn('+ Anggota', () => tambah().catch(showError), 'btn-sm btn-primary') : null)),
      h('p', { class: 'muted small' }, 'Semua anggota bisa mengisi dan mengatur tim, dan setiap perubahannya tercatat. Pimpinan unit pemilik topik dan admin bisa membaca tanpa menjadi anggota. Pengguna lain hanya melihat judul dan nama timnya.'),
      T.tim.length ? T.tim.map((a) => h('div', { class: 'baris-isu' },
        h('div', null, h('span', { class: 'who' }, personName(a.user_id)), a.user_id === saya ? ' (Anda)' : null, ' ', a.user_id === topic.created_by ? badge('Pembuat topik', 'info') : null, a.sebagai === 'atasan' ? badge('Atasan', 'info') : null,
          h('div', { class: 'meta-line' }, [orangInfo(a.user_id), a.added_by && a.added_by !== a.user_id ? `ditambahkan ${personName(a.added_by)}` : null, `sejak ${fmtDate(a.created_at?.slice(0, 10), false)}`].filter(Boolean).join(' · '))),
        T.tim.length > 1 && (kelola || a.user_id === saya) ? btn(a.user_id === saya ? 'Keluar' : 'Keluarkan', () => keluarkan(a), 'btn-sm no-print') : null)) : empty('Topik ini belum punya anggota. Admin bisa menambahkannya.'),
      T.unit ? h('p', { class: 'muted small gap-top' }, topic.unit_kode ? `Unit pemilik: ${T.unit.find((u) => u.kode === topic.unit_kode)?.nama || topic.unit_kode}.` : 'Unit pemilik belum diatur admin, jadi belum ada pimpinan unit yang bisa membacanya.') : null));
}

// =====================================================================
// Beranda
// =====================================================================
async function viewDashboard() {
  const saya = state.session.user.id; const today = todayISO();
  const RAPAT = ['action_items', 'id,task,pic,due_date,status,meeting:meetings(id,title,meeting_date)']; const TOPIK = ['topic_actions', 'id,task,pic,due_date,status,topic:topics(id,title)'];
  const terbuka = ([tabel, kolom]) => sb.from(tabel).select(kolom).in('status', ['belum', 'proses']).order('due_date', { ascending: true, nullsFirst: false });
  /** Yang bukan tugas saya. Pada skema lama, yang belum mengenal pic_user, semuanya. */
  const lainnya = async (x) => await runOptional(terbuka(x).or(`pic_user.is.null,pic_user.neq.${saya}`).limit(12)) ?? runOptional(terbuka(x).limit(12));
  const [semuaTopik, terakhir, meetingActions, topicActions, tugasRapat, tugasTopik, letterCounts, openIssues, direktori, gabung, catatan] = await Promise.all([
    run(sb.from('topics').select('*, meetings(id, title, meeting_date, start_time, location, status)').order('updated_at', { ascending: false })),
    run(sb.from('meetings').select('id,title,meeting_date,start_time,status,topic:topics(id,title)').order('meeting_date', { ascending: false }).limit(30)),
    lainnya(RAPAT), lainnya(TOPIK), runOptional(terbuka(RAPAT).eq('pic_user', saya)), runOptional(terbuka(TOPIK).eq('pic_user', saya)),
    runOptional(sb.from('topics').select('id, topic_letters(count)')),
    runOptional(sb.from('topic_issues').select('topic_id').in('status', ['terbuka', 'menunggu'])),
    runOptional(sb.rpc('topic_directory')),
    runOptional(sb.from('topic_join_requests').select('*').in('status', ['menunggu', 'ditolak']).order('created_at')),
    runOptional(sb.from('meeting_schedules').select('meeting_id,status').in('status', ['ditunda', 'dibatalkan', 'berlangsung']).order('updated_at', { ascending: false })),
    loadTim(),
  ]);
  const topics = state.tim ? semuaTopik.filter((t) => state.tim.has(t.id)) : semuaTopik;
  const lain = (direktori || []).filter((t) => !t.saya_anggota).sort((a, b) => a.title.localeCompare(b.title, 'id'));
  const masuk = (gabung || []).filter((r) => r.status === 'menunggu' && bisaIsi(r.topic_id));
  const ditolak = new Map((gabung || []).filter((r) => r.status === 'ditolak' && r.user_id === state.session.user.id).map((r) => [r.topic_id, r]));
  const urutTenggat = (...x) => x.flat().filter(Boolean).sort((a, b) => (a.due_date || '9').localeCompare(b.due_date || '9'));
  const openActions = urutTenggat(meetingActions, topicActions).slice(0, 12);
  const tugasSaya = tugasRapat && urutTenggat(tugasRapat, tugasTopik); // null bila schema.sql belum mengenal pic_user
  const nLetters = new Map((letterCounts || []).map((t) => [t.id, t.topic_letters?.[0]?.count || 0]));
  const searchInput = h('input', { type: 'search', placeholder: 'Cari rapat, surat, keputusan, transkrip…' });
  const jadwal = new Map((catatan || []).map((j) => [j.meeting_id, j]));
  // Pimpinan atau admin yang tidak ikut tim mana pun melihat rapat dari semua topik yang boleh dibukanya
  const mendatang = rapatMendatang((topics.length ? topics : semuaTopik).flatMap((t) => (t.meetings || []).map((m) => ({ ...m, topik: t.title }))), jadwal);
  const recent = terakhir.filter((m) => !mendatang.some((x) => x.id === m.id)).slice(0, 8); // yang ditunda, dibatalkan, atau milik topik lain tetap tampil di sini
  // Di layar sempit daftar tindak lanjut ada di bawah daftar topik, jadi ringkasannya ditaruh di atas
  const isLate = (a) => a.due_date && a.due_date < today;
  const late = [...meetingActions, ...(topicActions || [])].filter(isLate).length;
  const capped = [meetingActions, topicActions || []].some((l) => l.length === 12 && isLate(l[11]));
  const actionsHead = h('h2', { class: 'jump' }, tugasSaya ? 'Tindak lanjut lainnya' : 'Tindak lanjut terbuka');
  const barisTugas = (a) => h('div', { class: 'list-row' },
    h('div', null, a.task),
    h('div', { class: 'meta-line' }, a.pic ? `${a.pic}, ` : '', a.due_date ? `tenggat ${fmtDate(a.due_date, false)}` : 'tanpa tenggat'),
    h('div', { class: 'list-foot' }, a.topic ? h('a', { href: `#/topic/${a.topic.id}?tab=actions`, title: a.topic.title }, `Topik: ${a.topic.title}`) : h('a', { href: `#/meeting/${a.meeting?.id}?tab=actions`, title: a.meeting?.title }, `Rapat ${fmtDate(a.meeting?.meeting_date, false)}`), dueBadge(a)));
  /** Pengingat: tiga teratas langsung tampak, sisanya dilipat supaya daftar topik tidak terdorong jauh ke bawah. */
  const pengingat = (judul, baris, kosong) => h('section', null, h('h2', null, judul, baris.length ? ` (${baris.length})` : null),
    baris.length ? h('div', { class: 'card list' }, baris.slice(0, 3), baris.length > 3 ? h('details', { class: 'lipat-daftar' }, h('summary', null, `${baris.length - 3} lainnya`), h('div', { class: 'list' }, baris.slice(3))) : null)
      : h('div', { class: 'card' }, empty(kosong)));
  const dueNote = openActions.length ? h('button', { type: 'button', class: 'due-note' + (late ? ' late' : ''), onclick: () => actionsHead.scrollIntoView({ block: 'start' }) },
    icon(late ? 'clock' : 'check'), h('span', null, h('b', null, late ? `${capped ? 'Lebih dari ' : ''}${late} tindak lanjut ${tugasSaya ? 'lainnya ' : ''}lewat batas waktu` : `Masih ada tindak lanjut ${tugasSaya ? 'lainnya ' : ''}yang belum selesai`), 'Lihat daftarnya'), icon('down')) : null;

  return h('div', null,
    h('div', { class: 'page-head' },
      h('h1', null, 'Beranda'),
      isEditor() ? h('div', { class: 'actions' },
        btn([icon('upload'), 'Rapat dari dokumen'], () => meetingFromDocuments().catch(showError), 'btn-primary'),
        letterCounts ? btn([icon('letter'), 'Tempel dari Nadine'], () => pasteLetters().catch(showError)) : null,
        menu('Buat baru', btn('Topik baru', newTopic), btn('Rapat baru', () => newMeeting().catch(showError)))) : null),
    h('form', { class: 'searchbar', onsubmit: (e) => { e.preventDefault(); location.hash = `#/search?q=${encodeURIComponent(searchInput.value.trim())}`; } },
      icon('search'), searchInput, h('button', { type: 'submit' }, 'Cari')),
    kartuPermintaan(masuk, new Map(topics.map((t) => [t.id, t.title]))),
    semuaTopik.length || tugasSaya?.length ? h('div', { class: 'grid grid-2 pengingat' },
      pengingat('Rapat mendatang', mendatang.map((m) => h('a', { class: 'list-row', href: `#/meeting/${m.id}` },
        h('div', { class: 'who' }, m.title), h('div', { class: 'meta-line' }, [fmtDate(m.meeting_date), fmtTime(m.start_time), m.location].filter(Boolean).join(', ')),
        h('div', { class: 'list-foot' }, h('span', { class: 'meta-line' }, `Topik: ${m.topik}`), dueBadge({ due_date: m.meeting_date, status: 'belum' })))), 'Belum ada rapat yang dijadwalkan.'),
      tugasSaya ? pengingat('Tugas saya', tugasSaya.map((a) => barisTugas({ ...a, pic: null })), 'Tidak ada tugas untuk Anda. Tugas muncul di sini bila Anda dipilih sebagai penanggung jawabnya (PIC).') : null) : null,
    dueNote,
    h('div', { class: 'grid grid-main' },
      h('section', null,
        h('h2', null, state.tim ? 'Topik saya' : 'Topik'),
        topics.length ? h('div', { class: 'card list' }, topics.map((t) => {
          const ms = (t.meetings || []).filter((m) => statusRapat(m, jadwal.get(m.id)) !== 'dibatalkan').sort((a, b) => a.meeting_date.localeCompare(b.meeting_date));
          const last = ms[ms.length - 1]; const next = rapatBerikutnya(ms, jadwal);
          const nl = nLetters.get(t.id) || 0; const ni = (openIssues || []).filter((x) => x.topic_id === t.id).length;
          return h('a', { class: 'topic-card', href: `#/topic/${t.id}` }, folder3D(ms.length + nl, t.status === 'selesai'), h('div', null,
            h('div', { class: 'topic-title' }, h('h3', null, t.title), badge(L.topicStatus[t.status], t.status === 'aktif' ? 'ok' : '')),
            t.description ? h('p', { class: 'muted small' }, short(t.description, 160)) : null,
            h('div', { class: 'meta-line' }, [`${ms.length} rapat`, nl ? `${nl} naskah` : null, ni ? `${ni} isu terbuka` : null,
              next ? `berikutnya ${fmtDate(next.meeting_date, false)}` : last ? `terakhir ${fmtDate(last.meeting_date, false)}` : null].filter(Boolean).join(', '))));
        })) : h('div', { class: 'card' }, empty(lain.length ? 'Anda belum menjadi anggota tim topik mana pun. Minta bergabung ke salah satu topik di bawah ini.' : isEditor() ? 'Belum ada topik. Pilih "Buat baru", lalu "Topik baru".' : 'Belum ada topik.')),
        lain.length ? topikLain(lain, ditolak) : null),
      h('div', null,
        actionsHead,
        openActions.length ? h('div', { class: 'card list' }, openActions.map(barisTugas))
          : h('div', { class: 'card' }, empty(tugasSaya ? 'Tidak ada tindak lanjut lain yang terbuka' : 'Tidak ada tindak lanjut terbuka')),
        h('h2', null, 'Rapat terbaru'),
        recent.length ? h('div', { class: 'card list' }, recent.map((m) => h('a', { class: 'list-row', href: `#/meeting/${m.id}` },
          h('div', { class: 'who' }, m.title), h('div', { class: 'list-foot' }, h('span', { class: 'meta-line' }, fmtDate(m.meeting_date, false)), lencanaRapat(statusRapat(m, jadwal.get(m.id)))))))
          : h('div', { class: 'card' }, empty('Belum ada rapat')))));
}

// =====================================================================
// Topik — berkas perkara: posisi terkini, lini masa, isu, dokumen
// =====================================================================
async function viewTopic(id, params) {
  // ?tab= hanya menentukan tab saat dibuka; dihapus dari alamat supaya tidak memaksa saat halaman dimuat ulang
  if (params?.get('tab')) { ui.tabs['topic:' + id] = params.get('tab'); history.replaceState(null, '', `#/topic/${id}`); }
  const [topic] = await Promise.all([run(sb.from('topics').select('*').eq('id', id).maybeSingle()), loadTim()]);
  if (!topic) return viewTopicTertutup(id);
  const meetings = await run(sb.from('meetings').select('*').eq('topic_id', id).order('meeting_date').order('start_time', { nullsFirst: true }));
  const mids = meetings.map((m) => m.id);
  const none = ['00000000-0000-0000-0000-000000000000'];
  const [decisions, proposals, actions, parts, agendas, letters, topicActs, events, issues, issueNotes, positions, docs, docFiles, tim, permintaan, unit, catatan, lampiran, cabang] = await Promise.all([
    run(sb.from('decisions').select('*').in('meeting_id', mids.length ? mids : none).order('created_at')),
    run(sb.from('proposals').select('id,meeting_id,agenda_item_id,content,outcome,proposed_by').in('meeting_id', mids.length ? mids : none).order('created_at')),
    run(sb.from('action_items').select('*').in('meeting_id', mids.length ? mids : none).order('created_at')),
    run(sb.from('meeting_participants').select('*').in('meeting_id', mids.length ? mids : none)),
    run(sb.from('agenda_items').select('id,meeting_id,seq,title').in('meeting_id', mids.length ? mids : none)),
    runOptional(sb.from('topic_letters').select('*').eq('topic_id', id).order('tanggal', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false })),
    runOptional(sb.from('topic_actions').select('*').eq('topic_id', id).order('created_at')),
    runOptional(sb.from('topic_events').select('*').eq('topic_id', id).order('tanggal')),
    runOptional(sb.from('topic_issues').select('*').eq('topic_id', id).order('dibuka_pada').order('created_at')),
    runOptional(sb.from('topic_issue_notes').select('*').eq('topic_id', id).order('tanggal').order('created_at')),
    runOptional(sb.from('topic_positions').select('*').eq('topic_id', id).order('per_tanggal', { ascending: false }).order('created_at', { ascending: false })),
    runOptional(sb.from('topic_documents').select('*').eq('topic_id', id).order('created_at')),
    runOptional(sb.from('topic_document_files').select('id,document_id,versi,file_name,storage_path,size_bytes,extract_note,created_by,created_at').eq('topic_id', id).order('versi', { ascending: false })),
    runOptional(sb.from('topic_members').select('*').eq('topic_id', id).order('created_at').order('id')),
    runOptional(sb.from('topic_join_requests').select('*').eq('topic_id', id).eq('status', 'menunggu').order('created_at')),
    runOptional(sb.from('units').select('kode,nama')),
    runOptional(sb.from('meeting_schedules').select('*').in('meeting_id', mids.length ? mids : none)),
    runOptional(sb.from('topic_letter_files').select('*').eq('topic_id', id).order('created_at')),
    cariCabang({ p_topic: id }),
  ]);
  const jadwal = new Map((catatan || []).map((j) => [j.meeting_id, j])); const ke = nomorRapat(meetings, jadwal);
  const T = { topic, meetings, letters: letters || [], acts: topicActs || [], ...linkLetters(letters || [], meetings),
    siap: !!(events && issues && issueNotes && positions && docs && docFiles), // false sampai schema.sql terbaru dijalankan
    events: events || [], issues: issues || [], notes: issueNotes || [], positions: positions || [], docs: docs || [], files: docFiles || [],
    jadwal, ke, sebut: (m) => sebutRapat(ke.get(m.id)), lampiran: lampiran || [], cabang,
    undanganSiap: !!(catatan && lampiran), // status rapat, data undangan, dan file naskah: satu versi schema.sql yang sama
    tim, permintaan: permintaan || [], unit, editable: bisaIsi(id) };
  const partById = new Map(parts.map((p) => [p.id, p]));
  const agendaById = new Map(agendas.map((a) => [a.id, a]));
  const urutan = new Map(meetings.map((m, i) => [m.id, i]));
  const pName = (pid) => { const p = partById.get(pid); return p ? p.name + (p.position ? ` (${p.position})` : '') : '-'; };
  const byMeeting = (arr, mid) => arr.filter((x) => x.meeting_id === mid);
  const openActs = [...actions, ...T.acts].filter((a) => ['belum', 'proses'].includes(a.status));
  const lastFinal = [...meetings].reverse().find((m) => m.summary);

  // Agregasi pihak yang terlibat
  const people = new Map();
  for (const p of parts) {
    const key = p.name.trim().toLowerCase();
    const cur = people.get(key) || { name: p.name, position: p.position, organization: p.organization, attended: 0, invited: 0, roles: new Set(), proposals: 0, decided: 0 };
    cur.invited++; if (['hadir', 'daring'].includes(p.attendance)) cur.attended++;
    cur.roles.add(L.partRole[p.role_in_meeting] || p.role_in_meeting);
    cur.position ||= p.position; cur.organization ||= p.organization;
    cur.proposals += proposals.filter((x) => x.proposed_by === p.id).length;
    cur.decided += decisions.filter((x) => x.decided_by === p.id || x.concluded_by === p.id).length;
    people.set(key, cur);
  }

  const titleLocked = meetings.some((m) => m.status === 'final');
  const editTopic = () => formModal({ title: 'Ubah topik', values: { ...topic, nadine_tags: (topic.nadine_tags || []).join(', ') }, wide: true,
    intro: titleLocked ? 'Judul topik terkunci karena sudah ada notulen yang disahkan di dalamnya. Bagian lain tetap dapat diubah.' : null,
    fields: topicFields('nadine_tags' in topic).filter((f) => !(titleLocked && f.name === 'title')),
    onSubmit: (v) => run(sb.from('topics').update('nadine_tags' in v ? { ...v, nadine_tags: splitTags(v.nadine_tags) } : v).eq('id', id)) }).then((r) => r && rerender());
  const delTopic = async () => {
    const isi = [[meetings.length, 'rapat'], [T.letters.length, 'naskah'], [T.issues.length, 'isu'], [T.docs.length, 'dokumen']].filter(([n]) => n).map(([n, l]) => `${n} ${l}`).join(', ');
    if (!await confirmDialog(`Hapus topik "${topic.title}"${isi ? ` beserta isinya (${isi}) dan semua filenya` : ''}?\nTopik yang memuat rapat yang sudah disahkan tidak dapat dihapus.`, { danger: true, okLabel: 'Hapus' })) return;
    try {
      // Jalur file dibaca sebelum catatannya terhapus; filenya sendiri baru boleh dihapus sesudahnya
      const rapat = await run(sb.from('meetings').select('id').eq('topic_id', id));
      const atts = rapat.length ? await run(sb.from('attachments').select('storage_path').in('meeting_id', rapat.map((m) => m.id))) : [];
      const files = (await Promise.all(['topic_document_files', 'topic_letter_files'].map((t) => runOptional(sb.from(t).select('storage_path').eq('topic_id', id))))).flatMap((x) => x || []);
      await run(sb.from('topics').delete().eq('id', id));
      location.hash = '#/';
      await removeStored([...atts, ...files].map((a) => a.storage_path));
      toast('Topik dihapus');
    } catch (e) { showError(e); }
  };

  const decisionLine = (d) => h('div', { class: `decision ${d.kind}` },
    h('div', null, h('b', null, L.decisionKind[d.kind] + ': '), d.content),
    h('div', { class: 'meta-line' },
      d.decided_by ? ['Diputuskan oleh ', h('span', { class: 'who' }, pName(d.decided_by))] : null,
      d.concluded_by ? [d.decided_by ? ' · ' : '', 'Kesimpulan oleh ', h('span', { class: 'who' }, pName(d.concluded_by))] : null),
    d.basis ? h('div', { class: 'meta-line' }, 'Dasar: ', d.basis) : null);

  const meetingCard = (m) => {
    const st = statusRapat(m, jadwal.get(m.id)); const diadakan = ['berlangsung', 'disahkan'].includes(st);
    const ds = byMeeting(decisions, m.id); const ps = byMeeting(proposals, m.id); const as = byMeeting(actions, m.id);
    const pp = byMeeting(parts, m.id);
    return h('div', { class: 'tl-item' + (st === 'disahkan' ? ' final' : diadakan ? '' : ' belum'), id: 'tl-' + m.id }, h('div', { class: 'tl-dot' }),
      h('div', { class: 'card' },
        h('div', { class: 'card-head' },
          h('div', null, h('div', { class: 'tl-num' }, `${T.sebut(m)}, ${st === 'ditunda' ? 'semula ' : ''}${fmtDate(m.meeting_date)}`),
            h('h3', { style: 'margin:2px 0' }, h('a', { href: `#/meeting/${m.id}` }, m.title))),
          lencanaRapat(st)),
        !diadakan && jadwal.get(m.id)?.alasan ? h('div', { class: 'pre small' }, jadwal.get(m.id).alasan) : null,
        h('div', { class: 'meta-line' }, [m.chair && `Pimpinan: ${m.chair}`, diadakan && `${pp.filter((p) => ['hadir', 'daring'].includes(p.attendance)).length} hadir`, m.location].filter(Boolean).join(' · ')),
        meetingLetters(T, m), issueLinks(T, 'meeting_id', m.id),
        m.objective ? h('p', { class: 'small', style: 'margin-top:8px' }, h('b', null, 'Tujuan: '), m.objective) : null,
        m.summary ? h('div', { class: 'pre small', style: 'margin:8px 0' }, m.summary) : diadakan ? h('p', { class: 'muted small' }, 'Belum ada ringkasan.') : null,
        ps.length ? h('div', { class: 'small', style: 'margin:6px 0' }, h('b', null, 'Usulan: '),
          ps.map((p) => h('span', { style: 'display:inline-block;margin:2px 6px 2px 0' }, badge(L.outcome[p.outcome], outcomeClass[p.outcome]), ' ', short(p.content, 70), ' — ', h('i', null, pName(p.proposed_by))))) : null,
        ds.map(decisionLine),
        as.length ? h('div', { class: 'meta-line' }, `${as.length} tindak lanjut (${as.filter((a) => a.status === 'selesai').length} selesai)`) : null));
  };
  const journey = () => timelineTab(T, meetingCard, timelineGraphic(T, decisions, actions));

  const decisionTable = () => decisions.length ? h('div', { class: 'table-wrap' }, h('table', null,
    h('thead', null, h('tr', null, ['No', 'Rapat', 'Agenda', 'Jenis', 'Isi', 'Diputuskan / disimpulkan oleh', 'Dasar'].map((x) => h('th', null, x)))),
    h('tbody', null, decisions.slice().sort((a, b) => (urutan.get(a.meeting_id) - urutan.get(b.meeting_id)) || a.created_at.localeCompare(b.created_at)).map((d, i) => {
      const m = meetings.find((x) => x.id === d.meeting_id);
      return h('tr', null, h('td', null, i + 1),
        h('td', null, h('a', { href: `#/meeting/${m.id}` }, ke.get(m.id) ? `Ke-${ke.get(m.id)}` : 'Dibatalkan'), h('div', { class: 'meta-line' }, fmtDate(m.meeting_date, false))),
        h('td', null, agendaById.get(d.agenda_item_id)?.title || '-'),
        h('td', null, badge(L.decisionKind[d.kind], d.kind === 'keputusan' ? 'ok' : 'info')),
        h('td', { class: 'pre' }, d.content),
        h('td', null, d.decided_by ? h('div', null, pName(d.decided_by)) : null, d.concluded_by ? h('div', { class: 'meta-line' }, 'Kesimpulan: ' + pName(d.concluded_by)) : null),
        h('td', { class: 'pre small' }, d.basis || ''));
    })))) : empty('Belum ada keputusan.');

  const actionTable = () => {
    const rows = [...actions, ...T.acts].sort((a, b) => (a.status === 'selesai') - (b.status === 'selesai') || String(a.due_date || '9').localeCompare(String(b.due_date || '9')));
    const letterOf = (a) => T.letters.find((l) => l.id === a.letter_id);
    return h('div', null,
      topicActs && T.editable ? h('div', { class: 'btn-row no-print', style: 'margin-bottom:10px' }, btn('+ Tindak lanjut', () => editTopicAction(id).then((r) => r && rerender()).catch(showError))) : null,
      rows.length ? h('div', { class: 'table-wrap' }, h('table', null,
        h('thead', null, h('tr', null, ['Tugas', 'PIC', 'Tenggat', 'Status', 'Asal', 'Catatan progres'].map((x) => h('th', null, x)))),
        h('tbody', null, rows.map((a) => h('tr', null, h('td', { class: 'pre' }, a.task), h('td', null, a.pic || '-'), h('td', null, a.due_date ? fmtDate(a.due_date, false) : '-', dueBadge(a)),
          h('td', null, badge(L.actionStatus[a.status], actionClass[a.status])),
          h('td', null, a.meeting_id ? h('a', { href: `#/meeting/${a.meeting_id}` }, sebutRapat(ke.get(a.meeting_id)))
            : [letterOf(a) ? letterLabel(letterOf(a)) : 'Topik', T.editable ? h('div', { class: 'no-print', style: 'margin-top:4px' }, btn('Perbarui', () => editTopicAction(id, a).then((r) => r && rerender()).catch(showError), 'btn-sm')) : null]),
          h('td', { class: 'pre small' }, a.progress_note || '')))))) : empty('Belum ada tindak lanjut.'));
  };

  const peopleTable = () => people.size ? h('div', { class: 'table-wrap' }, h('table', null,
    h('thead', null, h('tr', null, ['Nama', 'Jabatan / Unit', 'Peran', 'Kehadiran', 'Usulan', 'Memutuskan / menyimpulkan'].map((x) => h('th', null, x)))),
    h('tbody', null, [...people.values()].sort((a, b) => b.attended - a.attended).map((p) => h('tr', null,
      h('td', { class: 'who' }, p.name), h('td', null, [p.position, p.organization].filter(Boolean).join(' — ') || '-'),
      h('td', null, [...p.roles].join(', ')), h('td', null, `${p.attended} / ${p.invited} rapat`), h('td', null, p.proposals), h('td', null, p.decided)))))) : empty('Belum ada data peserta.');

  /** Pegangan bagi pengganti atau anggota baru: posisi sekarang, yang belum terjawab, yang harus dikerjakan, lalu latarnya. */
  const overview = () => {
    const terbuka = T.issues.filter(isuTerbuka);
    const dekat = openActs.filter((a) => a.due_date).sort((a, b) => a.due_date.localeCompare(b.due_date)).slice(0, 3);
    return h('div', null,
      journeyMap(T, decisions),
      positionCard(T, lastFinal ? lastFinal : null),
      terbuka.length ? h('div', { class: 'card' },
        h('div', { class: 'card-head' }, h('h3', null, `Belum terjawab (${terbuka.length})`), h('a', { class: 'small no-print', href: `#/topic/${id}?tab=issues` }, 'Lihat semua isu')),
        terbuka.slice(0, 5).map((i) => h('div', { class: 'baris-isu' }, h('div', null, i.pertanyaan, h('div', { class: 'meta-line' }, i.penjawab ? `Yang berwenang menjawab: ${i.penjawab}` : 'Belum ditentukan siapa yang menjawab')), badge(L.issueStatus[i.status], issueClass[i.status])))) : null,
      dekat.length ? h('div', { class: 'card' },
        h('div', { class: 'card-head' }, h('h3', null, 'Tenggat terdekat'), h('a', { class: 'small no-print', href: `#/topic/${id}?tab=actions` }, 'Lihat semua tindak lanjut')),
        dekat.map((a) => h('div', { class: 'baris-isu' }, h('div', null, a.task, h('div', { class: 'meta-line' }, [a.pic, fmtDate(a.due_date, false)].filter(Boolean).join(', '))), dueBadge(a)))) : null,
      h('div', { class: 'card' },
        h('h3', null, 'Latar belakang'),
        topic.background ? pre(topic.background, 'prose') : h('p', { class: 'muted' }, T.editable ? 'Belum diisi. Pilih "Lainnya", lalu "Ubah topik" untuk menambahkan konteks bagi anggota baru.' : 'Belum diisi.'),
        h('p', { class: 'muted small gap-top' }, `${[...ke.values()].filter(Boolean).length} rapat, ${decisions.length} keputusan dan kesimpulan, ${openActs.length} tindak lanjut terbuka. `,
          'Baru di topik ini? Baca halaman ini dulu, lalu Lini masa dari atas ke bawah.')));
  };

  return h('div', null,
    h('div', { class: 'breadcrumb' }, h('a', { href: '#/' }, 'Beranda'), ' / Topik'),
    h('div', { class: 'page-head' },
      h('div', null, h('h1', null, topic.title), topic.description ? h('p', { class: 'lead' }, topic.description) : null,
        h('div', { class: 'btn-row' }, badge(L.topicStatus[topic.status], topic.status === 'aktif' ? 'ok' : ''), (topic.nadine_tags || []).map((t) => badge(`Tag ${t}`)))),
      h('div', { class: 'actions no-print' },
        T.editable ? btn([icon('upload'), 'Rapat dari dokumen'], () => meetingFromDocuments(id).catch(showError), 'btn-primary') : null,
        letters && T.editable ? btn([icon('letter'), 'Tempel dari Nadine'], () => pasteLetters({ topicId: id }).catch(showError)) : null,
        T.editable ? menu('Lainnya',
          btn('Rapat manual', () => newMeeting(id).catch(showError)),
          btn('Ubah topik', editTopic),
          btn('Cetak topik', () => window.print()),
          isAdmin() ? btn('Hapus topik', delTopic, 'btn-danger') : null) : btn([icon('print'), 'Cetak topik'], () => window.print()))),
    bukanAnggota(topic, T.permintaan.some((r) => r.user_id === state.session.user.id)),
    T.editable && T.permintaan.length ? h('div', { class: 'notice info final-note no-print' }, h('div', null, `${T.permintaan.length} orang meminta bergabung ke tim topik ini.`), btn('Lihat permintaan', () => { document.querySelector('.tabs button[data-id="team"]')?.click(); document.querySelector('.tab-panel[data-id="team"] .jump')?.scrollIntoView({ block: 'start' }); })) : null,
    tabs('topic:' + id, [
      { id: 'overview', label: 'Gambaran umum', render: overview },
      { id: 'journey', label: 'Lini masa', render: journey },
      { id: 'issues', label: 'Isu', count: T.siap ? T.issues.filter(isuTerbuka).length : null, render: () => (T.siap ? tabIssues(T) : lettersNotReady()) },
      { id: 'decisions', label: 'Keputusan', count: decisions.length, render: decisionTable },
      { id: 'actions', label: 'Tindak lanjut', count: openActs.length, render: actionTable },
      { id: 'letters', label: 'Naskah & dokumen', count: letters ? T.letters.length + T.docs.length : null, render: () => tabBerkas(T, !!letters) },
      { id: 'people', label: 'Pihak terlibat', count: people.size, render: peopleTable },
      { id: 'team', label: 'Tim', count: tim?.length ?? null, render: () => tabTim(T) },
    ]));
}

// =====================================================================
// Berkas perkara per topik: lini masa, isu, posisi terkini, dokumen berversi
// =====================================================================
const PETUNJUK_KETIK = 'Jangan menyalin isi naskah rahasia atau terbatas ke sini. Isi yang dihapus tetap tersimpan di jejak audit.';
/** Teks yang diketik atau ditempel ikut diperiksa, sama seperti file. */
function tolakTertutup(v) {
  if (Object.values(v).some((x) => typeof x === 'string' && naskahTertutup(x))) throw new Error('Teks ini bertanda rahasia atau terbatas, jadi tidak disimpan di NALAR.');
  return v;
}
const lalu = (p) => p.then((r) => r && rerender()).catch(showError);

/** Rapat atau surat yang menjadi sumber sebuah jawaban atau catatan isu. tanggal: nama isian tanggal yang dipakai untuk menyarankan yang berdekatan. */
const sourceField = (T, label, tanggal) => ({ name: 'sumber', label, type: 'sumber', full: true, tanggal, baris: [
  ...T.meetings.map((m) => ({ nilai: `m:${m.id}`, jenis: 'rapat', no: T.ke.get(m.id) || '–', judul: m.title, ket: T.sebut(m), waktu: fmtDate(m.meeting_date, false), tanggal: m.meeting_date })),
  ...T.letters.map((l) => ({ nilai: `l:${l.id}`, jenis: 'naskah', judul: l.hal, ket: letterLabel(l), waktu: letterDate(l), tanggal: l.tanggal })),
].sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '')) });
/** Pengganti kotak pilihan bawaan, yang di HP menutup layar dan memotong judul: dicari dengan mengetik, dikelompokkan per bulan. */
function pilihSumber(f, input, id, inputs) {
  const tombol = h('button', { type: 'button', id, class: 'pilih', 'aria-haspopup': 'dialog', onclick: () => buka() });
  const isi = (x) => [h('span', { class: `pilih-tanda ${x.jenis}`, 'aria-hidden': 'true' }, x.no ?? icon('letter')),
    h('span', { class: 'pilih-isi' }, h('b', null, x.judul), h('small', null, `${x.ket} · ${x.waktu}`))];
  const tampil = () => { const x = f.baris.find((y) => y.nilai === input.value);
    setKids(tombol, x ? isi(x) : h('span', { class: 'pilih-isi muted' }, f.baris.length ? 'Cari rapat atau naskah' : 'Belum ada rapat atau naskah'), icon(x ? 'down' : 'search')); };
  const buka = () => {
    let jenis = ''; let hasil = [];
    const ambil = (nilai) => { input.value = nilai; tampil(); shell.close(); tombol.focus(); };
    const baris = (x) => h('button', { type: 'button', class: 'pilih-baris', 'aria-pressed': String(x.nilai === input.value), onclick: () => ambil(x.nilai) },
      isi({ ...x, judul: tandai(x.judul, cari.value), ket: x.ket }), x.nilai === input.value ? icon('check') : null);
    const cari = h('input', { type: 'search', 'aria-label': 'Cari rapat atau naskah', placeholder: 'Judul, nomor, atau bulan', enterkeyhint: 'search', oninput: () => gambar(),
      onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); if (hasil.length === 1) ambil(hasil[0].nilai); else cari.blur(); } } });
    const chips = h('div', { class: 'btn-row', role: 'group', 'aria-label': 'Saring pilihan' }); const daftar = h('div', { class: 'pilih-daftar' });
    const gambar = () => {
      hasil = f.baris.filter((x) => (!jenis || x.jenis === jenis) && cocok(cari.value, x.judul, x.ket, x.waktu, x.tanggal ? fmtDate(x.tanggal) : null));
      setKids(chips, [['', 'Semua'], ['rapat', 'Rapat'], ['naskah', 'Naskah']].map(([k, label]) => { const n = f.baris.filter((x) => !k || x.jenis === k).length;
        return n ? h('button', { type: 'button', class: 'btn-sm chip' + (k === jenis ? ' on' : ''), 'aria-pressed': String(k === jenis), onclick: () => { jenis = k; gambar(); } }, `${label} (${n})`) : null; }));
      const dekat = cari.value.trim() || hasil.length <= 5 ? [] : terdekat(hasil, inputs[f.tanggal]?.value);
      let bulan = '';
      setKids(daftar, dekat.length ? [h('h4', null, 'Paling dekat dengan tanggal yang Anda isi'), dekat.map(baris)] : null,
        hasil.filter((x) => !dekat.includes(x)).map((x) => { const b = x.tanggal ? new Date(`${x.tanggal}T00:00:00`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) : 'Tanpa tanggal';
          const judul = b === bulan ? null : h('h4', null, b); bulan = b; return [judul, baris(x)]; }),
        hasil.length ? null : empty('Tidak ada yang cocok. Coba satu kata saja, misalnya nama bulannya.'));
      daftar.scrollTop = 0;
    };
    gambar();
    const shell = modalShell({ title: 'Pilih rapat atau naskah', fokus: layarSentuh() ? '.modal-head button' : null, onclose: () => tombol.focus(),
      body: [h('div', { class: 'pilih-kepala' }, h('div', { class: 'cari-kotak' }, icon('search'), cari), chips), daftar],
      footer: input.value ? h('button', { type: 'button', onclick: () => ambil('') }, 'Kosongkan pilihan') : null });
    shell.modal.classList.add('modal-pilih');
  };
  tampil();
  return h('div', null, input, tombol);
}
/** Memilih orang dari daftar pengguna, boleh lebih dari satu. Nilainya id yang dipisah koma. kecuali: id yang tidak ditawarkan. */
function pilihOrang(f, input, id) {
  const calon = state.orang.filter((o) => o.role !== 'pending' && !f.kecuali?.includes(o.id));
  const terpilih = () => idOrang(input.value);
  const tombol = h('button', { type: 'button', id, class: 'pilih', 'aria-haspopup': 'dialog', onclick: () => buka() });
  const tampil = () => { const n = terpilih().map(personName);
    setKids(tombol, h('span', { class: 'pilih-isi' + (n.length ? '' : ' muted') }, n.length ? n.join(', ') : calon.length ? 'Pilih orang' : 'Belum ada pengguna lain'), icon(n.length ? 'down' : 'search')); };
  const buka = () => {
    const pilih = new Set(terpilih()); let hasil = [];
    const ubah = (o) => { if (pilih.has(o.id)) pilih.delete(o.id); else { if (f.satu) pilih.clear(); pilih.add(o.id); } gambar(); };
    const cari = h('input', { type: 'search', 'aria-label': 'Cari orang', placeholder: 'Nama, jabatan, atau unit', enterkeyhint: 'search', oninput: () => gambar(),
      onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); if (hasil.length === 1) ubah(hasil[0]); } } });
    const daftar = h('div', { class: 'pilih-daftar orang' }); const selesai = btn('Selesai', () => { input.value = [...pilih].join(','); tampil(); shell.close(); tombol.focus(); }, 'btn-primary');
    const gambar = () => {
      hasil = calon.filter((o) => cocok(cari.value, o.nama, o.email, o.jabatan, o.unit));
      setKids(daftar, hasil.map((o) => h('button', { type: 'button', class: 'pilih-baris', 'aria-pressed': String(pilih.has(o.id)), onclick: () => ubah(o) },
        h('span', { class: 'pilih-tanda' }, pilih.has(o.id) ? icon('check') : o.nama.trim()[0]?.toUpperCase()),
        h('span', { class: 'pilih-isi' }, h('b', null, tandai(o.nama, cari.value)), h('small', null, [o.jabatan, o.unit].filter(Boolean).join(', ') || o.email)))),
        hasil.length ? null : empty(calon.length ? 'Tidak ada yang cocok. Orang yang belum disetujui admin tidak muncul di sini.' : 'Belum ada pengguna lain yang disetujui admin.'));
      selesai.textContent = pilih.size ? `Pilih ${pilih.size} orang` : 'Selesai';
    };
    gambar();
    const shell = modalShell({ title: f.label, fokus: layarSentuh() ? '.modal-head button' : null, onclose: () => tombol.focus(),
      body: [h('div', { class: 'pilih-kepala' }, h('div', { class: 'cari-kotak' }, icon('search'), cari)), daftar], footer: selesai });
    shell.modal.classList.add('modal-pilih');
  };
  tampil();
  return h('div', null, input, tombol);
}
const idOrang = (v) => (v || '').split(',').filter(Boolean);

/** Pemilih PIC: anggota tim dari daftar, atau orang dan unit lain yang diketik. */
function pilihPic(f, input, id) {
  const LAIN = 'lain'; const saya = state.session.user.id;
  const pilih = h('select', { id, onchange: () => { input.value = pilih.value === LAIN ? ketik.value : pilih.value; ketik.hidden = pilih.value !== LAIN; if (!ketik.hidden) ketik.focus(); } },
    h('option', { value: '' }, 'Belum ditentukan'),
    f.tim.map((x) => h('option', { value: `akun:${x}` }, personName(x) + (x === saya ? ' (Anda)' : ''))),
    h('option', { value: LAIN }, 'Orang atau unit lain…'));
  const ketik = h('input', { type: 'text', style: 'margin-top:8px', list: f.list, placeholder: 'Nama orang atau unit', 'aria-label': 'Nama orang atau unit lain', oninput: () => { input.value = ketik.value; } });
  const tampil = () => { const akun = input.value.startsWith('akun:'); pilih.value = akun || !input.value ? input.value : LAIN; ketik.value = akun ? '' : input.value; ketik.hidden = pilih.value !== LAIN; };
  f.onchange = tampil; // formModal memanggilnya saat isian dikosongkan untuk catatan berikutnya
  tampil();
  return h('div', null, input, pilih, ketik);
}
/** Isian PIC. Selama kolom pic_user belum ada di database, isiannya tetap satu kotak teks. */
async function isianPic(topicId, list) {
  state.picSiap ||= !!(await runOptional(sb.from('action_items').select('pic_user').limit(1)));
  const tim = state.picSiap ? await run(sb.from('topic_members').select('user_id').eq('topic_id', topicId).order('created_at')) : [];
  return { name: 'pic', label: 'Penanggung jawab (PIC)', list, ...(tim.length ? { type: 'pic', tim: tim.map((x) => x.user_id) } : {}) };
}
const isiPic = (f, a) => (f.type === 'pic' ? { ...a, pic: nilaiPic(a, f.tim) } : a);
const simpanPic = (f, v) => (f.type === 'pic' ? { ...v, ...pecahPic(v.pic, personName) } : v);
const sourceOf = (x) => (x?.meeting_id ? `m:${x.meeting_id}` : x?.letter_id ? `l:${x.letter_id}` : '');
const splitSource = ({ sumber, ...v }) => ({ ...v, meeting_id: sumber?.startsWith('m:') ? sumber.slice(2) : null, letter_id: sumber?.startsWith('l:') ? sumber.slice(2) : null });
function sourceLink(T, x) {
  const m = x.meeting_id && T.meetings.find((y) => y.id === x.meeting_id); const l = x.letter_id && T.letters.find((y) => y.id === x.letter_id);
  if (m) return h('a', { href: `#/meeting/${m.id}` }, T.sebut(m));
  return l ? `Naskah ${letterLabel(l)}` : null;
}
/** Isu yang dijawab atau dibahas dalam sebuah rapat atau naskah. */
function issueLinks(T, kolom, id) {
  const dijawab = T.issues.filter((i) => !isuTerbuka(i) && i[kolom] === id);
  const dibahas = T.issues.filter((i) => !dijawab.includes(i) && T.notes.some((n) => n.issue_id === i.id && n[kolom] === id));
  if (!dijawab.length && !dibahas.length) return null;
  const baris = (label, isu) => isu.length ? h('div', null, h('b', null, `${label}: `), isu.map((i) => short(i.pertanyaan, 90)).join('; ')) : null;
  return h('div', { class: 'small', style: 'margin:6px 0' }, baris('Menjawab isu', dijawab), baris('Membahas isu', dibahas));
}

function timelineTab(T, meetingCard, graphic) {
  const { baris, tanpaTanggal } = susunLiniMasa({ meetings: T.meetings, letters: T.letters, events: T.events, documents: T.docs, undangan: new Set(T.meetingOf.keys()) });
  const editable = T.editable && T.siap;
  const kecil = (jenis, x, waktu, ...isi) => h('div', { class: `tl-item kecil ${jenis}`, id: 'tl-' + x.id }, h('div', { class: 'tl-dot' }),
    h('div', { class: 'tl-num' }, `${waktu} · ${L.timeline[jenis]}`), isi);
  const gambar = {
    rapat: meetingCard,
    naskah: (l) => kecil('naskah', l, letterDate(l), h('a', { class: 'who', href: `#/topic/${T.topic.id}?tab=letters` }, l.hal), h('div', { class: 'meta-line' }, `${letterLabel(l)} · ${L.letterKind[l.jenis]}`), l.note ? h('div', { class: 'pre small' }, l.note) : null, issueLinks(T, 'letter_id', l.id)),
    peristiwa: (e) => kecil('peristiwa', e, labelWaktu(e), h('div', { class: 'baris-isu' }, h('div', null, h('div', { class: 'pre' }, e.isi), e.sumber ? h('div', { class: 'meta-line' }, `Sumber: ${e.sumber}`) : null),
      editable ? btn('Ubah', () => lalu(editEvent(T, e)), 'btn-sm no-print') : null)),
    dokumen: (d) => { const f = T.files.find((x) => x.document_id === d.id);
      return kecil('dokumen', d, fmtDate(d.tanggal, false), h('div', { class: 'who' }, d.judul), h('div', { class: 'meta-line' }, `${L.docKind[d.jenis]}${f ? ` · versi ${f.versi}` : ''}`), d.note ? h('div', { class: 'pre small' }, d.note) : null,
        f ? h('div', { class: 'no-print', style: 'margin-top:4px' }, btn('Buka', () => openStored(f), 'btn-sm')) : null); },
  };
  const ada = Object.keys(L.timeline).filter((k) => baris.some((b) => b.jenis === k));
  const box = h('div', { class: 'timeline' }); const chips = h('div', { class: 'btn-row saring-lini', role: 'group', 'aria-label': 'Saring lini masa' }); let jenis = '';
  const draw = () => {
    setKids(chips, ada.length > 1 ? [['', 'Semua', baris.length], ...ada.map((k) => [k, L.timeline[k], baris.filter((b) => b.jenis === k).length])].map(([k, label, n]) => {
      const b = btn(`${label} (${n})`, () => { jenis = k; draw(); }, 'btn-sm chip' + (k === jenis ? ' on' : '')); b.setAttribute('aria-pressed', String(k === jenis)); return b;
    }) : null);
    let kelompok = '';
    setKids(box, baris.filter((b) => !jenis || b.jenis === jenis).map((b) => {
      const judul = b.kelompok === kelompok ? null : h('h3', { class: 'tl-bulan' }, b.kelompok); kelompok = b.kelompok;
      return [judul, gambar[b.jenis](b.data)];
    }));
  };
  draw();
  return h('div', null, graphic,
    ada.length > 1 || editable ? h('div', { class: 'card-head no-print' }, chips, editable ? btn('+ Peristiwa', () => lalu(editEvent(T))) : null) : null,
    baris.length ? box : h('div', { class: 'card' }, empty('Belum ada rapat atau catatan pada topik ini.')),
    tanpaTanggal ? h('p', { class: 'muted small' }, `${tanpaTanggal} catatan belum bertanggal, jadi tidak tampil di sini. Lihat tab Naskah & dokumen.`) : null);
}
/** Buka tab Lini masa tepat di satu kejadian. */
function keLiniMasa(id) {
  document.querySelector('.tabs button[data-id="journey"]')?.click();
  if (!document.getElementById('tl-' + id)) document.querySelector('.saring-lini button')?.click(); // tertutup saringan: kembali ke Semua
  const el = document.getElementById('tl-' + id); if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600);
}
/** Perjalanan topik sebagai satu garis berkelok. Titiknya diketuk, atau diputar dari awal; garis terisi sampai titik yang sedang dibaca. */
const JALUR_MAX = 40;
function journeyMap(T, decisions) {
  const susun = (letters) => susunLiniMasa({ meetings: T.meetings, letters, events: T.events, documents: T.docs, undangan: new Set(T.meetingOf.keys()) }).baris;
  let semua = susun([]); if (semua.length < 2) semua = susun(T.letters); // topik yang baru berisi surat tetap punya garis
  if (semua.length < 2) return null;
  const baris = semua.slice(-JALUR_MAX); const n = baris.length; const kini = todayISO();
  const nanti = baris.findIndex((x) => x.tanggal > kini); const terakhir = nanti < 0 ? n - 1 : Math.max(0, nanti - 1);
  const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches; const pertama = !ui.jalur.has(T.topic.id);
  const svgEl = (tag, attr) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attr) e.setAttribute(k, attr[k]); return e; };
  const svg = svgEl('svg', { 'aria-hidden': 'true' }); const lewat = svgEl('path', { class: 'jalur-lewat' }); const jalan = svgEl('circle', { class: 'jalur-jalan', r: 6 });
  let pilih = pertama && !tenang ? 0 : terakhir; let panjang = []; let di = 0; let gerak = 0; let jadwal = 0; let lebar = 0;

  const waktu = (x) => (x.jenis === 'peristiwa' ? labelWaktu(x.data) : x.jenis === 'naskah' ? letterDate(x.data) : fmtDate(x.tanggal, false));
  const judul = (x) => ({ rapat: 'title', naskah: 'hal', peristiwa: 'isi', dokumen: 'judul' })[x.jenis];
  const pendek = (x, i) => { const d = new Date(`${x.tanggal}T00:00:00`); const kasar = x.jenis === 'peristiwa' && x.data.ketelitian;
    const tahunBaru = !i || baris[i - 1].tanggal.slice(0, 4) !== x.tanggal.slice(0, 4);
    if (kasar === 'tahun') return x.tanggal.slice(0, 4);
    return [d.toLocaleDateString('id-ID', kasar === 'bulan' ? { month: 'short' } : { day: 'numeric', month: 'short' }), tahunBaru ? h('small', null, x.tanggal.slice(0, 4)) : null]; };
  const titik = baris.map((x, i) => h('button', { type: 'button', class: `jalur-titik ${x.jenis}${x.tanggal > kini ? ' nanti' : ''}`, 'aria-label': `${L.timeline[x.jenis]}, ${waktu(x)}: ${short(x.data[judul(x)], 90)}`, onclick: () => { berhenti(); ke(i); } },
    h('i', null, x.jenis === 'rapat' ? T.ke.get(x.data.id) || '–' : null), h('span', null, pendek(x, i))));
  const bidang = h('div', { class: 'jalur-bidang', role: 'group', 'aria-label': 'Titik perjalanan topik' }, svg, titik);
  const info = h('div', { class: 'jalur-info' });
  const mundur = h('button', { type: 'button', 'aria-label': 'Titik sebelumnya', onclick: () => { berhenti(); ke(pilih - 1); } }, icon('left'));
  const maju = h('button', { type: 'button', 'aria-label': 'Titik berikutnya', onclick: () => { berhenti(); ke(pilih + 1); } }, icon('right'));
  const putar = h('button', { type: 'button', class: 'jalur-putar', onclick: () => { if (jadwal) return berhenti(); if (pilih === n - 1) ke(0); mulai(); } });
  const label = () => setKids(putar, icon(jadwal ? 'pause' : 'play'), jadwal ? 'Jeda' : 'Putar dari awal');
  const berhenti = () => { clearTimeout(jadwal); jadwal = 0; label(); };
  /** Diputar sendiri; berhenti bila halamannya ditinggalkan atau tabnya disembunyikan. */
  const mulai = (jeda = 2600) => { clearTimeout(jadwal); jadwal = setTimeout(() => { if (!bidang.isConnected || !bidang.offsetWidth || pilih >= n - 1) return berhenti(); ke(pilih + 1); if (pilih < n - 1) mulai(jeda); else berhenti(); }, jeda); label(); };

  const letak = (p) => { di = p; lewat.style.strokeDashoffset = panjang.at(-1) - p; const q = lewat.getPointAtLength(p); jalan.setAttribute('cx', q.x); jalan.setAttribute('cy', q.y); };
  const ke = (i, lama = 520) => {
    pilih = Math.max(0, Math.min(n - 1, i)); const x = baris[pilih];
    titik.forEach((t, j) => { t.classList.toggle('dilewati', j <= pilih); t.classList.toggle('dipilih', j === pilih); if (j === pilih) t.setAttribute('aria-current', 'step'); else t.removeAttribute('aria-current'); });
    mundur.disabled = pilih === 0; maju.disabled = pilih === n - 1;
    const kep = x.jenis === 'rapat' ? decisions.filter((d) => d.meeting_id === x.data.id) : []; const teks = x.data[judul(x)];
    const isi = x.jenis === 'rapat' ? kep[0]?.content || x.data.summary || (x.data.status !== 'final' && T.jadwal.get(x.data.id)?.alasan) : x.jenis === 'peristiwa' ? null : x.data.note;
    setKids(info, h('div', { class: 'jalur-isi' },
      h('div', { class: 'meta-line' }, [x.jenis === 'rapat' ? T.sebut(x.data) : L.timeline[x.jenis], waktu(x), T.jadwal.get(x.data.id)?.status === 'ditunda' && x.data.status !== 'final' ? 'ditunda' : x.tanggal > kini && (x.jenis !== 'rapat' || T.ke.get(x.data.id)) ? 'akan datang' : null].filter(Boolean).join(' · ')),
      x.jenis === 'rapat' ? h('a', { class: 'who', href: `#/meeting/${x.data.id}` }, teks) : h('div', { class: 'who' }, short(teks, 180)),
      isi ? h('p', { class: 'small' }, kep.length ? h('b', null, `${L.decisionKind[kep[0].kind]}: `) : null, short(isi, 150)) : null,
      kep.length > 1 ? h('div', { class: 'meta-line' }, `dan ${kep.length - 1} keputusan atau kesimpulan lain`) : null),
    h('button', { type: 'button', class: 'tautan', onclick: () => keLiniMasa(x.data.id) }, 'Lihat di lini masa', icon('right')));
    if (!panjang.length) return;
    cancelAnimationFrame(gerak); const dari = di; const tuju = panjang[pilih];
    if (tenang || !lama) return letak(tuju);
    const awal = performance.now(); const langkah = (t) => { const p = Math.min(1, Math.max(0, (t - awal) / lama)); letak(dari + (tuju - dari) * (1 - (1 - p) ** 3)); if (p < 1 && bidang.isConnected) gerak = requestAnimationFrame(langkah); };
    gerak = requestAnimationFrame(langkah);
  };
  /** Letak titik mengikuti lebar layar; dihitung saat tabnya tampak dan setiap kali lebarnya berubah. */
  const tata = () => {
    const w = bidang.clientWidth; if (!w || w === lebar) return; const baru = !lebar; lebar = w;
    const { titik: t, ruas, tinggi } = tataJalur(n, w); bidang.style.height = `${tinggi}px`; svg.setAttribute('width', w); svg.setAttribute('height', tinggi);
    t.forEach((p, i) => { titik[i].style.left = `${p.x}px`; titik[i].style.top = `${p.y}px`; });
    const batas = nanti < 0 ? n : Math.max(1, nanti);
    const garis = [svgEl('path', { class: 'jalur-dasar', d: ruas.slice(0, batas).join('') })];
    if (batas < n) garis.push(svgEl('path', { class: 'jalur-dasar nanti', d: `M${t[batas - 1].x} ${t[batas - 1].y}${ruas.slice(batas).join('')}` }));
    svg.replaceChildren(...garis, lewat, jalan);
    panjang = ruas.map((_, i) => { lewat.setAttribute('d', ruas.slice(0, i + 1).join('')); return i ? lewat.getTotalLength() : 0; });
    lewat.style.strokeDasharray = panjang.at(-1);
    if (baru && pertama && !tenang) { ui.jalur.add(T.topic.id); letak(0); setTimeout(() => { if (pilih === 0 && !jadwal) ke(terakhir, Math.min(2400, 500 + terakhir * 130)); }, 450); } else { cancelAnimationFrame(gerak); letak(panjang[pilih]); }
  };
  ke(pilih, 0); label(); new ResizeObserver(tata).observe(bidang);
  const ada = Object.keys(L.timeline).filter((k) => baris.some((x) => x.jenis === k));
  return h('section', { class: 'card jalur no-print', 'aria-label': 'Perjalanan topik' },
    h('div', { class: 'card-head' }, h('h3', null, 'Perjalanan topik'), ada.length > 1 ? h('div', { class: 'jalur-kunci' }, ada.map((k) => h('span', { class: k }, h('i'), L.timeline[k]))) : null),
    semua.length > n ? h('p', { class: 'muted small' }, `${n} kejadian terakhir. ${semua.length - n} yang lebih lama ada di tab Lini masa.`) : null,
    bidang, info, h('div', { class: 'jalur-tombol' }, mundur, putar, maju));
}
function editEvent(T, e) {
  return editOrDelete({
    title: e ? 'Ubah peristiwa' : 'Tambah peristiwa', lagi: !e, values: e || { tanggal: todayISO(), ketelitian: 'hari' },
    intro: e ? null : `Untuk kejadian yang tidak berupa rapat atau surat, misalnya aturan mulai berlaku, berita, atau kesepakatan lisan. ${PETUNJUK_KETIK}`,
    fields: [{ name: 'isi', label: 'Apa yang terjadi', type: 'textarea', rows: 3, required: true },
      { name: 'tanggal', label: 'Tanggal', type: 'date', required: true }, { name: 'sampai', label: 'Sampai tanggal (bila berlangsung beberapa hari)', type: 'date' },
      { name: 'ketelitian', label: 'Yang diketahui', type: 'select', options: opts(L.eventPrecision), hint: 'Bila hanya tahunnya yang diketahui, pilih tanggal mana saja di tahun itu.' },
      { name: 'sumber', label: 'Sumber', placeholder: 'mis. pemberitaan, bahan paparan' }],
    onSubmit: async (v) => { const x = rapikanPeristiwa(tolakTertutup(v)); await run(e ? sb.from('topic_events').update(x).eq('id', e.id) : sb.from('topic_events').insert({ ...x, topic_id: T.topic.id })); return true; },
  }, 'peristiwa ini', 'topic_events', e);
}

/** Posisi terkini bertanggal. Memperbarui berarti menulis posisi baru, sehingga posisi lama tetap bisa dibaca. */
function positionCard(T, terakhir) {
  const [kini, ...lama] = T.positions; const editable = T.editable && T.siap;
  if (!kini) return terakhir || editable ? h('div', { class: 'card' },
    h('div', { class: 'card-head' }, h('h3', null, 'Posisi terkini'), editable ? btn('Tulis posisi', () => lalu(editPosition(T)), 'btn-sm no-print') : null),
    terakhir ? [h('p', { class: 'meta-line' }, 'Dari ringkasan ', h('a', { href: `#/meeting/${terakhir.id}` }, T.sebut(terakhir)), `, ${fmtDate(terakhir.meeting_date, false)}`), pre(terakhir.summary, 'prose')]
      : h('p', { class: 'muted' }, 'Tulis dalam beberapa kalimat: sudah sampai mana, dan apa yang ditunggu.')) : null;
  return h('div', { class: 'card' },
    h('div', { class: 'card-head' }, h('h3', null, `Posisi per ${fmtDate(kini.per_tanggal, false)}`),
      editable ? h('div', { class: 'btn-row no-print' }, btn('Perbaiki tulisan', () => lalu(editPosition(T, kini)), 'btn-sm'), btn('Tulis posisi baru', () => lalu(editPosition(T)), 'btn-sm btn-primary')) : null),
    pre(kini.isi, 'prose'), h('div', { class: 'meta-line' }, `Ditulis ${personName(kini.created_by)}`),
    lama.length ? h('details', { class: 'lipat no-print' }, h('summary', null, `${lama.length} posisi sebelumnya`),
      lama.map((p) => h('div', { class: 'gap-top' }, h('div', { class: 'tl-num' }, fmtDate(p.per_tanggal, false)), pre(p.isi, 'prose small'),
        editable ? btn('Ubah', () => lalu(editPosition(T, p)), 'btn-sm') : null))) : null);
}
function editPosition(T, p) {
  return editOrDelete({
    title: p ? 'Perbaiki tulisan posisi' : 'Tulis posisi baru', wide: true, values: p || { per_tanggal: todayISO(), isi: T.positions[0]?.isi },
    intro: p ? null : `${T.positions.length ? 'Isinya diawali posisi terakhir; ubah seperlunya. Posisi lama tetap tersimpan. ' : ''}${PETUNJUK_KETIK}`,
    fields: [{ name: 'per_tanggal', label: 'Posisi per tanggal', type: 'date', required: true },
      { name: 'isi', label: 'Sudah sampai mana, dan apa yang ditunggu', type: 'textarea', rows: 8, required: true }],
    onSubmit: (v) => run(p ? sb.from('topic_positions').update(tolakTertutup(v)).eq('id', p.id) : sb.from('topic_positions').insert({ ...tolakTertutup(v), topic_id: T.topic.id })).then(() => true),
  }, 'posisi ini', 'topic_positions', p);
}
/** Setelah notulen disahkan: ajak menulis posisi terkini topiknya, boleh dilewati. Isinya diawali kesimpulan rapat itu. */
async function posisiUsaiRapat({ m, decs, siblings }) {
  const posisi = await runOptional(sb.from('topic_positions').select('per_tanggal,isi').eq('topic_id', m.topic_id).order('per_tanggal', { ascending: false }).order('created_at', { ascending: false }).limit(1));
  if (!posisi || !perluPosisi(m, posisi[0], siblings)) return;
  const isi = decs.map((d) => d.content.trim()).filter(Boolean);
  const r = await formModal({
    title: 'Topik ini sudah sampai mana?', wide: true, submitLabel: 'Simpan posisi', batalLabel: 'Lewati',
    values: { per_tanggal: m.meeting_date, isi: isi.length > 1 ? isi.map((x) => `- ${x}`).join('\n') : isi[0] },
    intro: `Notulen sudah disahkan. Tulis posisi terkini topik "${m.topic?.title}", supaya yang lain tidak perlu membaca semua notulennya. Isinya diawali kesimpulan rapat ini; ubah seperlunya, atau lewati. ${PETUNJUK_KETIK}`,
    fields: [{ name: 'per_tanggal', label: 'Posisi per tanggal', type: 'date', required: true },
      { name: 'isi', label: 'Sudah sampai mana, dan apa yang ditunggu', type: 'textarea', rows: 8, required: true }],
    extra: () => posisi[0] ? h('details', { class: 'lipat' }, h('summary', null, `Posisi sebelumnya, per ${fmtDate(posisi[0].per_tanggal, false)}`), pre(posisi[0].isi, 'prose small')) : null,
    onSubmit: (v) => run(sb.from('topic_positions').insert({ ...tolakTertutup(v), topic_id: m.topic_id })).then(() => true),
  });
  if (r) toast('Posisi terkini tersimpan', 'ok');
}

function tabIssues(T) {
  const { editable } = T; const tambah = () => lalu(editIssue(T));
  const baris = (i) => {
    const terbuka = isuTerbuka(i); const catatan = T.notes.filter((n) => n.issue_id === i.id); const sumber = sourceLink(T, i);
    return h('article', { class: 'letter' },
      h('div', { class: 'baris-isu' }, h('div', { class: 'who' }, i.pertanyaan), badge(L.issueStatus[i.status], issueClass[i.status])),
      h('div', { class: 'meta-line' }, [i.penjawab ? `Yang berwenang menjawab: ${i.penjawab}` : null, `muncul ${fmtDate(i.dibuka_pada, false)}`].filter(Boolean).join(' · ')),
      i.penjelasan ? pre(i.penjelasan, 'small') : null,
      terbuka ? null : h('div', { class: 'decision' }, h('b', null, i.status === 'gugur' ? 'Alasan: ' : 'Jawaban: '), h('span', { class: 'pre' }, i.jawaban), h('div', { class: 'meta-line' }, fmtDate(i.ditutup_pada, false), sumber ? [' · ', sumber] : null)),
      catatan.length ? h('ul', { class: 'catatan-isu' }, catatan.map((n) => { const dari = sourceLink(T, n);
        return h('li', null, h('div', { class: 'baris-isu' }, h('div', null, h('span', { class: 'meta-line' }, fmtDate(n.tanggal, false), dari ? [' · ', dari] : null), h('div', { class: 'pre small' }, n.isi)),
          editable ? btn('Ubah', () => lalu(editIssueNote(T, i, n)), 'btn-sm no-print') : null)); })) : null,
      editable ? h('div', { class: 'btn-row no-print', style: 'margin-top:8px' }, btn('+ Catatan', () => lalu(editIssueNote(T, i)), 'btn-sm'),
        terbuka ? btn('Tandai terjawab', () => lalu(closeIssue(T, i)), 'btn-sm') : [btn('Ubah jawaban', () => lalu(closeIssue(T, i)), 'btn-sm'), btn('Buka lagi', () => lalu(reopenIssue(T, i)), 'btn-sm')],
        btn('Ubah', () => lalu(editIssue(T, i)), 'btn-sm')) : null);
  };
  const [buka, tutup] = [T.issues.filter(isuTerbuka), T.issues.filter((i) => !isuTerbuka(i)).reverse()];
  return h('div', null,
    h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', null, 'Belum terjawab'), editable ? btn('+ Isu', tambah, 'btn-sm btn-primary no-print') : null),
      buka.length ? buka.map(baris) : empty(T.issues.length ? 'Semua isu sudah terjawab.' : 'Belum ada isu. Catat di sini pertanyaan yang belum terjawab dan siapa yang berwenang menjawabnya.')),
    tutup.length ? h('div', { class: 'card' }, h('h3', null, 'Sudah selesai'), tutup.map(baris)) : null);
}
function editIssue(T, i) {
  const buka = !i || isuTerbuka(i);
  return editOrDelete({
    title: i ? 'Ubah isu' : 'Tambah isu', lagi: !i, wide: true, values: i || { status: 'terbuka', dibuka_pada: todayISO() }, intro: i ? null : PETUNJUK_KETIK,
    fields: [{ name: 'pertanyaan', label: 'Pertanyaan yang belum terjawab', type: 'textarea', rows: 2, required: true },
      { name: 'penjawab', label: 'Siapa yang berwenang menjawab', placeholder: 'mis. nama kementerian atau unit' }, { name: 'dibuka_pada', label: 'Muncul sejak', type: 'date', required: true },
      buka ? { name: 'status', label: 'Status', type: 'select', options: opts(L.issueStatus).filter(([k]) => ['terbuka', 'menunggu'].includes(k)), hint: 'Pilih "Menunggu jawaban" bila sudah ditanyakan.' } : null,
      { name: 'penjelasan', label: 'Penjelasan', type: 'textarea', rows: 4 }].filter(Boolean),
    onSubmit: (v) => run(i ? sb.from('topic_issues').update(tolakTertutup(v)).eq('id', i.id) : sb.from('topic_issues').insert({ ...tolakTertutup(v), topic_id: T.topic.id })).then(() => true),
  }, 'isu ini beserta catatannya', 'topic_issues', i);
}
function closeIssue(T, i) {
  return formModal({
    title: 'Jawaban isu', wide: true, intro: i.pertanyaan, values: isuTerbuka(i) ? { status: 'terjawab', ditutup_pada: todayISO() } : { ...i, sumber: sourceOf(i) },
    fields: [{ name: 'status', label: 'Hasil', type: 'select', options: opts(L.issueStatus).filter(([k]) => ['terjawab', 'gugur'].includes(k)) }, { name: 'ditutup_pada', label: 'Tanggal', type: 'date', required: true },
      { name: 'jawaban', label: 'Jawabannya, atau alasan tidak relevan lagi', type: 'textarea', rows: 4, required: true }, sourceField(T, 'Sumber jawaban (boleh dikosongkan)', 'ditutup_pada')],
    onSubmit: (v) => run(sb.from('topic_issues').update(splitSource(tolakTertutup(v))).eq('id', i.id)).then(() => true),
  });
}
/** Jawaban lama dipindahkan ke catatan dulu, supaya tidak hilang dari berkas. */
function reopenIssue(T, i) {
  return formModal({
    title: 'Buka lagi isu ini', intro: `${i.pertanyaan} Jawaban sebelumnya dipindahkan ke catatan isu.`, submitLabel: 'Buka lagi',
    fields: [{ name: 'alasan', label: 'Mengapa dibuka lagi', type: 'textarea', rows: 3, required: true }],
    onSubmit: async (v) => {
      tolakTertutup(v);
      const [c] = await run(sb.from('topic_issue_notes').insert({ topic_id: T.topic.id, issue_id: i.id, tanggal: todayISO(), isi: `Dibuka lagi: ${v.alasan}\nJawaban sebelumnya (${fmtDate(i.ditutup_pada, false)}): ${i.jawaban}`, meeting_id: i.meeting_id, letter_id: i.letter_id }).select('id'));
      try { await run(sb.from('topic_issues').update({ status: 'terbuka', ditutup_pada: null, jawaban: null, meeting_id: null, letter_id: null }).eq('id', i.id)); }
      catch (e) {
        // Balasan bisa hilang padahal isunya sudah terbuka; catatan berisi jawaban lama hanya dibuang bila isunya terbukti masih tertutup
        const { data } = await sb.from('topic_issues').select('status').eq('id', i.id).maybeSingle();
        if (data && !isuTerbuka(data)) await sb.from('topic_issue_notes').delete().eq('id', c.id);
        throw e;
      }
      return true;
    },
  });
}
function editIssueNote(T, i, n) {
  return editOrDelete({
    title: n ? 'Ubah catatan' : 'Tambah catatan', values: n ? { ...n, sumber: sourceOf(n) } : { tanggal: todayISO() }, intro: i.pertanyaan,
    fields: [{ name: 'tanggal', label: 'Tanggal', type: 'date', required: true }, sourceField(T, 'Dibahas di (boleh dikosongkan)', 'tanggal'), { name: 'isi', label: 'Perkembangannya', type: 'textarea', rows: 4, required: true }],
    onSubmit: (v) => { const x = splitSource(tolakTertutup(v)); return run(n ? sb.from('topic_issue_notes').update(x).eq('id', n.id) : sb.from('topic_issue_notes').insert({ ...x, topic_id: T.topic.id, issue_id: i.id })).then(() => true); },
  }, 'catatan ini', 'topic_issue_notes', n);
}

/** Isi tab Naskah & dokumen: satu kotak cari untuk keduanya, lalu daftar dokumen dan daftar naskah. */
function tabBerkas(T, siapNaskah) {
  const s = { q: '', jenis: '' }; // jenis: '' semua, 'd' atau 'n' satu golongan, 'd:aturan' atau 'n:undangan' satu jenis
  const cocokJenis = (gol, x) => !s.jenis || s.jenis === gol || s.jenis === `${gol}:${x.jenis}`;
  const bagian = [T.siap ? documentCard(T, s, cocokJenis) : null, siapNaskah ? tabLetters(T, s, cocokJenis) : { el: lettersNotReady() }].filter(Boolean);
  const total = T.letters.length + T.docs.length;
  if (total < 4) { bagian.forEach((b) => b.gambar?.()); return h('div', null, bagian.map((b) => b.el)); }
  const hasil = h('p', { class: 'muted small', role: 'status' }); const kosong = h('div', { class: 'card hidden' });
  const gambar = () => {
    const n = bagian.reduce((a, b) => a + (b.gambar?.() ?? 0), 0); const disaring = s.q.trim() || s.jenis;
    hasil.textContent = disaring && n ? `${n} dari ${total} ditemukan` : ''; hasil.classList.toggle('hidden', !hasil.textContent);
    kosong.classList.toggle('hidden', n > 0);
    setKids(kosong, empty('Tidak ada judul, nomor, atau nama file yang cocok.'), s.q.trim() ? h('p', { style: 'text-align:center' }, h('a', { href: `#/search?q=${encodeURIComponent(s.q.trim())}` }, `Cari "${short(s.q.trim(), 40)}" di isi semua file dan rapat`)) : null);
  };
  const pilihan = (gol, nama, label, isi) => { const ada = Object.keys(label).filter((k) => isi.some((x) => x.jenis === k));
    return isi.length ? h('optgroup', { label: nama }, h('option', { value: gol }, `Semua ${nama.toLowerCase()} (${isi.length})`), ada.length > 1 ? ada.map((k) => h('option', { value: `${gol}:${k}` }, `${label[k]} (${isi.filter((x) => x.jenis === k).length})`)) : null) : null; };
  const jenis = h('select', { 'aria-label': 'Saring menurut jenis', onchange: () => { s.jenis = jenis.value; gambar(); } }, h('option', { value: '' }, 'Semua jenis'), pilihan('d', 'Dokumen', L.docKind, T.docs), pilihan('n', 'Naskah', L.letterKind, T.letters));
  const cari = h('input', { type: 'search', 'aria-label': 'Cari naskah dan dokumen', placeholder: 'Cari judul, nomor, atau tanggal', enterkeyhint: 'search', oninput: () => { s.q = cari.value; gambar(); }, onkeydown: (e) => { if (e.key === 'Enter') cari.blur(); } });
  gambar();
  return h('div', null, h('div', { class: 'berkas-cari no-print' }, h('div', { class: 'cari-kotak' }, icon('search'), cari), jenis), hasil, bagian.map((b) => b.el), kosong);
}
const TIPE_BERKAS = { pdf: 'pdf', doc: 'doc', docx: 'doc', xls: 'xls', xlsx: 'xls', xlsm: 'xls', csv: 'xls', ppt: 'ppt', pptx: 'ppt', ppsx: 'ppt' };
/** Satu baris daftar: yang dibutuhkan untuk mengenalinya tampak, selebihnya di balik Rincian. */
function barisBerkas({ id, file, judul, meta, isi, aksi, rincian }) {
  const akhiran = file ? /\.(\w{1,5})$/.exec(file)?.[1].toLowerCase() : null;
  const lipatan = rincian?.length ? h('div', { class: 'berkas-rinci' }, rincian) : null;
  const buka = h('button', { type: 'button', class: 'btn-sm berkas-buka', title: 'Rincian', 'aria-label': 'Rincian', 'aria-expanded': 'false', onclick: () => buka.setAttribute('aria-expanded', String(lipatan.classList.toggle('terbuka'))) }, icon('down'));
  return h('article', { class: 'letter berkas', id },
    h('span', { class: `berkas-tipe ${TIPE_BERKAS[akhiran] || ''}`, 'aria-hidden': 'true' }, akhiran ? akhiran.toUpperCase().slice(0, 4) : icon(file == null ? 'letter' : 'paste')),
    h('div', { class: 'berkas-isi' }, h('div', { class: 'who' }, judul), h('div', { class: 'berkas-meta' }, meta), isi),
    h('div', { class: 'berkas-aksi no-print' }, aksi, lipatan ? buka : null), lipatan);
}
/** Daftar panjang dibuka sebagian; selebihnya dengan tombol. Saat dicetak semuanya ikut. */
const BERKAS_AWAL = 8;
function isiDaftar(card, baris, disaring) {
  card.classList.toggle('semua', !!disaring || baris.length <= BERKAS_AWAL + 2);
  const lagi = card.classList.contains('semua') ? null : h('button', { type: 'button', class: 'berkas-lagi no-print', onclick: () => { card.classList.add('semua'); lagi.remove(); } }, `Tampilkan semua (${baris.length})`);
  setKids(card, baris, lagi);
}

/** Dokumen yang bukan milik satu rapat. Versi baru ditambahkan, versi lama tetap bisa dibuka. */
function documentCard(T, s, cocokJenis) {
  const { editable } = T;
  const unggah = async (d = null) => {
    const items = await pickAndAnalyze({ title: d ? `Versi baru: ${short(d.judul, 60)}` : 'Unggah dokumen topik', topic: T.topic, doc: d });
    if (!items?.length) return;
    try { await saveTopicDocs(T.topic.id, items, d); toast(d ? 'Versi baru tersimpan' : `${items.length} dokumen tersimpan`, 'ok'); } finally { rerender(); }
  };
  const hapusVersi = async (d, f) => {
    if (!await confirmDialog(`Hapus versi ${f.versi} dari "${d.judul}"?`, { danger: true, okLabel: 'Hapus' })) return;
    try { await run(sb.from('topic_document_files').delete().eq('id', f.id)); await removeStored([f.storage_path]); toast('Versi dihapus'); } catch (e) { showError(e); }
    rerender();
  };
  const berkas = (d, f, lama) => h('div', { class: 'baris-isu' }, h('div', null, `Versi ${f.versi}: ${f.file_name}`, h('div', { class: 'meta-line' }, `${fmtSize(f.size_bytes)} · diunggah ${personName(f.created_by)}, ${fmtDate(f.created_at, false)}`), f.extract_note ? h('div', { class: 'meta-line' }, f.extract_note) : null),
    lama ? h('div', { class: 'btn-row no-print' }, btn('Buka', () => openStored(f), 'btn-sm'), editable ? btn('Hapus', () => hapusVersi(d, f), 'btn-sm btn-danger') : null) : null);
  const filenya = (d) => T.files.filter((f) => f.document_id === d.id); // terbaru dulu
  const baris = (d) => {
    const [kini, ...lama] = filenya(d);
    return barisBerkas({ file: kini?.file_name || '', judul: tandai(d.judul, s.q),
      meta: [badge(L.docKind[d.jenis], 'info'), h('span', null, d.tanggal ? fmtDate(d.tanggal, false) : 'Tanpa tanggal'), kini && kini.versi > 1 ? h('span', null, `versi ${kini.versi}`) : null],
      isi: [d.note ? pre(d.note, 'small') : null, kini ? null : h('p', { class: 'muted small' }, 'Belum ada filenya.')],
      aksi: kini ? h('button', { type: 'button', class: 'btn-sm', 'aria-label': `Buka ${d.judul}`, onclick: () => openStored(kini) }, 'Buka') : null,
      rincian: [kini ? berkas(d, kini) : null, d.lini_masa ? h('p', { class: 'meta-line' }, 'Tampil di lini masa') : null,
        lama.length ? h('details', { class: 'lipat no-print' }, h('summary', null, `${lama.length} versi sebelumnya`), lama.map((f) => berkas(d, f, true))) : null,
        editable ? h('div', { class: 'btn-row no-print' }, btn('Unggah versi baru', () => unggah(d).catch(showError), 'btn-sm'), btn('Ubah', () => lalu(editDocument(T, d)), 'btn-sm'),
          lama.length ? btn(`Hapus versi ${kini.versi}`, () => hapusVersi(d, kini), 'btn-sm btn-danger') : null) : null].filter(Boolean) });
  };
  if (!T.docs.length && !editable) return null;
  const urut = [...T.docs].sort((a, b) => (b.tanggal || b.created_at).localeCompare(a.tanggal || a.created_at)); const daftar = h('div', { class: 'berkas-daftar' });
  const el = h('div', { class: 'card' },
    h('div', { class: 'card-head' }, h('h3', null, 'Dokumen topik'), editable ? btn([icon('upload'), 'Unggah dokumen'], () => unggah().catch(showError), 'btn-sm no-print') : null),
    T.docs.length ? daftar : h('p', { class: 'muted small' }, 'Untuk file yang bukan milik satu rapat: bahan paparan, konsep surat, data, atau salinan aturan. File yang berubah disimpan sebagai versi baru.'));
  const gambar = () => {
    const tampak = urut.filter((d) => cocokJenis('d', d) && cocok(s.q, d.judul, d.note, L.docKind[d.jenis], d.tanggal ? fmtDate(d.tanggal) : null, d.tanggal ? fmtDate(d.tanggal, false) : null, filenya(d).map((f) => f.file_name)));
    const disaring = s.q.trim() || s.jenis; el.classList.toggle('hidden', !!disaring && !tampak.length); isiDaftar(daftar, tampak.map(baris), disaring); return tampak.length;
  };
  return { el, gambar };
}
function editDocument(T, d) {
  return editOrDelete({
    title: 'Ubah dokumen', values: d,
    fields: [{ name: 'judul', label: 'Judul', required: true, full: true }, { name: 'jenis', label: 'Jenis', type: 'select', options: opts(L.docKind) }, { name: 'tanggal', label: 'Tanggal dokumen', type: 'date' },
      { name: 'note', label: 'Catatan', type: 'textarea', rows: 2 }, { name: 'lini_masa', label: 'Tampilkan di lini masa', type: 'checkbox' }],
    onSubmit: async (v) => {
      if (v.lini_masa && !v.tanggal) throw new Error('Isi tanggal dokumen dulu supaya bisa tampil di lini masa.');
      await run(sb.from('topic_documents').update(tolakTertutup(v)).eq('id', d.id)); return true;
    },
  }, 'dokumen ini beserta semua versinya', 'topic_documents', d, () => run(sb.from('topic_document_files').select('storage_path').eq('document_id', d.id)));
}
async function saveTopicDocs(topicId, items, doc) {
  const prog = progressModal('Menyimpan…');
  try {
    for (const [i, it] of items.entries()) {
      prog.set(`Mengunggah ${i + 1}/${items.length}: ${it.file.name}`);
      const path = `topik/${topicId}/${crypto.randomUUID()}-${safeName(it.file.name)}`;
      await run(sb.storage.from(BUCKET).upload(path, it.file, { contentType: it.file.type || 'application/octet-stream', upsert: false }));
      let baru = null;
      try {
        if (!doc) baru = await run(sb.from('topic_documents').insert({ topic_id: topicId, judul: it.judul, jenis: it.kind, tanggal: it.tanggal }).select('id').single());
        // Nomor versi diisi database
        await run(sb.from('topic_document_files').insert({ topic_id: topicId, document_id: (doc || baru).id, file_name: it.file.name, storage_path: path, mime_type: it.file.type || null, size_bytes: it.file.size, sha256: it.sha, extracted_text: it.text || null, extract_note: it.note || null }));
      } catch (e) {
        if (baru) await sb.from('topic_documents').delete().eq('id', baru.id);
        await sb.storage.from(BUCKET).remove([path]); throw e;
      }
    }
  } finally { prog.close(); }
}

/** Buka file privat lewat tautan sementara. */
async function openStored(a) {
  const w = window.open('', '_blank'); if (w) w.opener = null; // isi file tidak boleh menjangkau halaman aplikasi
  try {
    const r = await run(sb.storage.from(BUCKET).createSignedUrl(a.storage_path, 600));
    if (w) w.location = r.signedUrl; else location.href = r.signedUrl;
  } catch (e) { w?.close(); showError(e); }
}
/** Hapus file yang catatannya sudah dihapus. Kegagalan disebutkan, karena filenya tidak lagi terlihat di aplikasi. */
async function removeStored(paths) {
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await sb.storage.from(BUCKET).remove(paths.slice(i, i + 100));
    if (error) throw new Error(`Catatannya sudah dihapus, tetapi sebagian filenya masih tersimpan: ${error.message}`);
  }
}

// =====================================================================
// Naskah Nadine per topik
// Kartu yang disalin dari Nadine dikumpulkan menurut tagnya. Yang disimpan hanya kepala surat dan
// tindak lanjutnya; naskah rahasia atau terbatas dibuang di browser sebelum tampil.
// =====================================================================
const splitTags = (v) => [...new Map((v || '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => [rapiTag(x), x])).values()];
/** Kunci yang mungkin dipakai naskah ini di database: nomornya, atau ID-nya bila dicatat sebelum bernomor. */
const kunciMungkin = (k) => [k.nomor && kunciNaskah(k.nomor, null), k.id_nadine && kunciNaskah(null, k.id_nadine)].filter(Boolean);
const letterLabel = (l) => l.nomor || `${L.letterKind[l.jenis]} tanpa nomor`;
/** Kartu dari tab Disposisi hanya memuat tanggal disposisi, jadi tidak ditampilkan seolah-olah tanggal suratnya. */
const letterDate = (l, kosong = 'Tanpa tanggal') => (!l.tanggal ? kosong : `${l.tanggal_disposisi ? 'Didisposisikan ' : ''}${fmtDate(l.tanggal, false)}`);
/** Topik lain yang mencatat surat bernomor sama: Map kunci ke daftar topiknya. Kosong pada skema lama. Isi topiknya tetap tertutup. */
async function cariCabang(cari) {
  const hasil = new Map(); const topik = new Map(); // satu objek per topik, supaya tanda "sudah minta" berlaku di semua suratnya
  for (const { kunci, ...t } of await runOptional(sb.rpc('topics_with_letters', cari)) || []) {
    if (!topik.has(t.topic_id)) topik.set(t.topic_id, t);
    hasil.set(kunci, [...(hasil.get(kunci) || []), topik.get(t.topic_id)]);
  }
  return hasil;
}
const barisCabang = (t, nomor) => {
  const aksi = h('div'); const gambar = () => setKids(aksi, t.saya_anggota ? badge('Tim Anda', 'info') : t.sudah_minta ? badge('Menunggu jawaban tim', 'warn')
    : btn('Minta bergabung', () => kirimGabung(t).then((r) => { if (r) { t.sudah_minta = true; gambar(); } }).catch(showError), 'btn-sm'));
  gambar();
  return h('div', { class: 'baris-isu' }, h('div', null, t.bisa_dibuka ? h('a', { class: 'who', href: `#/topic/${t.topic_id}?tab=letters` }, t.title) : h('span', { class: 'who' }, t.title),
    h('div', { class: 'meta-line' }, [`Dibuat ${t.pembuat || 'pengguna yang sudah dihapus'}`, nomor].filter(Boolean).join(' · '))), aksi);
};
const lihatCabang = (l, topik) => { const shell = modalShell({ title: 'Surat ini juga ada di topik lain', body: h('div', null, h('p', null, h('span', { class: 'who' }, l.nomor)),
  topik.map((t) => barisCabang(t)), h('p', { class: 'muted small gap-top' }, 'Isi topik lain hanya terbuka bagi timnya.')), footer: btn('Tutup', () => shell.close()) }); };
/** Pengingat sebelum menyimpan. Tidak menghalangi: pengguna boleh minta bergabung atau tetap mencatatnya sendiri. daftar: [{ nomor, topik }]. */
function kotakCabang(daftar) {
  const grup = kelompokCabang(daftar); if (!grup.length) return null;
  const n = new Set(grup.flatMap((g) => g.nomor)).size;
  return h('div', { class: 'card soft', style: 'margin:12px 0' }, h('h4', null, n > 1 ? `${n} surat ini juga ada di topik lain` : 'Surat ini juga ada di topik lain'),
    h('p', { class: 'muted small' }, 'Anda bisa minta bergabung ke topik itu, atau tetap menyimpannya di sini.'),
    grup.map((g) => barisCabang(g.topik, n > 1 && `${g.nomor.slice(0, 3).join(', ')}${g.nomor.length > 3 ? `, dan ${g.nomor.length - 3} lainnya` : ''}`)));
}
/** Menanyakan nomor yang belum pernah ditanyakan, lalu memanggil selesai(). Hanya pengingat, jadi kegagalannya tidak menghalangi penyimpanan. */
function pencariCabang(selesai) {
  const tahu = new Map(); let jadwal;
  return {
    tanya(nomor) {
      clearTimeout(jadwal);
      jadwal = setTimeout(async () => {
        const baru = [...new Set(nomor.filter(Boolean).map((x) => kunciNaskah(x, null)))].filter((k) => !tahu.has(k)); if (!baru.length) return;
        baru.forEach((k) => tahu.set(k, []));
        try { const r = await cariCabang({ p_nomor: baru }); r.forEach((v, k) => tahu.set(k, v)); if (r.size) selesai(); } catch (e) { console.error(e); baru.forEach((k) => tahu.delete(k)); }
      }, 300);
    },
    /** kecuali: id topik tujuannya, karena surat yang sudah ada di sana bukan cabang. */
    lihat: (nomor, kecuali) => (nomor ? (tahu.get(kunciNaskah(nomor, null)) || []).filter((t) => t.topic_id !== kecuali) : []),
  };
}
/** Simpan berkas surat apa adanya; teksnya tidak ikut disimpan. Berkas yang sudah ada di naskah itu dilewati. */
async function simpanBerkasNaskah(topicId, letterId, file) {
  const sha256 = await sha256Hex(await file.arrayBuffer()); const path = `topik/${topicId}/${crypto.randomUUID()}-${safeName(file.name)}`;
  await run(sb.storage.from(BUCKET).upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false }));
  const { error } = await sb.from('topic_letter_files').insert({ topic_id: topicId, letter_id: letterId, file_name: file.name, storage_path: path, mime_type: file.type || null, size_bytes: file.size, sha256 });
  if (error) { await sb.storage.from(BUCKET).remove([path]); if (error.code !== '23505') throw error; }
}
const dueClass = { lewat: 'bad', mendekati: 'warn', biasa: '' };
function dueBadge(a) {
  if (!a.due_date || !['belum', 'proses'].includes(a.status)) return null;
  const t = tandaTenggat(a.due_date, todayISO());
  return h('div', null, badge(t.teks, dueClass[t.gaya]));
}
const lettersNotReady = () => h('div', { class: 'card' }, empty(isAdmin()
  ? 'Tab ini aktif setelah supabase/schema.sql versi terbaru dijalankan di SQL Editor Supabase.'
  : 'Tab ini belum aktif. Hubungi admin aplikasi.'));

/** Kaitan yang dihitung saat tampil: naskah yang sudah diganti, dan rapat yang memakai naskah itu sebagai undangan. */
function linkLetters(letters, meetings) {
  const byInvite = new Map();
  for (const m of meetings) for (const k of kunciUndangan(m.invitation_ref)) byInvite.set(k, m);
  return { replaced: yangDiganti(letters), byInvite, meetingOf: new Map(letters.filter((l) => l.nomor && byInvite.has(l.kunci)).map((l) => [l.id, byInvite.get(l.kunci)])) };
}
/** Naskah milik satu rapat: undangannya, dan surat yang merujuk undangan itu (hasil rapat, perubahan jadwal). */
function meetingLetters(T, m) {
  const keys = kunciUndangan(m.invitation_ref);
  const own = T.letters.filter((l) => T.meetingOf.get(l.id) === m);
  const about = T.letters.filter((l) => !own.includes(l) && l.rujukan.some((r) => keys.includes(kunciNaskah(r, null))));
  if (!own.length && !about.length) return null;
  const moved = own.map((l) => T.replaced.get(l.id)).map((r) => r && T.letters.find((l) => l.id === r.oleh)).find((l) => l && !own.includes(l));
  return h('div', { class: 'small', style: 'margin:6px 0' }, h('b', null, 'Naskah: '),
    [...own, ...about].map((l) => h('span', { style: 'display:inline-block;margin:2px 8px 2px 0' }, badge(L.letterKind[l.jenis]), ' ', letterLabel(l))),
    moved && !['ditunda', 'dibatalkan'].includes(T.jadwal.get(m.id)?.status) ? h('div', { class: 'notice', style: 'margin:6px 0 0' }, `Jadwal rapat ini mungkin sudah berubah. Lihat ${letterLabel(moved)} di tab Naskah & dokumen.`) : null);
}

/** Map topik tiga dimensi (CSS). Tebalnya mengikuti jumlah rapat dan naskah, yang selalu tertulis di sebelahnya. */
function folder3D(count, done) {
  const n = Math.min(5, Math.ceil(count / 3));
  return h('span', { class: 'folder-3d no-print' + (done ? ' done' : ''), 'aria-hidden': 'true', style: `--thick:${4 + Math.min(count, 60) * 0.3}px` },
    h('span', { class: 'folder' }, h('i', { class: 'folder-back' }),
      Array.from({ length: n }, (_, i) => h('i', { class: 'folder-paper', style: `--i:${i};--at:${(i + 1) / (n + 1)}` })),
      h('i', { class: 'folder-front' })));
}

/** Laci arsip tiga dimensi (CSS): lembar terbaru paling depan, lembar di depan yang dipilih rebah. */
const DRAWER_MAX = 80;
function drawer3D(all) {
  const letters = all.slice(0, DRAWER_MAX);
  const n = letters.length; const gap = Math.min(18, 210 / n); const kinds = Object.keys(L.letterKind);
  const sheets = letters.map((l, i) => h('i', { class: 'drawer-sheet', style: `--z:${-Math.round(i * gap + 8)}px;--tab:${kinds.indexOf(l.jenis)};z-index:${n - i}`, onclick: () => pick(i) }, h('b')));
  const info = h('div', { class: 'drawer-info', 'aria-live': 'polite' });
  const range = h('input', { type: 'range', min: 0, max: n - 1, step: 1, 'aria-label': 'Geser menurut waktu', oninput: () => pick(n - 1 - Number(range.value)) });
  const older = btn('Lebih lama', () => pick(cur + 1)); const newer = btn('Lebih baru', () => pick(cur - 1));
  let cur = 0;
  function pick(i) {
    cur = Math.max(0, Math.min(n - 1, i));
    const l = letters[cur];
    sheets.forEach((s, j) => { s.classList.toggle('picked', j === cur); s.classList.toggle('down', j < cur); });
    range.value = n - 1 - cur; range.setAttribute('aria-valuetext', `${letterDate(l, 'tanpa tanggal')}, ${l.hal}`);
    older.disabled = cur === n - 1; newer.disabled = cur === 0;
    setKids(info, h('div', { class: 'meta-line' }, `${letterDate(l)} · ${L.letterKind[l.jenis]}`),
      h('a', { href: '#', class: 'who', onclick: (e) => {
        e.preventDefault();
        const row = document.getElementById('lt-' + l.id); if (!row) return;
        const lagi = row.parentElement.querySelector('.berkas-lagi'); if (lagi) lagi.click(); // barisnya bisa masih terlipat
        row.scrollIntoView({ behavior: 'smooth', block: 'center' }); row.classList.add('flash'); setTimeout(() => row.classList.remove('flash'), 1600);
      } }, l.hal),
      h('div', { class: 'meta-line' }, letterLabel(l)));
  }
  pick(0);
  return h('div', { class: 'card drawer-card no-print' },
    h('div', { class: 'drawer-3d', 'aria-hidden': 'true' }, h('div', { class: 'drawer', style: `--deep:${Math.round(gap * n + 14)}px` },
      h('i', { class: 'drawer-floor' }), h('i', { class: 'drawer-back' }), h('i', { class: 'drawer-left' }), sheets,
      h('i', { class: 'drawer-right', style: `z-index:${n + 1}` }), h('i', { class: 'drawer-front', style: `z-index:${n + 2}` }, h('b')))),
    h('div', null, info, h('div', { class: 'drawer-slide' }, older, range, newer),
      all.length > n ? h('p', { class: 'muted small' }, `Laci memuat ${n} naskah terbaru. Selebihnya ada di daftar.`) : null));
}

function tabLetters(T, s, cocokJenis) {
  const { topic, letters, meetings, editable } = T;
  const tambah = [btn([icon('upload'), 'Surat dari PDF'], () => lettersFromFiles(T)), btn('Isi manual', () => editLetter(T).then((r) => r && rerender()).catch(showError))];
  if (!letters.length) return { gambar: () => 0, el: h('div', { class: 'card' }, h('h3', null, 'Kumpulkan surat dari Nadine'),
    editable ? [h('ol', { style: 'margin:0 0 12px;padding-left:20px' },
      h('li', null, 'Di Nadine, saring daftarnya: ikon corong, Filter, lalu gulir sampai Tag ND. Daftar hanya memuat satu tahun terakhir, jadi ubah rentang tanggalnya bila perlu.'),
      h('li', null, 'Blok kartu suratnya, lalu salin. Satu halaman berisi 10 kartu dan boleh disalin sekaligus.'),
      h('li', null, 'Kembali ke halaman ini, lalu tekan Ctrl+V atau Cmd+V. Di HP, ketuk Tempel dari Nadine di bawah.')),
    h('div', { class: 'btn-row' }, btn([icon('letter'), 'Tempel dari Nadine'], () => pasteLetters({ topicId: topic.id }).catch(showError), 'btn-primary'), tambah)]
      : empty('Belum ada naskah.')) };

  const byId = new Map(letters.map((l) => [l.id, l])); const byKey = new Map(letters.map((l) => [l.kunci, l]));
  const hapusBerkas = async (f) => {
    if (!await confirmDialog(`Hapus berkas "${f.file_name}" dari naskah ini?`, { danger: true, okLabel: 'Hapus' })) return;
    try { await run(sb.from('topic_letter_files').delete().eq('id', f.id)); await removeStored([f.storage_path]); toast('Berkas dihapus'); } catch (e) { showError(e); }
    rerender();
  };
  const barisFile = (f, satu) => h('div', { class: 'baris-isu' }, h('div', null, f.file_name, h('div', { class: 'meta-line' }, `${fmtSize(f.size_bytes)} · diunggah ${personName(f.created_by)}, ${fmtDate(f.created_at?.slice(0, 10), false)}`)),
    h('div', { class: 'btn-row no-print' }, satu ? null : btn('Buka', () => openStored(f), 'btn-sm'), editable ? btn('Hapus berkas', () => hapusBerkas(f), 'btn-sm btn-danger') : null));
  const row = (l) => {
    const rep = T.replaced.get(l.id); const m = T.meetingOf.get(l.id); const berkas = T.lampiran.filter((f) => f.letter_id === l.id); const cabang = l.nomor ? T.cabang.get(l.kunci) : null;
    const undang = (l.diundang || '').split('\n').filter((x) => x.trim());
    const known = l.rujukan.map((r) => byKey.get(kunciNaskah(r, null))).filter(Boolean);
    const missing = l.rujukan.filter((r) => !byKey.has(kunciNaskah(r, null)));
    return barisBerkas({ id: 'lt-' + l.id, file: berkas[0]?.file_name, judul: tandai(l.hal, s.q),
      meta: [badge(L.letterKind[l.jenis], 'info'), h('span', null, letterDate(l)), cabang ? h('button', { type: 'button', class: 'tautan-baris', title: 'Lihat topik lain yang mencatat surat ini', onclick: () => lihatCabang(l, cabang) }, tandai(letterLabel(l), s.q), h('span', { class: 'no-print' }, ` · juga di ${cabang.length} topik lain`)) : h('span', null, tandai(letterLabel(l), s.q)), l.pengundang ? h('span', null, `dari ${l.pengundang}`) : null,
        l.asal === 'keluar' ? badge('Konsep / keluar') : null, ['sangat segera', 'penting'].includes(l.urgensi) ? badge(L.letterUrgency[l.urgensi], 'warn') : null],
      isi: [rep ? h('div', { class: 'small', style: 'color:var(--warn)' }, `${rep.pasti ? 'Sudah diganti' : 'Mungkin sudah diganti'} ${letterLabel(byId.get(rep.oleh))}`) : null,
        m ? h('div', { class: 'small' }, 'Undangan untuk ', h('a', { href: `#/meeting/${m.id}` }, `${T.sebut(m)}: ${short(m.title, 60)}`)) : null,
        l.petunjuk ? h('div', { class: 'small' }, h('b', null, 'Petunjuk: '), l.petunjuk) : null,
        l.note ? h('div', { class: 'pre small' }, l.note) : null],
      aksi: berkas[0] ? h('button', { type: 'button', class: 'btn-sm', 'aria-label': `Buka ${l.hal}`, onclick: () => openStored(berkas[0]) }, 'Buka') : null,
      rincian: [berkas.map((f) => barisFile(f, berkas.length === 1)), undang.length ? h('div', { class: 'small' }, h('b', null, `Yang diundang (${undang.length}): `), undang.join('; ')) : null,
        known.length ? h('div', { class: 'small' }, 'Merujuk ', known.map(letterLabel).join(', ')) : null,
        missing.length ? h('div', { class: 'small muted' }, `Merujuk surat yang belum ada di topik ini: ${missing.join(', ')}`) : null,
        editable ? h('div', { class: 'btn-row no-print' }, btn('Masukkan isi surat', () => readLetter(T, l).catch(showError), 'btn-sm'), btn('Ubah', () => editLetter(T, l).then((r) => r && rerender()).catch(showError), 'btn-sm')) : null].flat().filter(Boolean) });
  };
  const nDisposisi = letters.filter((l) => l.tanggal_disposisi).length;
  const pesan = editable && nDisposisi ? h('p', { class: 'muted small no-print' }, `Tanggal surat pada ${nDisposisi} naskah belum diketahui, yang tampil tanggal disposisinya. Untuk melengkapi, buka naskahnya di Nadine, salin panel Metadata, lalu tempel di halaman ini.`) : h('div');
  const laci = h('div'); const daftar = h('div', { class: 'card berkas-daftar' });
  const el = h('div', null,
    h('div', { class: 'card-head berkas-judul' }, h('h3', null, 'Naskah'), editable ? h('div', { class: 'btn-row no-print' }, tambah) : null),
    pesan, laci, daftar);
  const gambar = () => {
    const tampak = letters.filter((l) => cocokJenis('n', l) && cocok(s.q, l.hal, l.nomor, l.note, l.pengundang, l.petunjuk, L.letterKind[l.jenis], l.tanggal ? fmtDate(l.tanggal) : null, letterDate(l)));
    const disaring = s.q.trim() || s.jenis; el.classList.toggle('hidden', !!disaring && !tampak.length); pesan.classList.toggle('hidden', !!disaring);
    setKids(laci, tampak.length > 1 && !s.q.trim() ? drawer3D(tampak) : null); isiDaftar(daftar, tampak.map(row), disaring); return tampak.length;
  };
  return { el, gambar };
}

/** files: membaca daftar file baris itu sebelum dihapus; filenya sendiri baru dihapus sesudahnya. */
const rowDelete = (label, table, id, close, resolve, files) => btn('Hapus', async () => {
  if (!await confirmDialog(`Hapus ${label}?`, { danger: true, okLabel: 'Hapus' })) return;
  let sisa = [];
  try { sisa = await files?.() || []; await run(sb.from(table).delete().eq(table === 'units' ? 'kode' : 'id', id)); } catch (e) { showError(e); return; }
  try { await removeStored(sisa.map((f) => f.storage_path)); toast('Dihapus'); } catch (e) { showError(e); }
  close(); resolve(true);
}, 'btn-sm btn-danger');
/** Form ubah yang juga memuat tombol hapus; hasilnya true bila ada yang berubah. */
const editOrDelete = (form, label, table, row, files) => new Promise((resolve, reject) => {
  formModal({ ...form, extra: (inputs) => [form.extra?.(inputs), row ? h('div', { class: 'no-print' }, rowDelete(label, table, row.id, closeModals, resolve, files)) : null] }).then((r) => resolve(!!r), reject);
});

const isianNaskah = (wajibNomor) => [
  { name: 'nomor', label: 'Nomor surat', required: wajibNomor, full: true }, { name: 'hal', label: 'Hal', type: 'textarea', rows: 2, required: true },
  { name: 'tanggal', label: 'Tanggal', type: 'date' }, { name: 'jenis', label: 'Jenis', type: 'select', options: opts(L.letterKind) },
  { name: 'asal', label: 'Disalin dari', type: 'select', options: opts(L.letterFrom) }, { name: 'urgensi', label: 'Urgensi', type: 'select', options: opts(L.letterUrgency) }];
/** Data undangan. Petunjuk disposisi diketik, bukan disalin: riwayat disposisi di Nadine memuat nama pegawai. */
const PETUNJUK_UMUM = ['Hadiri', 'Wakili', 'Hadiri dan laporkan hasilnya', 'Siapkan bahan', 'Untuk perhatian', 'Untuk diketahui', 'Teliti dan beri pendapat', 'Koordinasikan dengan unit terkait'];
const isianUndangan = [
  { name: 'pengundang', label: 'Yang mengundang', placeholder: 'mis. Direktorat Contoh' },
  { name: 'petunjuk', label: 'Petunjuk disposisi', list: 'dl-petunjuk', placeholder: 'mis. Hadiri', hint: 'Ketik petunjuknya saja, tanpa nama pegawai.' },
  { name: 'diundang', label: 'Yang diundang', type: 'textarea', rows: 3, placeholder: 'Satu baris satu unit atau jabatan' }];
const daftarPetunjuk = () => h('datalist', { id: 'dl-petunjuk' }, PETUNJUK_UMUM.map((x) => h('option', { value: x })));
const jenisUndangan = (jenis) => ['undangan', 'jadwal'].includes(jenis);
function editLetter(T, l) {
  const topicId = T.topic.id; const kotak = h('div');
  // Pengundang dan yang diundang hanya untuk undangan; isinya tetap tersimpan bila jenisnya diganti
  const sesuaikan = (inputs) => ['pengundang', 'diundang'].forEach((k) => inputs[k]?.closest('.field').classList.toggle('hidden', !jenisUndangan(inputs.jenis.value) && !inputs[k].value));
  let nomor = null; const cabang = pencariCabang(() => ingatkan()); const ingatkan = () => setKids(kotak, kotakCabang([{ nomor, topik: cabang.lihat(nomor, topicId) }]));
  const cek = (inputs) => { nomor = inputs.nomor.value.trim(); ingatkan(); cabang.tanya([nomor]); };
  const onchange = { jenis: (_, inputs) => sesuaikan(inputs), nomor: l ? null : (_, inputs) => cek(inputs) };
  return editOrDelete({
    title: l ? 'Ubah naskah' : 'Tambah naskah', lagi: !l, values: l || { jenis: 'lain', asal: 'masuk', urgensi: 'biasa', tanggal: todayISO() },
    intro: l ? null : 'Jangan mencatat naskah yang bersifat rahasia atau terbatas.',
    fields: [
      ...isianNaskah(!l?.nadine_id).map((f) => ({ ...f, onchange: onchange[f.name] })),
      ...(T.undanganSiap ? isianUndangan : []),
      { name: 'note', label: 'Catatan', type: 'textarea', rows: 2 },
      l && 'lini_masa' in l ? { name: 'lini_masa', label: 'Tampilkan di lini masa', type: 'checkbox' } : null,
    ].filter(Boolean),
    extra: (inputs) => { sesuaikan(inputs); inputs.nomor.closest('.field').append(kotak); return T.undanganSiap ? daftarPetunjuk() : null; },
    onSubmit: async (v) => {
      tolakTertutup(v);
      if (l?.tanggal_disposisi && (v.tanggal || null) !== l.tanggal) v = { ...v, tanggal_disposisi: false };
      const { error } = await (l ? sb.from('topic_letters').update(v).eq('id', l.id) : sb.from('topic_letters').insert({ ...v, topic_id: topicId }));
      if (error?.code === '23505') throw new Error('Nomor surat ini sudah ada di topik ini.');
      if (error) throw error;
    },
  }, `naskah ini${T.lampiran.some((f) => f.letter_id === l?.id) ? ' beserta berkasnya' : ''} dari topik`, 'topic_letters', l, () => runOptional(sb.from('topic_letter_files').select('storage_path').eq('letter_id', l.id)));
}
/** Catat beberapa surat sekaligus dari filenya. Yang disimpan isian yang diperiksa pengguna, nomor surat rujukannya, dan berkas yang dicentang; teksnya tidak. */
function lettersFromFiles(T) {
  const input = h('input', { type: 'file', multiple: true, accept: '.pdf,.docx,.txt' });
  const body = h('div', null, h('p', { class: 'muted small' }, 'Nomor, hal, tanggal, dan jenis surat diisi dari isinya, lalu Anda periksa. Surat dibaca di perangkat ini dan teksnya tidak disimpan. ', T.undanganSiap ? 'Berkasnya hanya disimpan bila dicentang.' : 'Berkasnya juga tidak.'),
    kotakFile(input, 'PDF, Word, atau TXT; boleh banyak sekaligus, satu file untuk satu surat, maks. 50 MB per file'));
  const saveBtn = h('button', { type: 'button', class: 'btn-primary', disabled: true }, 'Simpan');
  const ingat = h('span', { class: 'small hidden', style: 'margin-right:auto;align-self:center', role: 'status' }, 'Centang pernyataan di bagian bawah dulu.');
  const shell = modalShell({ title: 'Surat dari PDF', body, wide: true, footer: [ingat, btn('Batal', () => shell.close()), saveBtn] });
  let items = []; let simpan = false; let dipastikan = '';
  const cabang = pencariCabang(() => segar()); const kotak = h('div');
  const yakin = h('input', { type: 'checkbox', style: 'width:auto', onchange: () => segar() });
  const pernyataan = h('div', { class: 'notice', style: 'margin:14px 0 0' });
  /** Huruf dan angka yang sering tertukar saat membaca gambar disamakan, supaya salah baca satu huruf tidak membuat surat yang sama tercatat dua kali. */
  const samar = (k) => k.replace(/[IL|]/g, '1').replace(/O/g, '0');
  const kunci = (it) => (it.isian.nomor.value.trim() ? kunciNaskah(it.isian.nomor.value, null) : null);
  /** Surat bernomor sama dilewati, baik yang sudah tercatat di topik ini maupun yang berulang di pilihan. */
  const segar = () => {
    const ada = new Map(T.letters.map((l) => [l.kunci, 'Surat bernomor ini sudah tercatat di topik ini, jadi dilewati.']));
    for (const it of items) {
      if (!it.isian) continue;
      const k = kunci(it); it.ganda = it.on.checked && k ? ada.get(k) ?? '' : '';
      if (it.on.checked && k && !it.ganda) ada.set(k, `Nomornya sama dengan ${it.file.name}, jadi dilewati.`);
      const mirip = k && !it.ganda ? T.letters.find((l) => samar(l.kunci) === samar(k)) : null;
      it.pesan.textContent = mirip ? `Mungkin sama dengan ${mirip.nomor} yang sudah tercatat. Periksa nomornya.` : it.ganda;
    }
    const dipakai = items.filter((it) => it.isian && it.on.checked && !it.ganda); const ragu = dipakai.filter((it) => !it.pasti);
    const bernomor = dipakai.map((it) => it.isian.nomor.value.trim()); cabang.tanya(bernomor);
    if (!simpan) setKids(kotak, kotakCabang(bernomor.map((nomor) => ({ nomor, topik: cabang.lihat(nomor, T.topic.id) }))));
    // Pernyataan hanya berlaku untuk surat yang disebut saat dicentang; daftarnya berubah karena apa pun, centangnya dilepas
    const daftar = ragu.map((it) => items.indexOf(it)).join(); if (daftar !== dipastikan) { yakin.checked = false; dipastikan = daftar; }
    pernyataan.classList.toggle('hidden', !ragu.length); ingat.classList.toggle('hidden', !ragu.length || yakin.checked);
    setKids(pernyataan, h('label', { style: 'display:flex;gap:8px;font-weight:500' }, yakin,
      h('span', null, `Saya sudah memastikan ${ragu.length} surat ini tidak bertanda rahasia atau terbatas: ${ragu.map((it) => it.file.name).join('; ')}. Tandanya tidak bisa dipastikan otomatis; lihat keterangan di tiap surat.`)));
    saveBtn.disabled = simpan || !dipakai.length || (ragu.length > 0 && !yakin.checked);
    saveBtn.textContent = simpan ? 'Menyimpan…' : dipakai.length ? `Simpan ${dipakai.length} surat` : 'Simpan';
    return dipakai;
  };
  const suratDari = (text) => { const x = bacaSurat(text); return { asal: 'masuk', ...x, ...(jenisUndangan(x.jenis) ? pihakUndangan(parseInvitation(text)) : {}) }; };
  const kartu = (it) => {
    const nama = h('div', { class: 'meta-line', style: 'margin-bottom:8px' }, it.file.name);
    if (it.error) return h('article', { class: 'letter' }, nama, h('p', { class: 'small', style: 'color:var(--bad);margin:0' }, it.error));
    it.isian = {}; it.pesan = h('div', { class: 'small', style: 'color:var(--warn)', role: 'status' });
    it.on = h('input', { type: 'checkbox', checked: !!(it.surat.nomor || it.surat.hal), style: 'width:auto', onchange: () => segar() });
    it.berkas = T.undanganSiap ? h('input', { type: 'checkbox', checked: jenisUndangan(it.surat.jenis), style: 'width:auto' }) : null;
    const kosong = [!it.surat.nomor && 'nomor', !it.surat.hal && 'hal', !it.surat.tanggal && 'tanggal'].filter(Boolean);
    const el = h('article', { class: 'letter' }, nama,
      h('div', { class: 'form-grid' }, isianNaskah(true).map((f) => fieldEl(f, it.surat[f.name], it.isian))),
      T.undanganSiap ? h('details', { class: 'lipat', open: jenisUndangan(it.surat.jenis) }, h('summary', null, 'Pengundang, petunjuk disposisi, dan yang diundang'), h('div', { class: 'form-grid' }, isianUndangan.map((f) => fieldEl(f, it.surat[f.name], it.isian)))) : null,
      kosong.length ? h('div', { class: 'small', style: 'color:var(--warn)' }, `Tidak terbaca: ${kosong.join(', ')}. Lihat suratnya, lalu isi sendiri.`) : null,
      it.note ? h('div', { class: 'small', style: 'color:var(--warn)' }, it.note) : null, it.pesan,
      h('label', { class: 'small', style: 'display:flex;gap:8px;align-items:center;min-height:44px;font-weight:500' }, it.on, 'Catat surat ini'),
      it.berkas ? h('label', { class: 'small', style: 'display:flex;gap:8px;align-items:center;min-height:44px;font-weight:500' }, it.berkas, `Simpan juga berkasnya (${fmtSize(it.file.size)})`) : null);
    it.isian.nomor.addEventListener('input', () => segar());
    return el;
  };
  input.addEventListener('change', async () => {
    const files = [...input.files]; if (!files.length) return;
    const status = h('div', { class: 'small', role: 'status' }, 'Membaca surat…');
    setKids(body, h('div', { style: 'display:flex;gap:12px;align-items:center' }, h('div', { class: 'spinner' }), status));
    items = [];
    for (const [i, file] of files.entries()) {
      if (!shell.backdrop.isConnected) return; // dialognya sudah ditutup
      const lapor = (t) => { status.textContent = `Membaca ${i + 1}/${files.length}: ${file.name}${t ? ` (${t})` : ''}`; }; lapor();
      if (file.size > 50 * 1024 * 1024) { items.push({ file, error: 'Melebihi 50 MB, jadi tidak dibaca.' }); continue; }
      try {
        const { text, note, tertutup, pasti } = await extractText(file, { lapor });
        items.push(tertutup ? { file, error: PESAN_TERTUTUP } : { file, note, pasti, surat: suratDari(text) });
      } catch (e) { items.push({ file, error: errMsg(e) }); }
    }
    setKids(body, items.every((it) => it.error) ? null : h('div', { class: 'notice info' }, `Cocokkan setiap isian dengan suratnya. Yang disimpan ${yangMelihat()}, dan tercatat permanen di jejak audit.`), kotak, items.map(kartu), T.undanganSiap ? daftarPetunjuk() : null, pernyataan);
    segar();
  });
  saveBtn.addEventListener('click', async () => {
    const rows = []; const dipakai = segar();
    try {
      for (const it of dipakai) {
        for (const k of ['nomor', 'hal']) it.isian[k].value = it.isian[k].value.trim();
        if (!Object.values(it.isian).every((el) => el.reportValidity())) return;
        rows.push({ topic_id: T.topic.id, rujukan: it.surat.rujukan, ...tolakTertutup(Object.fromEntries(Object.entries(it.isian).map(([k, el]) => [k, el.value || null]))) });
      }
      simpan = true; segar();
      const baru = await run(sb.from('topic_letters').upsert(rows, { onConflict: 'topic_id,kunci', ignoreDuplicates: true }).select('id,kunci'));
      const gagal = []; let n = 0; const total = dipakai.filter((it) => it.berkas?.checked).length;
      for (const it of dipakai) {
        const id = baru.find((l) => l.kunci === kunci(it))?.id; if (!it.berkas?.checked || !id) continue;
        saveBtn.textContent = `Mengunggah berkas ${++n}/${total}…`;
        try { await simpanBerkasNaskah(T.topic.id, id, it.file); } catch (e) { console.error(e); gagal.push(it.file.name); }
      }
      shell.close(); toast(baru.length < rows.length ? `${baru.length} surat dicatat, ${rows.length - baru.length} sudah ada` : `${baru.length} surat dicatat`, 'ok');
      if (gagal.length) toast(`Suratnya sudah dicatat, tetapi berkas ini belum tersimpan: ${gagal.join('; ')}. Coba lagi lewat Masukkan isi surat.`, 'error');
      rerender();
    } catch (e) { simpan = false; segar(); showError(e); }
  });
}
async function editTopicAction(topicId, a) {
  const pic = await isianPic(topicId);
  return editOrDelete({
    title: a ? 'Perbarui tindak lanjut' : 'Tambah tindak lanjut', lagi: !a, values: isiPic(pic, a || { status: 'belum' }),
    fields: [{ name: 'task', label: 'Tugas / tindak lanjut', type: 'textarea', rows: 3, required: true }, pic, { name: 'due_date', label: 'Tenggat', type: 'date' },
      { name: 'status', label: 'Status', type: 'select', options: opts(L.actionStatus) }, { name: 'progress_note', label: 'Catatan progres', type: 'textarea', rows: 3 }],
    onSubmit: (isian) => { const v = simpanPic(pic, isian); return run(a ? sb.from('topic_actions').update(v).eq('id', a.id) : sb.from('topic_actions').insert({ ...v, topic_id: topicId })).then(() => true); },
  }, 'tindak lanjut ini', 'topic_actions', a);
}

/** Tab asal salinan. Tanggal di tab Disposisi adalah tanggal disposisi, bukan tanggal surat. */
const PASTE_FROM = { disposisi: 'Disposisi Masuk', surat: 'Surat Masuk', keluar: 'Konsep Surat' };
/** Panduan bergambar yang bergerak: apa yang diblok di Nadine, dari mana sampai mana. Isinya karangan. Langkahnya bisa diketuk; tulisannya selalu tampak, jadi gambarnya boleh diam. */
const PANDUAN_TEMPEL = {
  daftar: { label: 'Banyak surat', langkah: [
    ['Saring dengan tag', 'Di daftar surat Nadine, ketuk ikon corong, pilih Filter, lalu isi Tag ND topik ini.'],
    ['Blok kartunya', ['Mulai dari ', h('b', null, 'nomor surat'), ' kartu paling atas, sampai baris ', h('b', null, 'TagND'), ' kartu paling bawah. Di HP: tekan lama nomor suratnya, lalu tarik penandanya ke bawah.']],
    ['Salin', 'Ketuk Salin. Di laptop: Ctrl+C.'],
    ['Tempel di sini', 'Kembali ke halaman ini, lalu tempel di kotak di bawah. Nomor, hal, dan tanggalnya dipisahkan otomatis.']] },
  satu: { label: 'Satu surat', langkah: [
    ['Buka suratnya', 'Buka satu naskah di Nadine, lalu cari panel Metadata.'],
    ['Blok isi panelnya', ['Mulai dari ', h('b', null, 'nomor surat'), ' di atas Urgensi, sampai melewati baris ', h('b', null, 'Sifat'), '.']],
    ['Salin', 'Ketuk Salin. Di laptop: Ctrl+C.'],
    ['Tempel di sini', 'Kembali ke halaman ini, lalu tempel di kotak di bawah. Bila suratnya sudah tercatat, hal dan tanggalnya dilengkapi.']] },
};
function panduanTempel(terbuka) {
  let cara = 'daftar'; let kini = 0; let jadwal = 0; const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const kartu = ([nomor, tgl, hal, tag, lain]) => h('div', { class: 'pt-kartu' + (lain ? ' lain' : '') }, h('div', null, h('b', null, nomor), h('span', null, tgl)), h('div', null, hal), h('div', null, h('span', null, 'TagND: '), h('em', null, tag)));
  const isi = {
    daftar: () => [kartu(['UND-12/CONTOH/2026', '23 Des', 'Undangan rapat katalog', 'KATALOG']), kartu(['S-40/CONTOH/2026', '22 Des', 'Ucapan terima kasih', 'LAINNYA', true]), kartu(['ND-31/CONTOH/2026', '20 Des', 'Hasil rapat katalog', 'KATALOG'])],
    satu: () => [h('dl', { class: 'pt-meta' }, h('dt', null, h('b', null, 'UND-12/CONTOH/2026')), [['Urgensi', 'Segera'], ['Tanggal', '23-12-2026'], ['Perihal', 'Undangan rapat katalog'], ['Sifat', 'Biasa']].map(([a, b]) => h('dd', null, h('span', null, a), b)))],
  };
  const tulis = (teks) => [teks].flat().map((x) => (x instanceof Node ? x.cloneNode(true) : x));
  const layar = h('div', { class: 'pt-layar', 'aria-hidden': 'true' }); const daftar = h('ol', { class: 'pt-langkah' }); const ket = h('div', { class: 'pt-ket small' });
  const pilihan = h('div', { class: 'pt-cara', role: 'group', 'aria-label': 'Yang disalin' });
  const putar = h('button', { type: 'button', class: 'btn-sm', onclick: () => { if (jadwal) berhenti(); else { gambar(kini === 3 ? 0 : kini); mulai(); } } });
  const label = () => setKids(putar, icon(jadwal ? 'pause' : 'play'), jadwal ? 'Jeda' : 'Putar lagi');
  const berhenti = () => { clearTimeout(jadwal); jadwal = 0; label(); };
  const mulai = () => { clearTimeout(jadwal); jadwal = setTimeout(() => { if (!layar.isConnected || !kotak.open) return berhenti(); gambar((kini + 1) % 4); mulai(); }, 3800); label(); };
  const gambar = (i) => {
    kini = i;
    [...daftar.children].forEach((li, j) => { li.classList.toggle('kini', j === i); if (j === i) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
    setKids(ket, tulis(PANDUAN_TEMPEL[cara].langkah[i][1]));
    layar.className = `pt-layar ${cara} l${i + 1}`;
    setKids(layar, h('div', { class: 'pt-nadine' }, h('div', { class: 'pt-kepala' }, h('b', null, 'Nadine'), cara === 'daftar' ? h('span', { class: 'pt-saring' }, icon('filter'), 'Tag ND: KATALOG') : h('span', null, 'Metadata')),
      h('div', { class: 'pt-isi' }, isi[cara](), h('i', { class: 'pt-blok' }, h('i', { class: 'pt-jari' })), h('span', { class: 'pt-salin' }, 'Salin'))),
    h('div', { class: 'pt-nalar' }, h('div', { class: 'pt-kepala' }, h('b', null, APP_NAME)), h('div', { class: 'pt-kotak' }, h('u'), h('u'), h('u')), h('div', { class: 'pt-hasil' }, icon('check'), cara === 'daftar' ? '2 naskah terbaca' : 'Naskah terbaca lengkap')));
  };
  const ganti = (k) => {
    cara = k;
    setKids(pilihan, Object.entries(PANDUAN_TEMPEL).map(([x, v]) => h('button', { type: 'button', class: 'btn-sm chip' + (x === cara ? ' on' : ''), 'aria-pressed': String(x === cara), onclick: () => { ganti(x); if (!tenang) mulai(); } }, v.label)));
    setKids(daftar, PANDUAN_TEMPEL[cara].langkah.map(([judul, teks], i) => h('li', null, h('button', { type: 'button', onclick: () => { berhenti(); gambar(i); } }, h('b', null, judul)), h('div', { class: 'small' }, tulis(teks)))));
    gambar(0);
  };
  const kotak = h('details', { class: 'panduan', open: terbuka }, h('summary', null, icon('book'), h('span', null, 'Cara menyalin dari Nadine'), icon('down')),
    h('div', { class: 'panduan-isi' }, h('div', { class: 'pt-atas' }, pilihan, putar), h('div', { class: 'pt-tata' }, layar, daftar, ket)));
  kotak.addEventListener('toggle', () => { if (!kotak.open) berhenti(); else if (!jadwal && !tenang) mulai(); });
  ganti('daftar'); label();
  return kotak;
}

/** Tempel kartu atau panel Metadata dari Nadine. Dengan topicId semua masuk ke topik itu; tanpa topicId dibagi menurut tag. */
async function pasteLetters({ topicId = null, text = '', html = '' } = {}) {
  const [topics, ready] = await Promise.all([topikIsian('*', 'updated_at'), runOptional(sb.from('topic_letters').select('id').limit(1))]);
  if (!ready) return toast('Fitur naskah aktif setelah schema.sql versi terbaru dijalankan di Supabase.', 'error');
  // Kolom ini belum ada bila schema.sql versi terbaru belum dijalankan; naskah tetap bisa disimpan tanpa tandanya.
  const { error: tanpaKolom } = await sb.from('topic_letters').select('tanggal_disposisi').limit(1);
  if (tanpaKolom && !['42703', 'PGRST204'].includes(tanpaKolom.code)) throw tanpaKolom;
  const bisaTandai = !tanpaKolom;
  const topic = topics.find((t) => t.id === topicId) || null;
  const topicOfTag = (tag) => topics.find((t) => [t.title, ...(t.nadine_tags || [])].some((x) => rapiTag(x) === rapiTag(tag)));
  const made = new Map(); // topik baru yang sudah terlanjur dibuat bila simpan diulang
  let read = null; let groups = []; let remember = null; let sure = null; let left = null;
  // Gembok hanya terbaca dari salinan berformat, yang tersedia saat menempel dan tidak ada di kotak teks.
  const locked = new Set(); const cleared = new Set();
  const inspect = (s) => { const g = periksaGembok(s); g.tertutup.forEach((x) => locked.add(x)); g.terperiksa.forEach((x) => cleared.add(x)); };
  inspect(html);
  // Pilihan pengguna dipertahankan saat teksnya dibaca ulang.
  const ticks = new Map(); const choices = new Map(); let saving = false; let topikOtomatis = false;
  const cabang = pencariCabang(() => refresh()); const kotak = h('div');
  const area = h('textarea', { rows: 5, value: text, 'aria-label': 'Teks kartu dari Nadine', placeholder: 'Tempel di sini…' });
  const panduan = panduanTempel(!text);
  const from = h('select', { 'aria-label': 'Menu Nadine tempat menyalinnya' }, opts(PASTE_FROM).map(([v, l]) => h('option', { value: v }, l)));
  const out = h('div', { style: 'margin-top:12px' });
  const saveBtn = h('button', { type: 'button', class: 'btn-primary', disabled: true }, 'Simpan');

  const ragu = (k) => !k.pasti && !cleared.has(k.id_nadine);
  /** Panel Metadata dibaca sebagai satu naskah. Tanpa nomor dan ID, naskahnya tidak bisa dikenali lagi, jadi tidak disimpan. */
  const readAll = () => {
    const asal = from.value === 'keluar' ? 'keluar' : 'masuk'; const m = bacaMetadata(area.value, todayISO(), asal, locked);
    if (!m) { const r = bacaKartu(area.value, todayISO(), asal, locked); r.kartu.forEach((k) => { k.tanggal_disposisi = from.value === 'disposisi' && Boolean(k.tanggal); }); return r; }
    if (m.tertutup) area.value = '';
    const k = m.naskah && { ...m.naskah, pasti: m.pasti, rinci: true, tanggal_disposisi: false }; const dikenal = k && (k.nomor || k.id_nadine);
    return { kartu: dikenal ? [k] : [], tertutup: m.tertutup ? 1 : 0, tagTersisa: 0, meta: true, tanpaNomor: Boolean(k && !dikenal) };
  };
  /** Metadata tidak memuat tag. Bila suratnya sudah tercatat di satu topik, topik itu yang dipilihkan. */
  const cekTopik = async (k) => {
    const teks = area.value; const ada = await runOptional(sb.from('topic_letters').select('topic_id').in('kunci', kunciMungkin(k)));
    const id = [...new Set((ada || []).map((x) => x.topic_id))];
    if (id.length === 1 && topics.some((t) => t.id === id[0]) && area.value === teks && !choices.has(null) && !saving) { choices.set(null, { value: id[0], title: '' }); topikOtomatis = true; parse(); }
  };

  /** [{ topicId | tag baru, kartu }] sesuai pilihan saat ini */
  const plan = () => (topic ? [{ id: topic.id, tag: remember?.checked ? remember.dataset.tag : null, kartu: read.kartu }]
    : groups.filter((g) => g.select.value && (g.nama || g.select.value !== 'new' || g.title.value.trim()))
      .map((g) => ({ id: g.select.value === 'new' ? null : g.select.value, tag: g.nama, title: g.nama || g.title.value.trim(), kartu: g.kartu })))
    .map((p) => ({ ...p, kartu: p.kartu.filter((k) => k.on) })).filter((p) => p.kartu.length);
  const refresh = (byUser) => {
    if (saving) return;
    const rencana = read ? plan() : []; const kept = new Set(rencana.flatMap((p) => p.kartu)); const n = kept.size;
    setKids(kotak, kotakCabang(rencana.flatMap((p) => p.kartu.map((k) => ({ nomor: k.nomor, topik: cabang.lihat(k.nomor, p.id) })))));
    const lost = read ? read.kartu.filter((k) => k.on && !kept.has(k)) : [];
    const naming = groups.some((g) => !g.nama && g.select.value === 'new');
    read?.kartu.forEach((k) => { k.why.textContent = !lost.includes(k) ? '' : k.tag.length ? 'Tidak akan disimpan: tagnya dilewati' : naming ? 'Tidak akan disimpan: isi dulu nama topik barunya' : 'Tidak akan disimpan: tanpa tag, belum ada topiknya'; });
    if (left) { left.hidden = !lost.length; left.textContent = `${lost.length} naskah belum punya topik, jadi tidak akan disimpan. Pilih topiknya di atas bila perlu.`; }
    const unsure = [...kept].filter(ragu).map((k) => k.id_nadine);
    // Pernyataan hanya berlaku untuk naskah yang ada saat dicentang.
    if (sure) { sure.box.hidden = !unsure.length; if (sure.input === byUser) sure.ids = new Set(unsure); if (unsure.some((x) => !sure.ids.has(x))) sure.input.checked = false; }
    saveBtn.disabled = !n || (unsure.length > 0 && !sure?.input.checked); saveBtn.textContent = n ? `Simpan ${n} naskah` : 'Simpan';
  };
  const parse = () => {
    if (!area.value.trim()) { read = null; out.replaceChildren(); refresh(); return; }
    read = readAll(); remember = null; groups = []; sure = null; left = null;
    const byTag = kelompokTag(read.kartu);
    const known = topic ? byTag.filter((g) => topicOfTag(g.nama) === topic) : [];
    read.kartu.forEach((k) => { k.on = ticks.get(k.id_nadine) ?? (!known.length || known.some((g) => g.kartu.includes(k))); });
    const checks = h('details', { class: 'card soft', open: read.kartu.length <= 8 }, h('summary', { style: 'cursor:pointer;font-weight:600' }, 'Periksa daftarnya'),
      read.kartu.map((k) => h('label', { class: 'pick-letter' }, h('input', { type: 'checkbox', checked: k.on, onchange: (e) => { k.on = e.target.checked; ticks.set(k.id_nadine, k.on); refresh(); } }),
        h('span', null, k.hal, h('span', { class: 'meta-line' }, [k.nomor || 'tanpa nomor', letterDate(k, 'tanpa tanggal'), L.letterKind[k.jenis]].join(' · ')),
          k.why = h('span', { class: 'meta-line', style: 'color:var(--warn)' })))));
    let target = null;
    if (topic && !known.length && byTag[0]) {
      remember = h('input', { type: 'checkbox', checked: byTag[0].kartu.length === read.kartu.length, 'data-tag': byTag[0].nama, style: 'width:auto' });
      target = h('label', { style: 'display:flex;gap:8px;font-weight:500' }, remember, `Ingat tag ${byTag[0].nama} untuk topik ini`);
    }
    if (!topic) {
      const loose = read.kartu.filter((k) => !k.tag.length);
      groups = [...byTag, ...(loose.length ? [{ nama: null, kartu: loose }] : [])];
      target = h('div', null, groups.map((g, i) => {
        const match = g.nama && topicOfTag(g.nama);
        const was = choices.get(g.nama); const remind = () => { if (!g.nama) topikOtomatis = false; choices.set(g.nama, { value: g.select.value, title: g.title.value }); };
        g.title = h('input', { type: 'text', hidden: g.nama || was?.value !== 'new', maxlength: 200, 'aria-label': 'Nama topik baru', placeholder: 'Nama topik baru', style: 'margin-top:6px', value: was?.title ?? '', oninput: () => { remind(); refresh(); } });
        g.select = h('select', { 'aria-label': `Topik untuk ${g.nama ? 'tag ' + g.nama : 'naskah tanpa tag'}`, value: was?.value ?? (match ? match.id : g.nama && i === 0 ? 'new' : ''), onchange: () => { remind(); g.title.hidden = g.nama || g.select.value !== 'new'; refresh(); if (!g.title.hidden) g.title.focus(); } },
          h('option', { value: '' }, 'Lewati'), !match ? h('option', { value: 'new' }, g.nama ? `Topik baru: ${g.nama}` : 'Topik baru…') : null, topics.map((t) => h('option', { value: t.id }, short(t.title, 70))));
        return h('div', { class: 'tag-row' }, h('span', null, h('b', null, g.nama || 'Tanpa tag'), h('span', { class: 'meta-line' }, ` ${g.kartu.length} naskah`)), h('div', null, g.select, g.title));
      }), left = h('div', { class: 'notice', hidden: true }));
    }
    const doubt = read.kartu.filter(ragu).length;
    if (doubt) {
      const input = h('input', { type: 'checkbox', onchange: () => refresh(input) });
      sure = { input, ids: new Set(), box: h('div', { class: 'notice' }, h('p', { style: 'margin:0 0 6px' }, read.meta ? 'Sifat naskah ini tidak terbaca dari salinan ini. Lihat lagi baris Sifat di panel Metadata.' : `Gembok pada ${doubt} naskah tidak bisa diperiksa dari salinan ini. Lihat lagi kartunya di Nadine.`),
        h('label', { class: 'pick-letter', style: 'padding:0;color:inherit' }, input, h('span', null, read.meta ? 'Sudah saya periksa: naskah ini tidak rahasia atau terbatas' : 'Sudah saya periksa: yang dicentang tidak ada yang bergembok'))) };
    }
    setKids(out,
      read.kartu.length ? h('div', { class: 'notice ok' }, read.meta ? 'Panel Metadata terbaca. Bila suratnya sudah tercatat, hal dan tanggalnya dilengkapi.' : `${read.kartu.length} naskah terbaca.`)
        : read.tanpaNomor ? h('div', { class: 'notice' }, 'Naskah ini belum bernomor. Salin bersama kartunya di daftar Nadine supaya ID-nya ikut terbaca.') : !read.tertutup ? h('div', { class: 'notice' }, 'Belum ada kartu naskah yang terbaca. Salin kartunya sampai baris ID dan TagND.') : null,
      read.tertutup ? h('div', { class: 'notice' }, `${read.tertutup} naskah rahasia atau terbatas dibuang dan tidak disimpan.`) : null,
      read.tagTersisa ? h('div', { class: 'notice info' }, `${read.tagTersisa} naskah punya tag lain yang tidak ikut tersalin ("lainnya").`) : null,
      read.kartu.length ? [target, kotak, checks, sure?.box, h('p', { class: 'muted small' }, `Naskah yang bergembok di Nadine tidak boleh disimpan. Hapus centangnya bila masih ada. Yang disimpan ${yangMelihat()}, dan tercatat permanen di jejak audit.`)] : null);
    refresh(); cabang.tanya(read.kartu.map((k) => k.nomor));
    if (read.meta && read.kartu.length && !topic && !choices.has(null)) cekTopik(read.kartu[0]).catch(showError);
  };
  let timer; area.addEventListener('input', () => {
    if (topikOtomatis) { choices.delete(null); topikOtomatis = false; } // topik pilihan aplikasi hanya untuk naskah sebelumnya
    clearTimeout(timer); timer = setTimeout(parse, 150);
  });
  // Panduannya dilipat begitu ada isinya, supaya hasil bacanya langsung tampak
  area.addEventListener('input', () => { if (area.value.trim()) panduan.open = false; });
  from.addEventListener('change', parse);
  // Papan klip lewat tombol hanya dibaca sebagai teks. Salinan berformat dari sini sudah disaring browser, jadi tidak bisa dipakai memeriksa gembok.
  const tempel = layarSentuh() && navigator.clipboard?.readText ? btn([icon('paste'), 'Tempel yang sudah disalin'], async () => {
    const gagal = () => { toast('Salinannya tidak bisa diambil. Tekan lama kotak di bawah, lalu pilih Tempel.', 'error'); area.focus(); };
    // Salinan berikutnya ditambahkan, tidak menimpa
    try { const t = await navigator.clipboard.readText(); if (!t.trim()) return gagal();
      area.value = area.value.trim() ? `${area.value.trimEnd()}\n${t}` : t;
      area.dispatchEvent(new Event('input')); } catch { gagal(); }
  }, 'pt-tempel') : null;
  area.addEventListener('paste', (e) => inspect(e.clipboardData?.getData('text/html')));
  const shell = modalShell({ title: topic ? `Tempel ke ${short(topic.title, 50)}` : 'Tempel dari Nadine', wide: true,
    fokus: layarSentuh() ? '.modal-head button' : 'textarea',
    body: h('div', null, panduan, tempel, h('div', { class: 'field' }, area, h('div', { class: 'hint' }, 'Teksnya dibaca di perangkat ini. Tidak ada yang disimpan sebelum Anda menekan Simpan.')),
      h('div', { class: 'field' }, h('label', null, 'Menu Nadine tempat menyalinnya'), from), out),
    footer: [btn('Batal', () => shell.close()), saveBtn] });
  saveBtn.addEventListener('click', async () => {
    saving = true; saveBtn.disabled = true; saveBtn.textContent = 'Menyimpan…';
    try {
      let added = 0; let sent = 0; let lengkap = 0; const ids = [];
      for (const p of plan()) {
        const key = p.tag ?? ''; let id = p.id || made.get(key);
        if (!p.id && id && !p.tag) await run(sb.from('topics').update({ title: p.title }).eq('id', id)); // namanya bisa diubah sebelum diulang
        if (!id) { const baru = crypto.randomUUID(); await run(sb.from('topics').insert({ id: baru, title: p.title, status: 'aktif', nadine_tags: p.tag ? [p.tag] : [] })); id = baru; made.set(key, id); }
        else if (p.id && p.tag) {
          const t = topics.find((x) => x.id === p.id); const tags = t.nadine_tags || [];
          if (rapiTag(t.title) !== rapiTag(p.tag) && !tags.some((x) => rapiTag(x) === rapiTag(p.tag))) { t.nadine_tags = [...tags, p.tag]; await run(sb.from('topics').update({ nadine_tags: t.nadine_tags }).eq('id', id)); }
        }
        ids.push(id);
        if (read.meta) {
          const k = p.kartu[0]; const ada = await run(sb.from('topic_letters').select('*').eq('topic_id', id).in('kunci', kunciMungkin(k)));
          const lama = ada.find((x) => x.nomor) || ada[0];
          if (lama) {
            const ubah = lengkapiNaskah(lama, k, true); if (!lama.nomor && k.nomor) ubah.nomor = k.nomor;
            if (Object.keys(ubah).length) { await run(sb.from('topic_letters').update(ubah).eq('id', lama.id)); lengkap++; }
            sent++; continue;
          }
        }
        const rows = p.kartu.map((k) => ({ topic_id: id, ...(bisaTandai ? { tanggal_disposisi: k.tanggal_disposisi } : {}), nomor: k.nomor, hal: k.hal, jenis: k.jenis, asal: k.asal, urgensi: k.urgensi?.toLowerCase() || null, tanggal: k.tanggal, nadine_id: k.id_nadine, tag: k.tag }));
        added += (await run(sb.from('topic_letters').upsert(rows, { onConflict: 'topic_id,kunci', ignoreDuplicates: true }).select('id'))).length;
        sent += rows.length;
      }
      shell.close();
      toast(read.meta && !added ? (lengkap ? 'Naskah dilengkapi dari panel Metadata.' : 'Naskah ini sudah lengkap.') : `${added} naskah ditambahkan${sent > added ? `, ${sent - added} sudah ada sebelumnya` : ''}.`, 'ok');
      ids.forEach((id) => { ui.tabs['topic:' + id] = 'letters'; });
      const goal = ids.length === 1 ? `#/topic/${ids[0]}` : '#/';
      if (location.hash === goal || (goal === '#/' && !location.hash)) rerender(); else location.hash = goal;
    } catch (e) { showError(e); saving = false; refresh(); }
  });
  if (text) parse();
}
// Ctrl+V di Beranda atau halaman topik langsung membuka jendela tempel bila isinya kartu atau panel Metadata Nadine
document.addEventListener('paste', (e) => {
  if (!state.session || !isEditor() || e.target.closest?.('input,textarea,select') || document.querySelector('.modal')) return;
  const topicId = location.hash.match(/^#\/topic\/([\w-]+)$/)?.[1];
  if (topicId ? !bisaIsi(topicId) : !/^(#\/?)?$/.test(location.hash)) return;
  const text = e.clipboardData?.getData('text/plain') || '';
  const html = e.clipboardData?.getData('text/html') || '';
  if (!bacaMetadata(text, todayISO())) {
    const r = bacaKartu(text, todayISO(), 'masuk', periksaGembok(html).tertutup);
    if (!r.kartu.length && !r.tertutup) return;
  }
  e.preventDefault(); pasteLetters({ topicId, text, html }).catch(showError);
});

/** Masukkan isi surat: rujukan, data undangan, usulan tindak lanjut, dan jadwal rapat. Teksnya tidak disimpan; berkasnya hanya bila dicentang. */
async function readLetter(T, l) {
  const { topic, letters } = T;
  let found = null; let rows = []; let meet = null; let berkas = null;
  const file = h('input', { type: 'file', accept: '.pdf,.docx,.txt' });
  const area = h('textarea', { rows: 4, placeholder: 'atau tempel isi suratnya di sini…', 'aria-label': 'Isi surat' });
  const out = h('div', { style: 'margin-top:12px' });
  const saveBtn = h('button', { type: 'button', class: 'btn-primary', disabled: true }, 'Simpan');

  const meetingBox = (inv, refs) => {
    if (!jenisUndangan(l.jenis)) return null;
    const when = [fmtDate(inv.tanggal), inv.jam_mulai && `pukul ${inv.jam_mulai}${inv.jam_selesai ? `–${inv.jam_selesai}` : ''}`, inv.tempat].filter(Boolean).join(' · ');
    const linked = T.meetingOf.get(l.id);
    const old = refs.map((r) => T.byInvite.get(kunciNaskah(r, null))).find(Boolean) || letters.filter((x) => T.replaced.get(x.id)?.oleh === l.id).map((x) => T.meetingOf.get(x.id)).find(Boolean);
    const change = linked || old;
    // "Penundaan Rapat" atau "Pembatalan Rapat" tanpa tanggal pengganti hanya mengubah statusnya
    const kabar = statusDariHal(l.hal); const tanda = kabar && change && T.undanganSiap && (kabar === 'dibatalkan' || !inv.tanggal || inv.tanggal === change.meeting_date) ? kabar : null;
    if (change && change.status === 'final' && (inv.tanggal || tanda)) return h('div', { class: 'notice' }, `${T.sebut(change)} sudah disahkan, jadi jadwalnya tidak diubah.`);
    if (tanda && T.jadwal.get(change.id)?.status === tanda) return h('p', { class: 'small' }, `${T.sebut(change)} sudah tercatat ${tanda}.`);
    const box = h('input', { type: 'checkbox', checked: true, style: 'width:auto' });
    if (tanda) {
      meet = { box, change, tanda };
      return h('div', { class: 'card soft' }, h('h4', null, 'Status rapat'), h('label', { style: 'display:flex;gap:8px;font-weight:500' }, box, `Tandai ${T.sebut(change)} (${fmtDate(change.meeting_date, false)}) ${tanda}`));
    }
    if (!inv.tanggal) return null;
    if (linked && linked.meeting_date === inv.tanggal) return h('p', { class: 'small' }, `Sudah tercatat sebagai ${T.sebut(linked)}.`);
    meet = { box, inv, change };
    return h('div', { class: 'card soft' }, h('h4', null, 'Jadwal rapat'), h('p', { class: 'small' }, when),
      h('label', { style: 'display:flex;gap:8px;font-weight:500' }, box, change ? `Lanjut memperbarui jadwal ${T.sebut(change)}` : 'Lanjut membuat rapat dari undangan ini'));
  };
  const show = (text, note, tertutup = false, pasti = true, dari = null) => {
    found = null; rows = []; meet = null; berkas = null; saveBtn.disabled = true;
    if (!tertutup && !text.trim()) { setKids(out, note ? h('div', { class: 'notice' }, note) : null); return; }
    if (tertutup || naskahTertutup(text)) {
      area.value = ''; file.value = '';
      setKids(out, h('div', { class: 'notice bad' }, 'Surat ini bertanda rahasia atau terbatas. Isinya tidak ditampilkan dan tidak disimpan. Sebaiknya naskahnya juga dihapus dari topik ini lewat tombol Ubah.')); return;
    }
    const isi = bacaIsiNaskah(text); const inv = parseInvitation(text);
    const differs = isi.nomor && l.nomor && kunciNaskah(isi.nomor, null) !== kunciNaskah(l.nomor.split(/\s/)[0], null) && kunciNaskah(isi.nomor, null) !== l.kunci;
    // Hal di kartu Nadine sering terpotong dan tanggalnya bisa tanggal disposisi; surat bernomor lain tidak dipakai untuk melengkapi
    // Tanggal yang sama dengan tanggal rapatnya kemungkinan salah baca, jadi tidak dipakai sebagai tanggal surat
    const tglSurat = tanggalToISO(inv.tanggal_surat);
    found = { rujukan: isi.rujukan, ...(differs ? {} : lengkapiNaskah(l, { hal: inv.hal, tanggal: tglSurat === inv.tanggal ? null : tglSurat })) };
    if (T.undanganSiap && !differs && jenisUndangan(l.jenis)) for (const [k, v] of Object.entries(pihakUndangan(inv))) if (v && !l[k]) found[k] = v;
    if (dari && T.undanganSiap) berkas = { file: dari, box: h('input', { type: 'checkbox', checked: jenisUndangan(l.jenis) && !differs, style: 'width:auto' }) };
    const had = new Set(T.acts.map((a) => a.task));
    rows = isi.tindak.map((t) => ({ on: h('input', { type: 'checkbox', checked: !had.has(t.isi), 'aria-label': 'Simpan tindak lanjut ini', style: 'width:auto' }), task: h('textarea', { rows: 2, value: t.isi, 'aria-label': 'Tugas' }),
      pic: h('input', { type: 'text', value: t.pelaku || '', placeholder: 'PIC', 'aria-label': 'PIC' }), due: h('input', { type: 'date', value: t.tenggat || '', 'aria-label': 'Tenggat' }) }));
    const yakin = pasti ? null : h('input', { type: 'checkbox', style: 'width:auto', onchange: () => { saveBtn.disabled = !yakin.checked; } });
    setKids(out, note || yakin ? h('div', { class: 'notice' }, note, yakin ? h('label', { style: 'display:flex;gap:8px;margin-top:6px;font-weight:500' }, yakin, 'Saya sudah memastikan surat ini tidak bertanda rahasia atau terbatas') : null) : null,
      differs ? h('div', { class: 'notice' }, `Nomor di surat ini ${isi.nomor}, berbeda dengan naskah yang dipilih. Pastikan suratnya benar.`) : null,
      berkas ? h('label', { style: 'display:flex;gap:8px;font-weight:500;margin:0 0 12px' }, berkas.box, `Simpan juga berkasnya di naskah ini (${dari.name}, ${fmtSize(dari.size)})`) : null,
      found.tanggal || found.hal || found.pengundang || found.diundang ? h('p', { class: 'small' }, h('b', null, 'Akan dilengkapi: '), [found.tanggal && `tanggal surat ${fmtDate(found.tanggal, false)}`, found.hal && `hal menjadi "${found.hal}"`, found.pengundang && `yang mengundang: ${found.pengundang}`, found.diundang && `${found.diundang.split('\n').length} pihak yang diundang`].filter(Boolean).join('; '), '. Bila keliru, perbaiki lewat tombol Ubah setelah disimpan.') : null,
      meetingBox(inv, isi.rujukan),
      h('h4', null, `Usulan tindak lanjut (${rows.length})`),
      rows.length ? [h('p', { class: 'muted small' }, 'Dibaca otomatis tanpa AI. Periksa, perbaiki, atau hapus centangnya.'), rows.map((r) => h('div', { class: 'suggest' }, r.on, h('div', null, r.task, h('div', { class: 'suggest-more' }, r.pic, r.due))))] : h('p', { class: 'muted small' }, 'Tidak ada yang terbaca.'),
      isi.rujukan.length ? h('p', { class: 'small', style: 'margin-top:10px' }, h('b', null, 'Merujuk: '), isi.rujukan.join(', ')) : null);
    saveBtn.disabled = Boolean(yakin);
  };
  file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f) return;
    const status = h('div', { class: 'small muted', role: 'status' }, 'Membaca surat…');
    setKids(out, status); saveBtn.disabled = true;
    const { text, note, tertutup, pasti } = await extractText(f, { lapor: (t) => { status.textContent = `Membaca surat: ${t}…`; } });
    if (file.files[0] !== f) return; // sudah diganti file lain selagi dibaca
    area.value = ''; show(text, note, tertutup, pasti, f);
  });
  let timer; area.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => show(area.value), 200); });
  const shell = modalShell({ title: 'Masukkan isi surat', wide: true,
    body: h('div', null, h('p', null, h('span', { class: 'who' }, l.hal), h('span', { class: 'meta-line' }, ` ${letterLabel(l)}`)),
      h('p', { class: 'muted small' }, 'Pilih PDF dari Nadine atau Word, atau tempel teksnya. Surat dibaca di perangkat ini dan teksnya tidak disimpan. Yang disimpan nomor surat yang dirujuk serta yang Anda centang.'), h('div', { class: 'field' }, file), area, out),
    footer: [btn('Batal', () => shell.close()), saveBtn] });
  saveBtn.addEventListener('click', async () => {
    const tasks = rows.filter((r) => r.on.checked && r.task.value.trim()).map((r) => ({ topic_id: topic.id, letter_id: l.id, task: r.task.value.trim(), pic: r.pic.value.trim() || null, due_date: r.due.value || null, status: 'belum' }));
    saveBtn.disabled = true;
    try {
      await run(sb.from('topic_letters').update(found).eq('id', l.id));
      if (berkas?.box.checked) { await simpanBerkasNaskah(topic.id, l.id, berkas.file); berkas.box.checked = false; } // bila langkah berikutnya gagal, tidak diunggah dua kali
      if (meet?.tanda && meet.box.checked) await catatStatus(meet.change.id, meet.tanda, `Menurut surat ${letterLabel(l)}`);
      if (tasks.length) await run(sb.from('topic_actions').insert(tasks)); // terakhir, supaya tidak tersimpan dua kali bila langkah sebelumnya gagal dan diulang
    } catch (e) { showError(e); saveBtn.disabled = false; return; }
    const next = meet?.box.checked && !meet.tanda ? { ...meet, catatan: T.jadwal.get(meet.change?.id) } : null;
    shell.close(); toast(tasks.length ? `${tasks.length} tindak lanjut disimpan` : 'Isi surat dicatat', 'ok');
    try { await rerender(); if (next) await scheduleMeeting(topic.id, next); } catch (e) { showError(e); }
  });
}
/** Rapat baru dari undangan, atau perubahan jadwal rapat draf. Keduanya tetap diperiksa di formulir. */
async function scheduleMeeting(topicId, { inv, change, catatan }) {
  const v = invitationValues(inv);
  if (!change) return newMeeting(topicId, v, 'Diisi dari undangan. Periksa sebelum menyimpan.');
  const refs = kunciUndangan(change.invitation_ref);
  const values = { ...change, meeting_date: v.meeting_date, start_time: v.start_time || change.start_time, end_time: v.start_time ? v.end_time : change.end_time,
    location: v.location || change.location, mode: v.location ? v.mode : change.mode,
    invitation_ref: inv.nomor && !refs.includes(kunciNaskah(inv.nomor, null)) ? [change.invitation_ref, v.invitation_ref].filter(Boolean).join('; ') : change.invitation_ref };
  const r = await formModal({ title: 'Perbarui jadwal rapat', wide: true, fields: meetingFields(null), values,
    intro: `Semula ${fmtDate(change.meeting_date)}${change.start_time ? ` pukul ${fmtTime(change.start_time)}` : ''}, menjadi ${fmtDate(values.meeting_date)}${values.start_time ? ` pukul ${fmtTime(values.start_time)}` : ''}. Periksa sebelum menyimpan.`,
    onSubmit: async (x) => { await run(sb.from('meetings').update(x).eq('id', change.id)); if (['ditunda', 'dibatalkan'].includes(catatan?.status)) await catatStatus(change.id, 'dijadwalkan'); return true; } });
  if (r) { toast('Jadwal rapat diperbarui', 'ok'); rerender(); }
}

// =====================================================================
// Status rapat: dijadwalkan, ditunda, dibatalkan, atau sudah berlangsung
// Tanpa catatan, statusnya mengikuti tanggal rapat (js/jadwal.js).
// =====================================================================
const catatStatus = (meetingId, status, alasan = null) => run(sb.from('meeting_schedules').upsert({ meeting_id: meetingId, status, alasan }, { onConflict: 'meeting_id' }));
/** awal: status yang langsung terpilih, misalnya "dijadwalkan" dari tombol Jadwalkan lagi. */
function ubahStatusRapat(m, catatan, awal) {
  const asal = awal || statusRapat(m, catatan); let terakhir = asal;
  const sesuaikan = (inputs) => {
    const s = inputs.status.value; const batal = ['ditunda', 'dibatalkan'].includes(s);
    for (const k of ['meeting_date', 'start_time', 'end_time']) inputs[k].closest('.field').classList.toggle('hidden', batal);
    inputs.meeting_date.required = !batal; // isian wajib yang tersembunyi menahan tombol Simpan tanpa penjelasan
    // Alasan lama tidak terbawa ke status yang baru
    if (s !== terakhir && inputs.alasan.value === (catatan?.alasan || '')) inputs.alasan.value = '';
    if (s === catatan?.status && !inputs.alasan.value) inputs.alasan.value = catatan.alasan || '';
    terakhir = s;
  };
  return formModal({ title: 'Ubah status rapat', values: { status: asal, meeting_date: m.meeting_date, start_time: m.start_time, end_time: m.end_time, alasan: asal === catatan?.status ? catatan.alasan : null },
    fields: [{ name: 'status', label: 'Status', type: 'select', full: true, options: opts(L.meetingSchedule), onchange: (_, inputs) => sesuaikan(inputs) },
      { name: 'meeting_date', label: 'Tanggal', type: 'date', required: true, full: true }, { name: 'start_time', label: 'Jam mulai', type: 'time' }, { name: 'end_time', label: 'Jam selesai', type: 'time' },
      { name: 'alasan', label: 'Alasan atau keterangan', type: 'textarea', rows: 2, placeholder: 'mis. Menunggu jadwal baru dari pengundang' }],
    extra: (inputs) => { sesuaikan(inputs); return null; },
    onSubmit: async ({ status, alasan, ...waktu }) => {
      tolakTertutup({ alasan });
      if (!['ditunda', 'dibatalkan'].includes(status)) {
        const salah = periksaStatus({ status, ...waktu }); if (salah) throw new Error(salah);
        await run(sb.from('meetings').update(waktu).eq('id', m.id));
      }
      await catatStatus(m.id, status, alasan); toast(`Status rapat: ${L.meetingSchedule[status]}`, 'ok'); return true;
    } });
}

// =====================================================================
// Detail rapat
// =====================================================================
async function loadMeeting(id) {
  const m = await run(sb.from('meetings').select('*, topic:topics(id,title)').eq('id', id).maybeSingle());
  if (!m) throw new Error('Rapat ini tidak ditemukan, atau hanya terbuka bagi tim topiknya. Cari topiknya di Beranda, lalu minta bergabung.');
  const q = (t, order = 'created_at') => run(sb.from(t).select('*').eq('meeting_id', id).order(order).order('id'));
  const saudara = run(sb.from('meetings').select('id,title,meeting_date,start_time,status').eq('topic_id', m.topic_id).order('meeting_date').order('start_time', { nullsFirst: true }));
  const [parts, agenda, props, pos, decs, acts, trans, atts, amends, acks, snaps, siblings, catatan, report, aiRuns, signed, gabung] = await Promise.all([
    q('meeting_participants'), q('agenda_items', 'seq'), q('proposals'), q('proposal_positions'), q('decisions'), q('action_items'),
    q('transcripts'), q('attachments'), q('amendments'), q('meeting_acknowledgments'),
    run(sb.from('meeting_snapshots').select('id,hash,created_at,created_by').eq('meeting_id', id).order('id')),
    saudara, saudara.then((x) => runOptional(sb.from('meeting_schedules').select('*').in('meeting_id', x.map((y) => y.id)))),
    run(sb.from('meeting_reports').select('*').eq('meeting_id', id).maybeSingle()),
    run(sb.from('ai_runs').select('*').eq('meeting_id', id).order('id', { ascending: false })),
    runOptional(sb.from('signed_minutes').select('*').eq('meeting_id', id).order('created_at')),
    runOptional(sb.from('topic_join_requests').select('id').eq('topic_id', m.topic_id).eq('user_id', state.session.user.id).eq('status', 'menunggu')),
    loadTim(),
  ]);
  const jadwal = new Map((catatan || []).map((j) => [j.meeting_id, j])); const ke = nomorRapat(siblings, jadwal);
  return { m, parts, agenda, props, pos, decs, acts, trans, atts, amends, acks, snaps, siblings, report, aiRuns, signed, sudahMinta: !!gabung?.length,
    statusSiap: !!catatan, catatan: jadwal.get(id), status: statusRapat(m, jadwal.get(id)), sebutan: sebutRapat(ke.get(id)), jumlahRapat: [...ke.values()].filter(Boolean).length };
}

async function viewMeeting(id, params) {
  if (params?.get('tab')) { ui.tabs.meeting = params.get('tab'); history.replaceState(null, '', `#/meeting/${id}`); }
  const D = await loadMeeting(id);
  const { m, parts, agenda, props, pos, decs, acts, trans, atts, amends, acks, snaps, siblings, report, aiRuns, signed, catatan, status } = D;
  const audit = await run(sb.from('audit_log').select('id,table_name,record_id,action,old_data,new_data,actor_email,at,hash').eq('meeting_id', id).order('id', { ascending: false }).limit(1000));
  const anggota = bisaIsi(m.topic_id); const editable = m.status === 'draft' && anggota;
  const idx = siblings.findIndex((s) => s.id === id);
  const prev = siblings[idx - 1]; const next = siblings[idx + 1];
  const partById = new Map(parts.map((p) => [p.id, p]));
  const pName = (pid) => { const p = partById.get(pid); return p ? p.name + (p.position ? ` (${p.position})` : '') : '-'; };
  const partOptions = [['', '— pilih peserta —'], ...parts.map((p) => [p.id, p.name + (p.position ? ` — ${p.position}` : '')])];
  const act = (fn) => async () => { try { const r = await fn(); if (r !== false) rerender(); } catch (e) { showError(e); } };
  const del = (table, rowId, label) => act(async () => {
    if (!await confirmDialog(`Hapus ${label}?`, { danger: true, okLabel: 'Hapus' })) return false;
    await run(sb.from(table).delete().eq('id', rowId));
    toast('Dihapus');
  });
  const needParts = () => { if (!parts.length) { toast('Tambahkan peserta rapat terlebih dahulu (tab Peserta).', 'error'); return true; } return false; };

  // ---------- Header actions ----------
  const editInfo = act(() => formModal({ title: 'Ubah informasi rapat', wide: true, fields: meetingFields(null), values: m,
    onSubmit: (v) => run(sb.from('meetings').update(v).eq('id', id)) }).then((r) => r || false));
  const adaKesimpulan = decs.some((d) => d.content?.trim());
  const finalize = act(async () => {
    if (!adaKesimpulan) return await confirmDialog('Notulen belum bisa disahkan, karena belum ada keputusan atau kesimpulan rapat. Cukup satu, dan rincian pembahasannya boleh kosong.', { title: 'Tulis dulu kesimpulannya', okLabel: 'Tulis kesimpulan' })
      ? await isiKesimpulan() || false : false;
    const warn = [];
    if (!parts.length) warn.push('• Belum ada peserta');
    if (!m.summary) warn.push('• Ringkasan belum diisi');
    const ok = await confirmDialog(
      (warn.length ? `Perhatian:\n${warn.join('\n')}\n\n` : '') +
      'Mengesahkan berarti MENGUNCI notulen ini (info rapat, peserta, agenda, usulan, sikap, keputusan, transkrip, dan file).\n' +
      'Sistem akan membuat snapshot dan sidik digital (SHA-256) sebagai bukti isi notulen pada saat ini.\n' +
      'Setelah disahkan, salah catat dibetulkan lewat Tambah koreksi, dan pindaian bertanda tangan bisa diunggah di tab Materi & file.\n\nSahkan notulen ini?', { okLabel: 'Sahkan & kunci' });
    if (!ok) return false;
    const hash = await run(sb.rpc('finalize_meeting', { p_id: id }));
    toast('Notulen sudah disahkan dan dikunci. Hash: ' + String(hash).slice(0, 16) + '…', 'ok');
    // Pengesahannya sudah jadi, jadi halaman tetap dimuat ulang walau posisinya gagal dibuka
    await posisiUsaiRapat(D).catch(showError);
  });
  const ubahStatus = (awal) => act(() => ubahStatusRapat(m, catatan, awal).then((r) => r || false));
  // Pada skema lama statusnya belum bisa diubah, jadi langkah pengesahan tetap ditampilkan
  const belumBerlangsung = D.statusSiap && !['berlangsung', 'disahkan'].includes(status);
  const reopen = act(() => formModal({ title: 'Buka kembali notulen yang sudah disahkan',
    intro: 'Pakai ini hanya bila isi notulen harus diubah. Untuk membetulkan salah catat, cukup Tambah koreksi. Setelah dibuka, notulen menjadi belum disahkan dan harus disahkan lagi; paraf yang sudah ada hanya berlaku untuk versi lama. Tindakan ini tercatat permanen di jejak audit, dan versi yang disahkan sebelumnya tetap tersimpan sebagai bukti.',
    fields: [{ name: 'reason', label: 'Alasan membuka kembali', type: 'textarea', required: true }],
    onSubmit: (v) => run(sb.rpc('reopen_meeting', { p_id: id, p_reason: v.reason })) }).then((r) => r || false));
  const delMeeting = async () => {
    if (!await confirmDialog(`Hapus rapat "${m.title}" beserta seluruh isinya?`, { danger: true, okLabel: 'Hapus rapat' })) return;
    try {
      const paths = atts.map((a) => a.storage_path);
      await run(sb.from('meetings').delete().eq('id', id));
      if (paths.length) await sb.storage.from(BUCKET).remove(paths);
      toast('Rapat dihapus'); location.hash = `#/topic/${m.topic_id}`;
    } catch (e) { showError(e); }
  };

  // ---------- Tab: Ringkasan ----------
  const tabSummary = () => h('div', null,
    decs.length ? h('div', { class: 'card' }, h('h3', null, 'Keputusan & kesimpulan rapat ini'),
      decs.map((d) => h('div', { class: `decision ${d.kind}` }, h('b', null, L.decisionKind[d.kind] + ': '), d.content,
        h('div', { class: 'meta-line' }, d.decided_by ? `Diputuskan oleh ${pName(d.decided_by)}` : '', d.concluded_by ? `${d.decided_by ? ' · ' : ''}Kesimpulan oleh ${pName(d.concluded_by)}` : '')))) : null,
    h('div', { class: 'grid grid-2' },
      h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', null, 'Informasi rapat'), editable ? btn('Ubah', editInfo, 'btn-sm') : null),
        h('dl', { class: 'kv' },
          h('dt', null, 'Topik'), h('dd', null, h('a', { href: `#/topic/${m.topic_id}` }, m.topic?.title)),
          h('dt', null, 'Urutan'), h('dd', null, status === 'dibatalkan' ? D.sebutan : `${D.sebutan} dari ${D.jumlahRapat}`),
          D.statusSiap ? [h('dt', null, 'Status rapat'), h('dd', null, L.meetingSchedule[status] || L.meetingSchedule.berlangsung, catatan?.alasan && status !== 'disahkan' ? h('div', { class: 'meta-line pre' }, catatan.alasan) : null)] : null,
          h('dt', null, 'Hari, tanggal'), h('dd', null, fmtDate(m.meeting_date)),
          h('dt', null, 'Waktu'), h('dd', null, [fmtTime(m.start_time), fmtTime(m.end_time)].filter(Boolean).join(' – ') || '-'),
          h('dt', null, 'Tempat'), h('dd', null, m.location || '-'),
          h('dt', null, 'Bentuk'), h('dd', null, L.mode[m.mode] || '-'),
          h('dt', null, 'Pimpinan rapat'), h('dd', null, m.chair || '-'),
          h('dt', null, 'Notulis'), h('dd', null, m.secretary || '-'),
          h('dt', null, 'No. undangan/ND'), h('dd', null, m.invitation_ref || '-'),
          h('dt', null, 'Dicatat oleh'), h('dd', null, `${personName(m.created_by)}, ${fmtDT(m.created_at)}`))),
      h('div', { class: 'card' }, h('h3', null, 'Tujuan rapat'), pre(m.objective) || h('p', { class: 'muted' }, '-'),
        h('h3', { style: 'margin-top:12px' }, 'Ringkasan eksekutif'), pre(m.summary) || h('p', { class: 'muted' }, 'Belum diisi.'))),
    h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', null, 'Notulensi lengkap'), editable ? btn('Ubah', editInfo, 'btn-sm') : null),
      pre(m.minutes) || h('p', { class: 'muted' }, 'Belum diisi.')));

  // ---------- Tab: Peserta ----------
  const partFields = [
    { name: 'name', label: 'Nama', required: true },
    { name: 'position', label: 'Jabatan' },
    { name: 'organization', label: 'Unit / instansi' },
    { name: 'role_in_meeting', label: 'Peran dalam rapat', type: 'select', options: opts(L.partRole) },
    { name: 'attendance', label: 'Kehadiran', type: 'select', options: opts(L.attendance) },
    { name: 'represented_by', label: 'Diwakili oleh (jika diwakilkan)' },
  ];
  const addPart = act(() => formModal({ title: 'Tambah peserta', fields: partFields, values: { role_in_meeting: 'peserta', attendance: 'hadir' },
    onSubmit: (v) => run(sb.from('meeting_participants').insert({ ...v, meeting_id: id })) }).then((r) => r || false));
  const editPart = (p) => act(() => formModal({ title: 'Ubah peserta', fields: partFields, values: p,
    onSubmit: (v) => run(sb.from('meeting_participants').update(v).eq('id', p.id)) }).then((r) => r || false));
  const bulkParts = act(() => formModal({ title: 'Tempel daftar peserta', wide: true,
    intro: 'Satu peserta per baris. Format: Nama ; Jabatan ; Unit  (pemisah boleh titik koma, tab, atau " - "). Bisa disalin dari Excel.',
    fields: [{ name: 'list', label: 'Daftar peserta', type: 'textarea', rows: 12, required: true },
      { name: 'attendance', label: 'Kehadiran', type: 'select', options: opts(L.attendance) }],
    values: { attendance: 'hadir' },
    onSubmit: async (v) => {
      const rows = v.list.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
        const [name, position, organization] = l.split(/\s*;\s*|\t|\s+-\s+/).map((s) => s?.trim() || null);
        return { meeting_id: id, name: name.replace(/^\d+[.)]\s*/, ''), position, organization, attendance: v.attendance, role_in_meeting: 'peserta' };
      }).filter((r) => r.name);
      if (!rows.length) throw new Error('Tidak ada nama yang terbaca');
      await run(sb.from('meeting_participants').insert(rows));
      toast(`${rows.length} peserta ditambahkan`, 'ok');
    } }).then((r) => r || false));
  const copyPrevParts = act(async () => {
    if (!prev) { toast('Tidak ada rapat sebelumnya pada topik ini', 'error'); return false; }
    const prevParts = await run(sb.from('meeting_participants').select('name,position,organization,role_in_meeting').eq('meeting_id', prev.id));
    const have = new Set(parts.map((p) => p.name.trim().toLowerCase()));
    const rows = prevParts.filter((p) => !have.has(p.name.trim().toLowerCase())).map((p) => ({ ...p, meeting_id: id, attendance: 'hadir' }));
    if (!rows.length) { toast('Semua peserta rapat sebelumnya sudah ada'); return false; }
    if (!await confirmDialog(`Salin ${rows.length} peserta dari "${prev.title}"? Status kehadiran diset "Hadir" dan dapat diubah setelahnya.`)) return false;
    await run(sb.from('meeting_participants').insert(rows));
    toast(`${rows.length} peserta disalin`, 'ok');
  });
  const tabParts = () => h('div', { class: 'card' },
    h('div', { class: 'card-head' }, h('h3', null, `Daftar peserta (${parts.filter((p) => ['hadir', 'daring'].includes(p.attendance)).length} hadir dari ${parts.length})`),
      editable ? h('div', { class: 'btn-row' }, btn('+ Tambah', addPart, 'btn-sm btn-primary'), btn('Tempel daftar', bulkParts, 'btn-sm'), prev ? btn('Salin dari rapat sebelumnya', copyPrevParts, 'btn-sm') : null) : null),
    parts.length ? h('div', { class: 'table-wrap' }, h('table', null,
      h('thead', null, h('tr', null, ['No', 'Nama', 'Jabatan', 'Unit', 'Peran', 'Kehadiran', editable ? '' : null].filter((x) => x != null).map((x) => h('th', null, x)))),
      h('tbody', null, parts.map((p, i) => h('tr', null, h('td', null, i + 1), h('td', { class: 'who' }, p.name), h('td', null, p.position || '-'), h('td', null, p.organization || '-'),
        h('td', null, L.partRole[p.role_in_meeting]),
        h('td', null, badge(L.attendance[p.attendance], ['hadir', 'daring'].includes(p.attendance) ? 'ok' : p.attendance === 'diundang' ? 'info' : 'warn'), p.represented_by ? h('div', { class: 'meta-line' }, 'oleh ' + p.represented_by) : null),
        editable ? h('td', null, h('div', { class: 'btn-row' }, btn('Ubah', editPart(p), 'btn-sm'), btn('Hapus', del('meeting_participants', p.id, `peserta ${p.name}`), 'btn-sm btn-danger'))) : null))))) : empty('Belum ada peserta.'));

  // ---------- Tab: Kesimpulan & pembahasan ----------
  const agendaFields = [{ name: 'seq', label: 'No. urut', type: 'number' }, { name: 'title', label: 'Judul agenda / pokok bahasan', required: true, full: true },
    { name: 'discussion', label: 'Jalannya pembahasan', type: 'textarea', rows: 8, hint: 'Siapa menyampaikan apa, argumen, data yang dipaparkan, pertanyaan & jawaban.' }];
  const addAgenda = act(() => formModal({ title: 'Tambah agenda', wide: true, fields: agendaFields, values: { seq: (agenda.at(-1)?.seq || 0) + 1 },
    onSubmit: (v) => run(sb.from('agenda_items').insert({ ...v, seq: Number(v.seq) || 1, meeting_id: id })) }).then((r) => r || false));
  const editAgenda = (a) => act(() => formModal({ title: 'Ubah agenda', wide: true, fields: agendaFields, values: a,
    onSubmit: (v) => run(sb.from('agenda_items').update({ ...v, seq: Number(v.seq) || 1 }).eq('id', a.id)) }).then((r) => r || false));

  const propFields = () => [
    { name: 'proposed_by', label: 'Diusulkan oleh', type: 'select', required: true, options: partOptions, full: true },
    { name: 'content', label: 'Isi usulan', type: 'textarea', rows: 4, required: true },
    { name: 'rationale', label: 'Alasan / dasar usulan', type: 'textarea', rows: 3 },
    { name: 'outcome', label: 'Hasil', type: 'select', options: opts(L.outcome) },
  ];
  const addProp = (a) => act(() => needParts() ? false : formModal({ title: `Usulan — ${a.title}`, wide: true, fields: propFields(), values: { outcome: 'dibahas' },
    onSubmit: (v) => run(sb.from('proposals').insert({ ...v, meeting_id: id, agenda_item_id: a.id })) }).then((r) => r || false));
  const editProp = (p) => act(() => formModal({ title: 'Ubah usulan', wide: true, fields: propFields(), values: p,
    onSubmit: (v) => run(sb.from('proposals').update(v).eq('id', p.id)) }).then((r) => r || false));
  const recordPositions = (p) => act(() => {
    const existing = new Map(pos.filter((x) => x.proposal_id === p.id).map((x) => [x.participant_id, x]));
    const fields = []; const values = {};
    for (const pt of parts) {
      fields.push({ name: 'pos_' + pt.id, label: pt.name + (pt.position ? ` — ${pt.position}` : ''), type: 'select', options: [['', '— tidak tercatat —'], ...opts(L.position)] });
      fields.push({ name: 'note_' + pt.id, label: 'Catatan / alasan sikap' });
      values['pos_' + pt.id] = existing.get(pt.id)?.position || '';
      values['note_' + pt.id] = existing.get(pt.id)?.note || '';
    }
    return formModal({ title: 'Catat sikap peserta', wide: true, fields, values,
      intro: `Usulan: "${short(p.content, 200)}" — oleh ${pName(p.proposed_by)}. Catat sikap setiap peserta beserta alasannya (penting sebagai bukti).`,
      onSubmit: async (v) => {
        const ups = []; const dels = [];
        for (const pt of parts) {
          const position = v['pos_' + pt.id]; const note = v['note_' + pt.id]; const ex = existing.get(pt.id);
          if (position) { if (!ex || ex.position !== position || (ex.note || null) !== note) ups.push({ meeting_id: id, proposal_id: p.id, participant_id: pt.id, position, note }); }
          else if (ex) dels.push(ex.id);
        }
        if (ups.length) await run(sb.from('proposal_positions').upsert(ups, { onConflict: 'proposal_id,participant_id' }));
        if (dels.length) await run(sb.from('proposal_positions').delete().in('id', dels));
      } }).then((r) => r || false);
  });
  /** agendaId: agenda asalnya. Tanpa itu agendanya dipilih, atau dibuatkan bila belum ada satu pun. */
  const decFields = (agendaId) => [
    { name: 'kind', label: 'Jenis', type: 'select', options: opts(L.decisionKind) },
    agendaId ? { name: 'proposal_id', label: 'Terkait usulan (opsional)', type: 'select', options: [['', '— tidak terkait —'], ...props.filter((p) => p.agenda_item_id === agendaId).map((p) => [p.id, short(p.content, 70)])] }
      : agenda.length > 1 ? { name: 'agenda_item_id', label: 'Agenda', type: 'select', options: agenda.map((a) => [a.id, `${a.seq}. ${short(a.title, 70)}`]) } : null,
    { name: 'content', label: 'Isi keputusan / kesimpulan', type: 'textarea', rows: 4, required: true },
    { name: 'basis', label: 'Dasar pertimbangan', type: 'textarea', rows: 3 },
    ...(parts.length ? [{ name: 'decided_by', label: 'Diputuskan oleh', type: 'select', options: partOptions },
      { name: 'concluded_by', label: 'Kesimpulan dibuat/dibacakan oleh', type: 'select', options: partOptions }] : []),
  ].filter(Boolean);
  /** Keputusan harus jelas siapa pemutusnya; kesimpulan boleh tanpa nama. */
  const isiKesimpulan = (a) => {
    let agendaId = a?.id || agenda[0]?.id; const baru = !agendaId;
    return formModal({ title: a ? `Keputusan: ${a.title}` : 'Tulis kesimpulan rapat', wide: true, lagi: true, fields: decFields(a?.id), values: { kind: a ? 'keputusan' : 'kesimpulan', agenda_item_id: agendaId },
      intro: baru ? 'Rapat ini belum punya agenda, jadi dibuatkan satu agenda dengan judul rapatnya. Judul agenda bisa diubah nanti.' : null,
      onSubmit: async (v) => {
        if (v.kind === 'keputusan' && !v.decided_by && !v.concluded_by) throw new Error(parts.length ? 'Pilih siapa yang memutuskan atau membacakannya.' : 'Keputusan perlu nama pemutusnya. Isi dulu tab Peserta, atau pilih jenis Kesimpulan.');
        if (!agendaId) { // dicatat di daftar agenda juga, supaya tidak dibuat dua kali bila kesimpulannya gagal tersimpan lalu diulang
          agendaId = (await run(sb.from('agenda_items').insert({ meeting_id: id, seq: 1, title: m.title }).select('id').single())).id;
          agenda.push({ id: agendaId, seq: 1, title: m.title });
        }
        await run(sb.from('decisions').insert({ agenda_item_id: agendaId, ...v, meeting_id: id }));
        return true;
      } });
  };
  const addDec = (a) => act(() => isiKesimpulan(a).then((r) => r || false));
  const editDec = (d) => act(() => formModal({ title: 'Ubah keputusan atau kesimpulan', wide: true, fields: decFields(d.agenda_item_id), values: d,
    onSubmit: (v) => run(sb.from('decisions').update(v).eq('id', d.id)) }).then((r) => r || false));

  const positionsView = (p) => {
    const ps = pos.filter((x) => x.proposal_id === p.id);
    const present = parts.filter((x) => ['hadir', 'daring', 'diwakilkan'].includes(x.attendance));
    const missing = present.filter((x) => !ps.some((y) => y.participant_id === x.id));
    if (!ps.length) return h('div', { class: 'meta-line', style: 'margin-top:8px' }, 'Sikap peserta belum dicatat.');
    return h('div', null, h('div', { class: 'positions' }, Object.keys(L.position).map((k) => {
      const rows = ps.filter((x) => x.position === k);
      if (!rows.length) return null;
      return h('div', { class: 'col' }, h('h5', null, badge(`${L.position[k]} (${rows.length})`, positionClass[k])),
        rows.map((r) => h('div', { style: 'margin-top:3px' }, h('span', { class: 'who' }, pName(r.participant_id)), r.note ? h('div', { class: 'meta-line' }, '“' + r.note + '”') : null)));
    })), missing.length ? h('div', { class: 'meta-line', style: 'margin-top:4px' }, 'Sikap tidak tercatat: ', missing.map((x) => x.name).join(', ')) : null);
  };
  /** Yang wajib di atas (kesimpulan), yang boleh dilewati di bawahnya (rincian per agenda). */
  const tabDiscussion = () => h('div', null,
    h('div', { class: 'card' },
      h('div', { class: 'card-head' }, h('h3', { style: 'margin:0' }, `Kesimpulan (${decs.length})`, editable && !adaKesimpulan ? [' ', badge('Wajib', 'warn')] : null), editable ? btn('+ Kesimpulan', addDec(), 'btn-sm btn-primary no-print') : null),
      decs.length ? decs.map((d) => { const a = agenda.length > 1 && agenda.find((x) => x.id === d.agenda_item_id);
        return h('div', { class: `decision ${d.kind}` },
          h('div', null, h('b', null, L.decisionKind[d.kind] + ': '), h('span', { class: 'pre' }, d.content)),
          h('div', { class: 'meta-line' },
            d.decided_by ? ['Diputuskan oleh ', h('span', { class: 'who' }, pName(d.decided_by))] : null,
            d.concluded_by ? [d.decided_by ? ' · ' : '', 'Kesimpulan oleh ', h('span', { class: 'who' }, pName(d.concluded_by))] : null),
          d.basis ? h('div', { class: 'meta-line' }, 'Dasar: ', d.basis) : null,
          a ? h('div', { class: 'meta-line' }, `Agenda ${a.seq}: ${a.title}`) : null,
          d.proposal_id ? h('div', { class: 'meta-line' }, 'Terkait usulan: ', short(props.find((p) => p.id === d.proposal_id)?.content, 100)) : null,
          editable ? h('div', { class: 'btn-row no-print', style: 'margin-top:6px' }, btn('Ubah', editDec(d), 'btn-sm'), btn('Hapus', del('decisions', d.id, 'keputusan atau kesimpulan ini'), 'btn-sm btn-danger')) : null); })
        : empty(editable ? 'Tulis paling sedikit satu keputusan atau kesimpulan. Tanpa itu notulen tidak bisa disahkan.' : 'Belum ada keputusan atau kesimpulan.')),
    h('div', { class: 'card-head gap-top' }, h('div', null, h('h2', { style: 'margin:0' }, 'Rincian pembahasan'),
      editable ? h('p', { class: 'muted small', style: 'margin:0' }, 'Boleh dilewati. Isi bila perlu bukti siapa mengusulkan apa dan bagaimana sikap peserta.') : null),
      editable ? btn('+ Tambah agenda', addAgenda, 'no-print') : null),
    !agenda.length ? h('div', { class: 'card' }, empty('Belum ada agenda atau pokok bahasan.')) : null,
    agenda.map((a) => {
      const aProps = props.filter((p) => p.agenda_item_id === a.id);
      return h('div', { class: 'card' },
        h('div', { class: 'card-head' }, h('h3', { style: 'margin:0' }, `Agenda ${a.seq}. ${a.title}`),
          editable ? h('div', { class: 'btn-row no-print' }, btn('Ubah', editAgenda(a), 'btn-sm'), btn('Hapus', del('agenda_items', a.id, `agenda "${a.title}" beserta usulan & keputusannya`), 'btn-sm btn-danger')) : null),
        a.discussion ? h('div', null, h('h4', null, 'Pembahasan'), pre(a.discussion)) : null,
        h('div', { class: 'card-head', style: 'margin-top:12px' }, h('h4', { style: 'margin:0' }, `Usulan (${aProps.length})`), editable ? h('div', { class: 'btn-row no-print' }, btn('+ Usulan', addProp(a), 'btn-sm'), btn('+ Keputusan', addDec(a), 'btn-sm')) : null),
        aProps.map((p) => h('div', { class: 'proposal' },
          h('div', { class: 'card-head', style: 'margin-bottom:4px' },
            h('div', null, 'Diusulkan oleh ', h('span', { class: 'who' }, pName(p.proposed_by))),
            badge(L.outcome[p.outcome], outcomeClass[p.outcome])),
          pre(p.content),
          p.rationale ? h('div', { class: 'meta-line' }, 'Alasan: ', p.rationale) : null,
          positionsView(p),
          editable ? h('div', { class: 'btn-row no-print', style: 'margin-top:8px' }, btn('Catat sikap peserta', recordPositions(p), 'btn-sm btn-primary'), btn('Ubah', editProp(p), 'btn-sm'), btn('Hapus', del('proposals', p.id, 'usulan ini'), 'btn-sm btn-danger')) : null)));
    }));

  // ---------- Tab: Tindak lanjut (tetap bisa diperbarui setelah final) ----------
  const actFields = (pic) => [
    { name: 'task', label: 'Tugas / tindak lanjut', type: 'textarea', rows: 3, required: true },
    pic,
    { name: 'due_date', label: 'Tenggat', type: 'date' },
    { name: 'status', label: 'Status', type: 'select', options: opts(L.actionStatus) },
    { name: 'decision_id', label: 'Terkait keputusan', type: 'select', options: [['', '— tidak terkait —'], ...decs.map((d) => [d.id, short(d.content, 70)])] },
    { name: 'progress_note', label: 'Catatan progres', type: 'textarea', rows: 3 },
  ];
  const partsDatalist = h('datalist', { id: 'dl-parts' }, parts.map((p) => h('option', { value: p.name })));
  const addAct = act(async () => { const pic = await isianPic(m.topic_id, 'dl-parts');
    return await formModal({ title: 'Tambah tindak lanjut', fields: actFields(pic), values: { status: 'belum' }, extra: () => partsDatalist,
      onSubmit: (v) => run(sb.from('action_items').insert({ ...simpanPic(pic, v), meeting_id: id })) }) || false; });
  const editAct = (a) => act(async () => { const pic = await isianPic(m.topic_id, 'dl-parts');
    return await formModal({ title: 'Perbarui tindak lanjut', fields: actFields(pic), values: isiPic(pic, a), extra: () => partsDatalist,
      onSubmit: (v) => run(sb.from('action_items').update(simpanPic(pic, v)).eq('id', a.id)) }) || false; });
  const tabActions = () => h('div', { class: 'card' },
    h('div', { class: 'card-head' }, h('h3', null, 'Tindak lanjut'), anggota ? btn('+ Tambah', addAct, 'btn-sm btn-primary') : null),
    m.status === 'final' ? h('p', { class: 'muted small' }, 'Status tindak lanjut tetap dapat diperbarui setelah notulen disahkan; setiap perubahan tercatat di riwayat audit.') : null,
    acts.length ? h('div', { class: 'table-wrap' }, h('table', null,
      h('thead', null, h('tr', null, ['Tugas', 'PIC', 'Tenggat', 'Status', 'Progres', anggota ? '' : null].filter((x) => x != null).map((x) => h('th', null, x)))),
      h('tbody', null, acts.map((a) => h('tr', null, h('td', { class: 'pre' }, a.task), h('td', null, a.pic || '-'), h('td', null, a.due_date ? fmtDate(a.due_date, false) : '-'),
        h('td', null, badge(L.actionStatus[a.status], actionClass[a.status])), h('td', { class: 'pre small' }, a.progress_note || ''),
        anggota ? h('td', null, h('div', { class: 'btn-row' }, btn('Perbarui', editAct(a), 'btn-sm'), m.status === 'draft' ? btn('Hapus', del('action_items', a.id, 'tindak lanjut ini'), 'btn-sm btn-danger') : null)) : null))))) : empty('Belum ada tindak lanjut.'));

  // ---------- Tab: Transkrip ----------
  const addTranscript = act(() => formModal({ title: 'Tambah transkrip', wide: true,
    intro: 'Unggah file .docx / .txt / .vtt / .srt hasil transkripsi (mis. dari aplikasi perekam), atau tempel teksnya langsung. Label pembicara (Speaker 1, dst.) dapat dipetakan ke nama peserta setelah disimpan.',
    fields: [
      { name: 'title', label: 'Judul', required: true, full: true },
      { name: 'file', label: 'File transkrip (opsional)', type: 'file', accept: '.docx,.txt,.vtt,.srt,.md', full: true,
        onchange: async (e, inputs) => {
          const f = e.target.files[0]; if (!f) return;
          try {
            const { text, note, tertutup } = await extractText(f, { maks: Infinity });
            if (tertutup) { e.target.value = ''; throw new Error(PESAN_TERTUTUP); }
            if (!text) throw new Error(note || 'File ini tidak berisi teks');
            inputs.content.value = text; if (!inputs.title.value) inputs.title.value = f.name.replace(/\.[^.]+$/, ''); toast('Teks berhasil dibaca dari file');
          } catch (err) { showError(err); }
        } },
      { name: 'content', label: 'Isi transkrip', type: 'textarea', rows: 14, required: true },
    ],
    values: { title: `Transkrip ${m.title}` },
    onSubmit: async (v, inputs) => {
      const file = inputs.file.files[0];
      if (naskahTertutup(v.content)) throw new Error(PESAN_TERTUTUP);
      await run(sb.from('transcripts').insert({ meeting_id: id, title: v.title, content: v.content, source_filename: file?.name || null, sha256: await sha256Hex(v.content) }));
    } }).then((r) => r || false));
  const mapSpeakers = (t, speakers) => act(() => formModal({ title: 'Petakan pembicara ke peserta', wide: true,
    intro: 'Pilih nama peserta untuk setiap label pembicara pada transkrip. Isi teks asli transkrip tidak berubah.',
    fields: speakers.map((s) => ({ name: s, label: s, type: 'select', options: [['', '(biarkan sebagai label asli)'], ...parts.map((p) => [p.name, p.name + (p.position ? ` — ${p.position}` : '')])] })),
    values: t.speaker_map || {},
    onSubmit: (v) => run(sb.from('transcripts').update({ speaker_map: Object.fromEntries(Object.entries(v).filter(([, x]) => x)) }).eq('id', t.id)) }).then((r) => r || false));
  const tabTranscripts = () => h('div', null,
    editable ? h('div', { class: 'btn-row no-print', style: 'margin-bottom:10px' }, btn('+ Tambah transkrip', addTranscript, 'btn-primary')) : null,
    trans.length ? trans.map((t, i) => transcriptCard(t, i === 0, editable, mapSpeakers, del)) : h('div', { class: 'card' }, empty('Belum ada transkrip.')));

  // ---------- Tab: Materi & file ----------
  const uploadFiles = act(async () => {
    const items = await pickAndAnalyze({ title: 'Unggah dokumen rapat', meeting: m, parts });
    if (!items) return false;
    await saveAnalyzedItems(m, items, parts);
  });
  const openFile = openStored;
  const delFile = (a) => act(async () => {
    if (!await confirmDialog(`Hapus file "${a.file_name}"?`, { danger: true, okLabel: 'Hapus' })) return false;
    await run(sb.from('attachments').delete().eq('id', a.id));
    await sb.storage.from(BUCKET).remove([a.storage_path]);
  });
  const checkFile = () => {
    const inp = h('input', { type: 'file' });
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      const hash = await sha256Hex(await f.arrayBuffer());
      const hit = [...atts, ...(signed || [])].find((a) => a.sha256 === hash);
      modalShell({ title: 'Hasil cek keaslian file', body: h('div', null,
        h('div', { class: 'notice ' + (hit ? 'ok' : 'bad') }, hit ? `✔ IDENTIK dengan "${hit.file_name}" yang diunggah ${fmtDT(hit.created_at)} oleh ${personName(hit.uploaded_by)}.` : '✘ Tidak ada file dengan isi identik pada rapat ini (file berbeda atau telah diubah).'),
        h('div', { class: 'mono' }, `${f.name}\nSHA-256: ${hash}`)) });
    };
    inp.click();
  };
  const uploadSigned = act(() => formModal({ title: 'Unggah notulen bertanda tangan',
    intro: `Pindaian ini dicatat untuk notulen dengan hash ${short(m.content_hash, 16)}. Cocokkan dengan hash di bagian bawah cetakan yang ditandatangani. File yang sudah diunggah tidak dapat diubah atau dihapus.`,
    fields: [{ name: 'files', label: 'File pindaian (PDF, JPG, atau PNG, maks. 50 MB)', type: 'file', accept: '.pdf,.jpg,.jpeg,.png', required: true, full: true },
      { name: 'agree', label: 'Hash pada cetakan sudah saya cocokkan dan file ini benar', type: 'checkbox', required: true },
      { name: 'note', label: 'Catatan (opsional)', type: 'textarea', rows: 2 }],
    submitLabel: 'Unggah',
    onSubmit: async (v) => {
      const f = v.files[0];
      if (!/\.(pdf|jpe?g|png)$/i.test(f.name)) throw new Error('Gunakan file PDF, JPG, atau PNG');
      if (f.size > 50 * 1024 * 1024) throw new Error('Ukuran file melebihi 50 MB');
      const sha = await sha256Hex(await f.arrayBuffer());
      if (signed.some((s) => s.sha256 === sha && s.content_hash === m.content_hash)) throw new Error('File ini sudah diunggah untuk versi notulen yang sama');
      const path = `${id}/${crypto.randomUUID()}-${safeName(f.name)}`;
      await run(sb.storage.from(BUCKET).upload(path, f, { contentType: f.type || 'application/octet-stream', upsert: false }));
      await run(sb.from('signed_minutes').insert({ meeting_id: id, file_name: f.name, storage_path: path, mime_type: f.type, size_bytes: f.size, sha256: sha, note: v.note }));
      toast('Notulen bertanda tangan tersimpan', 'ok');
    } }).then((r) => r || false));
  const signedCard = () => {
    if (!signed) return m.status === 'final' && isAdmin() ? h('div', { class: 'notice no-print' }, 'Unggah notulen bertanda tangan aktif setelah supabase/schema.sql terbaru dijalankan di Supabase.') : null;
    if (m.status !== 'final' && !signed.length) return null;
    return h('div', { class: 'card' },
      h('div', { class: 'card-head' }, h('h3', null, 'Notulen bertanda tangan'),
        m.status === 'final' && anggota ? btn([icon('upload'), 'Unggah pindaian'], uploadSigned, 'btn-sm btn-primary no-print') : null),
      h('p', { class: 'muted small' }, 'Pindaian notulen yang sudah disahkan dan ditandatangani. Disimpan permanen dan tidak memengaruhi sidik digital notulen.'),
      signed.length ? h('div', { class: 'table-wrap' }, h('table', null,
        h('thead', null, h('tr', null, ['Nama file', 'Ukuran', 'Diunggah', 'SHA-256', 'Untuk versi (hash)', ''].map((x) => h('th', null, x)))),
        h('tbody', null, signed.map((s) => h('tr', null,
          h('td', null, s.file_name, s.note ? h('div', { class: 'meta-line' }, s.note) : null), h('td', null, fmtSize(s.size_bytes)),
          h('td', { class: 'small' }, personName(s.uploaded_by), h('div', { class: 'meta-line' }, fmtDT(s.created_at))),
          h('td', { class: 'mono', title: s.sha256 }, short(s.sha256, 16)),
          h('td', { class: 'mono', title: s.content_hash }, short(s.content_hash, 16), s.content_hash !== m.content_hash ? h('div', null, badge('versi lama', 'warn')) : null),
          h('td', { class: 'no-print' }, btn('Buka', () => openFile(s), 'btn-sm'))))))) : empty('Belum ada pindaian.'));
  };
  const tabFiles = () => h('div', null, signedCard(), h('div', { class: 'card' },
    h('div', { class: 'card-head' }, h('h3', null, 'Materi & file'),
      h('div', { class: 'btn-row no-print' }, atts.length || signed?.length ? btn('Cek keaslian file', checkFile, 'btn-sm') : null, editable ? btn([icon('upload'), 'Unggah dokumen'], uploadFiles, 'btn-sm btn-primary') : null)),
    editable ? h('p', { class: 'muted small no-print' }, 'Undangan/ND (PDF Nadine atau Word), materi (Word, Excel, PowerPoint, PDF), transkrip (TXT/Word), daftar hadir, dan foto bisa diunggah sekaligus. Jenis dokumen dikenali otomatis; isi undangan dipakai untuk melengkapi info rapat, transkrip langsung masuk ke tab Transkrip, dan daftar hadir ke tab Peserta.') : null,
    atts.length ? h('div', { class: 'table-wrap' }, h('table', null,
      h('thead', null, h('tr', null, ['Nama file', 'Jenis', 'Ukuran', 'Diunggah', 'SHA-256', ''].map((x) => h('th', null, x)))),
      h('tbody', null, atts.map((a) => h('tr', null,
        h('td', null, h('a', { href: '#', onclick: (e) => { e.preventDefault(); openFile(a); } }, a.file_name), a.description ? h('div', { class: 'meta-line' }, a.description) : null),
        h('td', null, L.fileKind[a.kind]), h('td', null, fmtSize(a.size_bytes)),
        h('td', { class: 'small' }, personName(a.uploaded_by), h('div', { class: 'meta-line' }, fmtDT(a.created_at))),
        h('td', { class: 'mono', title: a.sha256 }, short(a.sha256, 16)),
        h('td', { class: 'no-print' }, h('div', { class: 'btn-row' }, btn('Buka', () => openFile(a), 'btn-sm'), editable ? btn('Hapus', delFile(a), 'btn-sm btn-danger') : null))))))) : empty('Belum ada file.')));

  // ---------- Tab: Koreksi & paraf ----------
  const myAck = acks.find((a) => a.user_id === state.session.user.id && a.content_hash === m.content_hash);
  const addAmend = act(() => formModal({ title: 'Tambah koreksi',
    intro: 'Koreksi ditampilkan dan dicetak bersama notulen; notulen aslinya tetap. Setelah disimpan, koreksi tidak dapat diubah atau dihapus.',
    fields: [{ name: 'content', label: 'Isi koreksi / tambahan', type: 'textarea', rows: 6, required: true }, { name: 'reason', label: 'Alasan', type: 'textarea', rows: 2 }],
    onSubmit: (v) => run(sb.from('amendments').insert({ ...v, meeting_id: id })) }).then((r) => r || false));
  const doAck = act(() => formModal({ title: 'Paraf elektronik notulen',
    intro: `Dengan ini saya menyatakan telah membaca notulen "${m.title}" (hash ${short(m.content_hash, 16)}) dan menyetujui isinya sebagai catatan yang benar.`,
    fields: [{ name: 'agree', label: 'Saya menyatakan pernyataan di atas benar', type: 'checkbox', required: true }, { name: 'note', label: 'Catatan (opsional)', type: 'textarea', rows: 2 }],
    submitLabel: 'Beri paraf',
    onSubmit: (v) => run(sb.from('meeting_acknowledgments').insert({ meeting_id: id, note: v.note })) }).then((r) => r || false));
  const tabAmend = () => h('div', { class: 'grid grid-2' },
    h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', null, 'Koreksi'), anggota ? btn('Tambah koreksi', addAmend, 'btn-sm no-print') : null),
      amends.length ? amends.map((a, i) => h('div', { class: 'proposal' }, h('div', { class: 'meta-line' }, `Koreksi ${i + 1} · ${fmtDT(a.created_at)} · ${a.author_name || personName(a.created_by)}`), pre(a.content), a.reason ? h('div', { class: 'meta-line' }, 'Alasan: ' + a.reason) : null)) : empty('Belum ada koreksi.')),
    h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', null, 'Paraf elektronik'),
      m.status === 'final' && !myAck ? btn('Beri paraf', doAck, 'btn-sm btn-ok no-print') : null),
      m.status !== 'final' ? h('p', { class: 'muted small' }, 'Paraf dapat diberikan setelah notulen disahkan.') : null,
      acks.length ? h('table', null, h('thead', null, h('tr', null, ['Nama', 'Waktu', 'Atas versi (hash)'].map((x) => h('th', null, x)))),
        h('tbody', null, acks.map((a) => h('tr', null, h('td', null, a.full_name, a.note ? h('div', { class: 'meta-line' }, a.note) : null), h('td', { class: 'small' }, fmtDT(a.created_at)),
          h('td', { class: 'mono' }, short(a.content_hash, 16), a.content_hash !== m.content_hash ? h('div', null, badge('versi lama', 'warn')) : null))))) : empty('Belum ada paraf.')));

  // ---------- Tab: Riwayat audit ----------
  const verify = async (out) => {
    try {
      const [r] = await run(sb.rpc('verify_meeting', { p_id: id }));
      out.replaceChildren(r.status !== 'final' ? h('div', { class: 'notice' }, 'Notulen ini belum disahkan. Verifikasi berlaku untuk notulen yang sudah disahkan.')
        : r.valid ? h('div', { class: 'notice ok' }, '✔ VALID — isi notulen saat ini identik dengan saat disahkan.', h('div', { class: 'mono' }, r.stored_hash))
          : h('div', { class: 'notice bad' }, '✘ TIDAK COCOK — isi saat ini berbeda dari saat disahkan.', h('div', { class: 'mono' }, `tersimpan: ${r.stored_hash}\nsaat ini: ${r.current_hash}`)));
    } catch (e) { showError(e); }
  };
  const dlSnapshot = async (s) => {
    try {
      const r = await run(sb.from('meeting_snapshots').select('*').eq('id', s.id).single());
      download(`snapshot-${m.meeting_date}-${s.id}.json`, JSON.stringify(r, null, 2));
    } catch (e) { showError(e); }
  };
  const tabAudit = () => {
    const out = h('div');
    return h('div', null,
      h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', null, 'Integritas notulen'), btn('Verifikasi sekarang', () => verify(out), 'btn-sm btn-primary no-print')), out,
        snaps.length ? h('table', null, h('thead', null, h('tr', null, ['Versi', 'Waktu disahkan', 'Oleh', 'SHA-256', ''].map((x) => h('th', null, x)))),
          h('tbody', null, snaps.map((s, i) => h('tr', null, h('td', null, i + 1), h('td', { class: 'small' }, fmtDT(s.created_at)), h('td', null, personName(s.created_by)),
            h('td', { class: 'mono' }, s.hash), h('td', { class: 'no-print' }, btn('Unduh JSON', () => dlSnapshot(s), 'btn-sm')))))) : h('p', { class: 'muted small' }, 'Belum pernah disahkan.')),
      aiRuns.length ? h('div', { class: 'card' }, h('h3', null, `Pemakaian AI (${aiRuns.length})`),
        h('p', { class: 'muted small' }, 'Bagian notulen yang disusun AI tercatat di sini dan wajib diperiksa notulis sebelum disahkan.'),
        h('table', null, h('thead', null, h('tr', null, ['Waktu', 'Oleh', 'Tugas', 'Penyedia / model', 'Token (masuk/keluar)', 'Status'].map((x) => h('th', null, x)))),
          h('tbody', null, aiRuns.map((r) => h('tr', null, h('td', { class: 'small' }, fmtDT(r.created_at)), h('td', null, personName(r.created_by)), h('td', null, r.task),
            h('td', { class: 'small' }, `${r.provider} / ${r.model || '-'}`), h('td', { class: 'small' }, `${r.input_tokens ?? '-'} / ${r.output_tokens ?? '-'}`), h('td', { class: 'small' }, r.status || '-')))))) : null,
      h('div', { class: 'card' }, h('h3', null, `Jejak audit (${audit.length} catatan)`),
        h('p', { class: 'muted small' }, 'Setiap perubahan dicatat otomatis oleh database beserta pelaku & waktunya, dan dirantai dengan hash sehingga tidak dapat diubah diam-diam.'),
        auditTable(audit)));
  };

  // ---------- Render ----------
  const openTab = (tab) => document.querySelector(`.tabs [data-id="${tab}"]`)?.click();
  return h('div', null,
    h('div', { class: 'crumbs' },
      h('div', { class: 'breadcrumb' }, h('a', { href: '#/' }, 'Beranda'), ' / ', h('a', { href: `#/topic/${m.topic_id}` }, m.topic?.title), ` / ${D.sebutan}`),
      prev || next ? h('nav', { class: 'pager no-print', 'aria-label': 'Rapat lain pada topik ini' },
        prev ? h('a', { href: `#/meeting/${prev.id}`, title: prev.title, 'aria-label': `Rapat sebelumnya: ${prev.title}` }, icon('left'), h('span', null, 'Sebelumnya')) : null,
        next ? h('a', { href: `#/meeting/${next.id}`, title: next.title, 'aria-label': `Rapat berikutnya: ${next.title}` }, h('span', null, 'Berikutnya'), icon('right')) : null) : null),
    h('div', { class: 'page-head' },
      h('div', null, h('h1', null, m.title),
        h('div', { class: 'facts' }, m.status === 'final' ? badge([icon('lock'), 'Sudah disahkan'], 'ok') : lencanaRapat(status), h('span', null, icon('calendar'), status === 'ditunda' ? 'Semula ' : null, fmtDate(m.meeting_date)),
          m.start_time ? h('span', null, icon('clock'), `${fmtTime(m.start_time)}${m.end_time ? '–' + fmtTime(m.end_time) : ''}`) : null, m.location ? h('span', null, icon('pin'), h('span', null, m.location)) : null)),
      h('div', { class: 'actions no-print' },
        editable && aiEnabled() && !belumBerlangsung ? btn([icon('spark'), 'Susun notulen (AI)'], () => runAiNotulen(D).catch(showError), 'btn-gold') : null,
        h('a', { class: 'btn', href: `#/meeting/${id}/print` }, icon('print'), 'Cetak notulen'),
        menu('Lainnya',
          editable ? btn('Ubah info rapat', editInfo) : null,
          editable && D.statusSiap ? btn('Ubah status rapat', ubahStatus()) : null,
          m.status === 'final' && isAdmin() ? btn(h('span', null, 'Buka kembali', h('small', null, 'Isi bisa diubah, tetapi harus disahkan ulang')), reopen) : null,
          editable ? btn('Hapus rapat', delMeeting, 'btn-danger') : null))),
    bukanAnggota({ id: m.topic_id, title: m.topic?.title }, D.sudahMinta),
    m.status === 'final' ? h('div', { class: 'notice ok final-note' },
      h('div', null, h('b', null, 'Notulen sudah disahkan dan terkunci'), ` pada ${fmtDT(m.finalized_at)} oleh ${personName(m.finalized_by)}.`,
        anggota ? h('span', { class: 'no-print' }, ' Ada yang salah catat? Tambahkan koreksi; notulen aslinya tidak berubah.') : null),
      anggota ? btn('Tambah koreksi', () => { openTab('amend'); addAmend(); }, 'no-print') : null) : null,
    m.status === 'draft' && m.reopen_reason ? h('div', { class: 'notice' }, 'Notulen ini pernah disahkan, lalu dibuka kembali oleh admin untuk diubah. Sahkan lagi setelah selesai diubah. Alasan: ' + m.reopen_reason) : null,
    belumBerlangsung ? h('div', { class: `notice ${status === 'dijadwalkan' ? 'info ' : ''}final-note no-print` },
      h('div', null, h('b', null, { dijadwalkan: 'Rapat ini belum berlangsung.', ditunda: 'Rapat ini ditunda.', dibatalkan: 'Rapat ini dibatalkan.' }[status]),
        status === 'dijadwalkan' ? ' Peserta dan bahannya sudah bisa diisi dari sekarang.' : catatan?.alasan ? ` ${catatan.alasan}` : null),
      editable ? btn(status === 'dijadwalkan' ? 'Ubah status' : 'Jadwalkan lagi', ubahStatus(status === 'dijadwalkan' ? null : 'dijadwalkan')) : null) : null,
    editable && !belumBerlangsung ? h('div', { class: 'steps no-print' },
      h('div', null, h('h2', null, 'Kelengkapan sebelum disahkan'), h('ol', null, [['discussion', 'Kesimpulan', adaKesimpulan, true], ['parts', 'Peserta', parts.length], ['discussion', 'Pembahasan', props.length || agenda.some((a) => a.discussion)], ['summary', 'Ringkasan', m.summary], ['transcripts', 'Transkrip', trans.length], ['files', 'Materi & file', atts.length]]
        .map(([tab, label, done, wajib], i) => h('li', { class: done ? 'done' : '' }, btn([h('span', { class: 'step-no' }, done ? icon('check') : i + 1), label, wajib && !done ? badge('Wajib', 'warn') : null, h('span', { class: 'sr-only' }, done ? ' (sudah diisi)' : ' (belum diisi)')],
          () => openTab(tab)))))),
      btn([icon('lock'), 'Sahkan notulen'], finalize, 'btn-ok')) : null,
    tabs('meeting', [
      { id: 'summary', label: 'Ringkasan', render: tabSummary },
      { id: 'parts', label: 'Peserta', count: parts.length, render: tabParts },
      { id: 'discussion', label: 'Kesimpulan & pembahasan', count: decs.length, render: tabDiscussion },
      { id: 'actions', label: 'Tindak lanjut', count: acts.length, render: tabActions },
      { id: 'transcripts', label: 'Transkrip', count: trans.length, render: tabTranscripts },
      { id: 'files', label: 'Materi & file', count: atts.length + (signed?.length || 0), render: tabFiles },
      { id: 'report', label: 'Laporan ND', count: report ? 1 : 0, render: () => tabReport(D, editable) },
      { id: 'amend', label: 'Koreksi & paraf', count: amends.length + acks.length, render: tabAmend },
      { id: 'audit', label: 'Riwayat & integritas', render: tabAudit },
    ]));
}

// ---------- Transkrip ----------
function transcriptCard(t, open, editable, mapSpeakers, del) {
  const lines = parseTranscript(t.content);
  const speakers = [...new Set(lines.map((l) => l.sp).filter(Boolean))];
  const map = t.speaker_map || {};
  const body = h('div', { style: 'max-height:70vh;overflow:auto;margin-top:10px' });
  const search = h('input', { type: 'search', placeholder: 'Cari dalam transkrip…', class: 'no-print' });
  const draw = () => {
    const q = search.value.trim();
    const rows = q ? lines.filter((l) => (l.text + ' ' + (map[l.sp] || l.sp)).toLowerCase().includes(q.toLowerCase())) : lines;
    body.replaceChildren(...(rows.length ? rows.map((l) => h('div', { class: 'tr-line' }, h('div', { class: 'ts' }, l.ts), h('div', { class: 'sp' }, map[l.sp] || l.sp, map[l.sp] ? h('div', { class: 'meta-line', style: 'font-weight:400' }, l.sp) : null), h('div', { class: 'pre' }, highlight(l.text, q))))
      : [empty('Tidak ada yang cocok')]));
  };
  search.addEventListener('input', draw);
  draw();
  return h('details', { class: 'card', open },
    h('summary', { style: 'cursor:pointer' }, h('b', null, t.title), ' ', h('span', { class: 'muted small' }, `· ${lines.length} baris · ${speakers.length} pembicara`)),
    h('div', { class: 'meta-line', style: 'margin-top:6px' }, t.source_filename ? `Sumber: ${t.source_filename} · ` : '', `Ditambahkan ${fmtDT(t.created_at)} oleh ${personName(t.created_by)}`),
    h('div', { class: 'mono muted' }, 'SHA-256 isi: ' + (t.sha256 || '-')),
    speakers.length ? h('div', { class: 'small', style: 'margin:8px 0' }, h('b', null, 'Pembicara: '), speakers.map((s) => h('span', { style: 'margin-right:10px' }, s, map[s] ? ` → ${map[s]}` : ''))) : null,
    h('div', { class: 'btn-row', style: 'margin-top:8px' }, search,
      editable && speakers.length ? btn('Petakan pembicara', mapSpeakers(t, speakers), 'btn-sm') : null,
      btn('Unduh .txt', () => download(`${t.title}.txt`, t.content, 'text/plain'), 'btn-sm no-print'),
      editable ? btn('Hapus', del('transcripts', t.id, 'transkrip ini'), 'btn-sm btn-danger') : null),
    body);
}

// ---------- Audit ----------
const SKIP_KEYS = new Set(['updated_at', 'created_at', 'id', 'meeting_id', 'pic_user']); // nama PIC-nya sudah ada di kolom pic
function describeRow(d) {
  if (!d) return '';
  return short(d.title || d.name || d.content || d.task || d.hal || d.file_name || d.position || d.nama || (!d.id && L.meetingSchedule[d.status]) || (d.user_id && personName(d.user_id)) || d.hash || '', 120);
}
function auditTable(rows) {
  if (!rows.length) return empty('Belum ada catatan.');
  return h('div', { class: 'table-wrap' }, h('table', null,
    h('thead', null, h('tr', null, ['#', 'Waktu', 'Pengguna', 'Aksi', 'Rincian'].map((x) => h('th', null, x)))),
    h('tbody', null, rows.map((r) => {
      let detail;
      if (r.action === 'UPDATE') {
        const changes = Object.keys({ ...r.old_data, ...r.new_data }).filter((k) => !SKIP_KEYS.has(k) && JSON.stringify(r.old_data?.[k]) !== JSON.stringify(r.new_data?.[k]));
        detail = h('div', { class: 'diff' }, changes.map((k) => h('div', null, h('b', null, k + ': '), h('del', null, short(fmtVal(r.old_data?.[k]), 100)), ' → ', h('ins', null, short(fmtVal(r.new_data?.[k]), 100)))));
      } else detail = h('div', { class: 'diff' }, describeRow(r.new_data || r.old_data));
      return h('tr', null, h('td', { class: 'mono' }, r.id), h('td', { class: 'small', style: 'white-space:nowrap' }, fmtDT(r.at)), h('td', { class: 'small' }, r.actor_email || '-'),
        h('td', null, badge(`${L.action[r.action]} ${L.table[r.table_name] || r.table_name}`, r.action === 'DELETE' ? 'bad' : r.action === 'INSERT' ? 'ok' : 'info')), h('td', null, detail));
    }))));
}
/** Tampilkan baris tabel sedikit demi sedikit; sisanya dibuka dengan tombol di bawahnya. */
function bertahap(wrap, n) {
  const rows = [...wrap.querySelectorAll('tbody tr')];
  if (rows.length <= n) return wrap;
  let tampil = 0;
  const lagi = btn('', () => buka());
  const buka = () => {
    tampil += n;
    rows.forEach((r, i) => r.classList.toggle('hidden', i >= tampil));
    const sisa = rows.length - tampil;
    if (sisa > 0) lagi.textContent = `Tampilkan ${Math.min(n, sisa)} lagi (sisa ${sisa})`; else lagi.remove();
  };
  buka();
  return h('div', null, wrap, h('div', { class: 'btn-row no-print', style: 'margin-top:12px' }, lagi));
}
const fmtVal = (v) => (v == null ? '∅' : typeof v === 'object' ? JSON.stringify(v) : String(v));

// =====================================================================
// Cetak notulen (berita acara)
// =====================================================================
async function viewPrint(id) {
  const { m, parts, agenda, props, pos, decs, acts, trans, atts, amends, acks, sebutan } = await loadMeeting(id);
  const partById = new Map(parts.map((p) => [p.id, p]));
  const pName = (pid) => { const p = partById.get(pid); return p ? p.name + (p.position ? ` (${p.position})` : '') : '-'; };
  let withTranscript = false;
  const doc = h('div', { class: 'print-doc' });
  // Tabel berjudul kolom ditumpuk menjadi kartu di layar HP (.stack); di kertas tetap berkolom
  const T = (headers, rows) => { const tb = h('table', null, h('thead', null, h('tr', null, headers.map((x) => h('th', null, x)))), h('tbody', null, rows)); if (headers[0]) labelTable(tb); return tb; };
  const unit = state.settings?.org_name || ORG_NAME;
  const draw = () => {
    let sec = 0; const S = (t) => h('h2', null, `${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][sec++]}. ${t}`);
    setKids(doc,
      unit ? h('div', { style: 'text-align:center;font-weight:600' }, unit) : null,
      h('h1', null, 'Notulen Rapat'),
      h('div', { style: 'text-align:center;margin-bottom:12px' }, h('b', null, m.title), h('div', null, `Topik: ${m.topic?.title} — ${sebutan}`)),
      m.status !== 'final' ? h('div', { style: 'border:2px solid #b3261e;color:#b3261e;padding:6px;text-align:center;font-weight:700;margin-bottom:10px' }, 'DRAFT — BELUM FINAL') : null,
      T(['', ''], [
        ['Hari, tanggal', fmtDate(m.meeting_date)], ['Waktu', [fmtTime(m.start_time), fmtTime(m.end_time)].filter(Boolean).join(' – ') || '-'],
        ['Tempat', m.location || '-'], ['Bentuk', L.mode[m.mode] || '-'], ['Pimpinan rapat', m.chair || '-'], ['Notulis', m.secretary || '-'], ['No. undangan/ND', m.invitation_ref || '-'],
      ].map(([a, b]) => h('tr', null, h('td', { style: 'width:30%' }, a), h('td', null, b)))),
      S('Peserta'),
      T(['No', 'Nama', 'Jabatan / Unit', 'Peran', 'Kehadiran'], parts.map((p, i) => h('tr', null, h('td', null, i + 1), h('td', null, p.name),
        h('td', null, [p.position, p.organization].filter(Boolean).join(' — ')), h('td', null, L.partRole[p.role_in_meeting]),
        h('td', null, L.attendance[p.attendance] + (p.represented_by ? ` (oleh ${p.represented_by})` : ''))))),
      S('Tujuan Rapat'), pre(m.objective || '-'),
      S('Ringkasan'), pre(m.summary || '-'),
      S('Pembahasan, Usulan, dan Keputusan'),
      agenda.length ? agenda.map((a) => h('div', null,
        h('h3', null, `${a.seq}. ${a.title}`), pre(a.discussion),
        props.filter((p) => p.agenda_item_id === a.id).map((p, j) => h('div', { style: 'margin:8px 0 8px 12px' },
          h('div', null, h('b', null, `Usulan ${j + 1}`), ` oleh ${pName(p.proposed_by)} — hasil: ${L.outcome[p.outcome]}`),
          pre(p.content), p.rationale ? h('div', null, h('i', null, 'Alasan: '), p.rationale) : null,
          (() => { const ps = pos.filter((x) => x.proposal_id === p.id); return ps.length ? T(['Nama', 'Sikap', 'Catatan'], ps.map((x) => h('tr', null, h('td', null, pName(x.participant_id)), h('td', null, L.position[x.position]), h('td', null, x.note || '')))) : null; })())),
        decs.filter((d) => d.agenda_item_id === a.id).map((d) => h('div', { style: 'margin:8px 0 8px 12px;border-left:3px solid #000;padding-left:8px' },
          h('b', null, L.decisionKind[d.kind] + ': '), h('span', { class: 'pre' }, d.content),
          h('div', null, d.decided_by ? `Diputuskan oleh: ${pName(d.decided_by)}` : '', d.concluded_by ? `${d.decided_by ? '; ' : ''}Kesimpulan oleh: ${pName(d.concluded_by)}` : ''),
          d.basis ? h('div', null, h('i', null, 'Dasar: '), d.basis) : null)))) : pre('-'),
      m.minutes ? [S('Notulensi Lengkap'), pre(m.minutes)] : null,
      S('Tindak Lanjut'),
      acts.length ? T(['No', 'Tugas', 'PIC', 'Tenggat', 'Status'], acts.map((a, i) => h('tr', null, h('td', null, i + 1), h('td', { class: 'pre' }, a.task), h('td', null, a.pic || '-'), h('td', null, a.due_date ? fmtDate(a.due_date, false) : '-'), h('td', null, L.actionStatus[a.status])))) : pre('-'),
      S('Lampiran'),
      atts.length || trans.length ? T(['No', 'Nama', 'Jenis', 'SHA-256'], [
        ...atts.map((a, i) => h('tr', null, h('td', null, i + 1), h('td', null, a.file_name), h('td', null, L.fileKind[a.kind]), h('td', { class: 'mono' }, a.sha256))),
        ...trans.map((t, i) => h('tr', null, h('td', null, atts.length + i + 1), h('td', null, t.title), h('td', null, 'Transkrip'), h('td', { class: 'mono' }, t.sha256))),
      ]) : pre('-'),
      withTranscript ? trans.map((t) => [h('h3', null, 'Transkrip: ' + t.title), ...parseTranscript(t.content).map((l) => h('div', { style: 'margin:2px 0' }, h('b', null, `${l.ts} ${(t.speaker_map || {})[l.sp] || l.sp}`), ' ', l.text))]) : null,
      amends.length ? [S('Addendum'), amends.map((a, i) => h('div', { style: 'margin:6px 0' }, h('b', null, `Addendum ${i + 1}`), ` (${fmtDT(a.created_at)}, ${a.author_name || '-'})`, pre(a.content), a.reason ? h('div', null, 'Alasan: ' + a.reason) : null))] : null,
      acks.length ? [h('h2', null, 'Paraf Elektronik'), T(['Nama', 'Waktu', 'Hash versi'], acks.map((a) => h('tr', null, h('td', null, a.full_name), h('td', null, fmtDT(a.created_at)), h('td', { class: 'mono' }, a.content_hash))))] : null,
      h('table', { style: 'margin-top:28px;border:none' }, h('tr', null,
        ['Pimpinan Rapat', 'Notulis'].map((t, i) => h('td', { style: 'border:none;text-align:center;width:50%' }, t, h('div', { style: 'height:70px' }), h('div', null, '( ' + ((i ? m.secretary : m.chair) || '.............................') + ' )'))))),
      h('div', { class: 'hashbox' },
        `Status: ${m.status === 'final' ? 'FINAL' : 'DRAFT'}`, h('br'),
        m.status === 'final' ? [`Difinalisasi: ${fmtDT(m.finalized_at)} oleh ${personName(m.finalized_by)}`, h('br'), `SHA-256 notulen: ${m.content_hash}`, h('br')] : null,
        `Dicetak: ${fmtDT(new Date())} oleh ${state.profile?.full_name || state.session.user.email}`, h('br'),
        `ID rapat: ${m.id}`, h('br'),
        'Keaslian dapat diverifikasi pada aplikasi: menu Rapat > Riwayat & integritas > Verifikasi.'));
  };
  draw();
  const toggle = h('input', { type: 'checkbox', style: 'width:auto', onchange: (e) => { withTranscript = e.target.checked; draw(); } });
  return h('div', null,
    h('div', { class: 'no-print', style: 'max-width:820px;margin:16px auto;padding:0 16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap' },
      h('a', { class: 'btn', href: `#/meeting/${id}` }, '← Kembali'), btn('Cetak / simpan PDF', () => window.print(), 'btn-primary'),
      h('label', { style: 'display:flex;gap:6px;align-items:center;font-weight:500;margin:0' }, toggle, 'Sertakan transkrip lengkap'),
      h('p', { class: 'phone-only muted small' }, 'Di HP tabel ditampilkan menurun. Di kertas atau PDF tetap berbentuk kolom.')),
    doc);
}

// =====================================================================
// Pencarian
// =====================================================================
async function viewSearch(params) {
  const q = (params.get('q') || '').trim();
  const input = h('input', { type: 'search', value: q, placeholder: 'Kata kunci…' });
  const head = h('div', null, h('h1', null, 'Pencarian'),
    h('form', { class: 'searchbar', onsubmit: (e) => { e.preventDefault(); location.hash = `#/search?q=${encodeURIComponent(input.value.trim())}`; } }, icon('search'), input, h('button', { type: 'submit' }, 'Cari')));
  if (q.length < 2) return h('div', null, head, h('p', { class: 'muted' }, 'Masukkan minimal 2 karakter. Pencarian mencakup judul & ringkasan rapat, notulensi, agenda, usulan, keputusan, tindak lanjut, isu, peristiwa, naskah, dokumen, dan isi transkrip. Yang dicari hanya topik yang bisa Anda buka.'));
  const s = q.replace(/[,()%*\\]/g, ' ').trim();
  const like = `%${s}%`;
  const [topics, meetings, agendas, proposals, decisions, actions, transcripts, docs, letters, topicActs, issues, events, positions, topicFiles] = await Promise.all([
    run(sb.from('topics').select('id,title,description,background').or(`title.ilike.${like},description.ilike.${like},background.ilike.${like}`).limit(20)),
    run(sb.from('meetings').select('id,title,meeting_date,summary,minutes,objective,topic:topics(title)').or(`title.ilike.${like},summary.ilike.${like},minutes.ilike.${like},objective.ilike.${like}`).order('meeting_date', { ascending: false }).limit(30)),
    run(sb.from('agenda_items').select('id,title,discussion,meeting:meetings(id,title,meeting_date)').or(`title.ilike.${like},discussion.ilike.${like}`).limit(30)),
    run(sb.from('proposals').select('id,content,rationale,outcome,meeting:meetings(id,title,meeting_date)').or(`content.ilike.${like},rationale.ilike.${like}`).limit(30)),
    run(sb.from('decisions').select('id,content,basis,kind,meeting:meetings(id,title,meeting_date)').or(`content.ilike.${like},basis.ilike.${like}`).limit(30)),
    run(sb.from('action_items').select('id,task,progress_note,pic,status,meeting:meetings(id,title,meeting_date)').or(`task.ilike.${like},progress_note.ilike.${like},pic.ilike.${like}`).limit(30)),
    run(sb.from('transcripts').select('id,title,content,meeting:meetings(id,title,meeting_date)').ilike('content', like).limit(20)),
    run(sb.from('attachments').select('id,file_name,kind,extracted_text,meeting:meetings(id,title,meeting_date)').or(`file_name.ilike.${like},extracted_text.ilike.${like}`).limit(20)),
    runOptional(sb.from('topic_letters').select('*,topic:topics(id,title)').or(`nomor.ilike.${like},hal.ilike.${like},note.ilike.${like}`).order('tanggal', { ascending: false, nullsFirst: false }).limit(30)).then((r) => r || []),
    runOptional(sb.from('topic_actions').select('id,task,progress_note,pic,topic:topics(id,title)').or(`task.ilike.${like},progress_note.ilike.${like},pic.ilike.${like}`).limit(30)).then((r) => r || []),
    runOptional(sb.from('topic_issues').select('id,pertanyaan,penjelasan,penjawab,jawaban,status,topic:topics(id,title)').or(`pertanyaan.ilike.${like},penjelasan.ilike.${like},penjawab.ilike.${like},jawaban.ilike.${like}`).limit(30)).then((r) => r || []),
    runOptional(sb.from('topic_events').select('id,tanggal,sampai,ketelitian,isi,sumber,topic:topics(id,title)').or(`isi.ilike.${like},sumber.ilike.${like}`).limit(30)).then((r) => r || []),
    runOptional(sb.from('topic_positions').select('id,per_tanggal,isi,topic:topics(id,title)').ilike('isi', like).order('per_tanggal', { ascending: false }).limit(20)).then((r) => r || []),
    runOptional(sb.from('topic_document_files').select('id,versi,file_name,extracted_text,topic:topics(id,title)').or(`file_name.ilike.${like},extracted_text.ilike.${like}`).order('created_at', { ascending: false }).limit(20)).then((r) => r || []),
  ]);
  const total = topics.length + meetings.length + agendas.length + proposals.length + decisions.length + actions.length + transcripts.length + docs.length + letters.length + topicActs.length + issues.length + events.length + positions.length + topicFiles.length;
  const item = (href, title, sub, text) => h('div', { class: 'hit' },
    h('a', { href, class: 'who' }, title), sub ? h('div', { class: 'meta-line' }, sub) : null, text ? h('div', { class: 'small pre' }, highlight(snippet(text, s), s)) : null);
  const mSub = (mm) => mm ? `${mm.title} (${fmtDate(mm.meeting_date, false)})` : '';
  const group = (title, rows, fn) => rows.length ? h('div', { class: 'card' }, h('h3', null, `${title} (${rows.length})`), rows.map(fn)) : null;
  const pick = (...vals) => vals.find((v) => v && v.toLowerCase().includes(s.toLowerCase())) || vals.find(Boolean);
  return h('div', null, head,
    h('p', { class: 'muted' }, `${total} hasil untuk "${q}"`),
    group('Topik', topics, (t) => item(`#/topic/${t.id}`, t.title, null, pick(t.description, t.background))),
    group('Rapat', meetings, (m) => item(`#/meeting/${m.id}`, m.title, `${fmtDate(m.meeting_date, false)} · ${m.topic?.title || ''}`, pick(m.summary, m.objective, m.minutes))),
    group('Isu', issues, (i) => item(`#/topic/${i.topic?.id}?tab=issues`, short(i.pertanyaan, 100), [L.issueStatus[i.status], i.topic?.title].filter(Boolean).join(' · '), pick(i.pertanyaan, i.jawaban, i.penjelasan, i.penjawab))),
    group('Posisi topik', positions, (p) => item(`#/topic/${p.topic?.id}?tab=overview`, `Posisi per ${fmtDate(p.per_tanggal, false)}`, p.topic?.title, p.isi)),
    group('Peristiwa', events, (e) => item(`#/topic/${e.topic?.id}?tab=journey`, labelWaktu(e), e.topic?.title, pick(e.isi, e.sumber))),
    group('Keputusan & kesimpulan', decisions, (d) => item(`#/meeting/${d.meeting?.id}`, L.decisionKind[d.kind], mSub(d.meeting), pick(d.content, d.basis))),
    group('Usulan', proposals, (p) => item(`#/meeting/${p.meeting?.id}`, `Usulan (${L.outcome[p.outcome]})`, mSub(p.meeting), pick(p.content, p.rationale))),
    group('Agenda & pembahasan', agendas, (a) => item(`#/meeting/${a.meeting?.id}`, a.title, mSub(a.meeting), pick(a.discussion, a.title))),
    group('Tindak lanjut', actions, (a) => item(`#/meeting/${a.meeting?.id}`, short(a.task, 80), mSub(a.meeting), pick(a.task, a.progress_note, a.pic))),
    group('Tindak lanjut topik', topicActs, (a) => item(`#/topic/${a.topic?.id}?tab=actions`, short(a.task, 80), a.topic?.title, pick(a.task, a.progress_note, a.pic))),
    group('Naskah', letters, (l) => item(`#/topic/${l.topic?.id}?tab=letters`, l.nomor || L.letterKind[l.jenis], [l.tanggal && letterDate(l), l.topic?.title].filter(Boolean).join(' · '), pick(l.hal, l.note))),
    group('Transkrip', transcripts, (t) => item(`#/meeting/${t.meeting?.id}`, t.title, mSub(t.meeting), t.content)),
    group('Isi dokumen & materi', docs, (d) => item(`#/meeting/${d.meeting?.id}`, `${d.file_name} (${L.fileKind[d.kind]})`, mSub(d.meeting), d.extracted_text || d.file_name)),
    group('Dokumen topik', topicFiles, (d) => item(`#/topic/${d.topic?.id}?tab=letters`, `${d.file_name} (versi ${d.versi})`, d.topic?.title, d.extracted_text || d.file_name)),
    total ? null : h('div', { class: 'card' }, empty('Tidak ditemukan.')));
}

// =====================================================================
// Admin
// =====================================================================
async function viewAdmin(params) {
  if (!isAdmin()) return h('div', { class: 'card' }, empty('Halaman ini khusus admin.'));
  if (params?.get('tab')) { ui.tabs.admin = params.get('tab'); history.replaceState(null, '', '#/admin'); }
  const [users, unit, topikUnit, audit] = await Promise.all([
    run(sb.from('profiles').select('*').order('created_at')),
    runOptional(sb.from('units').select('*').order('kode')),
    run(sb.from('topics').select('*').order('created_at', { ascending: false })),
    run(sb.from('audit_log').select('id,table_name,record_id,action,old_data,new_data,actor_email,at').order('id', { ascending: false }).limit(150)),
  ]);
  const chainOut = h('div');
  const checkChain = async () => {
    try {
      const [r] = await run(sb.rpc('verify_audit_chain'));
      chainOut.replaceChildren(r.valid ? h('div', { class: 'notice ok' }, `✔ Rantai audit utuh (${r.total} catatan diperiksa).`)
        : h('div', { class: 'notice bad' }, `✘ Rantai audit rusak mulai catatan #${r.first_broken_id}. Segera periksa.`));
    } catch (e) { showError(e); }
  };
  const exportAll = async (b) => {
    b.disabled = true; b.textContent = 'Mengekspor…';
    try {
      const tables = ['app_settings', 'meeting_reports', 'ai_runs', 'profiles', 'topics', 'meetings', 'meeting_participants', 'agenda_items', 'proposals', 'proposal_positions', 'decisions', 'action_items',
        'transcripts', 'attachments', 'signed_minutes', 'amendments', 'meeting_acknowledgments', 'meeting_snapshots', 'topic_letters', 'topic_actions',
        'topic_events', 'topic_issues', 'topic_issue_notes', 'topic_positions', 'topic_documents', 'topic_document_files', 'topic_letter_files', 'meeting_schedules',
        'units', 'topic_members', 'topic_join_requests', 'deleted_files', 'audit_log'];
      const out = { exported_at: new Date().toISOString(), exported_by: state.session.user.email, app: APP_NAME, tables: {} };
      for (const t of tables) {
        const rows = []; let from = 0;
        for (;;) {
          const chunk = await runOptional(sb.from(t).select('*').order(['audit_log', 'meeting_snapshots', 'ai_runs', 'app_settings'].includes(t) ? 'id' : 'created_at').range(from, from + 999));
          if (!chunk) break;
          rows.push(...chunk); if (chunk.length < 1000) break; from += 1000;
        }
        out.tables[t] = rows;
      }
      const text = JSON.stringify(out, null, 1);
      out.sha256 = await sha256Hex(text);
      download(`backup-NALAR-${new Date().toISOString().slice(0, 10)}.json`, text);
      toast(`Cadangan diunduh. SHA-256: ${out.sha256.slice(0, 16)}…`, 'ok');
    } catch (e) { showError(e); } finally { b.disabled = false; b.textContent = 'Unduh cadangan (JSON)'; }
  };
  const setRole = async (u, r) => {
    try { await run(sb.from('profiles').update({ role: r }).eq('id', u.id)); toast(`Peran ${u.full_name || u.email} → ${L.role[r]}`, 'ok'); await loadPeople(); rerender(); } catch (e) { showError(e); rerender(); }
  };
  const pending = users.filter((u) => u.role === 'pending');
  const jenjang = susunUnit(unit || []);
  const pilihUnit = (nilai, simpan, label) => h('select', { value: nilai || '', 'aria-label': label, style: 'min-width:170px', onchange: async (e) => {
    try { await simpan(e.target.value || null); toast('Unit disimpan', 'ok'); } catch (err) { showError(err); e.target.value = nilai || ''; return; }
    nilai = e.target.value;
  } }, h('option', { value: '' }, 'Belum diatur'), jenjang.map((u) => h('option', { value: u.kode }, `${'\u2003'.repeat(u.dalam)}${u.nama}`)));
  /** Untuk pegawai yang pindah tugas. Topik yang anggotanya hanya dia perlu pengganti dulu. */
  const cabutTopik = async (u) => {
    const nama = u.full_name || u.email;
    const ikut = await run(sb.from('topic_members').select('topic_id,user_id').eq('user_id', u.id)); const ids = ikut.map((a) => a.topic_id);
    if (!ids.length) return toast(`${nama} tidak menjadi anggota topik mana pun.`);
    const sendiri = hanyaDia(await run(sb.from('topic_members').select('topic_id,user_id').in('topic_id', ids)), u.id);
    const judul = sendiri.map((id) => topikUnit.find((t) => t.id === id)?.title || 'Topik');
    const r = await formModal({ title: 'Cabut dari semua topik', submitLabel: `Cabut dari ${ids.length} topik`,
      intro: `${nama} dikeluarkan dari ${ids.length} tim topik. Catatan yang pernah dibuatnya tetap ada, dan perannya tidak berubah.`,
      catatan: judul.length ? `Ia satu-satunya anggota di: ${judul.slice(0, 5).join('; ')}${judul.length > 5 ? `; dan ${judul.length - 5} topik lain` : ''}. Pilih penggantinya dulu.` : null,
      fields: [{ name: 'pengganti', label: 'Pengganti', type: 'orang', satu: true, full: true, kecuali: [u.id], hint: `Dimasukkan ke ${ids.length} topik yang ditinggalkan. ${judul.length ? 'Wajib diisi.' : 'Boleh dikosongkan.'}` }],
      onSubmit: async (v) => {
        if (judul.length && !v.pengganti) throw new Error('Pilih penggantinya dulu.');
        if (v.pengganti) await run(sb.from('topic_members').upsert(ids.map((topic_id) => ({ topic_id, user_id: v.pengganti })), { onConflict: 'topic_id,user_id', ignoreDuplicates: true }));
        await run(sb.from('topic_members').delete().eq('user_id', u.id)); return true;
      } });
    if (r) { toast(`${nama} dikeluarkan dari ${ids.length} topik`, 'ok'); rerender(); }
  };
  const peran = opts(L.role).filter(([v]) => unit || v !== 'pimpinan'); // database lama belum mengenal pimpinan
  const tabPengguna = () => h('div', { class: 'card' }, h('h3', null, 'Pengguna & peran'),
    unit ? h('ul', { class: 'muted small', style: 'padding-left:20px' },
      h('li', null, h('b', null, 'Pembaca'), ' membaca topik yang diikutinya.'),
      h('li', null, h('b', null, 'Editor'), ' juga mengisi dan mengesahkan notulen di topik yang diikutinya, dan membuat topik baru.'),
      h('li', null, h('b', null, 'Pimpinan unit'), ' seperti Editor, ditambah membaca semua topik di unitnya dan unit di bawahnya. Isi kolom Unit supaya berlaku.'),
      h('li', null, h('b', null, 'Admin'), ' membaca semua topik, mengelola pengguna dan unit, serta membuka kembali notulen. Untuk mengisi, admin juga perlu menjadi anggota tim.'))
      : h('p', { class: 'muted small' }, 'Pembaca: hanya melihat. Editor: mencatat & mengesahkan notulen. Admin: semua + kelola pengguna + membuka kembali notulen yang sudah disahkan.'),
    h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, ['Nama', 'Jabatan', 'Peran', ...(unit ? ['Unit'] : [])].map((x) => h('th', null, x)))),
      h('tbody', null, users.map((u) => h('tr', null, h('td', { style: 'overflow-wrap:anywhere' }, h('div', { class: 'who' }, u.full_name || '-'), h('div', { class: 'small' }, u.email), u.role === 'pending' && !emailDiizinkan(u.email) ? badge(`Bukan @${DOMAIN_EMAIL}`, 'warn') : null, h('div', { class: 'meta-line' }, `Terdaftar ${fmtDT(u.created_at)}`)),
        h('td', null, [u.jabatan, u.unit].filter(Boolean).join(' — ') || '-'),
        h('td', null, u.id === state.session.user.id ? badge(L.role[u.role], 'info')
          : h('select', { value: u.role, 'aria-label': `Peran ${u.full_name || u.email}`, style: 'min-width:215px', onchange: (e) => setRole(u, e.target.value) }, peran.map(([v, l]) => h('option', { value: v }, l)))),
        unit ? [h('td', null, unit.length ? pilihUnit(u.unit_kode, (v) => run(sb.from('profiles').update({ unit_kode: v }).eq('id', u.id)), `Unit ${u.full_name || u.email}`) : h('span', { class: 'muted small' }, 'Tambahkan unit dulu'),
          u.role === 'pending' ? null : h('div', { style: 'margin-top:8px' }, btn('Cabut dari topik', () => cabutTopik(u).catch(showError), 'btn-sm')))] : null))))));
  const ubahUnit = (u) => editOrDelete({ title: u ? `Ubah unit ${u.kode}` : 'Tambah unit', lagi: !u, values: u || {},
    fields: [u ? null : { name: 'kode', label: 'Kode', required: true, placeholder: 'mis. A1', hint: 'Singkatan unit. Tidak bisa diubah setelah disimpan.' },
      { name: 'nama', label: 'Nama unit', required: true, full: !!u },
      { name: 'induk', label: 'Unit di atasnya', type: 'select', full: true, options: [['', 'Tidak ada'], ...jenjang.filter((x) => x.kode !== u?.kode).map((x) => [x.kode, `${x.kode} — ${x.nama}`])], hint: 'Pimpinan unit di atasnya ikut bisa membaca topik unit ini.' }].filter(Boolean),
    onSubmit: (v) => { const isi = v.kode ? { ...v, kode: v.kode.toUpperCase() } : v; return run(u ? sb.from('units').update(isi).eq('kode', u.kode) : sb.from('units').insert(isi)); } },
  `unit ${u?.nama}`, 'units', u && { ...u, id: u.kode }).then((r) => r && rerender());
  const tabUnit = () => (!unit ? lettersNotReady() : h('div', null,
    h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', null, 'Unit dan jenjangnya'), btn('+ Unit', () => ubahUnit().catch(showError), 'btn-sm btn-primary')),
      h('p', { class: 'muted small' }, 'Dipakai untuk menentukan topik mana yang bisa dibaca seorang pimpinan unit: unitnya sendiri dan semua unit di bawahnya.'),
      jenjang.length ? jenjang.map((u) => h('div', { class: 'baris-isu' }, h('div', { style: `padding-left:${u.dalam * 20}px` }, h('span', { class: 'who' }, u.nama), h('div', { class: 'meta-line' }, u.kode)), btn('Ubah', () => ubahUnit(u).catch(showError), 'btn-sm')))
        : empty('Belum ada unit. Tambahkan unit paling atas dulu, lalu unit di bawahnya.')),
    jenjang.length && topikUnit.length ? h('div', { class: 'card' }, h('h3', null, 'Unit pemilik topik'),
      h('p', { class: 'muted small' }, 'Topik baru mengikuti unit pembuatnya. Topik yang belum diatur hanya bisa dibaca timnya dan admin.'),
      bertahap(h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, ['Topik', 'Dibuat oleh', 'Unit'].map((x) => h('th', null, x)))),
        h('tbody', null, [...topikUnit].sort((a, b) => !!a.unit_kode - !!b.unit_kode).map((t) => h('tr', null, h('td', null, h('a', { href: `#/topic/${t.id}` }, t.title)), h('td', null, personName(t.created_by)),
          h('td', null, pilihUnit(t.unit_kode, (v) => run(sb.rpc('set_topic_unit', { p_topic: t.id, p_unit: v })), `Unit untuk ${t.title}`))))))), 15)) : null));
  const tabCadangan = () => h('div', { class: 'card' }, h('h3', null, 'Cadangan data'), h('p', { class: 'muted small' }, 'Unduh seluruh data (tanpa isi file) sebagai JSON. Simpan berkala di tempat aman; file materi dapat diunduh dari Supabase Storage.'),
    h('button', { type: 'button', class: 'btn-primary', onclick: (e) => exportAll(e.currentTarget) }, 'Unduh cadangan (JSON)'));
  const tabAudit = () => h('div', null,
    h('div', { class: 'card' }, h('h3', null, 'Integritas jejak audit'), h('p', { class: 'muted small' }, 'Memeriksa seluruh rantai hash audit sejak awal untuk mendeteksi perubahan langsung pada database.'),
      btn('Verifikasi rantai audit', checkChain, 'btn-primary'), chainOut),
    h('div', { class: 'card' }, h('h3', null, 'Aktivitas terbaru'), bertahap(auditTable(audit), 10)));
  return h('div', null,
    h('h1', null, 'Admin'),
    pending.length ? h('div', { class: 'notice' }, `${pending.length} pengguna menunggu persetujuan.`) : null,
    tabs('admin', [
      { id: 'users', label: 'Pengguna', count: users.length, render: tabPengguna },
      { id: 'units', label: 'Unit', count: unit?.length ?? null, render: tabUnit },
      { id: 'settings', label: 'Pengaturan', render: settingsCard },
      { id: 'backup', label: 'Cadangan', render: tabCadangan },
      { id: 'audit', label: 'Jejak audit', render: tabAudit },
    ]));
}

// =====================================================================
// Profil
// =====================================================================
async function viewProfile() {
  const p = state.profile; const unit = p.unit_kode ? (await runOptional(sb.from('units').select('kode,nama').eq('kode', p.unit_kode)))?.[0] : null;
  const edit = () => formModal({ title: 'Ubah profil',
    fields: [{ name: 'full_name', label: 'Nama lengkap', required: true, full: true }, { name: 'jabatan', label: 'Jabatan' }, { name: 'unit', label: 'Unit / instansi' }],
    values: p,
    onSubmit: async (v) => { await run(sb.from('profiles').update(v).eq('id', p.id)); await loadProfile(); toast('Profil disimpan', 'ok'); },
  }).then((r) => r && rerender());
  return h('div', null, h('h1', null, 'Profil'),
    h('div', { class: 'card', style: 'max-width:640px' },
      h('dl', { class: 'kv' }, h('dt', null, 'Nama'), h('dd', null, p.full_name || '-'), h('dt', null, 'Email'), h('dd', null, p.email),
        h('dt', null, 'Jabatan'), h('dd', null, p.jabatan || '-'), h('dt', null, 'Unit'), h('dd', null, p.unit || '-'),
        state.tim ? [h('dt', null, 'Unit untuk hak akses'), h('dd', null, unit?.nama || 'Belum diatur admin')] : null,
        h('dt', null, 'Peran'), h('dd', null, L.role[p.role]), h('dt', null, 'Terdaftar'), h('dd', null, fmtDT(p.created_at))),
      h('div', { class: 'btn-row', style: 'margin-top:12px' }, btn('Ubah profil', edit, 'btn-primary'), btn('Ganti password', askNewPassword), btn([icon('logout'), 'Keluar'], () => sb.auth.signOut(), 'hanya-hp')),
      installButton()));
}

// =====================================================================
// Lini masa grafis (halaman topik)
// =====================================================================
function timelineGraphic({ meetings, jadwal, ke }, decisions, actions) {
  if (!meetings.length) return null;
  const days = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
  const first = meetings[0].meeting_date; const last = meetings.at(-1).meeting_date;
  const track = h('div', { class: 'tlg-track' + (meetings.length <= 4 ? ' few' : ''), style: `min-width:${meetings.length * 165}px` });
  meetings.forEach((m, i) => {
    const nd = decisions.filter((d) => d.meeting_id === m.id).length;
    const na = actions.filter((a) => a.meeting_id === m.id && ['belum', 'proses'].includes(a.status)).length;
    const st = statusRapat(m, jadwal.get(m.id)); const diadakan = ['berlangsung', 'disahkan'].includes(st);
    const gap = i ? days(meetings[i - 1].meeting_date, m.meeting_date) : null;
    track.append(h('a', {
      class: 'tlg-node' + (st === 'disahkan' ? ' final' : diadakan ? '' : ' belum'), href: `#/meeting/${m.id}`, title: m.title,
      onclick: (e) => {
        const card = document.getElementById('tl-' + m.id);
        if (card && !card.closest('.hidden')) {
          e.preventDefault(); card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          card.classList.add('flash'); setTimeout(() => card.classList.remove('flash'), 1600);
        }
      },
    },
    gap != null ? h('span', { class: 'tlg-gap' }, gap === 0 ? 'hari sama' : `${gap} hari kemudian`) : null,
    h('span', { class: 'tlg-dot' }, ke.get(m.id) || '–'),
    h('span', { class: 'tlg-date' }, fmtDate(m.meeting_date, false)),
    h('span', { class: 'tlg-title' }, m.title),
    h('span', { class: 'tlg-meta' }, nd ? `${nd} keputusan/kesimpulan` : diadakan ? 'belum ada keputusan' : L.meetingState[st], na ? ` · ${na} tugas belum selesai` : '')));
  });
  return h('div', { class: 'card tlg' },
    h('div', { class: 'card-head' }, h('h3', { style: 'margin:0' }, 'Rangkaian rapat'),
      h('span', { class: 'muted small' }, `${[...ke.values()].filter(Boolean).length} rapat dalam ${days(first, last)} hari`)),
    h('div', { class: 'tlg-scroll' }, track),
    h('div', { class: 'tlg-legend' }, [['final', 'Sudah disahkan'], ['', 'Belum disahkan'], ['belum', 'Belum atau tidak berlangsung']]
      .filter(([jenis]) => jenis !== 'belum' || track.querySelector('.belum')).map(([jenis, teks]) => h('span', null, h('i', { class: `tlg-key ${jenis}` }), teks)), h('span', { class: 'muted no-print' }, 'Pilih rapat untuk melihatnya')));
}

// =====================================================================
// Unggah pintar: baca isi, kenali jenis, urai undangan & daftar hadir
// =====================================================================
function progressModal(text) {
  const main = h('div', { class: 'small' }, text); const sub = h('div', { class: 'muted small', style: 'margin-top:4px' });
  const shell = modalShell({ title: 'Memproses…', body: h('div', { style: 'display:flex;gap:14px;align-items:center' }, h('div', { class: 'spinner' }), h('div', null, main, sub)) });
  return { set: (t, isSub) => { (isSub ? sub : main).textContent = t; }, close: shell.close };
}
const PESAN_TERTUTUP = 'Bertanda rahasia atau terbatas, jadi tidak disimpan di NALAR.';
const KIND_OPTS = [['transkrip', 'Transkrip'], ...opts(L.fileKind).filter(([k]) => k !== 'transkrip')];
const safeName = (n) => n.normalize('NFKD').replace(/[^\w.\-]+/g, '_').slice(-120);
function guessMode(t) {
  if (!t) return 'luring';
  const online = /teams|zoom|daring|virtual|meet\.|webex|online|https?:/i.test(t); const room = /ruang|gedung|aula|lantai|kantor|hotel/i.test(t);
  return online && room ? 'hybrid' : online ? 'daring' : 'luring';
}
function describeItem(it) {
  if (it.error) return h('span', { style: 'color:var(--bad)' }, it.error);
  const bits = [];
  if (it.kind === 'undangan' && it.parsed) {
    const p = it.parsed;
    bits.push([p.nomor && `No. ${p.nomor}`, p.hari_tanggal, p.jam_mulai && `${p.jam_mulai} ${p.zona || ''}`].filter(Boolean).join(' · '));
    if (p.hal) bits.push(`Hal: ${short(p.hal, 110)}`);
  }
  if (it.kind === 'transkrip') {
    const n = it.text.split('\n').filter((l) => l.trim()).length;
    const sp = new Set((it.text.match(/(?:Speaker|Pembicara)\s*\d+/gi) || []).map((s) => s.toLowerCase())).size;
    bits.push(`${n} baris${sp ? `, ${sp} pembicara` : ''}`);
  }
  if (it.kind === 'daftar_hadir') bits.push(it.attendees?.length ? `${it.attendees.length} nama terbaca` : 'nama tidak dapat dibaca otomatis');
  if ((it.kind === 'materi' || it.dokumen) && it.text) bits.push(`${it.text.length.toLocaleString('id-ID')} karakter teks`);
  if (it.note) bits.push(h('span', { style: 'color:var(--warn)' }, it.note));
  return h('div', { class: 'small' }, bits.map((b) => h('div', null, b)));
}

/** File yang isinya sama persis: di pilihan yang sama atau di tempat yang dituju dilewati kecuali diminta, di tempat lain hanya diberitahukan. */
async function tandaiKembar(items, meeting, topic) {
  const baru = items.filter((it) => it.sha && !it.error);
  const lama = [];
  try {
    for (let i = 0; i < baru.length; i += 40) {
      const sha = baru.slice(i, i + 40).map((it) => it.sha);
      const [rapat, dokumen] = await Promise.all([
        run(sb.from('attachments').select('sha256,file_name,meeting_id,meeting:meetings(id,title,meeting_date)').in('sha256', sha)),
        runOptional(sb.from('topic_document_files').select('sha256,file_name,topic_id,topic:topics(id,title)').in('sha256', sha)),
      ]);
      lama.push(...rapat.map((a) => ({ ...a, sini: !!meeting && a.meeting_id === meeting.id, di: `rapat ${a.meeting?.title || 'lain'}${a.meeting ? ` (${fmtDate(a.meeting.meeting_date, false)})` : ''}` })),
        ...(dokumen || []).map((a) => ({ ...a, sini: !!topic && a.topic_id === topic.id, di: `dokumen topik ${a.topic?.title || 'lain'}` })));
    }
  } catch (e) { console.error(e); } // hanya peringatan; unggahan tetap bisa dilanjutkan
  const terlihat = new Map();
  for (const it of baru) {
    const sini = lama.find((a) => a.sini && a.sha256 === it.sha), lain = lama.find((a) => a.sha256 === it.sha);
    if (terlihat.has(it.sha)) { it.kembar = `"${terlihat.get(it.sha)}" di pilihan ini`; it.lewati = true; }
    else if (sini) { it.kembar = `"${sini.file_name}" yang sudah ada di ${meeting ? 'rapat' : 'topik'} ini`; it.lewati = true; }
    else if (lain) it.kembar = `"${lain.file_name}" di ${lain.di}`;
    if (!terlihat.has(it.sha)) terlihat.set(it.sha, it.file.name);
  }
}

/** Kotak untuk memilih atau menyeret file. */
function kotakFile(input, keterangan) {
  const drop = h('label', { class: 'dropzone' }, input, icon('upload'), h('b', null, 'Klik atau seret file ke sini'), h('div', { class: 'muted small' }, keterangan));
  ['dragover', 'dragenter'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove('over')));
  drop.addEventListener('drop', (e) => { e.preventDefault(); input.files = e.dataTransfer.files; input.dispatchEvent(new Event('change')); });
  return drop;
}

/** Pilih file → baca → tinjau jenis. Mengembalikan daftar item atau null. topic: untuk dokumen topik; doc: untuk versi baru satu dokumen. */
function pickAndAnalyze({ title, intro, meeting = null, topic = null, doc = null }) {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', multiple: !doc });
    const drop = kotakFile(input, `PDF (Nadine), Word, Excel, PowerPoint, TXT/VTT, foto — ${doc ? 'satu file' : 'boleh banyak sekaligus'}, maks. 50 MB${doc ? '' : ' per file'}`);
    const body = h('div', null, intro ? h('div', { class: 'notice info' }, intro) : null, drop);
    let items = null;
    const saveBtn = h('button', { type: 'button', class: 'btn-primary', disabled: true }, 'Lanjutkan');
    const shell = modalShell({ title, body, wide: true, footer: [btn('Batal', () => { shell.close(); resolve(null); }), saveBtn] });
    input.addEventListener('change', async () => {
      const files = [...input.files]; if (!files.length) return;
      if (doc && files.length > 1) { showError(new Error('Pilih satu file saja untuk versi baru.')); input.value = ''; return; }
      body.replaceChildren(h('div', { style: 'display:flex;gap:12px;align-items:center' }, h('div', { class: 'spinner' }), h('div', { class: 'small', id: 'an-status' }, 'Membaca dokumen…')));
      items = [];
      for (const [i, f] of files.entries()) {
        const st = body.querySelector('#an-status'); const lapor = (t) => { if (st) st.textContent = `Membaca ${i + 1}/${files.length}: ${f.name}${t ? ` (${t})` : ''}`; };
        lapor();
        if (f.size > 50 * 1024 * 1024) { items.push({ file: f, error: 'Melebihi 50 MB — tidak diunggah', kind: 'lainnya' }); continue; }
        try {
          const sha = await sha256Hex(await f.arrayBuffer());
          const { text, note, tertutup, pasti } = await extractText(f, { lapor });
          if (tertutup) { items.push({ file: f, error: PESAN_TERTUTUP, kind: 'lainnya' }); continue; }
          const kind = doc ? doc.jenis : topic ? tebakDokumen(f.name) : classifyDocument(f.name, f.type, text);
          const it = { file: f, sha, text, note, pasti, kind, dokumen: !!topic, ...(topic && !doc ? tebakJudul(f.name) : {}) };
          if (kind === 'undangan' && text) it.parsed = parseInvitation(text);
          if (kind === 'daftar_hadir' && text) { it.attendees = parseAttendance(text); it.useAttendees = it.attendees.length > 0; }
          items.push(it);
        } catch (e) { items.push({ file: f, error: errMsg(e), kind: 'lainnya' }); }
      }
      await tandaiKembar(items, meeting, topic);
      const yakin = h('input', { type: 'checkbox', style: 'width:auto', onchange: () => { saveBtn.disabled = !yakin.checked; } });
      const pernyataan = h('div', { class: 'notice', style: 'margin:14px 0 0' });
      /** Tanda rahasia tidak bisa diperiksa pada sebagian file (pasti: false), jadi pengguna yang memastikannya. */
      const segar = () => {
        const dipakai = items.filter((it) => !it.error && !it.lewati); const ragu = dipakai.filter((it) => !it.pasti);
        pernyataan.classList.toggle('hidden', !ragu.length);
        setKids(pernyataan, h('label', { style: 'display:flex;gap:8px;font-weight:500' }, yakin,
          h('span', null, `Saya sudah memastikan ${ragu.length} file ini bukan naskah rahasia atau terbatas: ${ragu.map((it) => it.file.name).join('; ')}. Tandanya tidak bisa dipastikan otomatis; lihat keterangan di tiap file.`)));
        saveBtn.disabled = !dipakai.length || (ragu.length > 0 && !yakin.checked);
      };
      const berjudul = topic && !doc; // dokumen topik diberi judul dan tanggal sebelum disimpan
      const rows = items.map((it) => {
        const info = h('div', null, describeItem(it));
        const sel = h('select', { value: it.kind, disabled: !!it.error || !!doc, 'aria-label': 'Jenis dokumen', onchange: (e) => {
          it.kind = e.target.value;
          if (it.kind === 'undangan' && it.text && !it.parsed) it.parsed = parseInvitation(it.text);
          if (it.kind === 'daftar_hadir' && it.text && !it.attendees) { it.attendees = parseAttendance(it.text); it.useAttendees = it.attendees.length > 0; }
          info.replaceChildren(describeItem(it));
        } }, (topic ? opts(L.docKind) : KIND_OPTS).map(([v, l]) => h('option', { value: v }, l)));
        const hasil = [info, it.kembar ? h('div', { class: 'small', style: 'color:var(--warn)' }, `Isinya sama persis dengan ${it.kembar}.`) : null,
          it.lewati != null ? h('label', { class: 'small', style: 'display:flex;gap:6px;font-weight:500' }, h('input', { type: 'checkbox', style: 'width:auto', onchange: (e) => { it.lewati = !e.target.checked; yakin.checked = false; segar(); } }), 'Tetap unggah') : null];
        if (berjudul) return h('article', { class: 'letter' }, h('div', { class: 'meta-line', style: 'margin-bottom:8px' }, `${it.file.name} (${fmtSize(it.file.size)})`),
          it.error ? null : h('div', { class: 'form-grid' }, fieldEl({ name: 'judul', label: 'Judul', required: true, full: true }, it.judul, it.isian = {}), h('div', { class: 'field' }, h('label', { for: sel.id = `jenis_${it.sha}_${items.indexOf(it)}` }, 'Jenis'), sel), fieldEl({ name: 'tanggal', label: 'Tanggal dokumen', type: 'date' }, it.tanggal, it.isian)), hasil);
        return h('tr', null, h('td', { class: 'nama-file' }, h('b', { class: 'small' }, it.file.name), h('div', { class: 'meta-line' }, fmtSize(it.file.size))), h('td', null, sel), h('td', null, hasil));
      });
      const att = items.filter((it) => it.kind === 'daftar_hadir' && it.attendees?.length);
      setKids(body,
        h('div', { class: 'notice info' }, `Periksa ${berjudul ? 'judul, jenis, dan tanggal' : 'jenis'} setiap dokumen. Isi teksnya disimpan untuk pencarian${topic ? '' : ' dan penyusunan notulen'}. Sidik digital SHA-256 dihitung untuk setiap file.`),
        berjudul ? rows : h('div', { class: 'table-wrap' }, h('table', { class: 'tabel-file' }, h('thead', null, h('tr', null, ['File', 'Jenis', 'Hasil baca'].map((x) => h('th', null, x)))), h('tbody', null, rows))),
        att.length ? h('label', { style: 'display:flex;gap:8px;margin-top:10px;font-weight:500' },
          h('input', { type: 'checkbox', checked: true, style: 'width:auto', onchange: (e) => att.forEach((a) => { a.useAttendees = e.target.checked; }) }),
          `Tambahkan nama dari daftar hadir ke daftar peserta (${att.reduce((n, a) => n + a.attendees.length, 0)} nama)`) : null,
        pernyataan);
      if (!berjudul) labelTable(body.querySelector('table'));
      segar();
    });
    saveBtn.addEventListener('click', () => {
      const dipakai = items.filter((it) => !it.error && !it.lewati);
      try {
        for (const it of dipakai) {
          if (!it.isian) continue;
          const { judul, tanggal } = it.isian; judul.value = judul.value.trim();
          if (!judul.reportValidity() || !tanggal.reportValidity()) return;
          Object.assign(it, tolakTertutup({ judul: judul.value, tanggal: tanggal.value || null }));
        }
      } catch (e) { showError(e); return; }
      shell.close(); resolve(dipakai);
    });
  });
}

/** Simpan file hasil analisis ke rapat: storage + lampiran + transkrip + peserta + info undangan */
async function saveAnalyzedItems(m, items, parts) {
  const prog = progressModal('Menyimpan…');
  const stat = { files: 0, trans: 0, parts: 0, filled: [] };
  try {
    const have = new Set(parts.map((p) => p.name.trim().toLowerCase()));
    for (const [i, it] of items.entries()) {
      prog.set(`Mengunggah ${i + 1}/${items.length}: ${it.file.name}`);
      const path = `${m.id}/${crypto.randomUUID()}-${safeName(it.file.name)}`;
      await run(sb.storage.from(BUCKET).upload(path, it.file, { contentType: it.file.type || 'application/octet-stream', upsert: false }));
      const { error } = await sb.from('attachments').insert({
        meeting_id: m.id, kind: it.kind, file_name: it.file.name, storage_path: path, mime_type: it.file.type, size_bytes: it.file.size,
        sha256: it.sha, extracted_text: it.text || null, extract_note: it.note || null, parsed: it.parsed || null,
      });
      if (error) { await sb.storage.from(BUCKET).remove([path]); throw error; }
      stat.files++;
      if (it.kind === 'transkrip' && it.text) {
        await run(sb.from('transcripts').insert({ meeting_id: m.id, title: it.file.name.replace(/\.[^.]+$/, ''), content: it.text, source_filename: it.file.name, sha256: await sha256Hex(it.text) }));
        stat.trans++;
      }
      if (it.kind === 'daftar_hadir' && it.useAttendees && it.attendees?.length) {
        const rows = it.attendees.filter((a) => !have.has(a.name.toLowerCase())).map((a) => ({ meeting_id: m.id, name: a.name, organization: a.organization, attendance: a.attendance, role_in_meeting: 'peserta' }));
        rows.forEach((r) => have.add(r.name.toLowerCase()));
        if (rows.length) { await run(sb.from('meeting_participants').insert(rows)); stat.parts += rows.length; }
        // peserta yang semula "diundang" dan ternyata hadir
      }
    }
    const inv = items.find((it) => it.kind === 'undangan' && it.parsed?.hal)?.parsed;
    if (inv) {
      const upd = {};
      if (!m.invitation_ref && inv.nomor) upd.invitation_ref = `${inv.nomor}${inv.tanggal_surat ? ` tanggal ${inv.tanggal_surat}` : ''}`;
      if (!m.location && inv.tempat) upd.location = [inv.tempat, inv.tautan].filter(Boolean).join(' — ');
      if (!m.start_time && inv.jam_mulai) upd.start_time = inv.jam_mulai;
      if (!m.end_time && inv.jam_selesai) upd.end_time = inv.jam_selesai;
      if (!m.chair && inv.pimpinan) upd.chair = inv.pimpinan;
      if (!m.objective && (inv.agenda || inv.konteks)) upd.objective = [inv.agenda && `Agenda: ${inv.agenda}`, inv.konteks].filter(Boolean).join('\n\n');
      if (Object.keys(upd).length) { await run(sb.from('meetings').update(upd).eq('id', m.id)); stat.filled = Object.keys(upd); }
    }
  } finally { prog.close(); }
  toast(`${stat.files} file disimpan${stat.trans ? `, ${stat.trans} transkrip dibuat` : ''}${stat.parts ? `, ${stat.parts} peserta ditambahkan` : ''}${stat.filled.length ? ', info rapat dilengkapi dari undangan' : ''}.`, 'ok');
  return stat;
}

/** Info rapat dari hasil urai undangan (parseInvitation) */
const invitationValues = (inv) => ({
  title: (inv.judul_rapat || '').replace(/^./, (c) => c.toUpperCase()), meeting_date: inv.tanggal || todayISO(),
  start_time: inv.jam_mulai, end_time: inv.jam_selesai, location: [inv.tempat, inv.tautan].filter(Boolean).join(' — '),
  mode: guessMode(inv.tempat), chair: inv.pimpinan || '', invitation_ref: inv.nomor ? `${inv.nomor}${inv.tanggal_surat ? ` tanggal ${inv.tanggal_surat}` : ''}` : '',
  objective: [inv.agenda && `Agenda: ${inv.agenda}`, inv.konteks].filter(Boolean).join('\n\n'),
});

/** Buat rapat baru langsung dari kumpulan dokumen */
async function meetingFromDocuments(topicId) {
  const topics = await topikIsian();
  if (!topics.length) { toast(TANPA_TOPIK, 'error'); return; }
  const items = await pickAndAnalyze({ title: 'Rapat baru dari dokumen',
    intro: 'Unggah undangan/ND rapat (PDF dari Nadine atau Word), transkrip, materi, dan daftar hadir sekaligus. Informasi rapat diisi otomatis dari undangan.' });
  if (!items?.length) return;
  const inv = items.find((it) => it.kind === 'undangan' && it.parsed?.hal)?.parsed || {};
  const yth = inv.yth || [];
  const values = { topic_id: topicId || topics[0].id, ...invitationValues(inv), add_invitees: yth.length > 0 };
  const r = await formModal({
    title: 'Periksa informasi rapat', wide: true,
    intro: inv.hal ? `Diisi otomatis dari ${inv.jenis || 'surat'} ${inv.nomor || ''}. Periksa dan lengkapi sebelum menyimpan.` : 'Undangan tidak terdeteksi; lengkapi informasi rapat secara manual.',
    fields: [...meetingFields(topics), yth.length ? { name: 'add_invitees', label: `Tambahkan ${yth.length} penerima undangan ke daftar peserta dengan status "Diundang" (${short(yth.join('; '), 120)})`, type: 'checkbox' } : null].filter(Boolean),
    values,
    onSubmit: async (v) => {
      const { add_invitees: addInv, ...mv } = v;
      const row = await run(sb.from('meetings').insert(mv).select('*').single());
      if (addInv && yth.length) await run(sb.from('meeting_participants').insert(yth.map((n) => ({ meeting_id: row.id, name: n, role_in_meeting: 'peserta', attendance: 'diundang' }))));
      return row;
    },
  });
  if (!r?.id) return;
  const parts = await run(sb.from('meeting_participants').select('*').eq('meeting_id', r.id));
  await saveAnalyzedItems(r, items, parts);
  location.hash = `#/meeting/${r.id}`;
  if (aiEnabled() && items.some((i) => i.kind === 'transkrip' || i.kind === 'materi')) {
    setTimeout(async () => {
      if (!await confirmDialog('Dokumen sudah tersimpan. Susun draf notulen (ringkasan, pembahasan, usulan, keputusan, tindak lanjut) dengan AI sekarang?', { okLabel: '✨ Ya, susun' })) return;
      try { await runAiNotulen(await loadMeeting(r.id)); } catch (e) { showError(e); }
    }, 900);
  }
}

// =====================================================================
// AI: notulen terstruktur
// =====================================================================
const PROVIDER_OPTS = [['claude', 'Claude (Anthropic)'], ['gemini', 'Gemini (Google)']];
const catatanAi = () => ['Sumber itu, termasuk nama peserta, dikirim ke penyedia AI yang dipilih. Jangan dipakai untuk rapat yang isinya rahasia atau terbatas. ', termsLink('Ketentuan penggunaan AI', 'ai')];
/** Batasnya sama dengan MAX_INSTRUKSI di Edge Function. Diperiksa selagi formulir terbuka supaya ketikannya tidak hilang. */
function cekPetunjuk(v) {
  if ((v.instructions || '').length > 4000) throw new Error('Petunjuk tambahan paling panjang 4.000 karakter.');
  return v;
}
async function callAi(meetingId, task, provider, instructions) {
  const prog = progressModal(`AI ${provider === 'claude' ? 'Claude' : 'Gemini'} sedang membaca sumber dan menyusun ${task === 'notulen' ? 'notulen' : 'laporan ND'}. Biasanya 1–2 menit; jangan tutup halaman ini.`);
  const t0 = Date.now(); const timer = setInterval(() => prog.set(`${Math.round((Date.now() - t0) / 1000)} detik…`, true), 1000);
  try {
    const { data, error } = await sb.functions.invoke('notulen-ai', { body: { meeting_id: meetingId, task, provider, instructions } });
    if (error) {
      let msg = error.message;
      try { const b = await error.context.json(); msg = b.error || msg; } catch { /* abaikan */ }
      if (/Failed to send|FunctionsFetchError/i.test(msg)) msg = 'Fungsi AI belum dipasang atau tidak dapat dihubungi (lihat README: Edge Function notulen-ai).';
      throw new Error(msg);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  } finally { clearInterval(timer); prog.close(); }
}

async function runAiNotulen(D) {
  const nDoc = D.atts.filter((a) => a.extracted_text).length;
  const opt = await formModal({
    title: 'Susun notulen dengan AI',
    intro: `AI akan membaca ${D.trans.length} transkrip, ${nDoc} dokumen, data rapat, dan ringkasan rapat-rapat sebelumnya pada topik ini, lalu menyusun draf ringkasan, notulensi, agenda, usulan & sikap peserta, keputusan, dan tindak lanjut. Hasilnya ditampilkan dulu untuk Anda periksa.${!D.trans.length && !nDoc ? ' ⚠ Belum ada transkrip/dokumen sehingga hasil akan terbatas.' : ''}`, catatan: catatanAi(),
    fields: [
      { name: 'provider', label: 'Mesin AI', type: 'select', options: PROVIDER_OPTS },
      { name: 'instructions', label: 'Petunjuk tambahan (opsional)', type: 'textarea', rows: 3, placeholder: 'mis. Speaker 1 adalah Prof. Udin (narasumber); Speaker 2 adalah Kasi Klasifikasi I; fokus pada keputusan metode uji dan reagen.' },
    ],
    values: { provider: state.settings.ai_provider }, submitLabel: 'Mulai', onSubmit: cekPetunjuk,
  });
  if (!opt) return;
  const res = await callAi(D.m.id, 'notulen', opt.provider, opt.instructions);
  await previewNotulen(D, res);
}

const normName = (s) => (s || '').toLowerCase().replace(/\b(bapak|ibu|bpk|pak|bu|prof|dr|drs|ir|sdr|sdri|saudara)\b\.?/g, '').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
function matchParticipant(parts, name) {
  const n = normName(name); if (n.length < 3) return null;
  return parts.find((p) => normName(p.name) === n) || parts.find((p) => { const q = normName(p.name); return q.length >= 3 && (q.includes(n) || n.includes(q)); }) || null;
}

function previewNotulen(D, res) {
  const r = res.result;
  const existing = (name) => !!matchParticipant(D.parts, name);
  const chk = (label, checked = true) => { const c = h('input', { type: 'checkbox', checked, style: 'width:auto' }); return [c, h('label', { style: 'display:flex;gap:8px;font-weight:500;margin:4px 0' }, c, label)]; };
  const [cFields, lFields] = chk('Isi ringkasan, tujuan, dan notulensi');
  const [cOver, lOver] = chk('Timpa isian yang sudah ada', false);
  const [cSpk, lSpk] = chk(`Terapkan pemetaan pembicara (${r.pemetaan_pembicara.length})`);
  const [cPart, lPart] = chk(`Tambahkan peserta baru (${r.peserta.filter((p) => !existing(p.nama)).length})`);
  const [cAgenda, lAgenda] = chk(`Tambahkan ${r.agenda.length} agenda beserta usulan, sikap, dan keputusan`);
  const [cAct, lAct] = chk(`Tambahkan ${r.tindak_lanjut.length} tindak lanjut`);
  const sect = (title, content) => h('details', { class: 'card soft', open: true }, h('summary', { style: 'cursor:pointer;font-weight:600' }, title), h('div', { style: 'margin-top:8px' }, content));
  const body = h('div', null,
    h('div', { class: 'notice' }, `Draf disusun oleh ${res.provider === 'claude' ? 'Claude' : 'Gemini'} (${res.model}). Periksa kebenaran nama, atribusi, dan isi sebelum menyimpan — Anda tetap bertanggung jawab atas notulen. Semua isian tetap dapat diubah setelah disimpan.`),
    res.notes?.length ? h('div', { class: 'notice info' }, res.notes.map((n) => h('div', null, n))) : null,
    r.catatan_ketidakpastian.length ? h('div', { class: 'notice bad' }, h('b', null, 'Perlu dicek notulis:'), h('ul', { style: 'margin:4px 0 0;padding-left:18px' }, r.catatan_ketidakpastian.map((c) => h('li', null, c)))) : null,
    sect('Ringkasan', [pre(r.ringkasan), r.tujuan ? h('p', { class: 'small', style: 'margin-top:8px' }, h('b', null, 'Tujuan: '), r.tujuan) : null]),
    r.pemetaan_pembicara.length ? sect('Pemetaan pembicara', h('ul', null, r.pemetaan_pembicara.map((s) => h('li', null, h('b', null, s.label), ' → ', s.nama || '(tidak diketahui)', s.dasar ? h('span', { class: 'meta-line' }, ` — ${s.dasar}`) : null)))) : null,
    r.peserta.length ? sect('Peserta', h('ul', null, r.peserta.map((p) => h('li', null, p.nama, p.jabatan ? ` — ${p.jabatan}` : '', p.unit ? `, ${p.unit}` : '', ' ', badge(L.partRole[p.peran] || p.peran), ' ', existing(p.nama) ? badge('sudah ada') : badge('baru', 'info'))))) : null,
    r.agenda.map((a, i) => sect(`Agenda ${i + 1}. ${a.judul}`, [pre(a.pembahasan),
      a.usulan.map((u) => h('div', { class: 'proposal' }, h('div', null, 'Usulan oleh ', h('b', null, u.pengusul || '(tidak jelas)'), ' ', badge(L.outcome[u.hasil] || u.hasil, outcomeClass[u.hasil])), pre(u.isi), u.alasan ? h('div', { class: 'meta-line' }, 'Alasan: ' + u.alasan) : null,
        u.sikap.length ? h('div', { class: 'meta-line' }, 'Sikap: ', u.sikap.map((s) => `${s.nama} (${L.position[s.sikap] || s.sikap}${s.catatan ? ': ' + s.catatan : ''})`).join('; ')) : null)),
      a.keputusan.map((d) => h('div', { class: `decision ${d.jenis}` }, h('b', null, (L.decisionKind[d.jenis] || d.jenis) + ': '), d.isi,
        h('div', { class: 'meta-line' }, d.diputuskan_oleh ? `Diputuskan oleh ${d.diputuskan_oleh}` : '', d.disimpulkan_oleh ? ` · Kesimpulan oleh ${d.disimpulkan_oleh}` : ''), d.dasar ? h('div', { class: 'meta-line' }, 'Dasar: ' + d.dasar) : null))])),
    r.tindak_lanjut.length ? sect('Tindak lanjut', h('ul', null, r.tindak_lanjut.map((t) => h('li', null, t.tugas, h('span', { class: 'meta-line' }, ` — PIC: ${t.pic || '-'}${t.tenggat ? `, tenggat ${t.tenggat}` : ''}`))))) : null,
    sect('Notulensi lengkap', pre(r.notulensi)),
    h('div', { class: 'card' }, h('h4', null, 'Yang akan disimpan'), lFields, h('div', { style: 'margin-left:24px' }, lOver), lSpk, lPart, lAgenda, lAct));
  return new Promise((resolve) => {
    const saveBtn = h('button', { type: 'button', class: 'btn-primary' }, 'Simpan ke rapat');
    const shell = modalShell({ title: 'Tinjau draf notulen dari AI', body, wide: true, footer: [btn('Batal', () => { shell.close(); resolve(false); }), saveBtn] });
    saveBtn.addEventListener('click', async () => {
      saveBtn.disabled = true; saveBtn.textContent = 'Menyimpan…';
      try {
        await applyNotulen(D, r, { fields: cFields.checked, overwrite: cOver.checked, speakers: cSpk.checked, participants: cPart.checked, agenda: cAgenda.checked, actions: cAct.checked });
        shell.close(); toast('Draf notulen disimpan. Silakan periksa setiap tab sebelum disahkan.', 'ok'); ui.tabs.meeting = 'discussion'; resolve(true); rerender();
      } catch (e) { showError(e); saveBtn.disabled = false; saveBtn.textContent = 'Simpan ke rapat'; }
    });
  });
}

async function applyNotulen(D, r, o) {
  const id = D.m.id;
  const parts = [...D.parts];
  const ensure = async (name, extra = {}) => {
    if (!name || !name.trim()) return null;
    const found = matchParticipant(parts, name); if (found) return found;
    if (!o.participants && !extra.force) return null;
    const row = await run(sb.from('meeting_participants').insert({ meeting_id: id, name: name.trim(), position: extra.jabatan || null, organization: extra.unit || null,
      role_in_meeting: extra.peran || 'peserta', attendance: extra.kehadiran || 'hadir' }).select('*').single());
    parts.push(row); return row;
  };
  if (o.participants) for (const p of r.peserta) await ensure(p.nama, p);
  if (o.fields) {
    const upd = {};
    for (const [k, v] of [['summary', r.ringkasan], ['objective', r.tujuan], ['minutes', r.notulensi]]) if (v && (o.overwrite || !D.m[k])) upd[k] = v;
    if (Object.keys(upd).length) await run(sb.from('meetings').update(upd).eq('id', id));
  }
  if (o.speakers && r.pemetaan_pembicara.length) {
    for (const t of D.trans) {
      const map = { ...(t.speaker_map || {}) }; let changed = false;
      for (const s of r.pemetaan_pembicara) {
        if (!s.nama || map[s.label] || !t.content.includes(s.label)) continue;
        map[s.label] = matchParticipant(parts, s.nama)?.name || s.nama; changed = true;
      }
      if (changed) await run(sb.from('transcripts').update({ speaker_map: map }).eq('id', t.id));
    }
  }
  if (o.agenda) {
    let seq = Math.max(0, ...D.agenda.map((a) => a.seq || 0));
    for (const a of r.agenda) {
      const ag = await run(sb.from('agenda_items').insert({ meeting_id: id, seq: ++seq, title: a.judul || `Agenda ${seq}`, discussion: a.pembahasan || null }).select('id').single());
      const propIds = [];
      for (const u of a.usulan) {
        const by = await ensure(u.pengusul, { force: true });
        const pr = await run(sb.from('proposals').insert({ meeting_id: id, agenda_item_id: ag.id, proposed_by: by?.id || null, content: u.isi, rationale: u.alasan || null, outcome: u.hasil || 'dibahas' }).select('id').single());
        propIds.push(pr.id);
        const rows = [];
        for (const s of u.sikap) { const p = await ensure(s.nama, { force: true }); if (p && !rows.some((x) => x.participant_id === p.id)) rows.push({ meeting_id: id, proposal_id: pr.id, participant_id: p.id, position: s.sikap, note: s.catatan || null }); }
        if (rows.length) await run(sb.from('proposal_positions').insert(rows));
      }
      for (const d of a.keputusan) {
        const dby = await ensure(d.diputuskan_oleh, { force: true }); const cby = await ensure(d.disimpulkan_oleh, { force: true });
        await run(sb.from('decisions').insert({ meeting_id: id, agenda_item_id: ag.id, kind: d.jenis || 'keputusan', content: d.isi, basis: d.dasar || null, decided_by: dby?.id || null, concluded_by: cby?.id || null, proposal_id: propIds.length === 1 ? propIds[0] : null }));
      }
    }
  }
  if (o.actions && r.tindak_lanjut.length) {
    await run(sb.from('action_items').insert(r.tindak_lanjut.map((t) => ({ meeting_id: id, task: t.tugas, pic: t.pic || null, due_date: /^\d{4}-\d{2}-\d{2}$/.test(t.tenggat) ? t.tenggat : null, status: 'belum' }))));
  }
}

// =====================================================================
// Laporan ND
// =====================================================================
function outlineFromButir(butir) {
  const L2 = [];
  (butir || []).forEach((b, i) => {
    L2.push(`${i + 1}. ${b.teks || ''}`);
    (b.sub || []).forEach((s, j) => {
      L2.push(`   ${String.fromCharCode(97 + (j % 26))}. ${s.judul || s.teks || ''}`);
      if (s.judul && s.teks) L2.push(`      ${s.teks}`);
      (s.poin || []).forEach((p, k) => L2.push(`      ${k + 1}) ${p}`));
    });
  });
  return L2.join('\n');
}
function butirFromOutline(text) {
  const out = []; let cur = null; let sub = null; let last = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim(); if (!line) continue; let m;
    if ((m = line.match(/^\d+\.\s+(.*)$/))) { cur = { teks: m[1], sub: [] }; out.push(cur); sub = null; last = { o: cur, k: 'teks' }; }
    else if ((m = line.match(/^[a-z]\.\s+(.*)$/)) && cur) { sub = { judul: '', teks: m[1], poin: [], _cont: '' }; cur.sub.push(sub); last = { o: sub, k: '_cont' }; }
    else if ((m = line.match(/^\d+\)\s+(.*)$/)) && cur) {
      if (!sub) { sub = { judul: '', teks: '', poin: [], _cont: '' }; cur.sub.push(sub); }
      sub.poin.push(m[1]); last = { o: sub.poin, k: sub.poin.length - 1 };
    } else if (last) last.o[last.k] = last.o[last.k] ? `${last.o[last.k]} ${line}` : line;
    else { cur = { teks: line, sub: [] }; out.push(cur); last = { o: cur, k: 'teks' }; }
  }
  out.forEach((b) => b.sub.forEach((s) => {
    if (s._cont) { s.judul = s.teks; s.teks = s._cont; } else if (s.poin.length && s.teks) { s.judul = s.teks; s.teks = ''; }
    delete s._cont;
  }));
  return out;
}
const reportDefaults = () => ({ ttd_jabatan: state.settings.nd_ttd_jabatan || '', ttd_nama: state.settings.nd_ttd_nama || '' });
async function saveReport(meetingId, data) {
  const row = { ...data, meeting_id: meetingId };
  ['id', 'created_at', 'updated_at', 'created_by', 'catatan_ketidakpastian'].forEach((k) => delete row[k]);
  await run(sb.from('meeting_reports').upsert(row, { onConflict: 'meeting_id' }));
}

function tabReport(D, editable) {
  const r = D.report;
  const lamp = r ? lampiranTable(r.lampiran_tabel, D) : null;
  const go = (fn) => async () => { try { const done = await fn(); if (done !== false) { ui.tabs.meeting = 'report'; rerender(); } } catch (e) { showError(e); } };
  const fromData = go(async () => {
    if (r && !await confirmDialog('Susun ulang laporan dari data rapat? Isi laporan saat ini akan diganti.', { okLabel: 'Susun ulang' })) return false;
    await saveReport(D.m.id, { ...reportFromData(D, state.settings), ...reportDefaults(), ...(r ? { nd_nomor: r.nd_nomor, nd_tanggal: r.nd_tanggal, yth: r.yth || state.settings.nd_yth, dari: r.dari || state.settings.nd_dari } : {}) });
    toast('Laporan disusun dari data rapat', 'ok');
  });
  const withAi = go(async () => {
    const opt = await formModal({ title: 'Susun ND Laporan Rapat dengan AI',
      intro: 'AI menyusun nota dinas laporan dengan format: pelaksanaan, pimpinan & peserta, konteks, pokok-pokok pembahasan, kesimpulan, serta pertimbangan & usulan tindak lanjut. Notulen terstruktur yang sudah Anda periksa diprioritaskan sebagai sumber.', catatan: catatanAi(),
      fields: [{ name: 'provider', label: 'Mesin AI', type: 'select', options: PROVIDER_OPTS },
        { name: 'instructions', label: 'Petunjuk tambahan (opsional)', type: 'textarea', rows: 3, placeholder: 'mis. tekankan posisi unit kita; usulkan agar unit penyelenggara menyiapkan modul praktik' }],
      values: { provider: state.settings.ai_provider }, submitLabel: 'Mulai', onSubmit: cekPetunjuk });
    if (!opt) return false;
    const res = await callAi(D.m.id, 'laporan', opt.provider, opt.instructions);
    const data = { ...res.result, nd_nomor: r?.nd_nomor || '[@NomorND]', nd_tanggal: r?.nd_tanggal || '[@TanggalND]', ...reportDefaults(), lampiran_tabel: r?.lampiran_tabel || 'none', generated_by: `${res.provider}:${res.model}` };
    const ok = await new Promise((resolve) => {
      const shell = modalShell({ title: 'Tinjau draf ND Laporan dari AI', wide: true,
        body: h('div', null,
          h('div', { class: 'notice' }, 'Periksa substansi, nama, dan usulan tindak lanjut sebelum menyimpan. Semua bagian tetap dapat diubah.'),
          res.notes?.length ? h('div', { class: 'notice info' }, res.notes.map((n) => h('div', null, n))) : null,
          res.result.catatan_ketidakpastian?.length ? h('div', { class: 'notice bad' }, h('b', null, 'Perlu dicek:'), h('ul', { style: 'margin:4px 0 0;padding-left:18px' }, res.result.catatan_ketidakpastian.map((c) => h('li', null, c)))) : null,
          h('div', { class: 'nd-paper' }, reportPreview(data))),
        footer: [btn('Batal', () => { shell.close(); resolve(false); }), btn(r ? 'Ganti laporan saat ini' : 'Simpan laporan', () => { shell.close(); resolve(true); }, 'btn-primary')] });
    });
    if (!ok) return false;
    await saveReport(D.m.id, data);
    toast('Laporan ND disimpan', 'ok');
  });
  const edit = go(() => formModal({ title: 'Ubah ND Laporan Rapat', wide: true,
    fields: [
      { name: 'nd_nomor', label: 'Nomor', hint: 'Biarkan [@NomorND] agar diisi otomatis oleh Nadine' },
      { name: 'nd_tanggal', label: 'Tanggal', hint: 'Biarkan [@TanggalND] agar diisi otomatis oleh Nadine' },
      { name: 'yth', label: 'Yth.' }, { name: 'dari', label: 'Dari' },
      { name: 'sifat', label: 'Sifat' }, { name: 'lampiran', label: 'Lampiran' },
      { name: 'hal', label: 'Hal', full: true },
      { name: 'pembuka', label: 'Paragraf pembuka', type: 'textarea', rows: 3 },
      { name: 'isi', label: 'Isi laporan', type: 'textarea', rows: 22, hint: 'Format penomoran: "1." butir utama, "a." sub-butir (baris berikutnya tanpa nomor = uraian sub-butir), "1)" poin. Penomoran dirapikan otomatis saat dicetak.' },
      { name: 'penutup', label: 'Penutup', type: 'textarea', rows: 2 },
      { name: 'ttd_jabatan', label: 'Jabatan penandatangan' }, { name: 'ttd_nama', label: 'Nama penandatangan' },
      { name: 'lampiran_tabel', label: 'Tabel lampiran', type: 'select', options: [['none', 'Tanpa lampiran'], ['keputusan', 'Rekap keputusan'], ['tindak_lanjut', 'Daftar tindak lanjut'], ['peserta', 'Daftar peserta']] },
    ],
    values: { ...r, isi: outlineFromButir(r.butir) },
    onSubmit: async (v) => { const { isi, ...rest } = v; await saveReport(D.m.id, { ...r, ...rest, butir: butirFromOutline(isi || ''), generated_by: r.generated_by?.includes(':') ? `${r.generated_by} + manual` : 'manual' }); },
  }).then((x) => x || false));
  const dl = async () => {
    try {
      const blob = await reportDocx(r, { lampiran: lamp });
      const a = h('a', { href: URL.createObjectURL(blob), download: `ND Laporan - ${safeName(D.m.title)}.docx` });
      document.body.append(a); a.click(); a.remove();
    } catch (e) { showError(e); }
  };
  return h('div', null,
    h('div', { class: 'btn-row no-print', style: 'margin-bottom:10px' },
      editable ? btn(r ? 'Susun ulang dari data rapat' : 'Susun dari data rapat', fromData, r ? '' : 'btn-primary') : null,
      editable && aiEnabled() ? btn([icon('spark'), 'Susun dengan AI'], withAi, 'btn-gold') : null,
      r && editable ? btn('Ubah', edit) : null,
      r ? btn([icon('download'), 'Unduh .docx'], dl, 'btn-primary') : null),
    h('p', { class: 'muted small no-print' }, 'Nota Dinas laporan rapat mengikuti format baku. Unduh sebagai .docx lalu unggah ke Nadine; [@NomorND] dan [@TanggalND] terisi otomatis saat penomoran.',
      r?.generated_by ? ` Sumber draf: ${r.generated_by}.` : ''),
    r ? h('div', { class: 'nd-paper' }, reportPreview(r, { lampiran: lamp }))
      : h('div', { class: 'card' }, empty(editable ? 'Belum ada laporan. Klik "Susun dari data rapat" (tanpa AI) atau "Susun dengan AI".' : 'Belum ada laporan.')));
}

// =====================================================================
// Pengaturan (admin)
// =====================================================================
function settingsCard() {
  const s = state.settings || {};
  const inputs = {};
  const fields = [
    { name: 'ai_provider', label: 'Mesin AI bawaan', type: 'select', options: [['none', 'Nonaktif (tanpa AI)'], ...PROVIDER_OPTS], hint: 'Kunci API diatur di Supabase (lihat README). Editor tetap dapat memilih mesin lain per penyusunan. Bila nonaktif, server menolak semua permintaan AI.' },
    { name: 'org_name', label: 'Nama unit (kop cetakan notulen)', placeholder: 'mis. Subdirektorat …' },
    { name: 'nd_yth', label: 'ND laporan — Yth. (bawaan)', placeholder: 'mis. Direktur …' },
    { name: 'nd_dari', label: 'ND laporan — Dari (bawaan)', placeholder: 'mis. Kepala Subdirektorat …' },
    { name: 'nd_ttd_jabatan', label: 'Jabatan penandatangan (bawaan)', placeholder: 'mis. Kepala Subdirektorat …' },
    { name: 'nd_ttd_nama', label: 'Nama penandatangan (bawaan)' },
  ];
  const b = h('button', { type: 'submit', class: 'btn-primary' }, 'Simpan pengaturan');
  return h('form', { class: 'card', onsubmit: async (e) => {
    e.preventDefault(); b.disabled = true;
    try {
      const v = Object.fromEntries(fields.map((f) => [f.name, inputs[f.name].value.trim() || null]));
      v.ai_provider ||= 'none';
      await run(sb.from('app_settings').update(v).eq('id', 1));
      await loadSettings(); toast('Pengaturan disimpan', 'ok'); rerender();
    } catch (err) { showError(err); } finally { b.disabled = false; }
  } },
  h('h3', null, 'Pengaturan'),
  h('div', { class: 'form-grid' }, fields.map((f) => fieldEl(f, s[f.name], inputs))), b);
}
