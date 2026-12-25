import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { PIHAK_KETIGA, susunKetentuan, VERSI_KETENTUAN } from '../js/ketentuan.js';

const baca = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('setiap alamat luar di kode disebut di halaman ketentuan', () => {
  const kode = ['index.html', 'supabase/functions/notulen-ai/index.ts', ...readdirSync(new URL('../js/', import.meta.url)).filter((f) => f.endsWith('.js') && f !== 'ketentuan.js').map((f) => `js/${f}`)];
  const disebut = PIHAK_KETIGA.flatMap((p) => p.host);
  // Bukan layanan yang dihubungi browser pengguna: pustaka Edge Function dan nama format berkas
  const bukan = ['www.w3.org', 'purl.org', 'schemas.openxmlformats.org', 'schemas.microsoft.com', 'esm.sh', 'jsr.io'];
  const asing = new Set();
  for (const f of kode) for (const [, host] of baca(f).matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) {
    if (!bukan.includes(host) && !disebut.some((d) => host === d || host.endsWith(`.${d}`))) asing.add(`${host} (${f})`);
  }
  assert.deepEqual([...asing], []);
});

test('isi ketentuan lengkap dan terisi menurut setelan', () => {
  assert.match(VERSI_KETENTUAN, /^\d{4}-\d\d-\d\d$/);
  const b = susunKetentuan({ wilayah: 'Singapura', kontak: 'kontak@contoh.id' }); const teks = JSON.stringify(b);
  assert.equal(new Set(b.map((x) => x.id)).size, b.length);
  for (const x of b) for (const i of x.isi) if (i.tabel) assert.ok(i.tabel.every((r) => r.length === i.tabel[0].length), x.id);
  assert.ok(teks.includes('Supabase di Singapura') && teks.includes('kontak@contoh.id'));
  assert.ok(!JSON.stringify(susunKetentuan()).includes('undefined'));
  // Pasal selalu disebut bersama undang-undangnya
  assert.equal([...teks.matchAll(/Pasal \d+/g)].length - 1, [...teks.matchAll(/(UU 27\/2022\)?) Pasal \d+/g)].length);
});
