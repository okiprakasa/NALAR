// =====================================================================
// Pembaca kartu naskah dan isi surat Nadine. Murni: tanpa DOM, tanpa jaringan.
// Semua diproses di browser pengguna. Naskah bertanda rahasia atau terbatas dibuang sebelum ditampilkan.
// Uji: node --test tests/naskah.test.mjs
// =====================================================================

const tanggalSah = (t) => { const d = new Date(`${t}T00:00:00Z`); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === t; };
const BULAN = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];
const POLA_TANGGAL = String.raw`(\d{1,2})[-/]\s?(\d{1,2})[-/]\s?(\d{4})(?:,?\s+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?)?`;
const susun = (h, b, t) => { const s = `${t}-${String(b).padStart(2, '0')}-${h.padStart(2, '0')}`; return tanggalSah(s) ? s : null; };

/** Tanggal pertama di teks: 14-10-2026, 14/10/2026, 14 Oktober 2026, atau 14 Okt bila tahunnya diketahui. */
export function cariTanggal(teks, tahun) {
  const angka = new RegExp(String.raw`(?<!\d)${POLA_TANGGAL}(?!\d)`).exec(teks);
  if (angka) return susun(angka[1], Number(angka[2]), angka[3]);
  const kata = /(?<![\d/-])(\d{1,2})\s+(jan|feb|mar|apr|mei|jun|jul|agu|agt|sep|okt|nov|des)[a-z]*\.?(?:\s+(\d{4}))?(?![a-z])/i.exec(teks);
  const b = kata ? BULAN.indexOf(kata[2].toLowerCase().replace('agt', 'agu')) + 1 : 0, t = kata?.[3] ?? tahun;
  return kata && b && t ? susun(kata[1], b, t) : null;
}

export const barisTeks = (teks) => teks.split(/[\n\r\t]+/).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
/** "23 Des" di daftar Nadine tidak bertahun. Tahunnya dianggap yang terakhir sudah lewat. */
export const tanggalDekat = (teks, hariIni) => {
  const tahun = hariIni?.slice(0, 4), t = cariTanggal(teks, tahun);
  return t && hariIni && t > hariIni ? cariTanggal(teks, String(Number(tahun) - 1)) : t;
};
/** Urutannya menentukan: undangan rapat pembahasan hasil tetap undangan, dan tanggapan atas permintaan tetap tanggapan. */
const POLA = [
  ['jadwal', /(?:perubahan|penyesuaian|ralat|penundaan|pembatalan|penjadwalan ulang)\s+(?:atas\s+)?(?:jadwal|waktu|tempat|tanggal|hari|undangan|rapat|sosialisasi|pelaksanaan|kegiatan)|penjadwalan ulang|reschedule/i],
  ['undangan', /undangan|panggilan rapat/i],
  ['tanggapan', /tanggapan|jawaban|balasan/i],
  ['permintaan', /permintaan|permohonan|mohon\b|usulan nama|penugasan/i],
  ['hasil', /hasil|notulen?|notula|risalah|kesimpulan|laporan|berita acara/i],
  ['aturan', /peraturan|keputusan|rancangan|surat edaran|petunjuk (?:teknis|pelaksanaan)|pedoman/i],
];
/** Kata pembuka hal naskah lebih menentukan daripada kata di tengahnya. */
export function jenisNaskah(hal) {
  const awal = hal.replace(/^\W*(?:(?:penyampaian|pengiriman|penerusan|tindak lanjut|re)\b\s*:?\s*)+/i, '');
  if (POLA[0][1].test(hal)) return 'jadwal';
  return (POLA.find(([, p]) => { const m = p.exec(awal); return m?.index === 0; }) ?? POLA.find(([, p]) => p.test(hal)))?.[0] ?? 'lain';
}

const TINGKAT = 'sangat segera|segera|biasa|penting';
const KEPALA = new RegExp(String.raw`^(?:(-|(?=.*\d)(?=.*/)\S.{2,99}?)\s+)?(${TINGKAT})$`, 'i');
/** Label rahasia atau terbatas yang tertulis. Gembok yang hanya berupa ikon dikenali periksaGembok. */
const TERTUTUP = /^(?:(?:sangat\s+)?rahasia|terbatas|konfidensial|lock(?:_\w+)?|enhanced_encryption)$/i;
const TERTUTUP_DI_KEPALA = /(?:^|\s)(?:(?:sangat\s+)?rahasia|terbatas|konfidensial)$/i;
const BUKAN_ISI = /^(?:content_copy|none|article|selengkapnya|\d{1,3}|check_box\w*|star\w*|more_vert)$/i;
const NOMOR_KARTU = /^(?=.*\d)(?=.*\/)[A-Z0-9][A-Z0-9 ./()_-]{3,99}$/i;
/** Nadine menaruh "[Tembusan]" di depan hal bila naskahnya diterima sebagai tembusan. Itu bukan bagian dari halnya. */
const TEMBUSAN = /^\[tembusan\]\s*/i;
/** Label status di Legend Nadine. Bila muncul tepat di atas tanggal, letaknya di kepala kartu dan bukan bagian dari hal atau tag. */
const STATUS_KARTU = /^(?:diteruskan|ditolak|konsep|disposisi diterima)$/i;
const POTONG = /\s*(?:\.{3}|…)\s*(?:selengkapnya)?$/i;

/** "23 Des" tidak bertahun. Bila nomornya bertahun lebih lama, tahun nomornya yang dipakai, kecuali di awal tahun karena bisa berarti tahun berikutnya. */
function tanggalKartu(teks, nomor, hariIni) {
  const dekat = tanggalDekat(teks, hariIni), tahun = /\/(20\d{2})(?!\d)/.exec(nomor ?? '')?.[1];
  if (!dekat || !tahun || /\d{4}/.test(teks) || tahun >= dekat.slice(0, 4)) return dekat;
  return Number(dekat.slice(5, 7)) <= 2 ? null : cariTanggal(teks, tahun);
}

const ID_KARTU = /\bID(?:\s+Nadine)?(?:\s|&nbsp;)*:(?:\s|&nbsp;)*(\d{5,12})(?!\d)/gi;
/** Elemen bergaya yang tidak berisi tulisan, juga bila bersarang: bisa jadi bekas ikon yang tidak dikenal. Panah pada konsep tidak dihitung. */
function adaTandaKosong(html) {
  let sisa = html.replace(/&nbsp;|<br\b[^>]*>/gi, ''), ada = false, lama;
  do {
    lama = sisa;
    sisa = sisa.replace(/<([a-z][\w-]*)\b([^>]*)>\s*<\/\1>/gi, (_, _tag, atribut) => { ada ||= /\bclass="(?!\s*(?:ng-star-inserted\s*)?")/i.test(atribut); return ''; });
  } while (sisa !== lama);
  return ada;
}
/**
 * Gembok (rahasia atau terbatas) di kartu Nadine hanya ikon, jadi tidak pernah ada di salinan teksnya.
 * Di salinan berformat ikonnya juga hilang, dan yang tersisa bulatan merah kosong di antara nomor dan tanggal.
 * "terperiksa" berisi ID yang susunan kartunya dikenali. Selain itu gemboknya tidak bisa dipastikan.
 */
export function periksaGembok(html) {
  const tertutup = new Set(), terperiksa = new Set(), isi = (html || '').replace(/<!--[\s\S]*?-->/g, '');
  let lewat = 0;
  for (const m of isi.matchAll(ID_KARTU)) {
    const potongan = isi.slice(lewat, m.index), mulai = potongan.toLowerCase().lastIndexOf('<app-naskah-item');
    lewat = m.index + m[0].length;
    const kartu = potongan.slice(Math.max(0, mulai)), nomor = kartu.search(/class="[^"]*\bfont-semibold\b/i);
    const tanggal = nomor < 0 ? -1 : kartu.slice(nomor).search(/>\s*\d{1,2}\s+[a-z]{3,9}\.?(?:\s+\d{4})?\s*</i);
    const kepala = tanggal < 0 ? '' : kartu.slice(nomor, nomor + tanggal + 1);
    if (/lock-closed|fi-lock/i.test(kartu) || /\bbg-red-200\b/.test(kepala)) tertutup.add(m[1]);
    else if (kepala && !adaTandaKosong(kepala)) terperiksa.add(m[1]);
  }
  for (const id of tertutup) terperiksa.delete(id);
  return { tertutup, terperiksa };
}

/** Kartu di daftar Nadine beserta tagnya. Tag tertulis setelah ID, jadi letaknya di awal potongan berikutnya. */
export function bacaKartu(teks, hariIni, asal = 'masuk', bergembok = new Set()) {
  const id = [...teks.matchAll(/\bID(?:\s+Nadine)?\s*:\s*(\d{5,12})(?!\d)/gi)], kartu = [];
  let lewat = 0, tertutup = 0, tagTersisa = 0;
  // Pada kartu yang dibuang, tagnya ikut dibuang.
  let kini = null;
  for (const [i, m] of [...id, null].entries()) {
    const baris = barisTeks(teks.slice(lewat, m?.index).replace(/content_copy/g, '\n')).filter((b) => !BUKAN_ISI.test(b))
      .filter((b, j, semua) => !(STATUS_KARTU.test(b) && (semua[j + 1]?.length ?? 99) <= 24 && cariTanggal(semua[j + 1], '2024')));
    lewat = m ? m.index + m[0].length : teks.length;
    // Tag bisa saja bernama "Penting" atau "Segera", jadi kepala kartu dikenali dari tanggal di bawahnya.
    const bertanggal = (k) => { const b = baris[k + 1]; return Boolean(b && b.length <= 24 && cariTanggal(b, '2024')); };
    const tingkat = baris.flatMap((b, k) => (KEPALA.test(b) || TERTUTUP_DI_KEPALA.test(b) || TERTUTUP.test(b) ? [k] : []));
    const k = m ? (tingkat.findLast(bertanggal) ?? tingkat.at(-1) ?? baris.findLastIndex((b, j) => NOMOR_KARTU.test(b) && bertanggal(j))) : baris.length;
    const kepala = KEPALA.exec(baris[k] ?? ''), sendiri = Boolean(kepala && !kepala[1]) || TERTUTUP.test(baris[k] ?? '');
    const adaNomor = m !== null && sendiri && k > 0 && (NOMOR_KARTU.test(baris[k - 1]) || baris[k - 1] === '-');
    const awal = Math.max(0, k - (adaNomor ? 1 : 0));

    const letakTag = i ? baris.slice(0, awal).findIndex((b) => /^tagnd\b/i.test(b)) : -1;
    if (letakTag >= 0) {
      const sisa = [baris[letakTag].replace(/^tagnd\s*:?\s*/i, ''), ...baris.slice(letakTag + 1, awal)].filter(Boolean);
      const lebih = sisa.findIndex((b) => /^\+\s*\d+\s*lainnya$/i.test(b)), tag = (lebih < 0 ? sisa : sisa.slice(0, lebih)).filter((b) => b.length <= 60).slice(0, 12);
      if (kini) { kini.tag = [...new Set(tag)]; if (lebih >= 0) tagTersisa++; }
    }
    kini = null;
    if (!m || k < 0) continue;
    // Tanda rahasia dicari di seluruh kartunya sendiri, bukan hanya di baris urgensinya.
    if (bergembok.has(m[1]) || baris.slice(awal).some((b, j) => TERTUTUP.test(b) || (j <= k - awal && TERTUTUP_DI_KEPALA.test(b)))) { tertutup++; continue; }
    const calon = adaNomor ? baris[k - 1] : (kepala?.[1] ?? (kepala ? '' : baris[k])), nomor = calon && calon !== '-' ? calon.toUpperCase() : null;
    const isi = baris.slice(k + 1), tgl = bertanggal(k) ? isi.shift() : '';
    if (isi.length > 1) isi.pop(); // baris terakhir sebelum ID selalu nama unit pengirimnya
    const hal = isi.join(' ').replace(TEMBUSAN, '').replace(POTONG, '').trim().slice(0, 600);
    if (!hal) continue;
    kini = { nomor, hal, jenis: jenisNaskah(hal), asal, urgensi: kepala?.[2] ?? null, tanggal: tgl ? tanggalKartu(tgl, nomor, hariIni) : null, id_nadine: m[1], tag: [] };
    kartu.push(kini);
  }
  return { kartu: gabungKartu(kartu), tertutup, tagTersisa };
}

const LABEL_META = /^(urgensi|tanggal|perihal|jenis|sifat|pengirim|tipe ttd|penanda tanganan|lampiran|kode peraturan|klasifikasi|email pengirim|tujuan unit kemenkeu|metadata digital signature|lembar persetujuan|detail nd balasan)\s*(?::\s*(.*))?$/i;
/**
 * Panel Metadata di dalam naskah Nadine. Halnya utuh, tanggalnya pasti tanggal surat, dan sifatnya tertulis sebagai teks.
 * Hasil: null bila bukan panel Metadata, { tertutup: true } bila rahasia atau terbatas, selain itu { tertutup: false, pasti, naskah }.
 * "pasti" hanya bila sifatnya terbaca dan dikenal. Daftar kartu yang ikut tersalin hanya dipakai untuk mengambil ID-nya.
 */
export function bacaMetadata(teks, hariIni, asal = 'masuk', bergembok = new Set()) {
  const baris = barisTeks(teks);
  const mulai = baris.findLastIndex((b, i) => /^urgensi\s*(?::|$)/i.test(b) && baris.slice(i + 1, i + 7).some((x) => /^perihal\s*(?::|$)/i.test(x)));
  if (mulai < 0) return null;
  const isi = [];
  for (const b of baris.slice(mulai)) { const m = LABEL_META.exec(b); if (m) isi.push([m[1].toLowerCase(), m[2] ? [m[2]] : []]); else isi.at(-1)[1].push(b); }
  const nilai = (label) => isi.filter(([n]) => n === label).map(([, v]) => v.join(' ').trim());
  const sifat = nilai('sifat'), hal = (nilai('perihal')[0] ?? '').replace(TEMBUSAN, '').trim().slice(0, 600);
  if ([...sifat, ...nilai('urgensi')].some((s) => /rahasia|terbatas|konfidensial/i.test(s))) return { tertutup: true };
  if (!hal) return null;
  const terbuka = new RegExp(`^(?:${TINGKAT})$`, 'i'), urgensi = nilai('urgensi')[0] ?? '', atas = baris[mulai - 1] ?? '';
  const nomor = NOMOR_KARTU.test(atas) ? atas.toUpperCase() : null;
  // Naskah bernomor hanya dicocokkan menurut nomornya. Yang belum bernomor menurut awal halnya, dan bila lebih dari satu yang cocok berarti ragu.
  const calon = bacaKartu(teks, hariIni, asal).kartu.filter((k) => (nomor ? k.nomor && kunciNaskah(k.nomor) === kunciNaskah(nomor) : !k.nomor && k.hal.length >= 20 && hal.toLowerCase().startsWith(k.hal.toLowerCase())));
  if (calon.some((k) => bergembok.has(k.id_nadine))) return { tertutup: true };
  const kartu = calon.length === 1 ? calon[0] : null;
  return { tertutup: false, pasti: sifat.length === 1 && terbuka.test(sifat[0]),
    naskah: { nomor, hal, jenis: jenisNaskah(hal), asal, urgensi: terbuka.test(urgensi) ? urgensi : null, tanggal: cariTanggal(nilai('tanggal')[0] ?? ''), id_nadine: kartu?.id_nadine ?? null, tag: [] } };
}

/**
 * Yang perlu diubah pada naskah tercatat setelah sumber yang lebih lengkap dibaca. Tanggal disposisi selalu kalah dari tanggal surat.
 * Hal hanya dilengkapi bila awalnya sama. pasti: sumbernya panel Metadata, jadi tanggalnya dipakai walau sudah ada tanggal lain.
 */
export function lengkapiNaskah(lama, { hal, tanggal }, pasti = false) {
  const ubah = {};
  if (tanggal && (pasti || !lama.tanggal || lama.tanggal_disposisi)) {
    if (tanggal !== lama.tanggal) ubah.tanggal = tanggal;
    if (lama.tanggal_disposisi) ubah.tanggal_disposisi = false;
  }
  if (hal && hal.length > lama.hal.length && hal.length <= 600 && hal.toLowerCase().startsWith(lama.hal.toLowerCase())) {
    ubah.hal = hal;
    if (lama.jenis === 'lain' && jenisNaskah(hal) !== 'lain') ubah.jenis = jenisNaskah(hal);
  }
  return ubah;
}

/** Nomor yang sama selalu satu naskah, walau sampai lewat dua disposisi dan ID-nya berbeda. */
export const kunciNaskah = (nomor, id) => (nomor ? nomor.toUpperCase().replace(/\s+/g, '') : `ID:${id ?? ''}`);
function gabungKartu(kartu) {
  const ada = new Map();
  for (const k of kartu) {
    const kunci = kunciNaskah(k.nomor, k.id_nadine), lama = ada.get(kunci);
    if (lama) lama.tag = [...new Set([...lama.tag, ...k.tag])];
    else ada.set(kunci, k);
  }
  return [...ada.values()];
}

/** TOPIK_A, "Topik A", dan topik-a dianggap satu nama. */
export const rapiTag = (s) => s.toLowerCase().replace(/[\s_-]+/g, '');
/** Kartu per tag, yang terbanyak di atas. Satu naskah boleh ada di beberapa tag. */
export function kelompokTag(kartu) {
  const ada = new Map();
  for (const k of kartu) for (const t of new Map(k.tag.map((x) => [rapiTag(x), x])).entries()) {
    const g = ada.get(t[0]) ?? { nama: t[1], kartu: [] };
    g.kartu.push(k); ada.set(t[0], g);
  }
  return [...ada.values()].sort((a, b) => b.kartu.length - a.kartu.length || a.nama.localeCompare(b.nama));
}

const UMUM = new Set(['undangan', 'rapat', 'perubahan', 'jadwal', 'waktu', 'tempat', 'penundaan', 'pembatalan', 'ralat', 'penjadwalan', 'ulang', 'penyesuaian', 'pembahasan', 'pelaksanaan', 'kegiatan', 'terkait', 'tentang', 'mengenai', 'dalam', 'rangka', 'atas', 'dan', 'yang', 'untuk', 'dengan', 'hari', 'tanggal']);
const kata = (s) => new Set(s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').split(' ').filter((k) => k.length > 2 && !UMUM.has(k)));
const REVISI = /\((?:REVS?|REVISI)\.?\s*\d*\)$/;

/**
 * Naskah yang sudah diganti naskah lain di topik yang sama. "pasti" bila nomornya disebut atau nomornya direvisi,
 * selain itu hanya dugaan dari judul yang mirip dan tanggal yang lebih baru.
 */
export function yangDiganti(naskah) {
  const hasil = new Map();
  for (const n of naskah) {
    if (REVISI.test(n.kunci)) { const dasar = naskah.find((x) => x.kunci === n.kunci.replace(REVISI, '')); if (dasar) hasil.set(dasar.id, { oleh: n.id, pasti: true }); }
    if (n.jenis !== 'jadwal') continue;
    const undangan = naskah.filter((x) => x.id !== n.id && x.jenis === 'undangan'), disebut = undangan.filter((x) => n.rujukan.some((r) => kunciNaskah(r, null) === x.kunci));
    if (disebut.length) { for (const x of disebut) hasil.set(x.id, { oleh: n.id, pasti: true }); continue; }
    const pokok = kata(n.hal);
    const mirip = undangan.filter((x) => x.tanggal && n.tanggal && x.tanggal <= n.tanggal).map((x) => { const k = [...kata(x.hal)]; return { x, nilai: k.length > 1 ? k.filter((y) => pokok.has(y)).length / k.length : 0 }; })
      .filter((y) => y.nilai >= 0.7).sort((a, b) => b.nilai - a.nilai || (b.x.tanggal ?? '').localeCompare(a.x.tanggal ?? ''));
    // Dua undangan yang sama miripnya berarti ragu, kecuali salah satunya lebih baru.
    if (mirip[0] && !hasil.has(mirip[0].x.id) && !(mirip[1]?.nilai === mirip[0].nilai && mirip[1].x.tanggal === mirip[0].x.tanggal)) hasil.set(mirip[0].x.id, { oleh: n.id, pasti: false });
  }
  return hasil;
}

/** Nomor undangan di info rapat ("UND-1/X/2026 tanggal 1 Desember 2026; UND-2/X/2026") dalam bentuk kunci naskah. */
export const kunciUndangan = (ref) => (ref || '').split(/\s+(?:tanggal|tgl\.?|hal|dan)\s+|[;,\n]/i)
  .map((x) => kunciNaskah(x.trim().replace(/^(?:(?:surat|undangan|nota dinas|nomor|no\.?)\b[\s.:]*)+/i, ''), null)).filter((k) => k.includes('/'));

const RUAS = String.raw`(?:\s?\/\s?[A-Z0-9.-]{1,20})`;
/** Tiga bentuk: S-7/CTH/2026; kode klasifikasi seperti CTH.07/23/D.II/11/2026 atau B/12/CTH.5/2026; dan 31/XII-CTH/2026. Dua yang terakhir harus berakhir dengan tahun. */
const NOMOR_SURAT = new RegExp([
  String.raw`(?<![A-Z0-9/-])[A-Z]{1,6}(?:-[A-Z]{1,6})?-\d{1,8}(?:\/[A-Z0-9.-]{1,20}){1,6}(?![A-Z0-9/])`,
  String.raw`(?<![A-Z0-9/.-])[A-Z]{1,6}(?:\.\d{1,3}){0,3}\s?\/\s?\d{1,6}${RUAS}{1,5}?\s?\/\s?20\d{2}(?![A-Z0-9/])`,
  String.raw`(?<![A-Z0-9/.-])\d{1,6}\/(?!PMK|KMK)(?=[A-Z0-9.-]*[A-Z])[A-Z0-9.-]{2,20}(?:\/[A-Z0-9.-]{1,20}){0,4}?\/20\d{2}(?![A-Z0-9/])`,
].join('|'), 'gi');
const rapiRujukan = (s) => s.toUpperCase().replace(/\s+/g, '').replace(/[.-]+$/, '');
const SIFAT_TERTUTUP = /^[ \t]*(?:sifat|klasifikasi keamanan|tingkat keamanan)[ \t]*:?[ \t]*(?:[^\n]{0,30}\b)?(?:rahasia|terbatas|konfidensial)\b|^[ \t]*(?:(?:sangat[ \t]+)?segera[ \t]+dan[ \t]+)?(?:sangat[ \t]+)?(?:rahasia|terbatas)[ \t]*$/im;
const LABEL_SIFAT = '(?:sifat|klasifikasi keamanan|tingkat keamanan)(?: (?:surat|naskah|dokumen|dinas)){0,2}';
const BARIS_SIFAT = new RegExp(String.raw`^${LABEL_SIFAT}\s*(:?)\s*(?:.{0,30}\b)?(rahasia|terbatas|konfidensial)\b(.*)$`, 'i');
const HANYA_LABEL = new RegExp(String.raw`^${LABEL_SIFAT}\s*:?$`, 'i');
const CAP = /^(segera\s+dan\s+|sangat\s+segera\s+dan\s+)?(?:sangat\s+)?(rahasia|terbatas)$/i;
/** Hiasan di sekitar cap, misalnya "- RAHASIA -" atau "[TERBATAS]". Cap yang tidak berhuruf besar semua hanya boleh berkurung. */
const HIASAN = /^[\s\-–—=*#|"'()[\]]+|[\s\-–—=*#|"'()[\].]+$/g;
const berhurufBesar = (s) => /^\p{Lu}/u.test(s);
/**
 * Tanda rahasia atau terbatas di seluruh teks, karena surat biasa bisa melampirkan risalah yang bertanda.
 * Hasil: 'tertutup', 'ragu' (bisa jadi hanya isi tabel atau judul yang terpotong), atau null.
 * Baris berawalan huruf kecil adalah sambungan kalimat ("... yang bersifat / terbatas"), bukan cap.
 */
function tandaDiIsi(teks) {
  const baris = teks.split(/\r\n|[\n\r\f\u2028\u2029]/).map((b) => b.replace(/\s+/g, ' ').trim());
  let ragu = false; let isiTerakhir = '';
  for (const [i, b] of baris.entries()) {
    const sebelum = isiTerakhir;
    if (b && b !== ':') isiTerakhir = b;
    const s = BARIS_SIFAT.exec(b);
    if (s && berhurufBesar(b)) {
      const tegas = berhurufBesar(s[2]), diUjung = !s[3].trim();
      if (s[1] ? tegas || diUjung || !/terbatas/i.test(s[2]) : tegas && diUjung) return 'tertutup';
      if (s[1]) ragu = true; // "Sifat: kelarutan terbatas dalam air" bukan sifat surat
    }
    if (b.length > 80) continue;
    const polos = b.replace(HIASAN, ''), m = CAP.exec(polos);
    if (!m || !berhurufBesar(polos)) continue;
    const kapital = polos === polos.toUpperCase();
    if (polos !== b && !kapital && !/^[([].*[)\]]$/.test(b)) continue;
    if (m[2].toLowerCase() === 'rahasia' || m[1] || HANYA_LABEL.test(sebelum)) return 'tertutup';
    // "PERSEROAN / TERBATAS" dan "Risalah Rapat / Terbatas" bisa berupa satu judul yang terpotong lebar halaman
    if (kapital && !/\b(?:perseroan|rapat)$/i.test(baris[i - 1] ?? '')) return 'tertutup';
    ragu = true;
  }
  return ragu ? 'ragu' : null;
}
/** Naskah yang di kepala atau di lampirannya tertulis rahasia atau terbatas. */
export const naskahTertutup = (teks) => SIFAT_TERTUTUP.test(teks.slice(0, 4000)) || tandaDiIsi(teks) === 'tertutup';
/** Ada baris "Terbatas" yang belum tentu cap. Pengguna yang memastikannya. */
export const naskahMeragukan = (teks) => !naskahTertutup(teks) && tandaDiIsi(teks) === 'ragu';

const UNIT = /^(?:direktorat|dit\.|subdirektorat|subdit|seksi|bagian|biro|sekretariat|kementerian|kemen\w+|badan|balai|kantor|kanwil|pusat|tim|inspektorat|lembaga|dinas|pt\b|asosiasi|perwakilan|bpdp|blbc|pelaksana|kepala|para\b|seluruh|masing-masing|[A-Z]{2,}\b)/i;
const TUGAS = /^(.{2,140}?)\s+(?:akan|agar(?:\s+dapat)?|diminta(?:\s+(?:untuk|agar))?|perlu|wajib|harus|dimohon(?:\s+(?:untuk|agar))?|berkewajiban)\s+((?:segera\s+)?(?:me|ber|di)\p{L}{3,}.{5,})$/iu;
const MINTA = /\b(?:mohon|diminta|dimohon)\b(?:\s+(?:bantuan|kesediaan|kiranya|perkenan)\s+\S+)?(?:\s+(?:agar|untuk|kiranya|dapat|saudara|bapak\/ibu))*\s+((?:me|ber|di)\p{L}{3,}.{8,})$/iu;
const TENGGAT = /(?:paling\s+(?:lambat|lama)|selambat[\s-]*lambatnya|batas\s+(?:waktu|akhir)|sebelum|tenggat|sampai\s+dengan)\b(.{0,80})/i;
/** Baris yang terpotong lebar halaman disambung lagi, lalu dipisah per butir dan per kalimat. */
function kalimat(teks) {
  const butir = [];
  for (const b of teks.split('\n')) {
    const t = b.replace(/\s+/g, ' ').trim();
    if (!t) { butir.push(''); continue; }
    const baru = /^(?:\(?(?:\d{1,2}|[a-z])[.)]|[-•●▪–])\s+(.*)$/i.exec(t);
    if (baru || !butir.length || !butir.at(-1)) butir.push(baru?.[1] ?? t); else butir[butir.length - 1] += ` ${t}`;
  }
  return butir.filter(Boolean).flatMap((b) => b.split(/(?<=[^\d.\s]{3}[.;])\s+(?=\p{Lu})/u)).map((s) => s.replace(/[;,.]\s*(?:dan|serta)?\s*$/i, '').trim()).filter((s) => s.length >= 15);
}

/** Nomor surat yang dirujuk dan usulan tindak lanjut dari isi surat. Semuanya usulan yang diperiksa dulu, dan yang meragukan tidak diusulkan. */
export function bacaIsiNaskah(teks) {
  if (naskahTertutup(teks)) return { tertutup: true, nomor: null, rujukan: [], tindak: [] };
  const nomor = /^[ \t]*nomor[ \t]*:?[ \t]*(\S*\d\S*\/\S+)/im.exec(teks.slice(0, 4000).replace(/ ?\/ ?/g, '/'))?.[1]?.toUpperCase() ?? null;
  const rujukan = [...new Set([...teks.matchAll(NOMOR_SURAT)].map((m) => rapiRujukan(m[0])))].filter((n) => n !== nomor).slice(0, 30);
  const tindak = new Map();
  for (const k of kalimat(teks)) {
    const batas = TENGGAT.exec(k)?.[1], tenggat = batas ? cariTanggal(batas) : null, m = TUGAS.exec(k);
    const awal = m?.[1]?.replace(/^(?:bahwa|selanjutnya|untuk itu|oleh karena itu|sehubungan dengan hal tersebut),?\s+/i, '').trim() ?? '', pelaku = UNIT.test(awal) && awal.length <= 90 && !/[,;:]\s/.test(awal) ? awal : null;
    const isi = pelaku ? m[2] : MINTA.exec(k)?.[1] ?? (tenggat ? k : null);
    if (!isi || isi.length > 600) continue;
    const rapi = isi[0].toUpperCase() + isi.slice(1);
    if (!tindak.has(rapi)) tindak.set(rapi, { isi: rapi, pelaku, tenggat });
  }
  return { tertutup: false, nomor, rujukan, tindak: [...tindak.values()].slice(0, 20) };
}

/** Sisa hari kalender sampai tenggat, dalam kata. Warnanya hanya penguat. */
export function tandaTenggat(tenggat, hariIni) {
  const sisa = Math.round((Date.parse(tenggat) - Date.parse(hariIni)) / 86_400_000);
  if (sisa < 0) return { teks: `Lewat ${-sisa} hari`, gaya: 'lewat' };
  return { teks: sisa === 0 ? 'Hari ini' : sisa === 1 ? 'Besok' : `${sisa} hari lagi`, gaya: sisa <= 3 ? 'mendekati' : 'biasa' };
}
