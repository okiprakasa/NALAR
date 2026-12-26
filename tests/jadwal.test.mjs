import assert from 'node:assert/strict';
import test from 'node:test';
import { nomorRapat, periksaStatus, perluPosisi, rapatBerikutnya, rapatMendatang, statusDariHal, statusRapat, waktuKini } from '../js/jadwal.js';

const kini = '2026-12-26T10:00';
const rapat = (meeting_date, lain = {}) => ({ id: meeting_date, status: 'draft', meeting_date, ...lain });

test('tanpa catatan, status mengikuti tanggal dan jam rapat', () => {
  assert.equal(statusRapat(rapat('2026-12-27'), null, kini), 'dijadwalkan');
  assert.equal(statusRapat(rapat('2026-12-25'), undefined, kini), 'berlangsung');
  assert.equal(statusRapat(rapat('2026-12-26', { start_time: '13:00:00' }), null, kini), 'dijadwalkan');
  assert.equal(statusRapat(rapat('2026-12-26', { start_time: '09:00:00' }), null, kini), 'berlangsung');
  assert.equal(statusRapat(rapat('2026-12-26'), null, kini), 'berlangsung');
});

test('catatan pengguna didahulukan, kecuali notulennya sudah disahkan', () => {
  assert.equal(statusRapat(rapat('2026-12-20'), { status: 'ditunda' }, kini), 'ditunda');
  assert.equal(statusRapat(rapat('2027-01-20'), { status: 'dibatalkan' }, kini), 'dibatalkan');
  assert.equal(statusRapat(rapat('2026-12-26', { start_time: '13:00' }), { status: 'berlangsung' }, kini), 'berlangsung');
  assert.equal(statusRapat(rapat('2026-12-20', { status: 'final' }), { status: 'berlangsung' }, kini), 'disahkan');
});

test('catatan "dijadwalkan" yang tanggalnya sudah lewat tidak membuat rapat terus terbaca dijadwalkan', () => {
  assert.equal(statusRapat(rapat('2026-12-20'), { status: 'dijadwalkan' }, kini), 'berlangsung');
  assert.equal(statusRapat(rapat('2027-01-03'), { status: 'dijadwalkan' }, kini), 'dijadwalkan');
});

test('rapat berikutnya melewati yang ditunda dan dibatalkan', () => {
  const m = [rapat('2027-01-09'), rapat('2027-01-02'), rapat('2027-01-05'), rapat('2026-12-01')];
  const catatan = new Map([['2027-01-02', { status: 'dibatalkan' }], ['2027-01-05', { status: 'ditunda' }]]);
  assert.equal(rapatBerikutnya(m, catatan, kini).id, '2027-01-09');
  assert.equal(rapatBerikutnya(m, new Map(), kini).id, '2027-01-02');
  assert.equal(rapatBerikutnya([rapat('2026-12-01')], new Map(), kini), undefined);
});

test('rapat mendatang diurutkan menurut hari dan jam, termasuk yang hari ini', () => {
  const m = [rapat('2027-01-09'), rapat('2026-12-26', { id: 'sore', start_time: '15:00:00' }), rapat('2026-12-26', { id: 'pagi', start_time: '08:00:00' }), rapat('2026-12-25'),
    rapat('2026-12-28', { status: 'final' }), rapat('2026-12-27')];
  assert.deepEqual(rapatMendatang(m, new Map([['2026-12-27', { status: 'ditunda' }]]), kini).map((x) => x.id), ['pagi', 'sore', '2027-01-09']);
});

test('posisi terkini hanya ditanyakan bila rapat yang disahkan memang yang terbaru', () => {
  const r = rapat('2026-12-20'); const lama = rapat('2026-12-01', { status: 'final' }); const baru = rapat('2026-12-24');
  assert.equal(perluPosisi(r, undefined, [lama, r, baru]), true);
  assert.equal(perluPosisi(r, { per_tanggal: '2026-12-10' }, [r]), true);
  assert.equal(perluPosisi(r, { per_tanggal: '2026-12-20' }, [r]), true);
  assert.equal(perluPosisi(r, { per_tanggal: '2026-12-22' }, [r]), false);
  assert.equal(perluPosisi(r, undefined, [r, { ...baru, status: 'final' }]), false);
});

test('isian status diperiksa terhadap waktunya', () => {
  const periksa = (status, meeting_date, start_time) => periksaStatus({ status, meeting_date, start_time }, kini);
  assert.match(periksa('dijadwalkan', '2026-12-01'), /sudah lewat/);
  assert.match(periksa('dijadwalkan', null), /Isi tanggal/);
  assert.match(periksa('berlangsung', '2027-01-01'), /belum tiba/);
  assert.match(periksa('dijadwalkan', '2026-12-26'), /Isi jam mulainya/);
  assert.match(periksa('dijadwalkan', '2026-12-26', '09:00'), /sudah lewat/);
  assert.equal(periksa('dijadwalkan', '2026-12-26', '13:00'), null);
  assert.equal(periksa('dijadwalkan', '2027-01-01'), null);
  assert.equal(periksa('berlangsung', '2026-12-26'), null);
  assert.equal(periksa('ditunda', '2026-12-01'), null);
});

test('jadwal yang lolos pemeriksaan memang terbaca dijadwalkan', () => {
  for (const [hari, jam] of [['2026-12-26', '13:00'], ['2027-01-01', null]]) {
    assert.equal(periksaStatus({ status: 'dijadwalkan', meeting_date: hari, start_time: jam }, kini), null);
    assert.equal(statusRapat(rapat(hari, { start_time: jam }), { status: 'dijadwalkan' }, kini), 'dijadwalkan');
  }
});

test('penundaan dan pembatalan dikenali dari awal hal surat', () => {
  for (const [hal, hasil] of [['Pembatalan Rapat Koordinasi', 'dibatalkan'], ['Penundaan Undangan Rapat', 'ditunda'], ['Pemberitahuan Penundaan Pelaksanaan Kegiatan Contoh', 'ditunda'],
    ['Perubahan Jadwal Rapat', null], ['Undangan Rapat Pembahasan Pembatalan Dokumen Contoh', null], ['Undangan Rapat Pembahasan Penundaan Pembayaran', null],
    ['Undangan Kembali Rapat yang Dibatalkan', null], ['Pembatalan Dokumen Contoh', null], ['Pembahasan Batalyon Contoh', null], [null, null]]) assert.equal(statusDariHal(hal), hasil, hal);
});

test('waktu kini memakai jam setempat', () => {
  assert.equal(waktuKini(new Date(2026, 11, 26, 9, 5)), '2026-12-26T09:05');
});

test('rapat yang dibatalkan tidak mendapat nomor urut', () => {
  const m = [rapat('2026-12-01'), rapat('2026-12-05'), rapat('2026-12-09', { status: 'final' })];
  assert.deepEqual([...nomorRapat(m, new Map([['2026-12-05', { status: 'dibatalkan' }], ['2026-12-09', { status: 'dibatalkan' }]])).values()], [1, null, 2]);
  assert.deepEqual([...nomorRapat(m, new Map([['2026-12-05', { status: 'ditunda' }]])).values()], [1, 2, 3]);
});
