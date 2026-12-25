// Pencarian di dalam satu halaman: mencocokkan kata, menandai yang cocok, dan memilih yang tanggalnya berdekatan. Murni, tanpa DOM dan tanpa database.

const rata = (s) => String(s ?? '').toLowerCase();
const kata = (q) => [...new Set(rata(q).split(/\s+/).filter(Boolean))];

/** Semua kata harus ada, urutannya bebas dan boleh sepotong: "rak okt" menemukan "29 Okt 2026 ... rak keliling". */
export function cocok(q, ...teks) {
  const isi = teks.flat(Infinity).filter(Boolean).map(rata).join('\n');
  return kata(q).every((k) => isi.includes(k));
}

/** Potongan teks untuk ditampilkan: [{ teks, kena }]. Digabung lagi selalu sama dengan teks asalnya. */
export function penggal(teks, q) {
  const k = kata(q).sort((a, b) => b.length - a.length).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!teks || !k.length) return teks ? [{ teks, kena: false }] : [];
  return teks.split(new RegExp(`(${k.join('|')})`, 'gi')).map((x, i) => ({ teks: x, kena: i % 2 === 1 })).filter((x) => x.teks);
}

const hari = (iso) => Date.parse(`${iso}T00:00:00Z`) / 86400000;
/** Paling banyak n baris yang tanggalnya berjarak tidak lebih dari batas hari, yang terdekat dulu. */
export function terdekat(baris, tanggal, n = 3, batas = 14) {
  if (!tanggal) return [];
  const jarak = (x) => Math.abs(hari(x.tanggal) - hari(tanggal));
  return baris.filter((x) => x.tanggal && jarak(x) <= batas).sort((a, b) => jarak(a) - jarak(b)).slice(0, n);
}
