// Menyajikan NALAR di komputer ini dengan tiruan Supabase berisi data fiktif, untuk melihat dan memotret tampilan.
//   node alat/pratinjau.mjs [--port=8899]
// Tanpa pustaka tambahan. Berkas aplikasi disajikan apa adanya; hanya js/config.js yang alamat dan kuncinya diganti saat dikirim.
// Otomatis masuk sebagai admin fiktif (setelah "Keluar", muat ulang halaman). Tambahkan ?sebagai=editor sebelum # untuk melihatnya sebagai pengguna lain;
// topik yang bukan timnya ikut disembunyikan, tetapi hanya tiruan. Semua simpanan ditolak, jadi pratinjau ini
// tidak membuktikan RLS, kunci final, atau sidik digital; itu tugas uji-skema.
// supabase.co tertutup tiga lapis: alamatnya diganti, CSP hanya mengizinkan server ini dan CDN, dan berkas yang masih memuat alamatnya tidak dikirim.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import { extname } from 'node:path';
import { VERSI_KETENTUAN } from '../js/ketentuan.js';

const port = Number(process.argv.find((a) => a.startsWith('--port='))?.slice(7) ?? 8899);
const akar = new URL('../', import.meta.url);
const baca = (p) => readFileSync(new URL(p, akar));

// ---------- Data fiktif ----------
// Tanggal dihitung dari hari ini supaya tanda tenggat (lewat, mendekati, biasa) selalu terwakili.
const hari = (n) => new Date(Date.now() + n * 86_400_000).toLocaleDateString('sv-SE');
const jam = (n, pukul = '09:00') => `${hari(n)}T${pukul}:00+07:00`;
const sha = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const th = hari(-60).slice(0, 4);
const UND = `UND-101/CONTOH/${th}`, UND2 = `UND-118/CONTOH/${th}`, JADWAL = `ND-119/CONTOH/${th}`;
const hash = sha('notulen final fiktif'), hashLama = sha('versi sebelum dibuka kembali');
const PANJANG = 'Peserta membahas susunan katalog, cara pinjam, dan jadwal kunjungan rak keliling. Data peminjaman dua bulan terakhir dipakai sebagai bahan, termasuk catatan buku yang rusak dan yang belum kembali.\n\nSebagian peserta meminta katalog dicetak, sebagian lagi memilih katalog daring karena lebih mudah diperbarui.';

const data = {
  profiles: [
    { id: 'admin', email: 'admin@contoh.test', full_name: 'Ayu Contoh', jabatan: 'Koordinator', unit: 'Taman Baca Contoh', unit_kode: 'TB', role: 'admin' },
    { id: 'editor', email: 'notulis@contoh.test', full_name: 'Bima Contoh', jabatan: 'Notulis', unit: 'Taman Baca Contoh', unit_kode: 'TB', role: 'editor' },
    { id: 'pembaca', email: 'pembaca@contoh.test', full_name: 'Citra Contoh', role: 'viewer' },
    { id: 'atasan', email: 'hesti@contoh.test', full_name: 'Hesti Contoh', jabatan: 'Kepala Layanan Anak', unit: 'Layanan Anak', unit_kode: 'TB1', role: 'pimpinan' },
    { id: 'rekan', email: 'gilang@contoh.test', full_name: 'Gilang Contoh Berwibawa Panjang Sekali', jabatan: 'Pengelola Sarana', unit: 'Sarana', role: 'editor' },
    { id: 'baru', email: 'alamat.surel.yang.cukup.panjang@contoh.test', full_name: 'Danu Contoh', role: 'pending' },
  ],
  units: [{ kode: 'TB', nama: 'Taman Baca Contoh' }, { kode: 'TB1', nama: 'Layanan Anak', induk: 'TB' }, { kode: 'TB2', nama: 'Sarana dan Rak Keliling Seluruh Lokasi', induk: 'TB' }],
  app_settings: [{ id: 1, ai_provider: 'claude', org_name: 'Taman Baca Contoh (data fiktif)', nd_yth: 'Ketua Yayasan Contoh', nd_dari: 'Koordinator Taman Baca', nd_ttd_jabatan: 'Koordinator Taman Baca', nd_ttd_nama: 'Ayu Contoh' }],
  topics: [
    { id: 'utama', title: 'Penataan Katalog dan Rak Keliling Taman Baca', status: 'aktif', updated_at: jam(-1), created_by: 'admin', nadine_tags: ['KATALOG_RAK', 'Taman Baca'], description: 'Menata ulang katalog buku dan jadwal rak keliling. Seluruh isi topik ini fiktif.', background: 'Katalog lama ditulis tangan dan sulit dicari. Rak keliling melayani tiga lokasi dengan jadwal yang sering bentrok.\n\nTarget: katalog baru dipakai di semua lokasi.' },
    { id: 'selesai', title: 'Lomba Resensi Buku Anak', status: 'selesai', created_by: 'admin', description: 'Topik fiktif yang sudah selesai.' },
    { id: 'kosong', title: 'Kerja Sama Percetakan', status: 'ditunda', created_by: 'editor' },
    { id: 'luar', title: 'Perbaikan Atap Ruang Baca dan Gudang Rak Keliling', status: 'aktif', created_by: 'rekan' },
    { id: 'anak', title: 'Pojok Baca Anak', status: 'aktif', created_by: 'rekan', unit_kode: 'TB1' },
  ],
  topic_members: [['utama', 'admin'], ['utama', 'editor'], ['utama', 'atasan', 'atasan'], ['utama', 'pembaca'], ['selesai', 'admin'], ['kosong', 'editor'], ['kosong', 'admin'], ['luar', 'rekan'], ['anak', 'rekan']]
    .map(([topic_id, user_id, sebagai = 'anggota'], i) => ({ id: `tm${i}`, topic_id, user_id, sebagai, added_by: user_id === 'admin' ? 'admin' : 'editor' })),
  topic_join_requests: [
    { id: 'jr1', topic_id: 'utama', user_id: 'rekan', pesan: 'Saya menerima disposisi surat permintaan daftar buku dan diminta menyiapkan raknya.', status: 'menunggu' },
    { id: 'jr2', topic_id: 'anak', user_id: 'editor', status: 'menunggu' },
    { id: 'jr3', topic_id: 'luar', user_id: 'editor', status: 'ditolak', decided_by: 'rekan', decided_at: jam(-3) },
  ],
  meetings: [
    { id: 'final', topic_id: 'utama', title: 'Rapat Pembahasan Katalog Rak Keliling Tahap Pertama', meeting_date: hari(-40), start_time: '09:00:00', end_time: '11:30:00', location: 'Ruang Baca Lantai 2', mode: 'hybrid', chair: 'Ayu Contoh', secretary: 'Bima Contoh', invitation_ref: `${UND} tanggal ${hari(-45).split('-').reverse().join('-')}`, objective: 'Menyepakati bentuk katalog dan jadwal rak keliling.', summary: 'Katalog daring disepakati sebagai katalog utama. Katalog cetak dibuat ringkas untuk lokasi tanpa jaringan.', minutes: PANJANG, status: 'final', finalized_at: jam(-38, '14:05'), finalized_by: 'admin', content_hash: hash, created_by: 'editor' },
    { id: 'draf', topic_id: 'utama', title: 'Rapat Lanjutan Jadwal Rak Keliling', meeting_date: hari(-6), start_time: '13:30:00', end_time: '15:00:00', location: 'https://rapat.contoh.test/ruang/rak-keliling', mode: 'daring', chair: 'Ayu Contoh', secretary: 'Bima Contoh', invitation_ref: UND2, objective: 'Menyusun jadwal rak keliling tiga lokasi.', summary: 'Jadwal sementara disusun, menunggu kepastian kendaraan dan daftar katalog.', status: 'draft', reopen_reason: 'Nama satu peserta perlu diperbaiki (contoh).', created_by: 'editor' },
    { id: 'baru', topic_id: 'utama', title: 'Rapat Evaluasi', meeting_date: hari(9), mode: 'luring', status: 'draft', created_by: 'editor' },
    { id: 'esok', topic_id: 'utama', title: 'Rapat Persiapan Peluncuran Katalog Bersama Pengurus Tiga Lokasi', meeting_date: hari(1), start_time: '09:00:00', location: 'https://rapat.contoh.test/ruang/peluncuran-katalog-bersama', mode: 'daring', status: 'draft', created_by: 'editor' },
    { id: 'tunda', topic_id: 'utama', title: 'Rapat Pembagian Rak untuk Lokasi Ketiga', meeting_date: hari(4), start_time: '10:00:00', end_time: '12:00:00', location: 'Balai Warga Contoh', mode: 'luring', chair: 'Ayu Contoh', status: 'draft', created_by: 'editor' },
    { id: 'batal', topic_id: 'utama', title: 'Rapat Pemilihan Warna Label Rak', meeting_date: hari(-15), mode: 'daring', status: 'draft', created_by: 'editor' },
    { id: 'lomba', topic_id: 'selesai', title: 'Rapat Penetapan Pemenang Lomba Resensi', meeting_date: hari(-90), mode: 'luring', status: 'final', finalized_at: jam(-89), finalized_by: 'admin', content_hash: sha('lomba'), summary: 'Tiga pemenang ditetapkan.', created_by: 'editor' },
  ],
  meeting_schedules: [
    { meeting_id: 'tunda', status: 'ditunda', alasan: 'Pengurus lokasi ketiga berhalangan. Menunggu jadwal baru dari pengundang.', created_by: 'editor' },
    { meeting_id: 'batal', status: 'dibatalkan', alasan: 'Warna label sudah disepakati lewat surat.', created_by: 'editor' },
  ],
  meeting_participants: ['final', 'draf'].flatMap((m) => [
    ['ayu', 'Ayu Contoh', 'Koordinator', 'Taman Baca Contoh', 'pimpinan', 'hadir'],
    ['bima', 'Bima Contoh', 'Notulis', 'Taman Baca Contoh', 'notulis', 'hadir'],
    ['eka', 'Eka Contoh Berwibawa Panjang Sekali', 'Ketua Kelompok Pengelola Buku Anak dan Remaja', 'Komunitas Literasi Kampung Contoh', 'narasumber', 'daring'],
    ['fajar', 'Fajar Contoh', 'Relawan', 'Komunitas Literasi Kampung Contoh', 'peserta', m === 'final' ? 'diwakilkan' : 'diundang'],
    ['gita', 'Gita Contoh', null, null, 'pengamat', 'izin'],
  ].map(([k, name, position, organization, role_in_meeting, attendance]) => ({ id: `${m}-${k}`, meeting_id: m, name, position, organization, role_in_meeting, attendance, represented_by: attendance === 'diwakilkan' ? 'Hana Contoh' : null }))),
  agenda_items: [
    { id: 'a1', meeting_id: 'final', seq: 1, title: 'Bentuk katalog', discussion: PANJANG },
    { id: 'a2', meeting_id: 'final', seq: 2, title: 'Jadwal rak keliling di tiga lokasi', discussion: 'Jadwal lama bentrok pada hari Sabtu.' },
    { id: 'a3', meeting_id: 'draf', seq: 1, title: 'Pembagian hari kunjungan', discussion: 'Katalog tiap lokasi dibawa bersama rak.' },
  ],
  proposals: [
    { id: 'u1', meeting_id: 'final', agenda_item_id: 'a1', proposed_by: 'final-eka', content: 'Memakai katalog daring sebagai katalog utama.', rationale: 'Lebih mudah diperbarui.', outcome: 'diterima' },
    { id: 'u2', meeting_id: 'final', agenda_item_id: 'a1', proposed_by: 'final-bima', content: 'Mencetak seluruh katalog setiap bulan.', rationale: 'Ada lokasi tanpa jaringan.', outcome: 'ditolak' },
    { id: 'u3', meeting_id: 'final', agenda_item_id: 'a2', proposed_by: 'final-ayu', content: 'Memindahkan kunjungan lokasi ketiga ke hari Minggu.', outcome: 'diterima_revisi' },
    { id: 'u4', meeting_id: 'draf', agenda_item_id: 'a3', proposed_by: 'draf-eka', content: 'Satu lokasi satu hari, dengan katalog ringkas.', outcome: 'dibahas' },
    { id: 'u5', meeting_id: 'draf', agenda_item_id: 'a3', proposed_by: 'draf-ayu', content: 'Menambah lokasi keempat.', outcome: 'ditunda' },
  ],
  proposal_positions: [['u1', 'ayu', 'setuju'], ['u1', 'bima', 'setuju_bersyarat', 'Asalkan ada ringkasan cetak.'], ['u1', 'eka', 'setuju'], ['u2', 'ayu', 'tidak_setuju', 'Biaya cetaknya besar.'], ['u2', 'eka', 'abstain']]
    .map(([proposal_id, p, position, note], i) => ({ id: `s${i + 1}`, meeting_id: 'final', proposal_id, participant_id: `final-${p}`, position, note })),
  decisions: [
    { id: 'k1', meeting_id: 'final', agenda_item_id: 'a1', proposal_id: 'u1', kind: 'keputusan', content: 'Katalog daring menjadi katalog utama mulai bulan depan.', basis: 'Data peminjaman dua bulan terakhir.', decided_by: 'final-ayu', concluded_by: 'final-bima' },
    { id: 'k2', meeting_id: 'final', agenda_item_id: 'a2', proposal_id: 'u3', kind: 'kesimpulan', content: 'Lokasi ketiga dikunjungi setiap Minggu kedua.', concluded_by: 'final-ayu' },
    { id: 'k3', meeting_id: 'draf', agenda_item_id: 'a3', kind: 'kesimpulan', content: 'Jadwal katalog dan rak dibahas lagi setelah kendaraan pasti.', concluded_by: 'draf-ayu' },
  ],
  action_items: [
    { id: 't1', meeting_id: 'final', decision_id: 'k1', task: 'Memindahkan katalog lama ke katalog daring.', pic: 'Bima Contoh', pic_user: 'editor', due_date: hari(-4), status: 'proses', progress_note: 'Sudah separuh.' },
    { id: 't2', meeting_id: 'final', decision_id: 'k2', task: 'Mengabari pengurus lokasi ketiga.', pic: 'Ayu Contoh', pic_user: 'admin', due_date: hari(-20), status: 'selesai' },
    { id: 't3', meeting_id: 'draf', task: 'Memastikan kendaraan rak keliling beserta pengemudi cadangan untuk tiga lokasi.', pic: 'Komunitas Literasi Kampung Contoh', due_date: hari(2), status: 'belum' },
    { id: 't4', meeting_id: 'draf', task: 'Menyewa tenda.', status: 'batal' },
    { id: 't5', meeting_id: 'draf', task: 'Meminta izin pemakaian halaman balai warga kepada pengurus lokasi kedua, sekaligus menanyakan jam buka selama libur.', pic: 'Ayu Contoh', pic_user: 'admin', due_date: hari(-2), status: 'proses' },
  ],
  transcripts: ['final', 'draf'].map((m) => ({ id: `tr-${m}`, meeting_id: m, title: 'Transkrip rekaman rapat', content: Array.from({ length: 14 }, (_, i) => `00:${String(i * 3).padStart(2, '0')}:10 Speaker ${(i % 3) + 1}: ${['Kita mulai dari katalog.', 'Saya mengusulkan katalog daring karena mudah diperbarui dari mana saja, dan relawan tidak perlu menyalin ulang daftar buku setiap pekan.', 'Setuju, asalkan ada ringkasan cetak.'][i % 3]}`).join('\n'), speaker_map: { 'Speaker 1': 'Ayu Contoh' }, source_filename: 'rekaman-contoh.txt', sha256: sha(m), created_by: 'editor' })),
  attachments: [['undangan', 'Undangan rapat katalog.pdf', 84_120], ['materi', 'Paparan rancangan katalog dan jadwal rak keliling versi akhir.pptx', 2_310_400], ['daftar_hadir', 'Daftar hadir.pdf', 120_300], ['foto', 'Foto kegiatan.jpg', 940_000]]
    .flatMap(([kind, file_name, size_bytes], i) => ['final', 'draf'].slice(0, i < 2 ? 2 : 1).map((m) => ({ id: `f-${m}-${i}`, meeting_id: m, kind, file_name, storage_path: `${m}/${i}`, size_bytes, sha256: sha(file_name), uploaded_by: 'editor', extracted_text: i < 2 ? 'Rancangan katalog dan jadwal rak keliling (fiktif).' : null }))),
  signed_minutes: [{ id: 'ttd', meeting_id: 'final', file_name: 'Notulen bertanda tangan.pdf', storage_path: 'final/ttd', size_bytes: 512_000, sha256: sha('ttd'), content_hash: hash, note: 'Pindaian lengkap', uploaded_by: 'editor' }],
  amendments: [{ id: 'ad1', meeting_id: 'final', content: 'Lokasi ketiga berpindah ke balai warga.', reason: 'Ruang lama dipakai kegiatan lain.', author_name: 'Bima Contoh', created_by: 'editor' }],
  meeting_acknowledgments: [
    { id: 'p1', meeting_id: 'final', user_id: 'editor', full_name: 'Bima Contoh', content_hash: hashLama },
    { id: 'p2', meeting_id: 'final', user_id: 'pembaca', full_name: 'Citra Contoh', content_hash: hash, note: 'Sudah dibaca.' },
  ],
  meeting_snapshots: [{ id: 1, meeting_id: 'final', snapshot: {}, hash: hashLama, created_by: 'admin' }, { id: 2, meeting_id: 'final', snapshot: {}, hash, created_by: 'admin' }],
  ai_runs: [{ id: 1, meeting_id: 'draf', task: 'notulen', provider: 'claude', model: 'model-contoh', input_tokens: 5200, output_tokens: 1400, status: 'ok', created_by: 'editor' }],
  meeting_reports: ['final', 'draf'].map((m) => ({ id: `nd-${m}`, meeting_id: m, nd_nomor: '[@NomorND]', nd_tanggal: '[@TanggalND]', yth: 'Ketua Yayasan Contoh', dari: 'Koordinator Taman Baca', sifat: 'Segera', lampiran: 'Satu berkas', hal: 'Laporan Rapat Pembahasan Katalog Rak Keliling', pembuka: `Sehubungan dengan undangan nomor ${UND}, dengan hormat kami laporkan hal-hal sebagai berikut:`,
    butir: [{ teks: 'Rapat dilaksanakan secara hybrid dan dipimpin Koordinator Taman Baca.', sub: [] }, { teks: 'Pokok-pokok pembahasan:', sub: [{ judul: 'Bentuk katalog', teks: PANJANG.split('\n')[0], poin: ['Katalog daring menjadi katalog utama.', 'Ringkasan cetak dibuat untuk lokasi tanpa jaringan.'] }, { judul: 'Jadwal rak keliling', teks: 'Lokasi ketiga dikunjungi setiap Minggu kedua.', poin: [] }] }],
    penutup: 'Demikian disampaikan sebagai laporan.', ttd_jabatan: 'Koordinator Taman Baca', ttd_nama: 'Ayu Contoh', lampiran_tabel: 'keputusan', generated_by: 'data', created_by: 'editor' })),
  topic_letters: [
    ['undangan', UND, 'Undangan Rapat Pembahasan Katalog Rak Keliling', -45, 'segera'],
    ['permintaan', `S-77/CONTOH/${th}`, 'Permintaan Daftar Buku untuk Katalog Tiga Lokasi', -43, 'biasa'],
    ['hasil', `ND-104/CONTOH/${th}`, 'Penyampaian Hasil Rapat Pembahasan Katalog', -36, 'biasa', [UND]],
    ['tanggapan', null, 'Tanggapan atas Rancangan Katalog dari Komunitas Literasi Kampung Contoh beserta usulan penambahan rak anak', -30, 'biasa', [`S-77/CONTOH/${th}`, `S-12/LUAR/${th}`]],
    ['undangan', UND2, 'Undangan Rapat Lanjutan Jadwal Rak Keliling', -12, 'segera'],
    ['jadwal', JADWAL, 'Perubahan Jadwal Rapat Lanjutan Rak Keliling', -9, 'sangat segera', [UND2]],
    ['aturan', `KEP-5/CONTOH/${th}`, 'Pedoman Peminjaman Buku', -8, 'penting'],
    ['lain', `S-130/CONTOH/${th}`, 'Ucapan Terima Kasih', -3, 'biasa'],
  ].map(([jenis, nomor, hal, n, urgensi, rujukan = []], i) => ({ id: `n${i + 1}`, topic_id: 'utama', jenis, nomor, hal, tanggal: hari(n), urgensi, rujukan, asal: jenis === 'hasil' ? 'keluar' : 'masuk', tanggal_disposisi: ['permintaan', 'tanggapan'].includes(jenis), nadine_id: `9000${i + 1}`, tag: ['KATALOG_RAK'], kunci: nomor ?? `ID:9000${i + 1}`, note: i === 5 ? 'Dimajukan setengah jam.' : null, created_by: 'editor',
    ...(jenis === 'undangan' ? { pengundang: 'Yayasan Contoh Bidang Perpustakaan', petunjuk: i ? 'Hadiri' : 'Hadiri dan laporkan hasilnya', diundang: 'Koordinator Taman Baca\nKetua Kelompok Pengelola Buku Anak dan Remaja\nKomunitas Literasi Kampung Contoh' } : {}) }))
    .concat([{ id: 'nl1', topic_id: 'luar', jenis: 'permintaan', nomor: `S-77/CONTOH/${th}`, hal: 'Permintaan Daftar Buku' }, { id: 'nl2', topic_id: 'anak', jenis: 'undangan', nomor: UND2, hal: 'Undangan Rapat Lanjutan' }, { id: 'nl3', topic_id: 'luar', jenis: 'undangan', nomor: UND2, hal: 'Undangan Rapat Lanjutan' }].map((l) => ({ tanggal: hari(-12), asal: 'masuk', urgensi: 'biasa', kunci: l.nomor, created_by: 'rekan', ...l }))),
  topic_letter_files: [['n1', 'Undangan rapat katalog.pdf'], ['n5', 'UND-118 Undangan Rapat Lanjutan Jadwal Rak Keliling untuk pengurus tiga lokasi.pdf'], ['n5', 'Lampiran undangan.docx']].map(([letter_id, file_name], i) => ({ id: `ls${i + 1}`, topic_id: 'utama', letter_id, file_name, storage_path: `topik/utama/naskah-${i}`, size_bytes: 96_000 * (i + 1), sha256: sha(['naskah', i]), created_by: 'editor' })),
  topic_actions: [
    { id: 'ta1', topic_id: 'utama', letter_id: 'n2', task: 'Mengirim daftar buku untuk katalog.', pic: 'Bima Contoh', pic_user: 'editor', due_date: hari(-1), status: 'belum' },
    { id: 'ta2', topic_id: 'utama', task: 'Menyiapkan label rak.', due_date: hari(14), status: 'proses', progress_note: 'Menunggu ukuran rak dan katalog akhir.' },
    ...[['Menyetujui rancangan label rak.', 1], ['Menghubungi percetakan.', 12], ['Menulis pengantar katalog.', null]].map(([task, n], i) => ({ id: `ta${i + 3}`, topic_id: 'utama', task, pic: 'Ayu Contoh', pic_user: 'admin', due_date: n && hari(n), status: 'belum' })),
  ],
  topic_events: [
    { id: 'e1', topic_id: 'utama', tanggal: `${th - 2}-01-01`, sampai: `${th - 1}-12-31`, ketelitian: 'tahun', isi: 'Katalog tulis tangan sering hilang dan pembaca mengeluh sulit mencari buku.', sumber: 'Buku tamu taman baca', created_by: 'editor' },
    { id: 'e2', topic_id: 'utama', tanggal: hari(-20), ketelitian: 'hari', isi: 'Pengurus lokasi ketiga setuju secara lisan bahwa kunjungan dipindah ke Minggu kedua.', created_by: 'editor' },
  ],
  topic_issues: [
    { id: 'i1', topic_id: 'utama', pertanyaan: 'Berapa rak yang wajar dibawa dalam satu kunjungan?', penjelasan: 'Lokasi pertama meminta empat rak, sedangkan kendaraan hanya memuat tiga.', penjawab: 'Dinas Perpustakaan Contoh', status: 'menunggu', dibuka_pada: hari(-36), created_by: 'editor' },
    { id: 'i2', topic_id: 'utama', pertanyaan: 'Siapa yang menanggung biaya kendaraan cadangan?', penjawab: 'Ketua Yayasan Contoh', status: 'terbuka', dibuka_pada: hari(-6), created_by: 'editor' },
    { id: 'i3', topic_id: 'utama', pertanyaan: 'Apakah pembaca di luar wilayah boleh meminjam?', penjawab: 'Pengurus taman baca', status: 'terjawab', dibuka_pada: hari(-40), ditutup_pada: hari(-8), jawaban: 'Boleh, paling banyak dua buku.', letter_id: 'n7', created_by: 'editor' },
  ],
  topic_issue_notes: [
    { id: 'c1', topic_id: 'utama', issue_id: 'i1', tanggal: hari(-30), isi: 'Sudah ditanyakan lewat surat, belum dibalas.', letter_id: 'n4', created_by: 'editor' },
    { id: 'c2', topic_id: 'utama', issue_id: 'i1', tanggal: hari(-6), isi: 'Sementara memakai tiga rak sampai ada jawaban.', meeting_id: 'draf', created_by: 'editor' },
  ],
  topic_positions: [
    { id: 'o1', topic_id: 'utama', per_tanggal: hari(-2), isi: 'Katalog daring sudah berjalan. Jadwal rak keliling belum bisa ditetapkan karena menunggu jumlah rak dari Dinas Perpustakaan Contoh dan kepastian kendaraan.', created_by: 'editor' },
    { id: 'o2', topic_id: 'utama', per_tanggal: hari(-35), isi: 'Bentuk katalog sudah disepakati. Jadwal rak keliling masih dibahas.', created_by: 'editor' },
  ],
  topic_documents: [
    { id: 'd1', topic_id: 'utama', judul: 'Konsep surat permintaan jumlah rak', jenis: 'konsep', tanggal: hari(-31), note: 'Sudah diperiksa koordinator.', lini_masa: false, created_by: 'editor' },
    { id: 'd2', topic_id: 'utama', judul: 'Bahan paparan jadwal rak keliling', jenis: 'bahan', tanggal: hari(-7), lini_masa: true, created_by: 'admin' },
  ],
  topic_document_files: [['d1', 1, 'Konsep surat.docx'], ['d1', 2, 'Konsep surat rev.docx'], ['d2', 1, 'Paparan jadwal rak keliling untuk pengurus tiga lokasi.pptx']].map(([document_id, versi, file_name], i) => ({ id: `b${i + 1}`, topic_id: 'utama', document_id, versi, file_name, storage_path: `topik/utama/${i}`, size_bytes: 48_000 * (i + 1), sha256: sha(['dokumen', i]), extracted_text: 'Jumlah rak dan katalog ringkas (fiktif).', created_by: 'editor' })),
};

// ---------- Tabel dan kolom mengikuti schema.sql, supaya kolom yang salah nama langsung ketahuan ----------
const skema = baca('supabase/schema.sql').toString();
const kolom = {};
for (const [, t, isi] of skema.matchAll(/create table if not exists public\.(\w+) \(([\s\S]*?)\n\);/g))
  kolom[t] = new Map([...isi.matchAll(/^ {2}(\w+) +((?:uuid|text|jsonb|int|bigint|bigserial|date|time|timestamptz|boolean)\b(?:\[\])?)/gm)].map((m) => [m[1], m[2]]));
for (const [, t, k, tipe] of skema.matchAll(/alter table public\.(\w+) add column if not exists (\w+) +(\w+(?:\[\])?)/g)) kolom[t].set(k, tipe);

const lengkapi = (t, rows) => rows.map((r, i) => {
  const asing = Object.keys(r).find((k) => !kolom[t]?.has(k));
  if (asing) throw new Error(`Data fiktif memakai kolom yang tidak ada di schema.sql: ${t}.${asing}`);
  const waktu = jam(r.meeting_date || r.meeting_id === 'draf' ? -6 : -38, `10:${String(i % 60).padStart(2, '0')}`);
  return Object.fromEntries([...kolom[t]].map(([k, tipe]) => [k, r[k] ?? (tipe.endsWith('[]') ? [] : ['created_at', 'updated_at'].includes(k) ? waktu : null)]));
});
for (const t in data) data[t] = lengkapi(t, data[t]);
const dicatat = ['topics', 'meetings', 'meeting_participants', 'agenda_items', 'proposals', 'proposal_positions', 'decisions', 'action_items', 'transcripts', 'attachments', 'topic_issues', 'topic_members', 'meeting_schedules'].flatMap((t) => data[t].map((r) => [t, 'INSERT', null, r]));
const [rapat, tugas] = [data.meetings[0], data.action_items[0]];
dicatat.push(['meetings', 'UPDATE', { ...rapat, status: 'draft', content_hash: null }, rapat], ['action_items', 'UPDATE', { ...tugas, status: 'belum', progress_note: null }, tugas], ['agenda_items', 'DELETE', { title: 'Agenda yang dihapus', meeting_id: 'draf' }, null]);
data.audit_log = lengkapi('audit_log', dicatat.map(([table_name, action, old_data, new_data], i) => {
  const r = new_data ?? old_data;
  return { id: i + 1, table_name, action, old_data, new_data, record_id: r.id, meeting_id: table_name === 'meetings' ? r.id : r.meeting_id, actor: 'editor', actor_email: 'notulis@contoh.test', at: r.created_at ?? jam(-5), hash: sha([i, table_name]) };
}));

// ---------- Tiruan PostgREST: hanya bentuk permintaan yang dipakai app.js; yang belum dikenal dijawab galat ----------
class Galat extends Error { constructor(status, code, message) { super(message); Object.assign(this, { status, code }); } }
const INDUK = { topics: 'topic_id', meetings: 'meeting_id' };
const pisah = (s) => s.split(/,(?![^(]*\))/).filter(Boolean);
const cekKolom = (t, k) => { if (!kolom[t].has(k)) throw new Galat(400, '42703', `Kolom ${t}.${k} tidak ada di schema.sql`); return k; };
function cocok(t, k, op, nilai) {
  const [kol, isi] = k.split('->>'); // isi kolom jsonb, mis. new_data->>topic_id
  if (isi) { cekKolom(t, kol); return (r) => String(r[kol]?.[isi]) === nilai; }
  cekKolom(t, k);
  if (op === 'eq') return (r) => String(r[k]) === nilai;
  if (op === 'neq') return (r) => r[k] != null && String(r[k]) !== nilai; // seperti di Postgres, null tidak ikut
  if (op === 'is' && nilai === 'null') return (r) => r[k] == null;
  if (op === 'in') { const pilihan = nilai.slice(1, -1).split(',').map((x) => x.replace(/^"|"$/g, '')); return (r) => pilihan.includes(String(r[k])); }
  if (op === 'ilike') { const cari = nilai.replace(/^%|%$/g, '').toLowerCase(); return (r) => String(r[k] ?? '').toLowerCase().includes(cari); }
  throw new Galat(400, 'PRATINJAU', `Saringan "${op}" belum ditiru di alat/pratinjau.mjs`);
}
const urai = (t, s) => { const [k, op, ...n] = s.split('.'); return cocok(t, k, op, n.join('.')); };
function pilih(t, r, select) {
  const hasil = {};
  for (const s of pisah(select)) {
    const m = /^(?:(\w+):)?(\w+)\((.*)\)$/.exec(s);
    if (s === '*') Object.assign(hasil, r);
    else if (!m) hasil[s] = r[cekKolom(t, s)];
    else {
      const [, alias, anak, isi] = m, kunci = INDUK[anak];
      if (!kolom[anak]) throw new Galat(404, 'PGRST200', `Relasi ${t}-${anak} tidak ada`);
      if (kunci && kolom[t].has(kunci)) { const x = data[anak].find((y) => y.id === r[kunci]); hasil[alias ?? anak] = x ? pilih(anak, x, isi) : null; }
      else { const x = data[anak].filter((y) => y[cekKolom(anak, INDUK[t])] === r.id); hasil[alias ?? anak] = isi === 'count' ? [{ count: x.length }] : x.map((y) => pilih(anak, y, isi)); }
    }
  }
  return hasil;
}
/** Tiruan kasar visible_topics: anggota, admin, dan pimpinan untuk unitnya beserta unit di bawahnya. */
const anggota = (topik, saya) => data.topic_members.some((a) => a.topic_id === topik && a.user_id === saya);
function terbuka(topik, saya) {
  const { role, unit_kode } = data.profiles.find((p) => p.id === saya) ?? {};
  let u = role === 'pimpinan' ? data.topics.find((t) => t.id === topik)?.unit_kode : null;
  while (u && u !== unit_kode) u = data.units.find((x) => x.kode === u)?.induk;
  return role === 'admin' || anggota(topik, saya) || !!u;
}
function boleh(t, r, saya) {
  if (t === 'topic_join_requests' && r.user_id === saya) return true;
  const topik = t === 'topics' ? r.id : kolom[t].has('topic_id') ? r.topic_id : kolom[t].has('meeting_id') && t !== 'audit_log' ? data.meetings.find((m) => m.id === r.meeting_id)?.topic_id : null;
  return !topik || terbuka(topik, saya);
}
function ambil(t, q, tunggal, saya) {
  if (!kolom[t]) throw new Galat(404, 'PGRST205', `Tabel ${t} tidak ada di schema.sql`);
  let rows = (data[t] ?? []).filter((r) => boleh(t, r, saya));
  for (const [k, v] of q) {
    if (['select', 'order', 'limit', 'offset'].includes(k)) continue;
    if (k === 'or') { const f = pisah(v.slice(1, -1)).map((s) => urai(t, s)); rows = rows.filter((r) => f.some((x) => x(r))); } else rows = rows.filter(urai(t, `${k}.${v}`));
  }
  const urut = pisah(q.get('order') ?? '').map((s) => { const [k, ...o] = s.split('.'), turun = o.includes('desc'); return [cekKolom(t, k), turun ? -1 : 1, o.includes('nullsfirst') || (turun && !o.includes('nullslast')) ? -1 : 1]; });
  rows.sort((a, b) => { for (const [k, arah, kosong] of urut) { const x = a[k], y = b[k]; if (x === y) continue; if (x == null || y == null) return x == null ? kosong : -kosong; return (x < y ? -1 : 1) * arah; } return 0; });
  const awal = Number(q.get('offset') ?? 0);
  rows = rows.slice(awal, awal + Number(q.get('limit') ?? 1000)).map((r) => pilih(t, r, q.get('select') ?? '*'));
  if (!tunggal) return rows;
  if (rows.length !== 1) throw new Galat(406, 'PGRST116', 'Data tidak ditemukan');
  return rows[0];
}
const namaOrang = (id) => data.profiles.find((p) => p.id === id)?.full_name;
const RPC = {
  verify_meeting: ({ p_id }) => { const m = data.meetings.find((x) => x.id === p_id); return [{ status: m.status, stored_hash: m.content_hash, current_hash: m.content_hash, valid: m.status === 'final' }]; },
  topic_directory: (_, saya) => data.topics.map((t) => ({ id: t.id, title: t.title, status: t.status, pembuat: namaOrang(t.created_by), anggota: data.topic_members.filter((a) => a.topic_id === t.id).map((a) => namaOrang(a.user_id)),
    saya_anggota: anggota(t.id, saya), bisa_dibuka: terbuka(t.id, saya), sudah_minta: data.topic_join_requests.some((r) => r.topic_id === t.id && r.user_id === saya && r.status === 'menunggu') })),
  topics_with_letters: ({ p_nomor = [], p_topic = null }, saya) => {
    const cari = new Set([...p_nomor.map((x) => x.toUpperCase().replace(/\s+/g, '')), ...(p_topic && terbuka(p_topic, saya) ? data.topic_letters.filter((l) => l.topic_id === p_topic && l.nomor).map((l) => l.kunci) : [])]);
    return data.topic_letters.filter((l) => l.nomor && cari.has(l.kunci) && l.topic_id !== p_topic).map((l) => { const t = data.topics.find((x) => x.id === l.topic_id);
      return { kunci: l.kunci, topic_id: t.id, title: t.title, pembuat: namaOrang(t.created_by), saya_anggota: anggota(t.id, saya), bisa_dibuka: terbuka(t.id, saya), sudah_minta: data.topic_join_requests.some((r) => r.topic_id === t.id && r.user_id === saya && r.status === 'menunggu') }; });
  },
  verify_audit_chain: () => [{ total: data.audit_log.length, valid: true, first_broken_id: null }],
};

// ---------- Halaman ----------
const BERKAS = /^\/(?:index\.html|manifest\.webmanifest|(?:css|js|assets|pustaka)\/[\w.-]+)$/;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const CDN = 'https://cdn.jsdelivr.net https://cdnjs.cloudflare.com';
const CSP = `default-src 'self'; script-src 'self' 'wasm-unsafe-eval' ${CDN}; connect-src 'self' data: ${CDN}; worker-src 'self' blob: ${CDN}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:`;
/** Berjalan di browser sebelum app.js: memasang sesi admin fiktif, dan membuka tab rapat dari #/meeting/<id>?tab=<tab>. Alamat /?keluar membuka halaman masuk, /?belum-setuju membuka permintaan persetujuan ketentuan. */
function siapkan(orang) {
  const user = orang.find((o) => o.id === new URLSearchParams(location.search).get('sebagai')) || orang[0];
  const sesi = `sb-${location.hostname.split('.')[0]}-auth-token`;
  if (new URLSearchParams(location.search).has('keluar')) { localStorage.removeItem(sesi); return; }
  if (new URLSearchParams(location.search).has('belum-setuju')) user.user_metadata = {};
  localStorage.setItem(sesi, JSON.stringify({ access_token: `pratinjau-${user.id}`, refresh_token: 'pratinjau', token_type: 'bearer', expires_in: 31536000, expires_at: Math.floor(Date.now() / 1000) + 31536000, user }));
  let alamat = '';
  new MutationObserver(() => {
    const tab = /^#\/meeting\/[\w-]+\?tab=(\w+)$/.exec(location.hash)?.[1], panel = [...document.querySelectorAll('.tab-panel')];
    if (!panel.length || alamat === location.hash) return;
    alamat = location.hash;
    if (!tab) return;
    const i = panel.findIndex((p) => p.dataset.id === tab);
    if (i < 0) console.error(`Tab "${tab}" tidak ada. Pilihan: ${panel.map((p) => p.dataset.id).join(', ')}`);
    else document.querySelectorAll('.tabs button')[i].click();
  }).observe(document, { childList: true, subtree: true });
  addEventListener('hashchange', () => { alamat = ''; }, true);
}
const skrip = `(${siapkan})(${JSON.stringify(data.profiles.map(({ id, email }) => ({ id, email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: { ketentuan: VERSI_KETENTUAN }, created_at: jam(-90) })))});`;

function sajikan(p) {
  if (p === '/pratinjau.js') return skrip;
  if (!BERKAS.test(p)) throw new Galat(404, 'PRATINJAU', `Tidak disajikan: ${p}`);
  let isi;
  try { isi = baca(`.${p}`); } catch { throw new Galat(404, 'PRATINJAU', `Tidak ada: ${p}`); }
  if (!/\.(?:html|js|css)$/.test(p)) return isi;
  isi = isi.toString();
  if (p === '/index.html') isi = isi.replace(/https:\/\/[\w-]+\.supabase\.co/g, '').replace('<script type="module"', '<script src="pratinjau.js"></script>\n  $&');
  if (p === '/js/config.js') isi = isi.replace(/^(export const SUPABASE_URL = ).*$/m, '$1location.origin;').replace(/^(export const SUPABASE_ANON_KEY = ).*$/m, "$1'pratinjau';");
  if (/[\w-]+\.supabase\.co\b/i.test(isi)) throw new Galat(500, 'PRATINJAU', `${p} masih memuat alamat Supabase asli, jadi tidak dikirim`);
  return isi;
}
async function jawab(q) {
  const url = new URL(q.url, 'http://localhost');
  if (!/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(q.headers.host ?? '') || url.hostname !== 'localhost') throw new Galat(403, 'PRATINJAU', 'Hanya melayani komputer ini; permintaan ke alamat lain ditolak');
  const [, layanan, , nama, fungsi] = url.pathname.split('/');
  if (!['rest', 'auth', 'storage', 'functions'].includes(layanan)) return { isi: sajikan(url.pathname === '/' ? '/index.html' : url.pathname), tipe: MIME[extname(url.pathname) || '.html'] };
  const saya = /pratinjau-(\w+)$/.exec(q.headers.authorization ?? '')?.[1];
  if (layanan === 'auth' && nama === 'logout') return { status: 204 };
  if (layanan === 'rest' && nama === 'rpc' && Object.hasOwn(RPC, fungsi)) { let b = ''; for await (const x of q) b += x; return { isi: JSON.stringify(RPC[fungsi](JSON.parse(b || '{}'), saya)) }; }
  if (layanan === 'rest' && q.method === 'GET') return { isi: JSON.stringify(ambil(nama, url.searchParams, q.headers.accept?.includes('pgrst.object'), saya)) };
  throw new Galat(403, 'PRATINJAU', 'Pratinjau hanya untuk melihat tampilan: tidak ada yang disimpan atau dikirim.');
}
http.createServer(async (q, r) => {
  const kirim = (status, isi, tipe = 'application/json') => r.writeHead(status, { 'content-type': tipe, 'cache-control': 'no-store', 'content-security-policy': CSP }).end(isi);
  try { const j = await jawab(q); kirim(j.status ?? 200, j.isi, j.tipe); } catch (e) {
    if (!(e instanceof Galat)) console.error(e);
    kirim(e.status ?? 500, JSON.stringify({ code: e.code ?? 'PRATINJAU', message: e.message }));
  }
}).on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} sedang dipakai. Coba --port=${port + 1}` : e.message); process.exit(1); })
  .listen(port, '127.0.0.1', () => console.log(`Pratinjau NALAR (data fiktif): http://localhost:${port}
  #/                       #/search?q=katalog       #/profile       #/ketentuan
  #/admin?tab=             users units settings backup audit
  #/topic/utama?tab=       overview journey issues decisions actions letters people team   (juga: selesai, kosong, luar, anak)
  #/meeting/final?tab=     summary parts discussion actions transcripts files report amend audit   (juga: draf, baru, esok, tunda, batal)
  #/meeting/final/print    #/meeting/draf/print
  /?keluar                 halaman masuk
  /?sebagai=editor#/       sebagai pengguna lain: editor, pembaca, atasan, rekan, baru
  /?belum-setuju           persetujuan ketentuan untuk akun lama
Berhenti: Ctrl+C`));
