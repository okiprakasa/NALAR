# NALAR

Aplikasi web arsip rapat (Notulen, Agenda, Laporan, dan Arsip Rapat). HTML/CSS/JS statis di GitHub Pages, data di Supabase. Tanpa framework, tanpa `package.json`, tanpa langkah build. Cara memasang dan memakai ada di [README.md](README.md). Bila ada `RINGKASAN-SESI.md` (lokal, tidak ikut git), baca juga: isinya status terakhir dan pekerjaan yang belum selesai.

Nama ditulis **NALAR** (huruf besar semua) di aplikasi, dokumen, dan repo GitHub. Hanya folder lokal yang bernama `Nalar`. Alamat GitHub Pages peka huruf besar: `/NALAR/`.

## Jangan dilanggar

- **Repo ini publik.** Jangan commit data rapat, nama peserta, dokumen dinas, cadangan JSON, atau tangkapan layar berisi data. `.gitignore` tidak mencakup semua jenis file (mis. `.txt`, `.vtt`, `.json`, `.jpg`), jadi periksa `git status` dan sebut file satu per satu saat `git add`.
- `js/config.js` hanya boleh berisi publishable/anon key. `service_role`, password database, dan API key AI tidak boleh ada di kode.
- Push ke `main` langsung menayangkan aplikasi. Tidak ada tahap staging.
- Keamanan ditegakkan di database (RLS, GRANT, trigger). Menyembunyikan tombol di `app.js` bukan pengamanan.
- Jangan menguji finalisasi, paraf, atau addendum pada data asli: hasilnya permanen, dan rapat yang pernah final tidak bisa dihapus lagi.

## Peta kode

| Berkas | Isi |
|---|---|
| `js/app.js` | Semua tampilan dan alur. Router hash (`routes`), satu fungsi `view…` per halaman, `viewMeeting` memuat semua tab rapat |
| `js/docparse.js` | Baca PDF/Word/Excel/PowerPoint di browser, kenali jenis dokumen, urai undangan dan daftar hadir |
| `js/naskah.js` | Baca kartu dan isi surat Nadine (murni, tanpa DOM). Membuang naskah rahasia atau terbatas; jangan dilonggarkan |
| `js/ndreport.js` | Susun ND Laporan Rapat dari data, pratinjau, ekspor `.docx` |
| `js/config.js` | URL dan key Supabase, `APP_NAME`, `ORG_NAME`. `ping-supabase.yml` membaca URL dan key dari sini dengan `sed`; pertahankan bentuk barisnya |
| `supabase/schema.sql` | Seluruh skema dalam satu file yang aman dijalankan ulang |
| `supabase/functions/notulen-ai/index.ts` | Edge Function AI (Claude/Gemini), Deno |

Pustaka diambil dari CDN dengan versi terkunci: supabase-js di `app.js`, sisanya di `CDN` pada `docparse.js`. URL mammoth tertulis di kedua file; ubah bersamaan.

## Kebiasaan kode

- Teks antarmuka, komentar, pesan error, dan commit berbahasa Indonesia baku.
- Buat elemen dengan `h(tag, props, ...anak)`, bukan `innerHTML` berisi data pengguna.
- Panggilan Supabase dibungkus `run(...)` supaya error terlempar, lalu ditampilkan lewat `showError`.
- Aplikasi bisa tayang sebelum skema dijalankan. Tabel baru dibaca dengan `runOptional(...)` (hasil `null` bila tabel belum ada), supaya halaman rapat tidak gagal dimuat.
- Pilihan enum ada di tiga tempat yang harus sama: `check (...)` di `schema.sql`, label `L` di `app.js`, dan `NOTULEN_SCHEMA` di Edge Function.
- ND memakai `[@NomorND]` dan `[@TanggalND]` apa adanya; Nadine yang mengisinya.

## Mengubah database

1. Ubah `supabase/schema.sql`. File harus tetap aman dijalankan ulang di atas data yang ada (`if not exists`, `drop ... if exists`, `create or replace`).
2. Tabel baru perlu RLS, policy, dan GRANT di bagian 9. Bila berisi data rapat, tambahkan juga trigger audit dan kunci final, serta masukkan ke ekspor cadangan di `viewAdmin`.
3. `meeting_snapshot` didefinisikan dua kali; yang berlaku adalah definisi terakhir (bagian 7). Mengubah isinya, atau menambah kolom pada tabel yang ikut di dalamnya, mengubah sidik digital: notulen yang sudah final akan terbaca TIDAK COCOK. Bicarakan dulu dengan pengguna.
4. Data yang boleh menyusul setelah final (seperti `signed_minutes`, addendum, dan paraf) disimpan di tabel append-only sendiri, di luar `meeting_snapshot` dan `trg_lock`.
5. Jalankan skill `uji-skema`.
6. Pengguna sendiri yang menjalankan file itu di SQL Editor Supabase.

## Memeriksa perubahan

```bash
for f in js/*.js; do node --input-type=module --check < "$f" && echo "ok $f"; done
```

```bash
node --test tests/naskah.test.mjs
```

```bash
.claude/skills/uji-skema/scripts/uji-skema.sh
```

```bash
python3 -m http.server 8000
```

Server lokal memakai database Supabase yang **asli**; perlakukan setiap simpan sebagai data sungguhan.
