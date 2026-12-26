# Panduan: memasukkan satu topik ke NALAR

Panduan ini untuk Anda yang punya satu folder berisi surat, risalah, dan bahan rapat, lalu ingin menjadikannya satu topik di NALAR. Hasil akhirnya: orang yang baru bergabung bisa membuka topik itu dan langsung tahu sudah sampai mana, apa yang belum terjawab, dan siapa mengerjakan apa.

Anda perlu akun dengan peran **Editor** atau **Admin**. Contoh di panduan ini fiktif.

## 1. Pilah berkasnya dulu

Kerjakan ini sebelum membuka NALAR.

1. **Sisihkan naskah rahasia dan terbatas.** Periksa baris *Sifat* di kepala surat, lalu buka juga **lampirannya sampai halaman terakhir**. Surat bersifat Segera bisa melampirkan risalah bertanda RAHASIA. NALAR menolak naskah yang tandanya terbaca, tetapi jangan mengandalkan pemeriksaan itu saja.
2. **Sisihkan yang tidak perlu:** salinan ganda, konsep lama, dan surat yang salah folder.
3. **Jangan mencatat** nomor telepon, sandi rapat daring, atau data perusahaan yang tidak diperlukan untuk memahami perkaranya.
4. **Urutkan menurut tanggal.** Untuk tiap rapat, cari pasangannya: undangan (jadwal) dan risalah, berita acara, atau surat hasil rapat (isi).
5. **Tulis dulu isiannya di satu berkas**, misalnya di Word: daftar rapat, peserta, keputusan, surat, isu, dan tindak lanjut. Setelah itu tinggal menyalin ke formulir, dan tanggal atau nomor yang tidak cocok antarberkas ketahuan sejak awal. Simpan berkas itu bersama dokumen perkaranya.

Teks yang sudah disimpan lalu dihapus tetap ada di jejak audit, jadi pemilahan ini tidak bisa ditunda.

## 2. Buat topiknya

1. Di **Beranda**, pilih **Buat baru**, lalu **Topik baru**.
2. Isi **Judul topik**. Pakai nama perkaranya, bukan nama rapatnya. Judul terkunci setelah ada rapat yang disahkan, dan terlihat oleh semua pengguna NALAR, jadi jangan menulis hal yang peka di sini.
3. Isi **Deskripsi singkat** dengan satu kalimat.
4. Isi **Latar belakang** untuk orang yang belum tahu apa-apa: mengapa topik ini ada, siapa saja pihaknya, dasar aturannya, dan arti istilahnya.
5. Pilih **Rekan satu tim** dan **Atasan yang ikut tim**. Hanya tim yang bisa mengisi topik ini. Anggota lain bisa ditambahkan nanti di tab **Tim**.

> Contoh judul: *Penataan Katalog dan Rak Keliling Taman Baca*

## 3. Masukkan rapatnya, dari yang paling lama

Untuk rapat yang punya undangan PDF atau Word:

1. Di halaman topik, klik **Rapat dari dokumen**.
2. Pilih undangan beserta bahan rapatnya sekaligus.
3. Periksa jenis tiap dokumen dan info rapat yang terisi otomatis, lalu simpan.

Untuk rapat tanpa undangan, pilih **Lainnya**, lalu **Rapat manual**.

Setelah itu, lengkapi tiap rapat:

1. **Ringkasan eksekutif:** tiga atau empat kalimat tentang hasilnya, disertai sumbernya.
2. Tab **Peserta:** klik **Tempel daftar**, satu orang per baris dengan format `Nama ; Jabatan ; Unit`. Untuk rapat daring, pilih kehadiran **Hadir daring**.
3. Tab **Kesimpulan & pembahasan:** klik **+ Kesimpulan** dan tulis hasil rapatnya. Paling sedikit satu wajib ada; tanpa itu notulen tidak bisa disahkan. Bila hasilnya berupa keputusan, isi dulu pesertanya, pilih jenis **Keputusan**, lalu pilih siapa yang memutuskan. Rincian pembahasan di bawahnya boleh dilewati. Tulis nomor berita acara atau suratnya di **Dasar pertimbangan**.

Bila hasil rapat, pimpinan, atau jamnya tidak tertulis di berkas mana pun, kosongkan. Jangan menebak.

## 4. Masukkan surat-suratnya

Buka tab **Naskah & dokumen**. Bila tab ini atau tab **Isu** bertuliskan belum aktif, admin perlu menjalankan `supabase/schema.sql` terbaru lebih dulu; caranya ada di [README.md](README.md).

- **Surat dari Nadine:** klik **Tempel dari Nadine** dan ikuti gambar bergeraknya. Blok kartunya dari nomor surat paling atas sampai baris TagND paling bawah; jangan melewati kartu terakhir, karena tulisan di bawahnya bisa terbaca sebagai tag.
- **Surat berupa PDF atau Word:** klik **Surat dari PDF**, lalu pilih semua suratnya sekaligus. Nomor, hal, tanggal, jenis, dan urgensinya diisi dari isi surat. Cocokkan satu per satu, terutama nomor pada surat hasil pindaian, karena satu huruf bisa salah baca. Surat yang nomornya sudah tercatat dilewati. Berkasnya ikut disimpan hanya bila **Simpan juga berkasnya** dicentang; untuk undangan sudah tercentang.
- **Surat lain:** klik **Isi manual** di atas daftar naskah, lalu isi nomor, hal, tanggal, jenis, dan urgensi. Tanggal dan jenisnya sudah terisi bawaan (hari ini dan Lainnya), jadi ganti keduanya. Untuk surat keluar dari unit Anda, pilih **Konsep** di **Disalin dari**.

Bila mengisi beberapa surat secara manual, tekan **Simpan dan tambah lagi**: suratnya tersimpan dan formulirnya kosong kembali. Tekan **Selesai** setelah surat terakhir. Tombol yang sama ada di formulir peristiwa, isu, dan tindak lanjut.

Untuk undangan, isi juga siapa yang mengundang, siapa yang diundang, dan petunjuk disposisinya. Ketik petunjuknya saja, misalnya *Hadiri*. Jangan menyalin riwayat disposisi, karena memuat nama pegawai.

Tulis nomor surat persis seperti di suratnya. Dari nomor itu NALAR menghubungkan undangan dengan rapatnya, dan mengetahui bila surat yang sama sudah dicatat topik lain. Bila muncul pemberitahuan **Surat ini juga ada di topik lain**, tanyakan dulu apakah perkaranya sama. Bila sama, klik **Minta bergabung**; bila berbeda, lanjutkan menyimpan.

Bila rapatnya ditunda atau dibatalkan, buka halaman rapatnya, pilih **Lainnya**, lalu **Ubah status rapat**, dan tulis alasannya.

Untuk berkas yang tidak milik satu rapat, misalnya aturan atau bahan paparan, klik **Unggah dokumen**. Perhatikan tiga hal:

- Periksa **Judul**, **Jenis**, dan **Tanggal dokumen** tiap berkas sebelum menekan **Lanjutkan**. Isian awalnya hanya tebakan dari nama berkas.
- Untuk berkas hasil pindaian, Anda diminta memastikan sendiri bahwa isinya tidak rahasia atau terbatas. Lihat semua halamannya dulu, baru centang.
- Bila ada yang keliru setelah tersimpan, klik **Ubah**.

Di **Ubah**, centang **Tampilkan di lini masa** bila dokumen itu penting bagi jalan ceritanya.

## 5. Lengkapi lini masa

Buka tab **Lini masa**. Rapat dan surat yang penting sudah muncul di sana. Klik **+ Peristiwa** untuk kejadian yang bukan rapat atau surat, misalnya aturan mulai berlaku atau kesepakatan lisan. Isi juga sumbernya.

## 6. Catat isu dan tindak lanjut

- Tab **Isu**, **+ Isu:** satu pertanyaan per isu, ditulis sebagai kalimat tanya, beserta siapa yang berwenang menjawabnya.
- Isu yang sudah selesai tetap dicatat. Klik **Tandai terjawab**, lalu isi jawaban, tanggal, dan sumbernya. Tanggalnya diisi tanggal jawaban itu keluar, bukan hari ini. Masukkan suratnya lebih dulu supaya bisa dipilih sebagai sumber.
- Tab **Tindak lanjut**, **+ Tindak lanjut:** satu tugas, satu penanggung jawab, dan tenggat bila ada. Bila penanggung jawabnya anggota tim, pilih namanya dari daftar supaya tugasnya muncul di **Tugas saya** di Berandanya. Untuk orang atau unit lain, pilih **Orang atau unit lain** lalu ketik namanya.

> Contoh isu: *Berapa rak yang wajar dibawa dalam satu kunjungan?* Yang berwenang menjawab: Dinas Perpustakaan Contoh.

## 7. Tulis posisi terkini, paling akhir

Di tab **Gambaran umum**, klik **Tulis posisi**. Jawab dua hal: sudah sampai mana, dan apa yang ditunggu. Isi tanggalnya sesuai berkas terakhir yang Anda baca, bukan tanggal hari ini.

Bila keadaannya berubah, klik **Tulis posisi baru**. Posisi lama tetap tersimpan.

## 8. Periksa sebelum memberi tahu orang lain

- [ ] Buka **Gambaran umum** dan baca seperti orang yang baru bergabung. Apakah ceritanya bisa diikuti?
- [ ] Urutan di **Lini masa** benar dan tidak ada tanggal yang tertukar.
- [ ] Setiap keputusan punya sumber.
- [ ] Tidak ada isi naskah rahasia atau terbatas. Seluruh tim, pimpinan unit, dan admin bisa membaca topik ini.
- [ ] Tab **Tim** berisi orang yang tepat, dan tidak ada permintaan bergabung yang belum dijawab.
- [ ] **Sahkan notulen** hanya untuk rapat yang isinya sudah pasti. Rapat yang pernah disahkan tidak bisa dihapus lagi.

## Naskah video (sekitar 4 menit)

Rekam dengan data fiktif: jalankan `node alat/pratinjau.mjs`, lalu buka `http://localhost:8899`. Pratinjau menolak semua simpanan, jadi rekam pengisian formulirnya, lalu pindah ke topik contoh yang sudah terisi untuk memperlihatkan hasilnya.

| Waktu | Yang tampak | Narasi |
|---|---|---|
| 0:00 | Topik contoh, tab Gambaran umum | "Ini satu topik di NALAR. Dalam satu layar terlihat sudah sampai mana dan apa yang belum terjawab. Begini cara membuatnya dari satu folder berkas." |
| 0:20 | Daftar berkas fiktif | "Mulai dari memilah. Naskah rahasia dan terbatas tidak boleh masuk. Periksa juga lampirannya sampai halaman terakhir." |
| 0:50 | Buat baru, Topik baru | "Beri judul sesuai perkaranya, lalu tulis latar belakang untuk orang yang belum tahu apa-apa." |
| 1:15 | Rapat dari dokumen | "Pilih undangannya. Tanggal, jam, dan tempat terisi otomatis, dan tetap perlu Anda periksa." |
| 1:50 | Tab Peserta, lalu Kesimpulan & pembahasan | "Isi peserta dulu, baru kesimpulannya, supaya tercatat siapa yang memutuskan. Kesimpulan wajib, rinciannya boleh dilewati." |
| 2:20 | Tab Naskah & dokumen | "Tempel kartu surat dari Nadine, atau isi manual. Undangan terhubung ke rapatnya lewat nomor surat." |
| 2:50 | Tab Lini masa, lalu Isu | "Tambahkan peristiwa di luar rapat, lalu catat pertanyaan yang belum terjawab dan siapa yang berwenang menjawabnya." |
| 3:25 | Tulis posisi | "Terakhir, tulis posisi terkini: sudah sampai mana, dan apa yang ditunggu." |
| 3:45 | Kembali ke Gambaran umum | "Selesai. Siapa pun yang melanjutkan pekerjaan ini bisa mulai dari halaman ini." |
