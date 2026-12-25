// Lini masa topik. Semua data fiktif.
//   node --test tests/*.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { labelWaktu, rapikanPeristiwa, susunLiniMasa, tebakDokumen, tebakJudul } from '../js/linimasa.js';

describe('label waktu peristiwa', () => {
  for (const [v, harap] of [
    [{ tanggal: '2026-08-31' }, '31 Agu 2026'], [{ tanggal: '2026-08-28', sampai: '2026-08-31' }, '28–31 Agu 2026'],
    [{ tanggal: '2026-11-30', sampai: '2026-12-02' }, '30 Nov – 2 Des 2026'], [{ tanggal: '2025-12-30', sampai: '2026-01-02' }, '30 Des 2025 – 2 Jan 2026'],
    [{ tanggal: '2026-08-01', sampai: '2026-08-31', ketelitian: 'bulan' }, 'Agu 2026'], [{ tanggal: '2026-08-01', sampai: '2026-09-30', ketelitian: 'bulan' }, 'Agu–Sep 2026'],
    [{ tanggal: '2025-12-01', sampai: '2026-01-31', ketelitian: 'bulan' }, 'Des 2025–Jan 2026'],
    [{ tanggal: '2023-01-01', sampai: '2025-12-31', ketelitian: 'tahun' }, '2023–2025'], [{ tanggal: '2023-01-01', sampai: '2023-12-31', ketelitian: 'tahun' }, '2023'],
  ]) it(harap, () => assert.equal(labelWaktu(v), harap));
});

describe('merapikan peristiwa', () => {
  const r = (tanggal, sampai, ketelitian) => { const x = rapikanPeristiwa({ tanggal, sampai, ketelitian, isi: 'x' }); return [x.tanggal, x.sampai, x.isi]; };
  it('bulan dan tahun dibulatkan ke awal dan akhirnya', () => {
    assert.deepEqual(r('2028-02-10', null, 'bulan'), ['2028-02-01', '2028-02-29', 'x']);
    assert.deepEqual(r('2026-12-05', '2027-01-03', 'bulan'), ['2026-12-01', '2027-01-31', 'x']);
    assert.deepEqual(r('2023-05-05', '2025-02-01', 'tahun'), ['2023-01-01', '2025-12-31', 'x']);
  });
  it('tanggal pasti tidak berubah, dan rentang satu hari menjadi satu tanggal', () => {
    assert.deepEqual(r('2026-02-10', '2026-02-12', 'hari'), ['2026-02-10', '2026-02-12', 'x']);
    assert.deepEqual(r('2026-02-10', '2026-02-10', 'hari'), ['2026-02-10', null, 'x']);
  });
  it('rentang terbalik ditolak', () => assert.throws(() => r('2026-02-10', '2026-02-01', 'hari'), /lebih awal/));
});

describe('urutan lini masa', () => {
  const susun = (x) => susunLiniMasa(x).baris.map((b) => b.data.id);
  it('empat jenis catatan menjadi satu urutan, yang samar lebih dulu', () => {
    const data = {
      meetings: [{ id: 'r1', meeting_date: '2026-08-31' }, { id: 'r2', meeting_date: '2026-01-01' }],
      letters: [{ id: 'n1', tanggal: '2026-08-31' }, { id: 'n2', tanggal: '2026-09-02' }],
      events: [{ id: 'p1', tanggal: '2026-08-31', ketelitian: 'hari' }, { id: 'p2', tanggal: '2026-01-01', ketelitian: 'tahun' }, { id: 'p3', tanggal: '2026-01-01', ketelitian: 'bulan' }],
      documents: [{ id: 'd1', tanggal: '2026-08-31', lini_masa: true }, { id: 'd2', tanggal: '2026-08-31', lini_masa: false }],
    };
    assert.deepEqual(susun(data), ['p2', 'p3', 'r2', 'p1', 'n1', 'r1', 'd1', 'n2']);
    assert.deepEqual([...new Set(susunLiniMasa(data).baris.map((b) => b.kelompok))], ['2026', 'Januari 2026', 'Agustus 2026', 'September 2026']);
  });
  it('dua rapat pada hari yang sama tetap menurut urutan asalnya', () => assert.deepEqual(susun({ meetings: [{ id: 'pagi', meeting_date: '2026-08-31' }, { id: 'siang', meeting_date: '2026-08-31' }] }), ['pagi', 'siang']));
  it('undangan dan naskah yang disembunyikan tidak tampil; yang tanpa tanggal hanya dihitung', () => {
    const h = susunLiniMasa({ letters: [{ id: 'und', tanggal: '2026-01-02' }, { id: 'sembunyi', tanggal: '2026-01-02', lini_masa: false }, { id: 'kosong' }, { id: 'lama', tanggal: '2026-01-03' }], undangan: new Set(['und']) });
    assert.deepEqual([h.baris.map((b) => b.data.id), h.tanpaTanggal], [['lama'], 1]);
  });
});

it('jenis dokumen diduga dari nama file', () => {
  assert.deepEqual(['PMK 1 Tahun 2026.pdf', 'Konsep surat rak.docx', 'Draf_ND.docx', 'Laporan_Rapat.docx', 'Bahan rak.pdf', 'Rak.pptx', 'Rak.xlsx', 'Database rak.pdf', 'Surat.pdf', 'PPN rak.xlsx', 'PPT Paparan rak.pptx'].map(tebakDokumen),
    ['aturan', 'konsep', 'konsep', 'laporan', 'bahan', 'bahan', 'data', 'lainnya', 'lainnya', 'data', 'bahan']);
  assert.deepEqual(['Permencontoh 5 Tahun 2024.pdf', '16_2026-11-16_Inmencontoh_Nomor_3.pdf', 'Kepmen 7.pdf', '09_2026-10-29_BA_RAK.04_10.pdf', 'BERITA ACARA RAK.pdf', 'Konsep berita acara.docx', 'Permohonan rak.pdf', 'Bahasa rak.pdf', '2026.pdf'].map(tebakDokumen),
    ['aturan', 'aturan', 'aturan', 'laporan', 'laporan', 'konsep', 'lainnya', 'lainnya', 'lainnya']);
});

it('judul dan tanggal awal diambil dari nama file', () => {
  const j = (n) => { const x = tebakJudul(n); return [x.judul, x.tanggal]; };
  assert.deepEqual(['16_2026-11-16_Aturan_Rak.pdf', '2026-10-29 BA RAK.04-10.pdf', '3 Skenario rak.pptx', 'Rak 2026-01-02.xlsx', '2026-02-31_Rak.pdf', '2026-01-02.pdf', '_.pdf'].map(j),
    [['Aturan Rak', '2026-11-16'], ['BA RAK.04-10', '2026-10-29'], ['3 Skenario rak', null], ['Rak 2026-01-02', null], ['2026-02-31 Rak', null], ['2026-01-02', '2026-01-02'], ['_.pdf', null]]);
});
