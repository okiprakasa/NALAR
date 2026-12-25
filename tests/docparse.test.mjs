// Uji pembaca dokumen: node --test tests/docparse.test.mjs
// Semua nomor, nama, dan isi di sini fiktif. Repo ini publik.
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { classifyDocument, extractText, looksLikeTranscript, parseInvitation, parseTranscript, teksAcak } from '../js/docparse.js';
import { bacaIsiNaskah } from '../js/naskah.js';

const file = (name, isi) => new File([isi], name);

describe('nomor surat', () => {
  const surat = (nomor) => `KEMENTERIAN CONTOH
Jalan Contoh Timur
Nomor 2-4 Jakarta 10000
Nomor : ${nomor}
Sifat : Segera
Hal : Undangan Rapat Pupuk Contoh
Yth. Direktur Contoh
Sehubungan dengan pupuk contoh, kami mengundang Bapak/Ibu pada:
Hari, tanggal : Rabu, 9 Desember 2026
Waktu : 15.00 WIB s.d. selesai
Tempat : Ruang Contoh
Demikian disampaikan.`;
  it('bukan nomor jalan di kop, dan tanpa kota di belakangnya', () => {
    for (const [tulis, nomor] of [
      ['CTH.07/21/D.II.K.CTH.5/12/2026 Jakarta, 8 Desember 2026', 'CTH.07/21/D.II.K.CTH.5/12/2026'],
      ['CTH.07.01/ 22 /D.II.CTH/12/2026 Jakarta, 8 Desember 2026', 'CTH.07.01/22/D.II.CTH/12/2026'],
      ['B/12/CTH.5/XII/2026 Jakarta, 8 Desember 2026', 'B/12/CTH.5/XII/2026'],
      ['UND-4/CTH.02/2026 8 Desember 2026', 'UND-4/CTH.02/2026'], ['S-7/CTH 5/2026 (Revs) 8 Desember 2026', 'S-7/CTH 5/2026 (Revs)'], ['[@NomorND] 8 Desember 2026', '[@NomorND]'],
      ['123/2026/CTH/XII 8 Desember 2026', '123/2026/CTH/XII'], ['123/2026/CTH/XII Jakarta, 8 Desember 2026', '123/2026/CTH/XII'], ['UND - 4/CTH.02/2026 8 Desember 2026', 'UND-4/CTH.02/2026'],
    ]) {
      const r = parseInvitation(surat(tulis));
      assert.deepEqual([r.nomor, r.tanggal_surat, r.tanggal, r.jam_mulai, r.hal], [nomor, '8 Desember 2026', '2026-12-09', '15:00', 'Undangan Rapat Pupuk Contoh']);
    }
  });
  it('kop beralamat dan nomor peraturan tidak menjadi nomor surat', () => {
    assert.equal(parseInvitation('Jalan Contoh\nNomor 2 - 4 Jakarta 10000\nIsi').nomor, undefined);
    assert.equal(parseInvitation('INSTRUKSI CONTOH\nNOMOR 3 TAHUN 2026\nTENTANG PUPUK').nomor, undefined);
  });
  it('rujukan ke surat instansi lain ikut terbaca, sedangkan tanggal dan pecahan tidak', () => {
    assert.deepEqual(bacaIsiNaskah(`Merujuk surat CTH.07/23/D.II.K.CTH/11/2026, CTH.07.01/ 24 /D.II/11/2026, B/12/CTH.5/2026,
nomor 31/XII-CTH/2026, T-5/CTH.03/2026, dan ND-1/CTH/2026. Rapat 12/11/2026, kadar 1/2, dan/atau 3/4, PMK 194/PMK.04/2016.`).rujukan,
    ['CTH.07/23/D.II.K.CTH/11/2026', 'CTH.07.01/24/D.II/11/2026', 'B/12/CTH.5/2026', '31/XII-CTH/2026', 'T-5/CTH.03/2026', 'ND-1/CTH/2026']);
  });
  it('undangan yang memakai Bapak/Ibu dikenali', () => assert.equal(classifyDocument('a.pdf', '', surat('B/1/CTH/2026')), 'undangan'));
});

describe('huruf acak', () => {
  const ACAK = `KEMENTERIAN CONTOH\nREPUBLIK CONTOH\nJalan Contoh Timur No. 2-4 Jakarta\n!  "\n#$   % &'()'\n*+  ,$- %'\n&Daftar terlampir)\n% %-+%1(  /' +,$- %'\n&45 ) ' 2%6+'  %  Pupuk  '+(%6 $-\n-   -+$- %'  6%"%- '+%""%$-`;
  it('dikenali walau kopnya terbaca', () => assert.equal(teksAcak(ACAK), true));
  it('surat, tabel angka, dan daftar isi biasa tidak dikira acak', () => {
    for (const t of ['Nomor : S-1/CTH/2026\nHal : Pupuk\nYth. Direktur\nIsi surat biasa (satu).\nSekian & terima kasih.', 'No Nilai\n1 12,5% 3,0%\n2 13,1% 2,9%\n3 ≥ 20,0 ≤ 3,0\n4 1.250.000 (5,5)\n5 0,07% 0,09%',
      'Bab I ........ 1\nBab II ....... 2\nBab III ...... 3\nBab IV ....... 4\nBab V ........ 5', '']) assert.equal(teksAcak(t), false, t);
  });
});

describe('naskah rahasia', () => {
  it('teksnya tidak pernah dikembalikan, dan file terbuka ditandai pasti', async () => {
    assert.deepEqual(await extractText(file('a.txt', 'Nomor : S-1/CTH/2026\nSifat : Segera dan Rahasia\nIsi yang tidak boleh keluar')), { text: '', note: 'Bertanda rahasia atau terbatas.', tertutup: true, pasti: true });
    assert.deepEqual(await extractText(file('b.txt', 'Sifat : Segera\nIsi biasa')), { text: 'Sifat : Segera\nIsi biasa', note: '', tertutup: false, pasti: true });
  });
  it('file yang tidak terbaca tidak dianggap pasti', async () => {
    for (const n of ['a.doc', 'a.jpg', 'a.zip', 'kosong.txt']) { const r = await extractText(file(n, '')); assert.deepEqual([r.text, r.tertutup, r.pasti], ['', false, false], n); }
  });
  it('transkrip panjang hanya dipotong bila diminta', async () => {
    const t = 'a'.repeat(250_010);
    assert.equal((await extractText(file('a.txt', t))).text.length, 250_000);
    assert.equal((await extractText(file('a.txt', t), { maks: Infinity })).text.length, 250_010);
  });
});

/** Pustaka CDN diganti tiruan. Tiap halaman PDF: teks, atau { teks, gambar } bila halamannya pindaian yang dibaca OCR. */
describe('tanda rahasia di lampiran', () => {
  const asli = { window: globalThis.window, document: globalThis.document };
  after(() => { for (const [k, v] of Object.entries(asli)) { if (v === undefined) delete globalThis[k]; else globalThis[k] = v; } });
  const ISI = 'Uraian contoh tentang pupuk yang isinya biasa saja.\n'.repeat(45);
  const SURAT = `Nomor : S-1/CTH/2026\nSifat : Segera\nHal : Pupuk Contoh\n${ISI}`;
  const DITAHAN = { text: '', note: 'Bertanda rahasia atau terbatas.', tertutup: true, pasti: true };
  let dibacaOcr = 0;
  const pasang = (window) => {
    globalThis.window = window;
    globalThis.document = { createElement: () => ({ getContext: () => ({}) }) };
  };
  const pdf = (...halaman) => {
    let kini = null; dibacaOcr = 0;
    const getPage = async (i) => {
      const h = halaman[i - 1], { teks, gambar } = typeof h === 'string' ? { teks: h } : h;
      return {
        getTextContent: async () => ({ items: teks.split('\n').map((str, n) => ({ str, width: 100, transform: [1, 0, 0, 1, 50, 9000 - n * 12] })) }),
        getOperatorList: async () => ({ fnArray: gambar === undefined ? [] : [1] }),
        getViewport: () => ({ width: 600, height: 800 }), render: () => { kini = gambar; return { promise: Promise.resolve() }; },
      };
    };
    pasang({
      pdfjsLib: { GlobalWorkerOptions: {}, OPS: { paintImageXObject: 1 }, getDocument: () => ({ promise: Promise.resolve({ numPages: halaman.length, getPage, destroy() {} }) }) },
      Tesseract: { createWorker: async () => ({ setParameters: async () => {}, recognize: async () => { dibacaOcr++; return { data: { text: kini } }; }, terminate: async () => {} }) },
    });
    return extractText(file('surat.pdf', ''));
  };

  it('PDF: tanda di halaman mana pun menahan seluruh berkas', async () => {
    for (const l of [`RAHASIA\nRISALAH RAPAT CONTOH\n${ISI}`, `${ISI}TERBATAS`, `Nomor : R-1/CTH/2026\nSifat : Rahasia\n${ISI}`]) {
      assert.deepEqual(await pdf(SURAT, ISI, l), DITAHAN);
      assert.deepEqual(await pdf(SURAT, ISI, ISI, l, ISI), DITAHAN);
    }
  });
  it('PDF: halaman biasa tetap dibaca, dan "Terbatas" yang meragukan ditanyakan', async () => {
    const biasa = await pdf(SURAT, ISI, `Pasokan pupuk sangat\nterbatas\n${ISI}`);
    assert.deepEqual([biasa.tertutup, biasa.pasti, biasa.note], [false, true, '']);
    const ragu = await pdf(SURAT, ISI, `Ketersediaan\nTerbatas\n${ISI}`);
    assert.deepEqual([ragu.tertutup, ragu.pasti, ragu.note, ragu.text.length > 0], [false, false, 'Ada tulisan "Terbatas" di dalamnya.', true]);
  });
  it('PDF pindaian: tanda pada teks halaman tidak hilang karena digantikan hasil OCR', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] }); // pembaca gambar baru dilepas setelah 15 detik
    assert.deepEqual(await pdf(SURAT, ISI, { teks: 'RAHASIA', gambar: ISI }), DITAHAN);
    assert.equal(dibacaOcr, 0);
    assert.deepEqual(await pdf(SURAT, ISI, { teks: '', gambar: `${ISI}${ISI}RAHASIA` }), DITAHAN);
    assert.equal(dibacaOcr, 1);
    const acak = '!"#$ %&\'* +<=> ?@[]\n'.repeat(8);
    assert.deepEqual(await pdf(SURAT, ISI, { teks: `RAHASIA\n${acak}`, gambar: ISI }), DITAHAN);
  });
  it('Word: baris tanda di tengah dokumen menahan seluruh berkas', async () => {
    const docx = (value) => { pasang({ mammoth: { extractRawText: async () => ({ value }) }, JSZip: { loadAsync: async () => ({ files: {}, file: () => null }) } }); return extractText(file('surat.docx', '')); };
    for (const l of ['RAHASIA', 'TERBATAS']) assert.deepEqual(await docx(`${SURAT}${ISI}\n\n${l}\n\nRISALAH RAPAT CONTOH\n\n${ISI}`), DITAHAN);
    const biasa = await docx(`${SURAT}${ISI}\n\nPasokan pupuk contoh terbatas\n\n${ISI}`);
    assert.deepEqual([biasa.tertutup, biasa.pasti], [false, true]);
  });
  it('Excel: "Terbatas" di isi tabel cukup ditanyakan, di mana pun letaknya', async () => {
    const xlsx = (csv) => { pasang({ XLSX: { read: () => ({ SheetNames: ['Contoh'], Sheets: {} }), utils: { sheet_to_csv: () => csv } } }); return extractText(file('tabel.xlsx', '')); };
    const baris = 'Pupuk contoh,Tersedia,100\n'.repeat(250);
    for (const t of ['Terbatas', 'TERBATAS']) for (const csv of [`Pupuk,${t},5\n${baris}`, `${baris}Pupuk,${t},5`]) {
      const r = await xlsx(csv);
      assert.deepEqual([r.tertutup, r.pasti, r.note], [false, false, 'Ada tulisan "Terbatas" di dalamnya.']);
    }
    assert.deepEqual(await xlsx(`${baris}Surat contoh,Rahasia,5`), DITAHAN);
    assert.equal((await xlsx(baris)).pasti, true);
  });
});

describe('transkrip', () => {
  const baca = (t) => parseTranscript(t).map((x) => [x.ts, x.sp, x.text]);
  it('waktu yang menempel pada ucapan dan paragraf lanjutannya', () => {
    const t = '00:03Selamat pagi.\n\n00:07Kita mulai\nrapat pupuk: catatan contoh\n\n00:15Silakan.\n\n00:20Baik.\n\n01:02:03Terima kasih.';
    assert.equal(looksLikeTranscript(t), true);
    assert.deepEqual(baca(t), [['00:03', '', 'Selamat pagi.'], ['00:07', '', 'Kita mulai rapat pupuk: catatan contoh'], ['00:15', '', 'Silakan.'], ['00:20', '', 'Baik.'], ['01:02:03', '', 'Terima kasih.']]);
  });
  it('nama pembicara, dengan ucapan yang terpotong baris', () =>
    assert.deepEqual(baca('Transkrip Contoh\n00:00 Budi C.: Selamat\nmalam semua\n00:05 Speaker 2: Ya\n00:09 Budi C.: Satu\n00:10 Sari: Dua\n00:11 Sari: Tiga'),
      [['', '', 'Transkrip Contoh'], ['00:00', 'Budi C.', 'Selamat malam semua'], ['00:05', 'Speaker 2', 'Ya'], ['00:09', 'Budi C.', 'Satu'], ['00:10', 'Sari', 'Dua'], ['00:11', 'Sari', 'Tiga']]));
  it('nama yang menempel pada waktu, dan pembicara yang barisnya tanpa waktu', () => {
    const t = '00:01Budi: a\n00:02Budi: b\nSari C.: c\nlanjutan sari\n00:03Ini di aturan: d\n00:04-Budi: e\n00:05 Sari C.: f\nBudi S., S.E.: g';
    assert.deepEqual(baca(t), [['00:01', 'Budi', 'a'], ['00:02', 'Budi', 'b'], ['', 'Sari C.', 'c lanjutan sari'], ['00:03', '', 'Ini di aturan: d'], ['00:04', 'Budi', 'e'], ['00:05', 'Sari C.', 'f'], ['', 'Budi S., S.E.', 'g']]);
  });
  it('label di atas ucapannya, VTT, dan transkrip tanpa waktu', () => {
    assert.deepEqual(baca('Speaker 1 00:00:01\nHalo\nsemua\nSpeaker 2 00:00:05\nYa\nSpeaker 1 00:00:07\nA\nSpeaker 1 00:00:08\nB\nSpeaker 1 00:00:09\nC').slice(0, 2), [['00:00:01', 'Speaker 1', 'Halo semua'], ['00:00:05', 'Speaker 2', 'Ya']]);
    assert.deepEqual(baca(`WEBVTT\n\n${[1, 2, 3, 4, 5].map((n) => `${n}\n00:00:0${n}.000 --> 00:00:0${n}.900\nSari: Kata ${n}`).join('\n\n')}`)[1], ['00:00:02', 'Sari', 'Kata 2']);
    assert.deepEqual(baca('Budi: Halo\nSari: Ya\nCatatan tanpa nama'), [['', 'Budi', 'Halo'], ['', 'Sari', 'Ya'], ['', '', 'Catatan tanpa nama']]);
  });
  it('transkrip PDF yang terpotong lebar halaman dikenali, jadwal acara tidak', () => {
    const pdf = Array.from({ length: 25 }, (_, i) => `00:${String(i + 10)} Budi: kata\n${'lanjutan kalimat contoh\n'.repeat(8)}`).join('');
    assert.equal(looksLikeTranscript(pdf), true);
    assert.equal(looksLikeTranscript(`Jadwal\n09:00 Pembukaan\n10:00 Paparan\n${'Uraian kegiatan contoh\n'.repeat(30)}`), false);
  });
});
