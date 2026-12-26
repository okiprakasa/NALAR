import test from 'node:test'; import assert from 'node:assert/strict';
import { barisAnggota, hanyaDia, kelompokCabang, nilaiPic, pecahPic, singkatTim, susunUnit } from '../js/tim.js';

test('nama tim diringkas dalam satu baris', () => {
  assert.equal(singkatTim(null), 'belum ada anggota');
  assert.equal(singkatTim(['Ayu']), 'Ayu');
  assert.equal(singkatTim(['Ayu', 'Bima']), 'Ayu dan Bima');
  assert.equal(singkatTim(['Ayu', 'Bima', 'Citra']), 'Ayu, Bima, dan Citra');
  assert.equal(singkatTim(['Ayu', 'Bima', 'Citra', 'Danu', 'Eka']), 'Ayu, Bima, Citra, dan 2 lainnya');
});

test('orang yang dipilih di dua tempat dicatat sekali sebagai atasan', () => {
  assert.deepEqual(barisAnggota('t', ['a', 'b'], ['b']), [{ topic_id: 't', user_id: 'a', sebagai: 'anggota' }, { topic_id: 't', user_id: 'b', sebagai: 'atasan' }]);
  assert.deepEqual(barisAnggota('t', [], null), []);
});

test('topik yang akan kehilangan anggota terakhirnya dikenali', () => {
  const a = [['t1', 'x'], ['t2', 'x'], ['t2', 'y'], ['t3', 'y']].map(([topic_id, user_id]) => ({ topic_id, user_id }));
  assert.deepEqual(hanyaDia(a, 'x'), ['t1']);
  assert.deepEqual(hanyaDia(a, 'z'), []);
});

test('unit disusun menurut jenjang, dan jenjang yang melingkar tidak hilang', () => {
  const u = (kode, induk = null) => ({ kode, induk });
  assert.deepEqual(susunUnit([u('A1', 'A'), u('A'), u('A11', 'A1'), u('B')]).map((x) => [x.kode, x.dalam]), [['A', 0], ['A1', 1], ['A11', 2], ['B', 0]]);
  assert.deepEqual(susunUnit([u('X', 'Y'), u('Y', 'X')]).map((x) => x.kode), ['X', 'Y']);
});

test('surat yang juga dicatat topik lain dikelompokkan per topik', () => {
  const [a, b] = [{ topic_id: 'a', title: 'Rak' }, { topic_id: 'b', title: 'Katalog' }];
  const r = kelompokCabang([{ nomor: 'UND-1', topik: [a, b] }, { nomor: 'UND-2', topik: [a] }, { nomor: 'UND-2', topik: [a] }, { nomor: 'S-3', topik: [] }]);
  assert.deepEqual(r, [{ topik: a, nomor: ['UND-1', 'UND-2'] }, { topik: b, nomor: ['UND-1'] }]);
});

test('PIC yang anggota tim ditautkan ke akunnya, yang lain tetap teks bebas', () => {
  const nama = (id) => ({ a: 'Ayu', b: 'Bima' })[id];
  assert.equal(nilaiPic({ pic: 'Ayu', pic_user: 'a' }, ['a', 'b']), 'akun:a');
  assert.equal(nilaiPic({ pic: 'Ayu', pic_user: 'a' }, ['b']), 'Ayu'); // sudah keluar dari tim
  assert.equal(nilaiPic({ pic: null }, ['a']), '');
  assert.equal(nilaiPic(undefined, []), '');
  assert.deepEqual(pecahPic('akun:b', nama), { pic: 'Bima', pic_user: 'b' });
  assert.deepEqual(pecahPic('Unit Sarana', nama), { pic: 'Unit Sarana', pic_user: null });
  assert.deepEqual(pecahPic(null, nama), { pic: null, pic_user: null });
});
