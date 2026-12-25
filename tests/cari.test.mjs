// Pencarian di halaman topik dan letak titik jalur. Semua data fiktif.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { cocok, penggal, terdekat } from '../js/cari.js';
import { tataJalur } from '../js/linimasa.js';

describe('mencari di halaman', () => {
  const isi = ['Rapat Pembahasan Katalog (Tahap 2)', 'Rapat ke-6', '29 Okt 2026', null];
  it('semua kata harus ada, urutan dan besar hurufnya bebas', () => {
    for (const q of ['', '  ', 'okt KATALOG', 'ke-6', '(tahap']) assert.equal(cocok(q, isi), true, q);
    assert.equal(cocok('katalog nov', isi), false);
  });
  it('potongan yang ditandai tidak mengubah teksnya', () => {
    for (const q of ['katalog', 'a kat', '(tahap 2)', '.*', '']) assert.equal(penggal(isi[0], q).map((x) => x.teks).join(''), isi[0], q);
    assert.deepEqual(penggal('Katalog rak', 'RAK').filter((x) => x.kena).map((x) => x.teks), ['rak']);
    assert.deepEqual(penggal(null, 'rak'), []);
  });
  it('yang tanggalnya paling dekat didahulukan, yang jauh atau tanpa tanggal tidak ikut', () => {
    const b = [['a', '2026-12-01'], ['b', '2026-12-20'], ['c', null], ['d', '2026-12-26'], ['e', '2026-12-24']].map(([id, tanggal]) => ({ id, tanggal }));
    assert.deepEqual(terdekat(b, '2026-12-25', 2).map((x) => x.id), ['d', 'e']);
    assert.deepEqual(terdekat(b, '2026-12-25').map((x) => x.id), ['d', 'e', 'b']);
    assert.deepEqual(terdekat(b, ''), []);
  });
});

describe('jalur berkelok', () => {
  it('baris kedua berbalik arah, dan titik di belokan sejajar', () => {
    const { titik } = tataJalur(7, 330);
    assert.equal(titik[3].x, titik[4].x);
    assert.ok(titik[4].y > titik[3].y && titik[5].x < titik[4].x);
  });
  it('semua titik di dalam lebarnya, juga di layar sempit', () => {
    for (const lebar of [180, 330, 900]) for (const n of [1, 2, 13, 40]) {
      const { titik, ruas, tinggi } = tataJalur(n, lebar);
      assert.equal(ruas.length, n);
      assert.ok(titik.every((p) => p.x > 0 && p.x < lebar && p.y < tinggi), `${n} titik, lebar ${lebar}`);
      for (const r of ruas) for (const x of r.match(/-?\d+(?= )/g).map(Number)) assert.ok(x >= 0 && x <= Math.max(lebar, tinggi), r);
    }
  });
  it('baris terakhir tidak berisi satu titik saja bila bisa dibagi rata', () => assert.deepEqual([6, 11].map((n) => { const { titik } = tataJalur(n, 330); return titik.filter((p) => p.y === titik.at(-1).y).length; }), [3, 3]));
  it('tanpa titik tidak menghasilkan apa-apa', () => assert.deepEqual(tataJalur(0, 330), { titik: [], ruas: [], tinggi: 0 }));
});
