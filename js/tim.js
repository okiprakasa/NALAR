// Aturan kecil tentang tim topik. Murni, tanpa DOM dan tanpa database; hak akses yang sebenarnya dijaga RLS di supabase/schema.sql bagian 8D.

/** Nama tim dalam satu baris: "Ayu, Bima, Citra, dan 2 lainnya". */
export function singkatTim(nama, n = 3) {
  const isi = (nama || []).filter(Boolean);
  if (!isi.length) return 'belum ada anggota';
  if (isi.length > n) return `${isi.slice(0, n).join(', ')}, dan ${isi.length - n} lainnya`;
  return isi.length < 3 ? isi.join(' dan ') : `${isi.slice(0, -1).join(', ')}, dan ${isi.at(-1)}`;
}

/** Baris topic_members dari pilihan di formulir. Orang yang dipilih di dua tempat dicatat sekali, sebagai atasan. */
export function barisAnggota(topicId, rekan, atasan = []) {
  const sebagai = new Map([...(rekan || []).map((id) => [id, 'anggota']), ...(atasan || []).map((id) => [id, 'atasan'])]);
  return [...sebagai].map(([user_id, s]) => ({ topic_id: topicId, user_id, sebagai: s }));
}

/** Nilai isian PIC: "akun:<id>" untuk anggota tim, selain itu teks bebas. PIC yang sudah keluar dari tim menjadi teks bebas. */
export const nilaiPic = (a, tim) => (a?.pic_user && tim.includes(a.pic_user) ? `akun:${a.pic_user}` : a?.pic || '');
/** Kebalikannya: kolom pic dan pic_user. nama: fungsi dari id ke nama orangnya. */
export function pecahPic(nilai, nama) {
  const id = /^akun:(\S+)$/.exec(nilai || '')?.[1];
  return id ? { pic: nama(id), pic_user: id } : { pic: nilai || null, pic_user: null };
}

/** Topik yang anggotanya hanya orang ini, jadi perlu pengganti sebelum ia dikeluarkan. anggota: baris topic_members. */
export function hanyaDia(anggota, userId) {
  const jumlah = new Map();
  for (const a of anggota) jumlah.set(a.topic_id, (jumlah.get(a.topic_id) || 0) + 1);
  return anggota.filter((a) => a.user_id === userId && jumlah.get(a.topic_id) === 1).map((a) => a.topic_id);
}

/** Unit beserta kedalamannya, induk dulu lalu bawahannya. Unit yang jenjangnya melingkar tetap ditampilkan. */
export function susunUnit(unit) {
  const hasil = []; const sudah = new Set();
  const turun = (u, dalam) => {
    if (sudah.has(u.kode)) return;
    sudah.add(u.kode); hasil.push({ ...u, dalam });
    unit.filter((x) => x.induk === u.kode).forEach((x) => turun(x, dalam + 1));
  };
  const ada = new Set(unit.map((u) => u.kode));
  unit.filter((u) => !ada.has(u.induk)).forEach((u) => turun(u, 0));
  unit.forEach((u) => turun(u, 0));
  return hasil;
}

/** Surat yang juga dicatat topik lain, dikelompokkan per topik. daftar: [{ nomor, topik: [{ topic_id, title, … }] }]. */
export function kelompokCabang(daftar) {
  const hasil = new Map();
  for (const { nomor, topik } of daftar) for (const t of topik) {
    if (!hasil.has(t.topic_id)) hasil.set(t.topic_id, { topik: t, nomor: [] });
    const g = hasil.get(t.topic_id); if (!g.nomor.includes(nomor)) g.nomor.push(nomor);
  }
  return [...hasil.values()].sort((a, b) => b.nomor.length - a.nomor.length || a.topik.title.localeCompare(b.topik.title, 'id'));
}
