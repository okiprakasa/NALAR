<p align="center"><img src="assets/logo.png" alt="Logo NALAR" width="120"></p>

<h1 align="center">NALAR</h1>

<p align="center"><b>N</b>otulen, <b>A</b>genda, <b>L</b>aporan, dan <b>A</b>rsip <b>R</b>apat</p>

<p align="center"><a href="https://nalar.work/"><b>Buka aplikasi</b></a> · <a href="#cara-memasang-20-menit-sekali-saja">Cara memasang</a> · <a href="#alur-pemakaian">Cara memakai</a></p>

NALAR menyimpan seluruh perjalanan rapat di satu tempat: **siapa mengusulkan, siapa setuju atau tidak setuju, siapa memutuskan**, dan apa tindak lanjutnya. Rapat dikelompokkan per **topik**, sehingga pengganti atau anggota baru bisa mengikuti ceritanya dari rapat pertama sampai terakhir.

- **Mulai dari dokumen.** Unggah undangan, transkrip, materi, dan daftar hadir sekaligus; info rapat terisi otomatis.
- **Laporan siap pakai.** Susun Nota Dinas laporan rapat (.docx) dari data yang sudah dicatat, dengan atau tanpa AI.
- **Bisa dibuktikan.** Notulen final terkunci di database, punya sidik digital SHA-256, dan setiap perubahan tercatat di jejak audit.

| Perjalanan satu topik | Usulan, sikap, dan keputusan |
|---|---|
| ![Halaman topik dengan lini masa tiga rapat](assets/tampilan-topik.jpg) | ![Tab pembahasan dengan usulan, sikap peserta, dan keputusan](assets/tampilan-keputusan.jpg) |

*Gambar memakai data contoh.*

**Isi:** [Fitur](#fitur) · [Cara memasang](#cara-memasang-20-menit-sekali-saja) · [Memperbarui](#memperbarui-ke-versi-terbaru) · [Alur pemakaian](#alur-pemakaian) · [Batasan](#batasan-yang-perlu-diketahui) · [Perawatan](#perawatan-penting-untuk-paket-gratis) · [Pengembangan](#pengembangan)

**Biaya: Rp0.**
- Tampilan web di-hosting di **GitHub Pages** (gratis).
- Login, database, dan file disimpan di **Supabase Free** (gratis: database 500 MB, file 1 GB, maks 50 MB per file).

```
Browser ──► GitHub Pages (HTML/JS statis)
   │
   └──► Supabase: Auth (login) · Postgres (data + audit) · Storage (file materi, privat)
```

Repo GitHub hanya berisi **kode**. Data rapat tersimpan di Supabase dan hanya bisa diakses pengguna yang sudah login dan disetujui admin. Isi tiap topik hanya terbuka bagi timnya, pimpinan unitnya, dan admin.

---

## Fitur

| Kebutuhan | Fitur |
|---|---|
| Alur yang jelas untuk pengganti | Halaman **Topik** dibuka dengan **posisi terkini** yang bertanggal, isu yang belum terjawab, dan tenggat terdekat. Di bawahnya: latar belakang, lini masa, rekap seluruh keputusan, tindak lanjut, dan daftar pihak yang terlibat |
| **Tim topik** | Pembuat topik memilih rekan dan atasannya. Hanya anggota tim yang bisa mengisi. Pengguna lain melihat judul dan nama timnya, lalu bisa minta bergabung; satu anggota cukup untuk menyetujui. Setiap penambahan dan pengeluaran anggota tercatat |
| Unit dan pimpinan | Admin menyusun jenjang unit. Pimpinan unit bisa membaca semua topik di unitnya dan unit di bawahnya tanpa menjadi anggota tim |
| Status rapat | Dijadwalkan, ditunda, dibatalkan, atau sudah berlangsung, beserta alasannya. Rapat yang ditunda atau dibatalkan tidak bisa disahkan, dan yang dibatalkan tidak dihitung dalam urutan rapat. Setelah disahkan, statusnya terkunci |
| Pengingat di Beranda | **Rapat mendatang** memuat rapat yang dijadwalkan di topik Anda, dan **Tugas saya** memuat tindak lanjut yang penanggung jawabnya Anda. Keduanya diurutkan dari yang paling dekat |
| Penanggung jawab (PIC) | Dipilih dari anggota tim, atau diketik untuk orang dan unit lain. Hanya anggota tim yang dipilih dari daftar yang mendapat pengingat di Berandanya |
| Data undangan | Tiap surat undangan bisa memuat siapa yang mengundang, siapa yang diundang, petunjuk disposisinya, dan berkasnya |
| Surat yang sama di topik lain | Saat nomor surat sudah dicatat topik lain, NALAR mengingatkan. Anda bisa minta bergabung ke topik itu atau tetap mencatatnya sendiri. Klik nomornya untuk melihat topik mana saja dan siapa pembuatnya; isinya tetap tertutup |
| Perjalanan topik | Di Gambaran umum, rapat, peristiwa, dan dokumen terpilih tampil sebagai satu garis berkelok yang bisa diketuk atau diputar dari awal sampai yang terbaru |
| Lini masa topik | Rapat, naskah, peristiwa lain (aturan mulai berlaku, berita, kesepakatan lisan), dan dokumen terpilih dalam satu urutan waktu, bisa disaring menurut jenisnya |
| Isu yang belum terjawab | Pertanyaan, siapa yang berwenang menjawab, statusnya, catatan perkembangannya, dan rapat atau surat yang menjawabnya. Isu hanya bisa ditutup bila jawaban dan tanggalnya diisi |
| Dokumen topik | File yang bukan milik satu rapat (bahan paparan, konsep surat, data, salinan aturan). File yang berubah disimpan sebagai versi baru; versi lama tetap bisa dibuka |
| Notulensi lengkap | Info rapat, tujuan, ringkasan eksekutif, notulensi, peserta & kehadiran |
| Siapa mengusulkan / setuju / menolak | Per agenda: **usulan** (pengusul, alasan, hasil) → **sikap tiap peserta** (setuju, setuju bersyarat, tidak setuju, abstain + alasan) |
| Siapa memutuskan & menyimpulkan | Paling sedikit satu **keputusan atau kesimpulan** wajib ada sebelum notulen disahkan. Keputusan harus mencatat siapa yang memutuskan atau membacakannya; kesimpulan boleh tanpa nama. Rincian pembahasannya boleh dilewati |
| Posisi terkini setelah rapat | Setelah notulen disahkan, NALAR menawarkan menulis posisi terkini topiknya, diawali kesimpulan rapat itu. Boleh dilewati |
| Transkrip | Unggah .docx/.txt/.vtt/.srt, lalu petakan "Speaker 1" ke nama peserta. Transkrip bisa dicari kata per kata |
| Materi | Unggah file (PDF, PPTX, XLSX, foto, dll.) ke penyimpanan privat |
| Pencarian | Mencari di rapat, agenda, usulan, keputusan, tindak lanjut, isi transkrip, dan **isi dokumen/materi** |
| Rangkaian rapat | Tab Lini masa menampilkan urutan rapat (rapat ke-n, tanggal, jarak hari, jumlah keputusan/kesimpulan, sudah atau belum disahkan). Klik untuk melompat ke ringkasan rapat tersebut |
| Unggah langsung | Undangan/ND (PDF Nadine atau Word), materi (Word, Excel, PowerPoint, PDF), transkrip (TXT/Word/VTT), daftar hadir, dan foto bisa diunggah sekaligus. Jenis dokumen dikenali otomatis dan isinya dibaca di browser, termasuk PDF hasil pindai (OCR). Naskah bertanda rahasia atau terbatas ditolak; bila tandanya tidak bisa diperiksa otomatis, Anda diminta memastikannya. File yang isinya sama persis ditandai |
| Info rapat otomatis | Dari undangan/ND terbaca: nomor, tanggal surat, hal, penerima, hari/tanggal, jam, tempat/tautan, agenda, pimpinan rapat, dan penandatangan. **Rapat dari dokumen** langsung membuat rapat baru dari undangan |
| **Naskah Nadine per topik** | Salin kartu surat dari daftar Nadine, lalu tekan Ctrl+V di Beranda atau halaman topik. Surat dikumpulkan menurut **tag**, surat yang sama tidak dicatat dua kali, dan undangan yang jadwalnya berubah ditandai. Tersusun di laci arsip 3D yang bisa digeser menurut waktu. Naskah yang terbaca bertanda rahasia atau terbatas dibuang |
| Panduan menyalin | Jendela **Tempel dari Nadine** memuat gambar bergerak: bagian mana yang diblok, dari mana sampai mana, lalu disalin dan ditempel |
| Cari naskah dan dokumen | Satu kotak cari dan saringan jenis di tab Naskah & dokumen. Sumber jawaban dan catatan isu juga dipilih dari daftar yang bisa dicari |
| Surat dari PDF | Beberapa surat PDF atau Word sekaligus: nomor, hal, tanggal, jenis, dan urgensinya diisi dari isinya, lalu diperiksa sebelum disimpan. Tanpa AI. Berkasnya ikut disimpan bila dicentang. Surat yang sudah tercatat dilewati, dan yang bertanda rahasia atau terbatas ditolak. |
| Masukkan isi surat | Dari PDF atau Word, tanpa AI: undangan menjadi rapat baru, perubahan jadwal memperbarui rapat draf, penundaan atau pembatalan mengubah statusnya, dan hasil rapat memberi usulan tindak lanjut beserta PIC dan tenggatnya. Semuanya diperiksa dulu sebelum disimpan, dan berkasnya hanya ikut disimpan bila dicentang |
| Daftar hadir otomatis | Daftar kehadiran (ekspor aplikasi kehadiran Kemenkeu) diubah menjadi daftar peserta (nama, unit, luring/daring) |
| ✨ Notulen oleh AI | Claude atau Gemini membaca transkrip, undangan, materi, dan ringkasan rapat sebelumnya, lalu menyusun draf ringkasan, notulensi, pemetaan "Speaker 1 → nama", agenda, usulan dan sikap peserta, keputusan, dan tindak lanjut. Hasil **ditinjau dulu** sebelum disimpan |
| **ND Laporan Rapat (.docx)** | Format Nota Dinas laporan rapat (kop, Yth/Dari/Sifat/Lampiran/Hal/Tanggal, butir 1./a./1), penutup, tanda tangan elektronik, lampiran tabel opsional). Bisa disusun dari data rapat **tanpa AI** atau **dengan AI**, diedit, lalu diunduh. `[@NomorND]` dan `[@TanggalND]` dipertahankan untuk Nadine |
| Cetak | Notulen formal siap cetak atau simpan sebagai PDF, lengkap dengan kolom tanda tangan dan hash |

### Fitur bukti / validitas hukum

1. **Pengesahan + kunci.** Setelah notulen disahkan (final), database **menolak** perubahan apa pun pada isi notulen. Ini ditegakkan oleh trigger di database, bukan hanya oleh tampilan.
2. **Sidik digital SHA-256.** Saat finalisasi, server membuat *snapshot* seluruh isi notulen beserta hash-nya. Tombol **Verifikasi** menghitung ulang hash untuk membuktikan isinya belum berubah.
3. **Jejak audit berantai hash.** Setiap tambah/ubah/hapus tercatat otomatis: siapa, kapan, nilai lama, dan nilai baru. Setiap catatan terhubung ke hash catatan sebelumnya, sehingga perubahan diam-diam langsung terdeteksi lewat menu Admin → *Verifikasi rantai audit*. Tabel audit juga tidak bisa diubah atau dihapus.
4. **Hash setiap file.** Menu *Cek keaslian file* membuktikan apakah sebuah file identik dengan yang dulu diunggah.
5. **Koreksi (addendum).** Salah catat setelah final dibetulkan lewat tombol **Tambah koreksi**. Koreksi bersifat permanen, notulen asli tidak ditimpa, dan di cetakan ditulis sebagai *Addendum*.
6. **Paraf elektronik.** Peserta yang punya akun bisa menyatakan setuju atas versi (hash) notulen tertentu.
7. **Notulen bertanda tangan.** Pindaian cetakan yang sudah ditandatangani bisa diunggah setelah final tanpa mengubah sidik digital. Setiap pindaian mencatat hash versi yang ditandatangani dan tidak bisa diubah atau dihapus.
8. **Buka kembali** hanya bisa dilakukan admin, wajib dengan alasan. Tindakan ini tercatat di audit, dan snapshot lama tetap tersimpan.

> Catatan: aplikasi ini memperkuat pembuktian (siapa, kapan, isi apa), tetapi tidak menggantikan notulen bertanda tangan basah atau tanda tangan elektronik tersertifikasi. Praktik terbaik: setelah final, cetak notulen, tandatangani, pindai, lalu unggah di tab **Materi & file → Notulen bertanda tangan**.

---

## Cara memasang (±20 menit, sekali saja)

### 1. Buat project Supabase
1. Daftar di <https://supabase.com>, lalu klik **New project**. Pilih region **Southeast Asia (Singapore)** dan simpan password database Anda.
2. Buka **SQL Editor → New query**, tempel seluruh isi [`supabase/schema.sql`](supabase/schema.sql), lalu klik **Run**. Hasilnya harus "Success". *(Setiap kali file ini diperbarui, cukup jalankan ulang seluruhnya; aman diulang.)*
3. Buka **Project Settings → API** dan salin **Project URL** serta **publishable key** (pada project lama bernama *anon public key*).

### 2. Isi konfigurasi
Edit `js/config.js`:
```js
export const SUPABASE_URL = 'https://abcdxyz.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_...';
export const ORG_NAME = ''; // opsional; nama unit di kop cetakan lebih mudah diisi lewat menu Admin
```
Ganti juga alamat Supabase di baris `Content-Security-Policy` pada `index.html` dengan alamat yang sama. Bila berbeda, browser menolak menghubungi database.

*Publishable/anon key memang aman ditaruh di repo publik karena semua akses dilindungi Row Level Security. Jangan pernah memasukkan secret key atau `service_role` key.*

### 3. Upload ke GitHub & aktifkan GitHub Pages
```bash
cd Nalar                # folder berisi kode ini
git init && git add . && git commit -m "NALAR"
git branch -M main
git remote add origin https://github.com/USERNAME/NALAR.git
git push -u origin main
```
Lalu di GitHub buka **Settings → Pages → Source: Deploy from a branch → main / (root) → Save**. Tunggu 1–2 menit. Aplikasi bisa diakses di `https://USERNAME.github.io/NALAR/`.

Berkas `CNAME` di repo ini berisi domain `nalar.work`. Hapus berkas itu dari salinan Anda, atau ganti isinya bila memakai domain sendiri.

> `.gitignore` sudah mencegah folder `ContohTopicPelatihanCPO/` dan file dokumen (.docx/.pdf/.pptx/.xlsx) ikut ter-upload ke GitHub, tetapi tidak mencakup jenis lain seperti .txt, .vtt, .json, dan .jpg. Periksa `git status` sebelum commit. Repo GitHub Pages gratis harus publik, jadi **jangan commit data rapat**. Unggah data lewat aplikasi.

### 4. Atur alamat login di Supabase
**Authentication → URL Configuration**:
- **Site URL**: `https://USERNAME.github.io/NALAR/`
- **Redirect URLs**: tambahkan alamat yang sama.

Bila memakai domain sendiri, isi keduanya dengan alamat domain itu.

Ini diperlukan agar tautan konfirmasi email dan reset password kembali ke aplikasi Anda. Huruf besar dan kecil harus persis sama, dan kedua isian ini perlu diperbarui setiap kali nama repo diganti.

### 5. (Opsional) Aktifkan AI penyusun notulen

Fitur AI berjalan di **Supabase Edge Function** (gratis). API key disimpan di server dan tidak pernah terlihat di browser.

1. **Ambil API key**, salah satu atau keduanya:
   - **Claude**: <https://console.anthropic.com> → API Keys. Berbayar per pemakaian, kira-kira Rp2–10 ribu per rapat tergantung panjang transkrip. Kualitas bahasa kedinasan paling baik. Data API tidak dipakai untuk melatih model.
   - **Gemini**: <https://aistudio.google.com/apikey>. Ada kuota gratis harian. Pada tier gratis, Google dapat memakai isi yang dikirim untuk meningkatkan produknya, jadi pertimbangkan sebelum memproses dokumen sensitif.
2. Supabase → **Edge Functions → Secrets → Add new secret**:
   - `ANTHROPIC_API_KEY` = key Claude
   - `GEMINI_API_KEY` = key Gemini
   - (opsional) `CLAUDE_MODEL` (bawaan `claude-opus-5-5`), `GEMINI_MODEL` (bawaan `gemini-2.5-flash`)
3. Supabase → **Edge Functions → Deploy a new function → Via Editor**. Beri nama **`notulen-ai`**, hapus contoh kodenya, tempel seluruh isi [`supabase/functions/notulen-ai/index.ts`](supabase/functions/notulen-ai/index.ts), lalu klik **Deploy**.
   *(Alternatif lewat CLI: `supabase functions deploy notulen-ai`)*
4. Di aplikasi: **Admin → Pengaturan → Mesin AI bawaan** pilih Claude atau Gemini. Isi juga default ND (Yth., Dari, jabatan dan nama penandatangan).

Pemakaian dibatasi 20 kali per orang dan 100 kali untuk semua pengguna setiap hari; ubah angkanya di fungsi `pakai_kuota_ai` pada `schema.sql`. Pasang juga batas biaya di dasbor penyedia AI.

Catatan: batas waktu Edge Function paket gratis adalah 150 detik. Transkrip rapat sepanjang ±2–3 jam biasanya masih cukup. Kalau sering gagal karena waktu habis, set secret `CLAUDE_MODEL` ke `claude-sonnet-5-5` (lebih cepat dan lebih murah).

### 6. Periksa halaman ketentuan
Halaman **Ketentuan dan privasi** (`#/ketentuan`) terbuka untuk umum, dan setiap pengguna harus menyetujuinya: pendaftar baru saat mendaftar, akun lama saat pertama kali masuk. Versi dan waktu persetujuannya tercatat di Supabase (**Authentication > Users**, bagian metadata pengguna). Bila tanggal `VERSI_KETENTUAN` diubah, semua pengguna diminta menyetujuinya lagi. Isinya ada di [`js/ketentuan.js`](js/ketentuan.js). Sebelum dipakai:
- cocokkan isinya dengan keadaan dan aturan di instansi Anda. Teks bawaannya bukan nasihat hukum, jadi mintalah unit hukum atau petugas pelindungan data memeriksanya,
- isi `DOMAIN_EMAIL` di `js/config.js` bila hanya email instansi tertentu yang boleh mendaftar, atau kosongkan. Ini saringan di halaman daftar, bukan pengaman: akun dari luar domain tetap tertahan sampai disetujui admin, dan ditandai di menu **Admin**,
- isi `WILAYAH_DATA` (lokasi server Supabase) dan, bila ada, `KONTAK_PRIVASI` di `js/config.js`. Kontak itu terlihat oleh siapa saja.

### 7. Akun pertama = admin
Buka aplikasi lalu **Daftar akun baru**. **Pengguna pertama otomatis menjadi Admin.** Pengguna berikutnya mendaftar sendiri dengan status *menunggu*, lalu admin menyetujuinya di menu **Admin** sebagai:
- **Pembaca**: hanya membaca topik yang diikutinya
- **Editor / Notulis**: membuat topik, serta mengisi dan mengesahkan notulen di topik yang diikutinya
- **Pimpinan unit**: seperti Editor, ditambah membaca semua topik di unitnya dan unit di bawahnya
- **Admin**: membaca semua topik, mengelola pengguna dan unit, serta membuka kembali rapat final. Untuk mengisi atau menghapus sebuah topik, admin juga perlu menjadi anggota timnya

Susun unitnya di **Admin → Unit**, lalu pilih unit tiap orang di **Admin → Pengguna**. Tanpa itu, pimpinan unit belum melihat topik di luar timnya. Bila ada yang pindah tugas, tekan **Cabut dari topik** pada namanya.

### Memasang di layar HP
Di halaman masuk atau **Profil**, ketuk **Pasang aplikasi**. Bila browser tidak menawarkan pemasangan langsung (misalnya di iPhone), petunjuknya ditampilkan. Aplikasi tetap memerlukan internet.

### Memperbarui ke versi terbaru
1. Ambil kode terbaru, lalu push ke repo Anda. GitHub Pages menayangkannya dalam 1–2 menit.
2. Bila [`supabase/schema.sql`](supabase/schema.sql) ikut berubah, unduh cadangan dari halaman **Admin**, lalu jalankan ulang seluruh file itu di **SQL Editor**. Data dan notulen final yang sudah ada tidak berubah.
3. Bila fitur AI dipakai dan [`index.ts`](supabase/functions/notulen-ai/index.ts) berubah, pasang ulang Edge Function-nya.

Lakukan berurutan: tampilan baru tetap berjalan dengan database lama, tetapi tampilan lama tidak bisa membuat topik di database baru.

**Saat tim topik pertama kali dipasang,** pembuat dan semua orang yang pernah mengisi sebuah topik otomatis menjadi anggotanya. Akun Pembaca dan orang yang hanya memberi paraf tidak ikut, jadi topiknya tertutup bagi mereka sampai dimasukkan ke tim. Unit topik lama masih kosong; aturlah di **Admin → Unit**.

---

## Alur pemakaian

Punya satu folder berkas perkara dan ingin menjadikannya topik? Ikuti [PANDUAN.md](PANDUAN.md).

### Mengumpulkan surat Nadine per topik
1. Di Nadine, saring daftar disposisi atau konsep dengan tagnya (ikon corong > Filter > Tag ND), blok kartunya dari nomor surat paling atas sampai baris TagND paling bawah, lalu salin. Daftarnya 10 kartu per halaman dan hanya memuat satu tahun terakhir, kecuali rentang tanggalnya diubah.
2. Di Beranda atau halaman topik, tekan **Ctrl+V** (Mac: Cmd+V). Di HP, ketuk **✉ Tempel dari Nadine** dulu.
3. Pilih topik untuk tiap tag, periksa daftarnya, lalu **Simpan**. Surat tanpa tag dilewati sampai topiknya dipilih atau dibuat. Surat bergembok (rahasia atau terbatas) dibuang bila gemboknya terbaca; bila tidak bisa diperiksa, misalnya saat menempel di HP, Anda diminta memastikannya dulu di Nadine.
4. Kartu dari tab Disposisi hanya memuat tanggal disposisi, jadi di NALAR tertulis "Didisposisikan". Untuk mendapat tanggal surat dan hal yang utuh, buka naskahnya di Nadine, salin panel **Metadata**, lalu tempel di halaman topik yang sama.
5. Surat yang tidak ada di Nadine tetapi ada PDF-nya: di tab **Naskah & dokumen**, klik **Surat dari PDF** dan pilih semua suratnya.
6. Di tab yang sama, buka rincian suratnya (tanda panah), lalu klik **Masukkan isi surat** pada undangan atau hasil rapat untuk mengambil jadwal dan tindak lanjutnya.
7. Bila rapatnya ditunda atau dibatalkan, buka halaman rapatnya, lalu pilih **Lainnya → Ubah status rapat**. Rapat yang ditunda bisa dijadwalkan lagi dari tombol di halaman yang sama.

### Cara cepat (dari dokumen)
1. Buka topik, lalu klik **⬆ Rapat dari dokumen**. Seret sekaligus undangan PDF dari Nadine, file transkrip (.docx/.txt), materi (.pptx/.xlsx/.docx/.pdf), dan daftar hadir.
2. Periksa jenis setiap dokumen, lalu periksa info rapat yang terisi otomatis dari undangan, kemudian **Simpan**.
3. Bila AI aktif, klik **✨ Ya, susun**. Tinjau draf (bagian "Perlu dicek notulis" berwarna merah), lalu **Simpan ke rapat**.
4. Periksa dan rapikan tab *Peserta* dan *Kesimpulan & pembahasan*.
5. Tab **Laporan ND**: klik **Susun dengan AI** atau **Susun dari data rapat**, sunting bila perlu, lalu **⬇ Unduh .docx** dan unggah ke Nadine.
6. Klik **Sahkan notulen**.
7. Bila perlu tanda tangan basah: **Cetak notulen**, tandatangani, pindai, lalu unggah di tab **Materi & file → Unggah pindaian**.

### Cara manual
1. Di Beranda, pilih **Buat baru → Topik baru**, misalnya *"Pelatihan Teknis Metode Pengujian CPO TA 2026"*. Isi **Latar belakang** selengkap mungkin, karena ini bagian pertama yang dibaca pengganti Anda.
2. Di halaman topik tersebut, pilih **Lainnya → Rapat manual**. Isi tanggal, pimpinan, notulis, dan nomor undangan.
3. Tab **Peserta**: tambah satu per satu, *tempel daftar* dari Excel, atau *salin dari rapat sebelumnya*.
4. Tab **Kesimpulan & pembahasan**: klik **+ Kesimpulan** dan tulis hasil rapatnya. Paling sedikit satu wajib ada sebelum notulen disahkan.
5. Bila perlu bukti yang rinci, di tab yang sama klik **+ Tambah agenda**, lalu untuk setiap agenda:
   - tulis jalannya pembahasan,
   - **+ Usulan**: pilih pengusul, isi usulan dan alasannya,
   - **Catat sikap peserta**: setuju / tidak setuju / abstain, beserta alasannya,
   - **+ Keputusan**: isi keputusan, siapa yang memutuskan, siapa yang menyimpulkan, dan dasar pertimbangannya.
6. Tab **Transkrip**: unggah file .docx hasil transkripsi, lalu klik **Petakan pembicara** (Speaker 1 → nama).
7. Tab **Materi & file**: unggah undangan, materi presentasi, daftar hadir, dan foto.
8. Isi **Ringkasan eksekutif**, lalu klik **Sahkan notulen**. Setelah itu tulis posisi terkini topiknya, atau pilih **Lewati**.
9. Tab **Tindak lanjut** tetap bisa diperbarui setelah final, dan semua perubahan tercatat.

Contoh dari folder `ContohTopicPelatihanCPO` (hanya ada di komputer pengelola, tidak ikut ke GitHub): setiap file *Undangan Rapat …* dipakai untuk **Rapat dari dokumen** bersama transkrip `Rapat-…-xxxx.docx` dan materi .pptx/.xlsx pada tanggal yang sama. *Daftar Peserta Sharing Session.pdf* terbaca sebagai 10 peserta.

> **Tentang AI dan keabsahan.** Hasil AI adalah **draf**. Setiap pemakaian AI tercatat (siapa, kapan, mesin/model, jumlah token) di tab *Riwayat & integritas*. Semua yang disimpan ke rapat juga tercatat di jejak audit atas nama pengguna yang menyetujuinya. Notulis tetap wajib memeriksa nama, atribusi (siapa mengusulkan/menyetujui/memutuskan), dan angka sebelum finalisasi.

---

## Batasan yang perlu diketahui

- **Setelah final, materi dan transkrip tidak bisa ditambahkan.** Yang masih bisa: pindaian notulen bertanda tangan, koreksi, paraf, dan status tindak lanjut.
- **Pindaian bertanda tangan bersifat permanen.** Periksa filenya sebelum mengunggah; yang keliru hanya bisa disusul dengan pindaian baru.
- **Rapat yang pernah final tidak bisa dihapus**, juga setelah dibuka kembali. Gunakan rapat contoh dengan hati-hati.
- **Judul topik terkunci** begitu ada rapat final di dalamnya.
- **PDF hasil pindai** dibaca dengan OCR di browser, paling banyak 20 halaman per file. Angka dan nomor bisa salah baca, jadi cocokkan dengan aslinya. Format lama .doc dan .ppt perlu disimpan ulang sebagai .docx dan .pptx.
- **Transkrip** dikenali per pembicara bila berbentuk `00:00:01 Speaker 1 …` atau `Nama: ucapan`. Bentuk `Speaker 1 00:00:01` dengan ucapan di baris berikutnya juga dikenali.
- **Judul topik dan nama timnya terlihat oleh semua pengguna** yang disetujui, dari unit mana pun. Jangan menulis hal yang peka di judul.
- **Semua anggota tim haknya sama**, termasuk mengeluarkan pembuat topik atau atasannya. Setiap perubahan tim tercatat.
- **Peserta rapat di luar tim tidak bisa memberi paraf** sampai dimasukkan ke tim topiknya.
- **Teks yang dihapus tetap tersimpan di jejak audit.** Jangan mengetik isi naskah rahasia atau terbatas.
- **Cadangan JSON** hanya bisa diunduh. Belum ada tombol untuk memulihkannya, dan file materi tidak termasuk di dalamnya.

---

## Perawatan (penting untuk paket gratis)

- **Project Supabase gratis akan di-*pause* jika tidak dipakai 7 hari.** Data tetap aman. Masuk ke dashboard Supabase lalu klik **Resume project** (paling lambat 1 tahun setelah di-pause). Untuk mengurangi risikonya, [`ping-supabase.yml`](.github/workflows/ping-supabase.yml) memanggil database tiga kali sehari lewat GitHub Actions. Ini tidak menjamin: bila ada email peringatan dari Supabase, buka project-nya di dashboard. GitHub juga mematikan jadwal ini setelah 60 hari tanpa aktivitas repo; aktifkan lagi di tab **Actions → Ping Supabase → Enable workflow**.
- **Cadangan:** paket gratis tidak menyediakan unduhan backup otomatis. Rutin buka **Admin → Cadangan → Unduh cadangan (JSON)**, misalnya tiap bulan atau setelah rapat penting, lalu simpan di tempat aman (Drive kantor, flashdisk). File materi bisa diunduh dari Supabase → Storage → `meeting-files`.
- **Email:** layanan email bawaan Supabase dibatasi beberapa email per jam. Jika pengguna banyak, atur SMTP sendiri di *Authentication → SMTP Settings* (mis. Gmail atau Resend gratis). Jangan mematikan "Confirm email": tanpa itu orang bisa mendaftar memakai email orang lain, dan admin tidak bisa membedakannya.

## Pengembangan

### Melihat tampilan dengan data fiktif
```bash
node alat/pratinjau.mjs
# buka http://localhost:8899
```
Tidak perlu akun dan tidak menyentuh Supabase. Semua simpanan ditolak.

### Menjalankan di komputer sendiri
```bash
python3 -m http.server 8000
# buka http://localhost:8000
```
Tambahkan `http://localhost:8000` ke *Redirect URLs* Supabase bila perlu. Halaman lokal tetap memakai database Supabase di `js/config.js`, jadi yang disimpan di sana adalah data sungguhan.

### Menguji skema database
Setelah mengubah `supabase/schema.sql`, uji dulu di Postgres sekali pakai (perlu Docker) sebelum menjalankannya di Supabase:
```bash
.claude/skills/uji-skema/scripts/uji-skema.sh
```

### Struktur
```
index.html            halaman utama
css/style.css         tampilan (mode terang/gelap, cetak)
js/config.js          URL & publishable key Supabase  ← diisi
js/app.js             logika aplikasi (tampilan, alur, AI, laporan)
js/docparse.js        pembaca PDF/Word/Excel/PowerPoint + pengurai undangan & daftar hadir
js/jadwal.js          status rapat dan nomor urutnya
js/ndreport.js        penyusun ND Laporan Rapat (pratinjau & .docx)
assets/               logo dan gambar README
supabase/schema.sql   tabel, keamanan (RLS), kunci final, audit berantai, storage
supabase/functions/notulen-ai/index.ts   Edge Function AI (Claude / Gemini)
.github/workflows/ping-supabase.yml      ping harian agar Supabase gratis tidak di-pause
pustaka/              pustaka yang disalin ke repo (SheetJS)
.github/workflows/keamanan.yml           mencari kunci rahasia setiap push
alat/cek-rahasia.mjs                     pemeriksa kunci rahasia, juga dipakai hook commit
.github/workflows/uji.yml                uji sintaks, pembaca naskah, dan skema setiap push
alat/pratinjau.mjs                       server lokal dengan data fiktif untuk melihat tampilan
CLAUDE.md             aturan dan peta kode untuk Claude Code
.claude/skills/uji-skema/                uji schema.sql di Postgres sekali pakai
```
