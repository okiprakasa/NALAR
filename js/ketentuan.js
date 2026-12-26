// Isi halaman "Ketentuan dan privasi" (murni, tanpa DOM).
// Ubah tanggal VERSI_KETENTUAN setiap kali maknanya berubah; semua pengguna lalu diminta menyetujuinya lagi saat membuka aplikasi. Layanan luar baru wajib masuk PIHAK_KETIGA;
// tests/ketentuan.test.mjs gagal bila ada alamat luar di kode yang belum disebut di sini.
export const VERSI_KETENTUAN = '2026-12-27';

export const PIHAK_KETIGA = [
  { nama: 'Supabase', host: ['supabase.co'], guna: 'Login, database, dan penyimpanan file', data: 'Semua data akun, rapat, topik, dan file, serta catatan akses seperti alamat IP' },
  { nama: 'GitHub Pages', host: ['nalar.work'], guna: 'Menayangkan aplikasi', data: 'Alamat IP dan jenis browser. Isi rapat tidak dikirim' },
  { nama: 'jsDelivr dan cdnjs', host: ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com'], guna: 'Pustaka aplikasi (termasuk untuk login) dan pembaca dokumen', data: 'Alamat IP dan jenis browser. Dokumen dibaca di perangkat Anda, tidak dikirim ke sini' },
  { nama: 'Google Fonts', host: ['fonts.googleapis.com', 'fonts.gstatic.com'], guna: 'Huruf tampilan', data: 'Alamat IP dan jenis browser' },
  { nama: 'Anthropic (Claude)', host: ['api.anthropic.com'], guna: 'Menyusun draf dengan AI, hanya bila editor memintanya', data: 'Bahan rapat yang dipilih untuk disusun (lihat bagian AI)' },
  { nama: 'Google (Gemini)', host: ['generativelanguage.googleapis.com'], guna: 'Menyusun draf dengan AI, hanya bila editor memintanya', data: 'Bahan rapat yang dipilih untuk disusun (lihat bagian AI)' },
];

/** Isi halaman. `sari` = keterangan singkat di bawah judul, `ikon` = nama di ICON pada app.js. Teks = paragraf, larik = daftar butir, { tabel } = [judul kolom, ...baris]. */
export const susunKetentuan = ({ wilayah = '', kontak = '' } = {}) => [
  { id: 'ringkas', judul: 'Ringkasnya', ikon: ['book', 'users', 'ban', 'lock', 'spark', 'alert'], isi: [[
    'NALAR dipakai untuk mencatat rapat dan perkembangan suatu topik. Isinya hanya untuk pengguna yang disetujui admin.',
    'Isi sebuah topik hanya terbuka bagi timnya, pimpinan unit pemiliknya, dan admin. Judul topik dan nama timnya terlihat oleh semua pengguna.',
    'Jangan memasukkan naskah atau informasi yang bersifat rahasia atau terbatas.',
    'Notulen yang sudah disahkan dan jejak audit tidak bisa dihapus lewat aplikasi.',
    'Hasil AI dan hasil baca dokumen bisa keliru. Periksa dulu sebelum dipakai.',
    'NALAR hanya alat bantu pencatatan, bukan pengganti sistem persuratan dan kearsipan resmi.',
  ]] },
  { id: 'ketentuan', judul: 'Ketentuan penggunaan', ikon: 'book', sari: 'Aturan memakai akun dan mengisi data', isi: [
    'Dalam halaman ini, "pengelola" ialah pihak yang menjalankan NALAR di alamat ini, dan "admin" ialah orang yang ditunjuknya untuk mengurus akun.',
    [
      'Pakai akun Anda sendiri dan jangan membagikan password. Beri tahu admin bila akun Anda diduga dipakai orang lain, atau bila Anda pindah tugas.',
      'Masukkan hanya data yang memang boleh Anda simpan dan bagikan kepada tim topiknya, pimpinan unitnya, dan admin. Judul topik terlihat oleh semua pengguna, jadi jangan menulis hal yang peka di judul.',
      'Masukkan hanya orang yang berkepentingan ke tim sebuah topik, dan keluarkan yang sudah tidak menanganinya.',
      'Jangan memasukkan naskah rahasia atau terbatas, password, nomor identitas, nomor rekening, data kesehatan, atau data pribadi lain yang tidak diperlukan untuk notulen.',
      'Sebelum merekam rapat atau mengunggah transkripnya, beri tahu peserta dan ikuti aturan perekaman di instansi Anda.',
      'Catat usulan, sikap, dan keputusan orang lain sesuai dengan yang terjadi. Pembetulan setelah notulen disahkan dilakukan lewat koreksi, bukan dengan mengganti isinya.',
      'Jangan menyebarkan isi NALAR ke luar tanpa izin pihak yang berwenang, dan jangan mencoba melewati pembatasan aksesnya.',
    ],
    'Admin dapat mengubah peran atau mencabut akses akun yang tidak lagi berkepentingan atau melanggar ketentuan ini.',
  ] },
  { id: 'penafian', judul: 'Penafian (disclaimer)', ikon: 'alert', sari: 'Batas kegunaan NALAR dan isinya', isi: [[
    'NALAR adalah alat bantu pencatatan. NALAR tidak menggantikan sistem persuratan dan kearsipan resmi, dan bukan aplikasi resmi suatu instansi kecuali pengelolanya menyatakan demikian.',
    'NALAR tidak terhubung ke Nadine. Data surat berasal dari teks atau file yang dimasukkan pengguna sendiri.',
    'Isi rapat, usulan, isu, dan posisi terkini adalah catatan penulisnya, bukan sikap resmi instansi. Bila berbeda dengan naskah dinas yang ditandatangani, naskah dinas itulah yang dipakai.',
    'Isi di NALAR bukan nasihat hukum dan bukan penetapan. Cocokkan kutipan peraturan, tanggal, dan angka dengan sumber aslinya.',
    'Info rapat, daftar hadir, dan teks pindaian dibaca otomatis, jadi bisa salah atau tidak lengkap. Penyaringan naskah rahasia juga bisa meleset. Pengguna tetap wajib memeriksanya.',
    'Paraf dan pengesahan di NALAR adalah catatan di dalam aplikasi, bukan tanda tangan elektronik tersertifikasi. Sidik digital menunjukkan apakah isi berubah sejak disahkan, bukan apakah isinya benar.',
    'Layanan bisa terhenti, dan data bisa hilang. Simpan dokumen penting juga di tempat resminya.',
    'Penafian ini tidak mengurangi hak Anda atau tanggung jawab pengelola menurut peraturan perundang-undangan.',
  ]] },
  { id: 'privasi', judul: 'Data yang dicatat', ikon: 'data', sari: 'Jenis data, gunanya, dan dasar pemrosesannya', isi: [
    { tabel: [['Data', 'Isinya', 'Dipakai untuk'],
      ['Akun', 'Nama, email, jabatan, unit, peran, tim topik yang diikuti, permintaan bergabung beserta pesannya, tanggal mendaftar, serta versi ketentuan yang Anda setujui dan waktunya. Password disimpan layanan login dalam bentuk teracak dan tidak bisa dibaca admin.', 'Masuk ke aplikasi dan mengatur akses'],
      ['Peserta rapat', 'Nama, jabatan, unit, kehadiran, usulan, sikap beserta alasannya, dan ucapan di transkrip. Orangnya belum tentu pengguna NALAR.', 'Menyusun notulen dan laporan'],
      ['Topik dan surat', 'Nomor, tanggal, hal, pengundang, unit atau jabatan yang diundang, petunjuk disposisi, catatan, isu, peristiwa, tindak lanjut, dan penanggung jawabnya', 'Melacak perkembangan topik'],
      ['Jadwal rapat', 'Tanggal, jam, tempat, dan status rapat (dijadwalkan, ditunda, dibatalkan, atau sudah berlangsung) beserta alasannya', 'Mengetahui rapat yang akan datang dan yang batal'],
      ['Paraf dan koreksi', 'Nama, waktu, dan catatan orang yang memberi paraf atau koreksi pada notulen', 'Membuktikan siapa yang sudah membaca atau membetulkan'],
      ['File', 'Undangan dan surat yang Anda pilih untuk disimpan, materi, daftar hadir, foto, dan pindaian. Teks yang terbaca dari file rapat dan dokumen topik ikut disimpan; teks surat di daftar naskah tidak.', 'Arsip dan pencarian'],
      ['Jejak audit', 'Siapa mengubah apa dan kapan, termasuk isi sebelum diubah atau dihapus', 'Membuktikan keaslian catatan'],
      ['Pemakaian AI', 'Siapa memintanya, kapan, mesin yang dipakai, dan berhasil atau tidak', 'Menandai draf yang dibantu AI']] },
    'Status masuk Anda disimpan di browser supaya tidak perlu masuk berulang kali. Browser juga menyimpan data bahasa untuk membaca pindaian. NALAR tidak memasang iklan atau pelacak, dan tidak menjual data.',
    'Dasar pemrosesan mengikuti Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU 27/2022) Pasal 20 ayat (2). Data akun diproses atas persetujuan yang diberikan saat mendaftar, atau saat pertama kali masuk setelah ketentuan ini berlaku atau diperbarui. Bila tidak setuju, Anda bisa keluar dan menghubungi admin. Untuk data rapat, pengelola yang menetapkan dasarnya, misalnya pelaksanaan tugas instansi.',
  ] },
  { id: 'akses', judul: 'Siapa yang bisa melihat', ikon: 'users', sari: 'Hak tim topik, pimpinan unit, dan admin', isi: [[
    'Isi topik, yaitu rapat, transkrip, surat, isu, file, dan jejak auditnya, hanya bisa dibaca anggota timnya, pimpinan unit pemilik topik itu dan unit di atasnya, serta admin.',
    'Pengguna lain yang sudah disetujui hanya melihat judul, status, pembuat, dan nama timnya, lalu bisa meminta bergabung. Satu anggota tim cukup untuk menyetujuinya.',
    'Pengguna yang mengetahui nomor sebuah surat juga bisa mengetahui topik mana yang mencatatnya dan siapa pembuatnya, tetapi bukan isinya.',
    'Nama, email, jabatan, dan unit Anda terlihat oleh semua pengguna yang disetujui, supaya bisa dimasukkan ke tim.',
    'Hanya anggota tim yang bisa mengisi. Haknya sama: menambah dan mengubah isi, mengesahkan notulen, serta memasukkan atau mengeluarkan anggota. Setelah notulen disahkan, yang bisa ditambahkan hanya koreksi, pindaian bertanda tangan, dan perkembangan tindak lanjut.',
    'Akun berperan Pembaca hanya bisa membaca, juga di topik yang diikutinya. Setiap orang yang bisa membaca notulen yang sudah disahkan bisa memberi paraf; nama dan waktunya terlihat oleh pembaca lain.',
    'Admin juga mengatur akun, unit, dan keanggotaan tim, mengunduh cadangan seluruh data, dan bisa membuka kembali notulen yang sudah disahkan untuk diperbaiki. Pembukaan itu tercatat di jejak audit.',
    'Pembatasan per topik ini berlaku setelah admin memasang pembaruan databasenya. Sampai saat itu, semua pengguna yang disetujui masih bisa membaca semua topik.',
    'Pengelola database dapat mengakses data secara teknis untuk pemeliharaan.',
    'Orang yang belum masuk, atau yang akunnya belum disetujui, tidak bisa melihat isi rapat maupun daftar topik.',
  ]] },
  { id: 'pihak-ketiga', judul: 'Layanan luar yang dipakai', ikon: 'globe', sari: 'Siapa saja yang menerima data, dan data apa', isi: [
    { tabel: [['Layanan', 'Gunanya', 'Data yang diterima'], ...PIHAK_KETIGA.map((p) => [p.nama, p.guna, p.data])] },
    `Database dan file disimpan di server Supabase${wilayah ? ` di ${wilayah}` : ''}. Layanan lain juga dapat memproses data di luar Indonesia. UU 27/2022 Pasal 56 mengatur syarat pengiriman data pribadi ke luar negeri.`,
  ] },
  { id: 'ai', judul: 'Penggunaan AI', ikon: 'spark', sari: 'Yang dikirim ke penyedia AI, dan aturannya', isi: [
    'AI hanya berjalan bila anggota tim topiknya menekan tombolnya. Membaca undangan, daftar hadir, dan pindaian dilakukan di perangkat Anda tanpa layanan AI luar.',
    'Yang dikirim ke penyedia AI:',
    [
      'data rapat: judul, waktu, tempat, nomor undangan, pimpinan, notulis, tujuan, serta ringkasan dan notulensi yang sudah diisi;',
      'nama, jabatan, unit, peran, dan kehadiran peserta;',
      'transkrip dan teks semua dokumen yang diunggah ke rapat itu, termasuk daftar hadir dan isinya seperti NIP atau nomor telepon. Foto dan rekaman tidak dikirim;',
      'latar belakang topik, serta ringkasan dan keputusan rapat sebelumnya pada topik yang sama;',
      'untuk laporan: juga usulan, sikap, keputusan, tindak lanjut beserta penanggung jawabnya, dan nama penandatangan;',
      'petunjuk tambahan yang diketik editor.',
    ],
    [
      'Claude: menurut ketentuan komersialnya, Anthropic tidak melatih model dengan data pelanggan. Masukan dan hasilnya umumnya dihapus dalam 30 hari, dengan pengecualian seperti dugaan pelanggaran dan kewajiban hukum.',
      'Gemini berbayar: menurut ketentuannya, Google tidak memakai isinya untuk mengembangkan produk, tetapi mencatatnya untuk waktu terbatas.',
      'Gemini gratis: Google dapat memakai isinya untuk mengembangkan produk, dan peninjau manusia dapat membacanya. Google melarang pengiriman data pribadi, sensitif, atau rahasia lewat layanan gratis, jadi jangan dipakai untuk rapat sungguhan. Tanyakan kepada admin jenis layanan yang dipasang.',
    ],
    'Ketentuan penyedia di atas dibaca pada 25 Desember 2026 dan bisa berubah. Hasil AI selalu berupa draf: editor memeriksanya dan bertanggung jawab atas isi yang disimpan.',
  ] },
  { id: 'simpan', judul: 'Lama penyimpanan dan penghapusan', ikon: 'archive', sari: 'Yang bisa dan tidak bisa dihapus', isi: [[
    'Topik dan rapat yang belum pernah disahkan tersimpan sampai dihapus. Rapat dihapus anggota timnya, dan topik dihapus admin yang menjadi anggota timnya.',
    'Rapat yang pernah disahkan tidak bisa dihapus lewat aplikasi, supaya notulennya tetap bisa dibuktikan.',
    'Isi yang diubah atau dihapus tetap tersimpan di jejak audit, termasuk teks yang terbaca dari sebuah file. Filenya sendiri terhapus dari penyimpanan.',
    'Bila akses akun dicabut, atau Anda dikeluarkan dari sebuah tim, nama Anda tetap ada pada catatan yang pernah Anda buat.',
    'Cadangan yang sudah diunduh admin berada di luar kendali aplikasi. Admin wajib menyimpannya dengan aman dan menghapusnya bila tidak diperlukan.',
    'Belum ada penghapusan otomatis. Masa simpan mengikuti ketentuan arsip yang berlaku bagi pengelola.',
  ]] },
  { id: 'aman', judul: 'Keamanan', ikon: 'lock', sari: 'Cara data dilindungi, dan bila terjadi kebocoran', isi: [
    'Koneksi dienkripsi, akses diperiksa di database untuk setiap permintaan, file disimpan di tempat tertutup, dan notulen yang disahkan dikunci. Meski begitu, tidak ada sistem yang sepenuhnya aman.',
    'Bila terjadi kegagalan pelindungan data pribadi, pengelola wajib memberi tahu orang yang datanya terdampak dan lembaga yang berwenang paling lambat 3 x 24 jam, sesuai dengan UU 27/2022 Pasal 46 ayat (1).',
  ] },
  { id: 'hak', judul: 'Hak Anda atas data pribadi', ikon: 'admin', sari: 'Melihat, membetulkan, dan meminta penghapusan', isi: [
    'UU 27/2022 Pasal 5 sampai dengan Pasal 13 memberi Anda hak, baik sebagai pengguna maupun sebagai peserta rapat yang dicatat. Di antaranya:',
    [
      'mengetahui siapa yang memproses data Anda, dasarnya, dan tujuannya;',
      'melihat, meminta salinan, serta melengkapi atau membetulkan data Anda;',
      'menarik persetujuan, menunda atau membatasi pemrosesan, dan meminta penghapusan;',
      'mengajukan keberatan atas keputusan yang sepenuhnya otomatis, serta menuntut ganti rugi atas pelanggaran.',
    ],
    'Sebagian hak itu dikecualikan untuk keperluan tertentu menurut UU 27/2022 Pasal 15. Nama, jabatan, dan unit di profil bisa Anda ubah sendiri. Kesalahan pada notulen yang sudah disahkan dibetulkan lewat koreksi. Permintaan penghapusan yang tidak bisa dilakukan lewat aplikasi ditangani pengelola di luar aplikasi, beserta penjelasan alasannya.',
  ] },
  { id: 'kontak', judul: 'Pertanyaan dan perubahan', ikon: 'chat', sari: 'Ke mana bertanya, dan bila ketentuan berubah', isi: [
    kontak ? `Pertanyaan, permintaan, atau laporan soal data pribadi dapat dikirim ke ${kontak}.` : 'Sampaikan pertanyaan, permintaan, atau laporan soal data pribadi kepada admin NALAR. Peserta rapat yang bukan pengguna dapat menyampaikannya lewat penyelenggara rapat.',
    'Ketentuan ini bisa diperbarui. Tanggal berlakunya tercantum di bagian atas halaman, dan perubahan yang penting diberitahukan admin kepada pengguna.',
  ] },
];
