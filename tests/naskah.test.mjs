// Uji pembaca kartu dan isi surat Nadine: node --test tests/naskah.test.mjs
// Semua nomor, hal, dan tag di sini fiktif. Repo ini publik.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bacaIsiNaskah, bacaKartu, bacaMetadata, lengkapiNaskah, jenisNaskah, kelompokTag, kunciNaskah, kunciUndangan, naskahMeragukan, naskahTertutup, periksaGembok, rapiTag, tandaTenggat, yangDiganti } from '../js/naskah.js';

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
  it('label status di atas tanggal dilewati, sedangkan tag bernama Konsep tetap terbaca', () => {
    const { kartu: k } = bacaKartu(kartu('ND-1/CTH/2026', 'Biasa\nDisposisi Diterima', '20 Des', 'Hasil rapat contoh', '70000081', 'Konsep') + kartu('ND-2/CTH/2026', 'Segera\nDiteruskan', '19 Des', 'Undangan rapat contoh', '70000082'), HARI);
    expect(k.map((x) => [x.nomor, x.tanggal, x.hal, x.tag])).toEqual([['ND-1/CTH/2026', '2026-12-20', 'Hasil rapat contoh', ['Konsep']], ['ND-2/CTH/2026', '2026-12-19', 'Undangan rapat contoh', []]]);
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

describe('panel Metadata', () => {
  const HAL = 'Undangan Rapat Pembahasan Pupuk Contoh Tahap Kedua di Balai Contoh';
  const meta = ({ nomor = 'UND-101/CTH.5/2026', sifat = 'Sifat\nBiasa', urgensi = 'Segera', hal = HAL } = {}) =>
    `Download\nNaskah ND\nDetail Naskah Dinas\nMetadata\n${nomor}\nUrgensi\n${urgensi}\nTanggal\n04-12-2026\nPerihal\n${hal}\nJenis\nUndangan\n${sifat}\nPengirim\nDirektorat Contoh\nLampiran\n\nKlasifikasi\n[CT1.2] Rapat terbatas contoh\nTujuan Unit Kemenkeu\n1\nSubdirektorat Contoh`;
  it('hal utuh, tanggal surat bertahun, dan sifatnya pasti', () => {
    const h = bacaMetadata(meta(), HARI);
    expect([h.tertutup, h.pasti]).toEqual([false, true]);
    expect(h.naskah).toEqual({ nomor: 'UND-101/CTH.5/2026', hal: HAL, jenis: 'undangan', asal: 'masuk', urgensi: 'Segera', tanggal: '2026-12-04', id_nadine: null, tag: [] });
  });
  it('rahasia dan terbatas dibuang, juga bila digabung dengan urgensi', () => {
    for (const s of ['Rahasia', 'Segera dan Rahasia', 'Sangat Segera dan Rahasia', 'Terbatas']) {
      expect(bacaMetadata(meta({ sifat: `Sifat\n${s}` }), HARI), s).toEqual({ tertutup: true });
      expect(bacaMetadata(meta({ sifat: `Sifat: ${s}` }), HARI), s).toEqual({ tertutup: true });
      expect(bacaMetadata(meta({ urgensi: s }), HARI), s).toEqual({ tertutup: true });
    }
  });
  it('sifat yang kosong, hilang, atau tidak dikenal berarti belum pasti', () => {
    for (const s of ['Sifat', '', 'Sifat\nLabel Baru']) expect(bacaMetadata(meta({ sifat: s }), HARI).pasti, s).toBe(false);
  });
  it('ID diambil dari kartu yang nomor atau halnya sama, dan kartu lain diabaikan', () => {
    const lain = kartu('ND-9/CTH/2026', 'Biasa', '20 Des', 'Hasil rapat lain', '70000091');
    expect(bacaMetadata(lain + kartu('UND-101/CTH.5/2026', 'Segera', '10 Des', 'Undangan Rapat ... selengkapnya', '70000092') + meta(), HARI).naskah).toMatchObject({ id_nadine: '70000092', tanggal: '2026-12-04', hal: HAL });
    expect(bacaMetadata(lain + kartu('-', 'Segera', '10 Des', 'Undangan Rapat Pembahasan Pupuk ... selengkapnya', '70000093') + meta({ nomor: '-' }), HARI).naskah).toMatchObject({ nomor: null, id_nadine: '70000093' });
    expect(bacaMetadata(lain + meta(), HARI).naskah.id_nadine).toBe(null);
  });
  it('ID tidak ditebak dari hal yang mirip', () => {
    const mirip = (id) => kartu('-', 'Biasa', '10 Des', 'Undangan Rapat Pembahasan ... selengkapnya', id);
    expect(bacaMetadata(mirip('70000095') + meta(), HARI).naskah.id_nadine, 'panel bernomor, kartu tidak').toBe(null);
    expect(bacaMetadata(mirip('70000095') + mirip('70000096') + meta({ nomor: '-' }), HARI).naskah.id_nadine, 'dua kartu sama miripnya').toBe(null);
  });
  it('gembok di kartunya membuang naskahnya, walau sifat di panel tidak terbaca', () => {
    const teks = kartu('UND-101/CTH.5/2026', 'Segera', '10 Des', 'Undangan Rapat', '70000097') + meta({ sifat: '' });
    expect(bacaMetadata(teks, HARI, 'masuk', new Set(['70000097']))).toEqual({ tertutup: true });
    expect(bacaMetadata(teks, HARI, 'masuk', new Set(['70000098'])).pasti).toBe(false);
  });
  it('kartu biasa dan surat biasa bukan panel Metadata', () => {
    for (const t of [kartu('ND-1/CTH/2026', 'Biasa', '20 Des', 'Hasil', '70000094'), 'Saringan\nUrgensi\nStatus\nTenggat Waktu', '']) expect(bacaMetadata(t, HARI)).toBe(null);
  });
});

describe('melengkapi naskah tercatat', () => {
  const lama = { hal: 'Undangan Rapat', jenis: 'lain', tanggal: '2026-12-10', tanggal_disposisi: true };
  it('tanggal disposisi diganti tanggal surat, dan hal yang terpotong dilengkapi', () =>
    expect(lengkapiNaskah(lama, { hal: 'Undangan Rapat Pupuk Contoh', tanggal: '2026-12-04' })).toEqual({ tanggal: '2026-12-04', tanggal_disposisi: false, hal: 'Undangan Rapat Pupuk Contoh', jenis: 'undangan' }));
  it('tanggal yang sama tetap menghapus tanda disposisinya', () => expect(lengkapiNaskah(lama, { tanggal: '2026-12-10' })).toEqual({ tanggal_disposisi: false }));
  it('tanggal surat yang sudah ada hanya kalah dari Metadata, dan hal lain tidak menimpa', () => {
    const surat = { ...lama, tanggal_disposisi: false };
    expect(lengkapiNaskah(surat, { hal: 'Hasil Rapat Pupuk Contoh', tanggal: '2026-12-04' })).toEqual({});
    expect(lengkapiNaskah(surat, { tanggal: '2026-12-04' }, true)).toEqual({ tanggal: '2026-12-04' });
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
    for (const s of ['Sifat : Sangat Rahasia', 'Sifat\nSegera dan Rahasia', 'Sangat Segera dan Rahasia', 'Sifat: Segera/Terbatas', 'RAHASIA', 'Sifat : Rahasia']) {
      const t = SURAT.replace('Sifat    : Segera', s);
      expect(naskahTertutup(t), s).toBe(true);
      expect(bacaIsiNaskah(t)).toEqual({ tertutup: true, nomor: null, rujukan: [], tindak: [] });
    }
    expect(naskahTertutup(SURAT.replace('dibuka oleh', 'membahas data terbatas dan rahasia dagang'))).toBe(false);
  });
  /** Surat biasa yang panjang, lalu lampirannya. Letaknya jauh sesudah 4000 karakter pertama. */
  const berlampiran = (lampiran) => `${SURAT}\n${'Uraian contoh tentang pupuk yang isinya biasa saja.\n'.repeat(120)}\n${lampiran}\nIsi lampiran contoh.`;
  it('lampiran bertanda di tengah atau akhir dokumen ikut ditahan', () => {
    for (const l of ['RAHASIA', 'TERBATAS', 'SANGAT RAHASIA', 'Rahasia', '- RAHASIA -', '[TERBATAS]', 'Segera dan Terbatas', 'Sangat Segera dan Rahasia', 'RISALAH RAPAT\n\nTERBATAS', 'KEMENTERIAN CONTOH\r\nTERBATAS\r\nRISALAH',
      'Sifat : Rahasia', 'Sifat : Segera/Terbatas', 'SIFAT: TERBATAS', 'Sifat : sangat rahasia 4 Desember 2026', 'Sifat Sangat Rahasia', 'Sifat\n:\nTerbatas', 'Tingkat Keamanan : Terbatas', 'Sifat Surat : Rahasia Jakarta, 4 Desember 2026', 'Sifat Naskah Dinas : Terbatas Lampiran : 1', '(Rahasia)', 'RAHASIA.']) {
      expect(naskahTertutup(berlampiran(l)), l).toBe(true);
      expect(bacaIsiNaskah(berlampiran(l)).tertutup, l).toBe(true);
    }
  });
  it('kalimat biasa di lampiran tidak ditahan dan tidak ditanyakan', () => {
    for (const l of ['Pasokan pupuk contoh tahun ini sangat\nterbatas', 'Data itu bersifat\nrahasia\ndan dijaga pemiliknya.', 'Sifat pasokan yang terbatas menyebabkan harga naik.', 'Sifat kewenangan ini terbatas\npada pupuk contoh.',
      'sifat terbatas', 'Terbatas pada pupuk contoh saja.', 'RAHASIA DAGANG', 'Rahasia dagang dijaga oleh pemiliknya.', 'PT Contoh Perseroan Terbatas', 'Rapat Terbatas']) {
      expect([naskahTertutup(berlampiran(l)), naskahMeragukan(berlampiran(l))], l).toEqual([false, false]);
    }
  });
  it('baris yang sangat panjang tidak membuat pemeriksaan macet', () => {
    const mulai = performance.now();
    for (const l of [`Sifat${' '.repeat(20000)}x`, `x${'-'.repeat(20000)}x`]) expect(naskahTertutup(berlampiran(l))).toBe(false);
    expect(naskahTertutup(berlampiran(`Sifat${' '.repeat(20000)}: Rahasia`))).toBe(true);
    assert.ok(performance.now() - mulai < 2000);
  });
  it('baris "Terbatas" yang belum tentu cap hanya ditanyakan', () => {
    for (const l of ['Ketersediaan\nTerbatas', 'PERSEROAN\nTERBATAS', 'Risalah Rapat\nTERBATAS', 'Sangat Terbatas', '(Terbatas)', 'Sifat: kelarutan terbatas dalam air']) {
      expect([naskahTertutup(berlampiran(l)), naskahMeragukan(berlampiran(l))], l).toEqual([false, true]);
    }
    expect(naskahMeragukan(berlampiran('Ketersediaan\nTerbatas\n\nRAHASIA'))).toBe(false);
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
