// Status rapat: dijadwalkan, ditunda, dibatalkan, berlangsung, atau disahkan. Murni, tanpa DOM dan tanpa database.
// Yang dicatat pengguna ada di tabel meeting_schedules; tanpa catatan, statusnya mengikuti tanggal rapat.

/** Waktu setempat sebagai "2026-12-26T09:30", supaya bisa dibandingkan dengan tanggal dan jam rapat. */
export const waktuKini = (d = new Date()) => `${d.toLocaleDateString('sv-SE')}T${d.toLocaleTimeString('sv-SE').slice(0, 5)}`;

/**
 * catatan: baris meeting_schedules rapat itu, bila ada. Rapat hari ini yang belum diisi jamnya dianggap berlangsung,
 * supaya notulennya bisa langsung diisi. Rapat yang tanggalnya sudah lewat tidak lagi disebut dijadwalkan.
 */
export function statusRapat(rapat, catatan, kini = waktuKini()) {
  if (rapat.status === 'final') return 'disahkan';
  if (['ditunda', 'dibatalkan', 'berlangsung'].includes(catatan?.status)) return catatan.status;
  const [hari, jam] = kini.split('T');
  if (rapat.meeting_date > hari) return 'dijadwalkan';
  return rapat.meeting_date === hari && rapat.start_time && rapat.start_time.slice(0, 5) > jam ? 'dijadwalkan' : 'berlangsung';
}

/** Rapat hari ini dan sesudahnya, yang terdekat dulu. Yang ditunda, dibatalkan, atau sudah disahkan tidak dihitung. */
export const rapatMendatang = (rapat, catatan, kini = waktuKini()) => rapat
  .filter((m) => m.meeting_date >= kini.slice(0, 10) && ['dijadwalkan', 'berlangsung'].includes(statusRapat(m, catatan.get(m.id), kini)))
  .sort((a, b) => a.meeting_date.localeCompare(b.meeting_date) || (a.start_time || '').localeCompare(b.start_time || ''));
export const rapatBerikutnya = (...x) => rapatMendatang(...x)[0];

/**
 * Apakah posisi terkini topik perlu ditanyakan setelah rapat ini disahkan. Tidak, bila sudah ada posisi atau rapat lain yang
 * disahkan dengan tanggal lebih baru: hasil rapat lama bukan lagi posisi terkini. terakhir: posisi terbaru topik, bila ada.
 */
export const perluPosisi = (rapat, terakhir, saudara) => !(terakhir?.per_tanggal > rapat.meeting_date)
  && !saudara.some((m) => m.id !== rapat.id && m.status === 'final' && m.meeting_date > rapat.meeting_date);

/** Pesan bila isian status tidak masuk akal, atau null. Rapat hari ini perlu jam mulai, karena tanpa jam statusRapat menganggapnya sudah berlangsung. */
export function periksaStatus({ status, meeting_date, start_time }, kini = waktuKini()) {
  const [hari, jam] = kini.split('T');
  if (status === 'dijadwalkan' && !meeting_date) return 'Isi tanggal rapatnya.';
  if (status === 'dijadwalkan' && meeting_date === hari && !start_time) return 'Isi jam mulainya, karena rapatnya hari ini.';
  if (status === 'dijadwalkan' && (meeting_date < hari || (meeting_date === hari && start_time.slice(0, 5) <= jam))) return 'Waktu rapat yang dijadwalkan tidak boleh sudah lewat. Pilih "Sudah berlangsung" bila rapatnya sudah diadakan.';
  if (status === 'berlangsung' && meeting_date > hari) return 'Tanggal rapatnya belum tiba. Betulkan tanggalnya dulu bila rapatnya sudah diadakan.';
  return null;
}

/**
 * Status yang diberitahukan sebuah surat menurut halnya: "Pembatalan Rapat …" atau "Penundaan Undangan …".
 * Hanya dikenali di awal hal, karena "Undangan Rapat Pembahasan Pembatalan PEB" mengundang rapat, bukan membatalkannya.
 */
export function statusDariHal(hal) {
  const m = /^\s*(?:(?:pemberitahuan|penyampaian|informasi)\s+(?:(?:tentang|mengenai|atas)\s+)?)?(pembatalan|penundaan)\s+(?:(?:pelaksanaan|penyelenggaraan)\s+)?(?:rapat|undangan|jadwal|pertemuan|acara|kegiatan|agenda)\b/i.exec(hal || '');
  return m ? (m[1].toLowerCase() === 'pembatalan' ? 'dibatalkan' : 'ditunda') : null;
}

/** Nomor urut rapat: Map id ke nomornya. Yang dibatalkan bernilai null, supaya "Rapat ke-3" berarti rapat ketiga yang diadakan. rapat: sudah urut tanggal. */
export function nomorRapat(rapat, catatan) {
  let n = 0;
  return new Map(rapat.map((m) => [m.id, statusRapat(m, catatan.get(m.id)) === 'dibatalkan' ? null : ++n]));
}
