// Uji pembaca kartu dan isi surat Nadine: node --test tests/naskah.test.mjs
// Semua nomor, hal, dan tag di sini fiktif. Repo ini publik.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bacaIsiNaskah, bacaKartu, jenisNaskah, kelompokTag, kunciNaskah, kunciUndangan, naskahTertutup, periksaGembok, rapiTag, tandaTenggat, yangDiganti } from '../js/naskah.js';

/** Pembanding ringkas dengan gaya expect */
const expect = (a, pesan) => ({
  toEqual: (b) => assert.deepEqual(a, b, pesan), toBe: (b) => assert.equal(a, b, pesan), toHaveLength: (n) => assert.equal(a.length, n, pesan),
  toMatchObject: (b) => assert.deepEqual(Object.fromEntries(Object.keys(b).map((k) => [k, a[k]])), b, pesan),
});
const HARI = '2026-12-24';
/** Susunan teks kartu di daftar Nadine. Nomor, hal, dan tagnya fiktif. */
const kartu = (nomor, urgensi, tgl, hal, id, ...tag) =>
  [nomor, urgensi, tgl, hal, 'Subdirektorat Contoh', `ID: ${id}`, 'content_copy', ...(tag.length ? ['TagND:', ...tag] : []), ''].join('\n');

describe('kartu Nadine untuk Topik', () => {
  it('membaca nomor, urgensi, tanggal, hal, dan tag tiap kartu tanpa tertukar', () => {
    const { kartu: k, tagTersisa } = bacaKartu([
      kartu('UND-101/CTH.5/2026', 'Sangat Segera', '23 Des', 'Undangan Rapat Pembahasan Pupuk Contoh ... selengkapnya', '70000001', 'TOPIK_A', 'Rapat', '+2 lainnya'),
      kartu('-', 'Biasa', '22 Des', 'Konsep tanggapan atas usulan pupuk contoh', '70000002', 'TOPIK_A'),
      kartu('S-7/CTH 5/2026 (Revs)', 'Segera', '02 Jan 2026', 'Permintaan masukan rancangan aturan contoh', '70000003'),
    ].join(''), HARI);
    expect(k.map((x) => [x.nomor, x.urgensi, x.tanggal, x.id_nadine, x.tag])).toEqual([
      ['UND-101/CTH.5/2026', 'Sangat Segera', '2026-12-23', '70000001', ['TOPIK_A', 'Rapat']],
      [null, 'Biasa', '2026-12-22', '70000002', ['TOPIK_A']],
      ['S-7/CTH 5/2026 (REVS)', 'Segera', '2026-01-02', '70000003', []],
    ]);
    expect(k.map((x) => x.hal)).toEqual(['Undangan Rapat Pembahasan Pupuk Contoh', 'Konsep tanggapan atas usulan pupuk contoh', 'Permintaan masukan rancangan aturan contoh']);
    expect(tagTersisa).toBe(1);
  });
  it('awalan [Tembusan] dari Nadine bukan bagian dari hal', () => {
    const { kartu: k } = bacaKartu(kartu('UND-8/CTH/2026', 'Biasa', '20 Des', '[Tembusan] Undangan rapat hasil contoh', '70000015') + kartu('ND-8/CTH/2026', 'Biasa', '20 Des', 'Laporan [Tembusan] di tengah', '70000016'), HARI);
    expect(k.map((x) => [x.hal, x.jenis])).toEqual([['Undangan rapat hasil contoh', 'undangan'], ['Laporan [Tembusan] di tengah', 'hasil']]);
  });
  it('tag bernama Penting atau Segera tidak dikira kepala kartu berikutnya', () => {
    const { kartu: k } = bacaKartu(kartu('ND-1/CTH/2026', 'Biasa', '20 Des', 'Hasil rapat contoh satu', '70000011', 'Penting', 'TOPIK_A') + kartu('ND-2/CTH/2026', 'Biasa', '19 Des', 'Hasil rapat contoh dua', '70000012', 'Segera'), HARI);
    expect(k.map((x) => [x.nomor, x.tag])).toEqual([['ND-1/CTH/2026', ['Penting', 'TOPIK_A']], ['ND-2/CTH/2026', ['Segera']]]);
  });
  it('naskah rahasia dan terbatas dibuang beserta tagnya, dalam semua bentuk tandanya', () => {
    const teks = kartu('R-1/CTH/2026', 'Rahasia', '20 Des', 'Hal yang tidak boleh terbaca', '70000021', 'TAG_RAHASIA') + kartu('ND-3/CTH/2026', 'Segera', '20 Des', 'Hal terbatas\nTerbatas', '70000022', 'TAG_TERBATAS')
      + kartu('lock\nND-4/CTH/2026', 'Biasa', '20 Des', 'Hal bergembok\nlock', '70000023', 'TAG_GEMBOK') + kartu('ND-5/CTH/2026', 'Biasa', '20 Des', 'Hal terbuka', '70000024', 'TOPIK_A') + kartu('R-2/CTH/2026 Sangat Rahasia', 'Segera', '20 Des', 'Hal lain', '70000025');
    const h = bacaKartu(teks, HARI);
    expect(h.kartu.map((x) => [x.hal, x.tag])).toEqual([['Hal terbuka', ['TOPIK_A']]]);
    expect(h.tertutup).toBe(4);
  });
  it('satu surat lewat dua disposisi menjadi satu naskah, dan tagnya digabung', () => {
    const { kartu: k } = bacaKartu(kartu('ND-9/CTH/2026', 'Biasa', '21 Des', 'Hasil rapat contoh', '70000031', 'TOPIK_A') + kartu('ND-9/CTH/2026', 'Biasa', '20 Des', 'Hasil rapat contoh', '70000032', 'TOPIK_B'), HARI);
    expect(k).toHaveLength(1);
    expect(k[0].tag).toEqual(['TOPIK_A', 'TOPIK_B']);
  });
  it('tahun yang tidak tertulis diambil dari nomornya, dan yang meragukan dikosongkan', () => {
    const { kartu: k } = bacaKartu(kartu('ND-1/CTH/2025', 'Biasa', '10 Nov', 'Hasil satu', '70000041') + kartu('ND-2/CTH/2025', 'Biasa', '10 Jan', 'Hasil dua', '70000042') + kartu('ND-3/CTH/2026', 'Biasa', '10 Nov', 'Hasil tiga', '70000043'), HARI);
    expect(k.map((x) => x.tanggal)).toEqual(['2025-11-10', null, '2026-11-10']);
  });
  it('teks lain tidak dikira kartu', () => expect(bacaKartu('Catatan rapat biasa tanpa kartu.\nBaris kedua.', HARI).kartu).toEqual([]));
  it('kelompok tag menyamakan cara menulis dan mengurutkan yang terbanyak', () => {
    const { kartu: k } = bacaKartu(kartu('ND-1/CTH/2026', 'Biasa', '20 Des', 'Hasil satu', '70000051', 'Topik B') + kartu('ND-2/CTH/2026', 'Biasa', '19 Des', 'Hasil dua', '70000052', 'TOPIK_B', 'TOPIK_A'), HARI);
    expect(kelompokTag(k).map((g) => [rapiTag(g.nama), g.kartu.length])).toEqual([['topikb', 2], ['topika', 1]]);
  });
});

/** Salinan berformat kartu Nadine seperti yang ditulis Chrome: ikon hilang, pembungkusnya tersisa. Isinya fiktif. */
const kartuHtml = (nomor, id, sisipan = '', kepala = 'font-semibold text-sm truncate') =>
  `<app-naskah-item class="ng-star-inserted"><div class="flex flex-col"><div class="flex flex-wrap truncate"><div class="flex"><div class="flex gap-1 truncate"><span class="${kepala}">${nomor}</span><span class="bg-danger-base border rounded-full text-white">Segera</span>${sisipan}</div></div><span class="text-sm text-gray-400">23 Des</span></div><div class="text-md font-semibold"><span class="ng-star-inserted"> Hal contoh </span></div><div class="flex"><span class="text-gray-500">Subdirektorat Contoh</span></div><div class="text-sm">ID: ${id} <span></span></div></div></app-naskah-item>`;
const GEMBOK = '<div class="bg-red-200 rounded-full px-1 ng-star-inserted" style="background-color: rgb(1, 2, 3);"></div>';
describe('gembok di salinan berformat', () => {
  const baca = (html) => { const g = periksaGembok(html); return [[...g.tertutup], [...g.terperiksa]]; };
  it('bulatan merah kosong berarti rahasia atau terbatas, dan hanya untuk kartunya sendiri', () =>
    expect(baca(`<!--StartFragment-->${kartuHtml('ND-1/CTH/2026', '70000061')}${kartuHtml('ND-2/CTH/2026', '70000062', GEMBOK)}${kartuHtml('-', '70000063')}<!--EndFragment-->`)).toEqual([['70000062'], ['70000061', '70000063']]));
  it('ikon gembok yang masih utuh juga dikenali', () =>
    expect(baca(kartuHtml('ND-1/CTH/2026', '70000064', '<div class="x"><mat-icon svgicon="heroicons_outline:lock-closed"></mat-icon></div>'))).toEqual([['70000064'], []]));
  it('bulatan merah yang tidak benar-benar kosong tetap dianggap gembok', () => {
    for (const isi of ['<span></span>', '&nbsp;', '<br>', '<mat-icon class="x"></mat-icon>', '<i class="a"><b></b></i>']) expect(baca(kartuHtml('ND-1/CTH/2026', '70000070', GEMBOK.replace('></div>', `>${isi}</div>`))), isi).toEqual([['70000070'], []]);
    expect(baca(kartuHtml('ND-1/CTH/2026', '70000070', '<div class="tanda-baru"><span><br></span>&nbsp;</div>'))).toEqual([[], []]);
  });
  it('panah konsep bukan gembok, sedangkan tanda kosong yang tidak dikenal dianggap belum pasti', () => {
    expect(baca(kartuHtml('ND-1/CTH/2026', '70000065', '<div class="ng-star-inserted"></div>'))).toEqual([[], ['70000065']]);
    expect(baca(kartuHtml('ND-1/CTH/2026', '70000066', '<div class="bg-tanda-baru"></div>'))).toEqual([[], []]);
  });
  it('tanpa format, atau bila susunan kartunya berubah, tidak ada yang dianggap terperiksa', () => {
    for (const html of ['', undefined, 'ID: 70000067', '<p>ND-1/CTH/2026</p><p>Biasa</p><p>23 Des</p><p>ID: 70000067</p>', kartuHtml('ND-1/CTH/2026', '70000067', '', 'gaya-baru')]) expect(baca(html), String(html)).toEqual([[], []]);
  });
  it('kartu bergembok dibuang beserta tagnya walau teksnya tampak biasa', () => {
    const h = bacaKartu(kartu('ND-1/CTH/2026', 'Biasa', '20 Des', 'Hal rahasia', '70000068', 'TAG_RAHASIA') + kartu('ND-2/CTH/2026', 'Biasa', '20 Des', 'Hal terbuka', '70000069', 'TOPIK_A'), HARI, 'masuk', new Set(['70000068']));
    expect(h.kartu.map((x) => [x.hal, x.tag])).toEqual([['Hal terbuka', ['TOPIK_A']]]);
    expect(h.tertutup).toBe(1);
  });
});

it('jenis naskah ditentukan kata pembukanya', () => {
  const C = [
    ['Undangan Rapat Pembahasan Hasil Survei Contoh', 'undangan'], ['Perubahan Jadwal Rapat Pupuk Contoh', 'jadwal'], ['Penundaan Undangan Rapat Contoh', 'jadwal'], ['Penyampaian Hasil Rapat Pupuk Contoh', 'hasil'],
    ['Permintaan Masukan atas Rancangan Peraturan Contoh', 'permintaan'], ['Tanggapan atas Permintaan Data Contoh', 'tanggapan'], ['Rancangan Peraturan Contoh', 'aturan'], ['Data pupuk contoh', 'lain'],
  ];
  expect(C.map(([h]) => jenisNaskah(h))).toEqual(C.map(([, j]) => j));
});

describe('naskah yang sudah diganti', () => {
  const n = (id, nomor, hal, tanggal, rujukan = []) => ({ id, kunci: kunciNaskah(nomor, null), hal, jenis: jenisNaskah(hal), tanggal, rujukan });
  it('pasti bila nomornya dirujuk atau direvisi, dugaan bila hanya judulnya yang mirip', () => {
    const h = yangDiganti([
      n('a', 'UND-1/CTH/2026', 'Undangan Rapat Tarif Pupuk Contoh', '2026-12-01'), n('b', 'UND-2/CTH/2026', 'Perubahan Jadwal Rapat Tarif Pupuk Contoh', '2026-12-03'),
      n('c', 'UND-3/CTH/2026', 'Undangan Rapat Kakao Olahan Contoh', '2026-12-04'), n('d', 'UND-4/CTH/2026', 'Penundaan Rapat Lain', '2026-12-05', ['UND-3/CTH/2026']),
      n('e', 'ND-5/CTH/2026', 'Hasil Rapat Contoh', '2026-12-06'), n('f', 'ND-5/CTH/2026 (Revs)', 'Hasil Rapat Contoh', '2026-12-07'),
    ]);
    expect(Object.fromEntries(h)).toEqual({ a: { oleh: 'b', pasti: false }, c: { oleh: 'd', pasti: true }, e: { oleh: 'f', pasti: true } });
  });
  it('undangan tentang hal lain, atau yang lebih baru, tidak ikut ditandai', () => {
    expect(yangDiganti([n('a', 'UND-1/CTH/2026', 'Undangan Rapat Kakao Olahan Contoh', '2026-12-01'), n('b', 'UND-2/CTH/2026', 'Perubahan Jadwal Rapat Tarif Pupuk', '2026-12-03'), n('c', 'UND-3/CTH/2026', 'Undangan Rapat Tarif Pupuk', '2026-12-09')]).size).toBe(0);
  });
});

describe('isi surat', () => {
  const SURAT = `NOTA DINAS
Nomor    : ND-50/CTH.5/2026
Sifat    : Segera
Hal      : Hasil Rapat Pupuk Contoh

Sehubungan dengan undangan nomor UND-101/CTH.5/2026 tanggal 1 Desember 2026 dan surat S-7/CTH/2026, disampaikan hal-hal sebagai berikut:
1. Rapat dibuka oleh pimpinan rapat contoh pada pukul sembilan pagi.
2. Direktorat Contoh Satu akan menyampaikan data komposisi pupuk contoh paling
   lambat tanggal 30 Desember 2026.
3. Balai Contoh diminta untuk melakukan pengujian ulang atas barang contoh.
4. Suhu simpan perlu dijaga.
Mohon Saudara dapat menyampaikan masukan tertulis sebelum tanggal 5 Januari 2027.`;
  it('mengusulkan rujukan dan tindak lanjut beserta pelaku dan tenggatnya', () => {
    const h = bacaIsiNaskah(SURAT);
    expect(h).toMatchObject({ tertutup: false, nomor: 'ND-50/CTH.5/2026', rujukan: ['UND-101/CTH.5/2026', 'S-7/CTH/2026'] });
    expect(h.tindak).toEqual([
      { pelaku: 'Direktorat Contoh Satu', tenggat: '2026-12-30', isi: 'Menyampaikan data komposisi pupuk contoh paling lambat tanggal 30 Desember 2026' },
      { pelaku: 'Balai Contoh', tenggat: null, isi: 'Melakukan pengujian ulang atas barang contoh' },
      { pelaku: null, tenggat: '2027-01-05', isi: 'Menyampaikan masukan tertulis sebelum tanggal 5 Januari 2027' },
    ]);
  });
  it('surat rahasia atau terbatas tidak dibaca sama sekali', () => {
    for (const s of ['Sifat : Sangat Rahasia', 'Sifat: Segera/Terbatas', 'RAHASIA', 'Sifat : Rahasia']) {
      const t = SURAT.replace('Sifat    : Segera', s);
      expect(naskahTertutup(t), s).toBe(true);
      expect(bacaIsiNaskah(t)).toEqual({ tertutup: true, nomor: null, rujukan: [], tindak: [] });
    }
    expect(naskahTertutup(SURAT.replace('dibuka oleh', 'membahas data terbatas dan rahasia dagang'))).toBe(false);
  });
});

it('nomor undangan di info rapat dicocokkan utuh, bukan sebagian', () => {
  expect(kunciUndangan('UND-1/CTH.5/2026 tanggal 1 Desember 2026; Nota Dinas Nomor ND-2/CTH 5/2026')).toEqual(['UND-1/CTH.5/2026', 'ND-2/CTH5/2026']);
  expect(kunciUndangan('UND-5/CTH/2026').includes(kunciNaskah('ND-5/CTH/2026', null))).toBe(false);
  expect(kunciUndangan(null)).toEqual([]);
});

it('tanda tenggat dihitung per hari kalender', () => {
  expect(['2026-12-22', '2026-12-24', '2026-12-25', '2026-12-30'].map((t) => tandaTenggat(t, HARI).teks)).toEqual(['Lewat 2 hari', 'Hari ini', 'Besok', '6 hari lagi']);
});
