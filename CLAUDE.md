# NALAR

Aplikasi web arsip rapat (Notulen, Agenda, Laporan, dan Arsip Rapat). HTML/CSS/JS statis di GitHub Pages, data di Supabase. Tanpa framework, tanpa `package.json`, tanpa langkah build. Cara memasang dan memakai ada di [README.md](README.md). Bila ada `RINGKASAN-SESI.md` (lokal, tidak ikut git), baca juga: isinya status terakhir dan pekerjaan yang belum selesai.

Nama ditulis **NALAR** (huruf besar semua) di aplikasi, dokumen, dan repo GitHub. Hanya folder lokal yang bernama `Nalar`. Alamat aplikasi: `https://nalar.work/` (berkas `CNAME`, diatur lewat setelan GitHub Pages; jangan dihapus). Alamat lama `https://okiprakasa.github.io/NALAR/` peka huruf besar dan dialihkan ke sana. Semua jalur berkas di aplikasi harus relatif supaya berjalan di kedua alamat.

## Jangan dilanggar

- **Repo ini publik.** Jangan commit data rapat, nama peserta, dokumen dinas, cadangan JSON, atau tangkapan layar berisi data. `.gitignore` tidak mencakup semua jenis file (mis. `.txt`, `.vtt`, `.json`, `.jpg`), jadi periksa `git status` dan sebut file satu per satu saat `git add`.
- `js/config.js` hanya boleh berisi publishable/anon key. `service_role`, password database, dan API key AI tidak boleh ada di kode.
- Push ke `main` langsung menayangkan aplikasi. Tidak ada tahap staging.
- Keamanan ditegakkan di database (RLS, GRANT, trigger). Menyembunyikan tombol di `app.js` bukan pengamanan.
- Jangan menguji finalisasi, paraf, atau addendum pada data asli: hasilnya permanen, dan rapat yang pernah final tidak bisa dihapus lagi.

## Keamanan

- Rahasia hanya di Supabase Secrets atau `.env`. Jangan menaruhnya di kode, frontend, log, uji, dokumen, atau commit, dan jangan menampilkannya di chat.
- API berbayar hanya dipanggil dari server, dengan login, kuota (`pakai_kuota_ai`), dan batas panjang masukan.
- Tabel baru: tutup dulu, baru buka seperlunya, lalu uji sebagai pengguna lain.
- Tidak ada data kantor atau data pribadi di repo, termasuk di data contoh.
- Di awal sesi, pastikan `git config core.hooksPath` berisi `.githooks`. Jangan memakai `--no-verify`.
- Sebelum tayang: `node alat/cek-rahasia.mjs`. Jangan tayang bila ada RAHASIA atau BELUM LENGKAP.
- Bila sebuah fitur hanya bisa jalan dengan membuka rahasia di browser, berhenti dan tanya.

## Peta kode

| Berkas | Isi |
|---|---|
| `js/app.js` | Semua tampilan dan alur. Router hash (`routes`), satu fungsi `view…` per halaman, `viewMeeting` memuat semua tab rapat |
| `js/docparse.js` | Baca PDF/Word/Excel/PowerPoint di browser (OCR untuk halaman gambar dan huruf acak), kenali jenis dokumen, urai undangan, daftar hadir, dan transkrip. Semua file dibaca lewat `extractText`, yang menahan teks naskah rahasia atau terbatas; jangan dilonggarkan |
| `js/naskah.js` | Baca kartu dan isi surat Nadine (murni, tanpa DOM). Membuang naskah rahasia atau terbatas; jangan dilonggarkan |
| `js/tim.js` | Aturan kecil tim topik, isian PIC, dan jenjang unit (murni, tanpa DOM) |
| `js/linimasa.js` | Urutan lini masa topik, letak titik Perjalanan topik, label waktu peristiwa, dan dugaan jenis dokumen (murni, tanpa DOM) |
| `js/cari.js` | Pencocokan kata, penandaan, dan saran tanggal terdekat untuk pencarian di dalam halaman (murni, tanpa DOM) |
| `js/jadwal.js` | Status rapat (dijadwalkan, ditunda, dibatalkan, sudah berlangsung), nomor urutnya, rapat mendatang, dan kapan posisi terkini ditanyakan (murni, tanpa DOM) |
| `js/ketentuan.js` | Isi halaman Ketentuan dan privasi (murni). Bila aplikasi mulai mengirim data ke layanan baru, menyimpan jenis data baru, atau mengubah hak akses, ubah isinya dan `VERSI_KETENTUAN` |
| `js/ndreport.js` | Susun ND Laporan Rapat dari data, pratinjau, ekspor `.docx` |
| `js/config.js` | URL dan key Supabase, `APP_NAME`, `ORG_NAME`, domain email yang boleh mendaftar, serta lokasi server dan kontak privasi untuk halaman ketentuan. `ping-supabase.yml` membaca URL dan key dari sini dengan `sed`; pertahankan bentuk barisnya |
| `supabase/schema.sql` | Seluruh skema dalam satu file yang aman dijalankan ulang |
| `supabase/functions/notulen-ai/index.ts` | Edge Function AI (Claude/Gemini), Deno |
| `alat/pratinjau.mjs` | Server lokal dengan tiruan Supabase dan data fiktif, untuk melihat tampilan |
| `alat/coba.mjs` | Memakai pratinjau seperti orang biasa (lihat, ketuk, ketik, gulir) dari terminal. Dipakai agen `penguji-awam` |

Pustaka diambil dari CDN dengan versi terkunci: supabase-js di `app.js`, sisanya di `CDN` pada `docparse.js` beserta sidiknya (`SIDIK`). SheetJS disalin di `pustaka/`. Alamat baru, juga alamat Supabase, harus ikut ditambahkan ke Content-Security-Policy di `index.html`.

## Kebiasaan kode

- Jangan menyebut nama unit tertentu di aplikasi (halaman masuk, bilah atas, contoh isian). NALAR bisa dipakai unit lain. Nama unit hanya muncul di kop cetakan dan ND, dari isian admin.
- Di layar, status `final` ditulis "Sudah disahkan" dan `draft` ditulis "Belum disahkan"; tombolnya "Sahkan notulen". Cetakan notulen tetap memakai FINAL dan DRAFT. Status rapat disimpan di `meeting_schedules`, di luar `meeting_snapshot`; tanpa catatan, statusnya mengikuti tanggal rapat. Sebutan "Rapat ke-N" selalu lewat `sebutRapat`, karena rapat yang dibatalkan tidak bernomor.
- Teks antarmuka, komentar, pesan error, dan commit berbahasa Indonesia baku.
- Buat elemen dengan `h(tag, props, ...anak)`, bukan `innerHTML` berisi data pengguna.
- Panggilan Supabase dibungkus `run(...)` supaya error terlempar, lalu ditampilkan lewat `showError`.
- Isi topik hanya boleh diubah anggota timnya. Tombol ubah memakai `bisaIsi(topicId)` atau `T.editable`, bukan `isEditor()`. Pilihan topik di formulir diambil lewat `topikIsian()`.
- Topik baru disimpan dengan `id` dari `crypto.randomUUID()` tanpa `.select()`: pembuatnya baru menjadi anggota setelah barisnya tersimpan, jadi `insert ... returning` ditolak RLS.
- Aplikasi bisa tayang sebelum skema dijalankan. Tabel baru dibaca dengan `runOptional(...)` (hasil `null` bila tabel belum ada), supaya halaman rapat tidak gagal dimuat.
- Pilihan enum ada di tiga tempat yang harus sama: `check (...)` di `schema.sql`, label `L` di `app.js`, dan `NOTULEN_SCHEMA` di Edge Function.
- ND memakai `[@NomorND]` dan `[@TanggalND]` apa adanya; Nadine yang mengisinya.

## Mengubah database

1. Ubah `supabase/schema.sql`. File harus tetap aman dijalankan ulang di atas data yang ada (`if not exists`, `drop ... if exists`, `create or replace`).
2. Tabel baru perlu RLS, policy di bagian 8D (bertumpu pada `visible_topics`, `writable_topics`, `visible_meetings`, `writable_meetings`), dan GRANT di bagian 9. Fungsi `security definer` melewati RLS, jadi keanggotaannya harus diperiksa di dalamnya. Bila berisi data rapat, tambahkan juga trigger audit dan kunci final, serta masukkan ke ekspor cadangan di `viewAdmin`.
3. `meeting_snapshot` didefinisikan dua kali; yang berlaku adalah definisi terakhir (bagian 7). Mengubah isinya, atau menambah kolom pada tabel yang ikut di dalamnya, mengubah sidik digital: notulen yang sudah final akan terbaca TIDAK COCOK. Bicarakan dulu dengan pengguna.
4. Data yang boleh menyusul setelah final (seperti `signed_minutes`, addendum, dan paraf) disimpan di tabel append-only sendiri, di luar `meeting_snapshot` dan `trg_lock`.
5. Jalankan skill `uji-skema`.
6. Pengguna sendiri yang menjalankan file itu di SQL Editor Supabase.

## Memeriksa perubahan

```bash
for f in js/*.js; do node --input-type=module --check < "$f" && echo "ok $f"; done
```

```bash
node --test tests/*.test.mjs
```

```bash
.claude/skills/uji-skema/scripts/uji-skema.sh
```

Ketiganya juga berjalan di GitHub setiap push (`.github/workflows/uji.yml`), tetapi hasilnya baru keluar setelah aplikasi tayang. Jalankan dulu yang terkait di komputer ini.

```bash
node alat/pratinjau.mjs
```

Pratinjau memakai data fiktif dan menolak semua simpanan. Bila `js/app.js` memakai tabel atau jenis saringan baru, tambahkan di sana juga. Tambahkan `?sebagai=editor` (atau `pembaca`, `atasan`, `rekan`) sebelum `#` untuk melihatnya sebagai pengguna lain. `python3 -m http.server 8000` memakai database Supabase yang **asli**; perlakukan setiap simpan sebagai data sungguhan.

## Wajib ditinjau

Sebelum push, panggil agen `peninjau` bila yang berubah:

- `supabase/`. Bila `schema.sql` berubah, `uji-skema` harus lulus dulu.
- `js/naskah.js`, serta `extractText` dan `pdfText` di `js/docparse.js`
- alur simpan, finalisasi, dan paraf di `js/app.js`: panggilan `insert`, `update`, `upsert`, `delete`, `rpc`, atau `storage`, serta fungsi yang menyiapkan datanya (`finalize`, `reopen`, `doAck`, `addAmend`, `uploadSigned`, `saveReport`, `pickAndAnalyze`, `saveAnalyzedItems`, `saveTopicDocs`, `lettersFromFiles`, `pasteLetters`, `readLetter`), serta tim dan hak akses (`newTopic`, `tambahAnggota`, `jawabPermintaan`, `tabTim`, `cabutTopik`)

Urutan periksa:

1. celah RLS, GRANT, atau policy
2. rapat final masih bisa diubah, atau sidik digitalnya berubah
3. naskah rahasia atau terbatas ikut tersimpan
4. data rapat atau kunci rahasia masuk repo

Supaya hemat: panggil sekali saja, setelah semua perubahan selesai dan ujinya lulus. Sebutkan berkas yang berubah, maksudnya, dan hasil ujinya; agen membaca diff sendiri dan tidak mengulang uji. Setelah temuan diperbaiki, lanjutkan agen yang sama dengan nomor temuannya, jangan memanggil yang baru. Perubahan teks, dokumen, atau tampilan saja tidak perlu ditinjau.

## Uji orang awam

Agen `penguji-awam` mencoba aplikasi sebagai pegawai yang belum pernah memakainya, lalu melaporkan di mana ia bingung. Panggil bila pengguna memintanya, atau setelah alur atau istilah di layar banyak berubah; tidak perlu untuk setiap push. Jalankan `alat/pratinjau.mjs` dulu. Sebutkan tugasnya dengan bahasa sehari-hari; jangan menyebut nama tombol, tab, atau letaknya, karena itu membocorkan jawabannya. Temuannya dugaan dari satu penguji tiruan: cocokkan dengan layar sebelum mengubah apa pun.

## Tampilan

- Sebelum push, panggil agen `penata-tampilan` (periksa) bila tata letak satu halaman atau lebih berubah. Sebutkan halaman dan tab yang berubah; hanya itu yang dipotret.
- Memotret hanya lewat `alat/pratinjau.mjs`, jangan dari `http.server`. Jalankan di latar belakang, potret, lalu hentikan. Daftar halaman dan tabnya tercetak saat server mulai. Alamat harus diapit tanda kutip:

```bash
node ~/.claude/alat/potret.mjs "http://localhost:8899/#/topic/utama?tab=letters" "#/meeting/draf?tab=files" --tema=terang,gelap
```

- Acuan: variabel di awal `css/style.css`. Tampilan cetak dan ND tidak boleh ikut berubah; bila `css/style.css` berubah, potret juga `#/meeting/final/print` dan `#/meeting/final?tab=report`.
