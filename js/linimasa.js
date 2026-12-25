// Lini masa topik: menggabungkan rapat, naskah, peristiwa, dan dokumen menjadi satu urutan. Murni, tanpa DOM dan tanpa database.

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BULAN_PENUH = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const urai = (iso) => { const [t, b, h] = iso.split('-').map(Number); return { t, b, h }; };

/** "28–31 Agu 2026", "Agu–Sep 2026", atau "2023–2025", sesuai ketelitian yang diketahui. */
export function labelWaktu({ tanggal, sampai, ketelitian = 'hari' }) {
  const a = urai(tanggal), z = urai(sampai || tanggal);
  if (ketelitian === 'tahun') return a.t === z.t ? `${a.t}` : `${a.t}–${z.t}`;
  const samaTahun = a.t === z.t, samaBulan = samaTahun && a.b === z.b;
  if (ketelitian === 'bulan') return samaBulan ? `${BULAN[a.b - 1]} ${a.t}` : `${BULAN[a.b - 1]}${samaTahun ? '' : ` ${a.t}`}–${BULAN[z.b - 1]} ${z.t}`;
  const akhir = `${z.h} ${BULAN[z.b - 1]} ${z.t}`;
  if (samaBulan) return a.h === z.h ? akhir : `${a.h}–${akhir}`;
  return `${a.h} ${BULAN[a.b - 1]}${samaTahun ? '' : ` ${a.t}`} – ${akhir}`;
}

/** Bila hanya bulan atau tahunnya yang diketahui, simpan awal dan akhirnya supaya urutannya tetap benar. */
export function rapikanPeristiwa(v) {
  const kasar = v.ketelitian || 'hari';
  let { tanggal, sampai } = v;
  if (sampai && sampai < tanggal) throw new Error('Tanggal selesai lebih awal daripada tanggal mulai.');
  if (kasar !== 'hari') {
    const a = urai(tanggal), z = urai(sampai || tanggal);
    tanggal = kasar === 'tahun' ? `${a.t}-01-01` : `${tanggal.slice(0, 7)}-01`;
    sampai = kasar === 'tahun' ? `${z.t}-12-31` : `${(sampai || v.tanggal).slice(0, 7)}-${String(new Date(Date.UTC(z.t, z.b, 0)).getUTCDate()).padStart(2, '0')}`;
  } else if (sampai === tanggal) sampai = null;
  return { ...v, ketelitian: kasar, tanggal, sampai };
}

const URUTAN = { peristiwa: 0, naskah: 1, rapat: 2, dokumen: 3 };
/**
 * Undangan tidak menjadi baris sendiri karena sudah tampil di rapatnya. Dokumen hanya masuk bila dipilih.
 * undangan: Set id naskah yang menjadi undangan rapat. Hasil: { baris: [{ jenis, tanggal, kelompok, data }], tanpaTanggal }
 */
export function susunLiniMasa({ meetings = [], letters = [], events = [], documents = [], undangan = new Set() }) {
  const naskah = letters.filter((l) => l.lini_masa !== false && !undangan.has(l.id));
  const dokumen = documents.filter((d) => d.lini_masa);
  const semua = [
    ...meetings.map((data) => ({ jenis: 'rapat', tanggal: data.meeting_date, data })),
    ...naskah.map((data) => ({ jenis: 'naskah', tanggal: data.tanggal, data })),
    ...events.map((data) => ({ jenis: 'peristiwa', tanggal: data.tanggal, data })),
    ...dokumen.map((data) => ({ jenis: 'dokumen', tanggal: data.tanggal, data })),
  ];
  // Peristiwa yang hanya diketahui tahun atau bulannya mendahului kejadian bertanggal pasti pada hari yang sama
  const kasar = (x) => (x.jenis === 'peristiwa' ? { tahun: 0, bulan: 1 }[x.data.ketelitian] ?? 2 : 2);
  const baris = semua.filter((x) => x.tanggal)
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || kasar(a) - kasar(b) || URUTAN[a.jenis] - URUTAN[b.jenis]);
  for (const x of baris) { const { t, b } = urai(x.tanggal); x.kelompok = kasar(x) === 0 ? `${t}` : `${BULAN_PENUH[b - 1]} ${t}`; }
  return { baris, tanpaTanggal: semua.length - baris.length };
}

/** Dugaan jenis dokumen topik dari nama filenya; pengguna masih bisa menggantinya. */
export function tebakDokumen(nama) {
  const n = nama.toLowerCase().replace(/[_.-]+/g, ' ');
  if (/^(?:uu|pp|perpres|pmk|kmk|kepmen|permen|inmen|keputusan|peraturan|instruksi|perdirjen|kepdirjen)(?![a-z])/.test(n)) return 'aturan';
  if (/\b(?:konsep|draft?|rancangan)\b/.test(n)) return 'konsep';
  if (/\b(?:laporan|risalah|notula|notulen|kronologi)\b/.test(n)) return 'laporan';
  if (/\b(?:paparan|bahan|presentasi|materi)\b|\s(?:pptx?|ppsx)$/.test(n)) return 'bahan';
  if (/\bdata\b|\s(?:xlsx?|xlsm|csv)$/.test(n)) return 'data';
  return 'lainnya';
}
