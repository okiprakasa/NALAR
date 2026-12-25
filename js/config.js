// ============================================================
// KONFIGURASI — isi dengan data project Supabase Anda
// Supabase Dashboard > Project Settings > API
//   - Project URL         -> SUPABASE_URL (tanpa akhiran /rest/v1/)
//   - anon / public key   -> SUPABASE_ANON_KEY
// Anon key AMAN dipublikasikan di GitHub karena seluruh akses
// dilindungi Row Level Security (lihat supabase/schema.sql).
// JANGAN PERNAH menaruh service_role key di sini.
// ============================================================
export const SUPABASE_URL = 'https://dicfilhgflnjvsrvydsa.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_AkzXjDkdJl4JSlq19ZyZnw_c4kNzE_5';

export const APP_NAME = 'NALAR';
// Opsional: nama unit di kop cetakan notulen bila "Nama unit" di menu Admin kosong. Tidak tampil di halaman lain.
export const ORG_NAME = '';
// Domain email yang boleh mendaftar, tanpa "@". Kosongkan bila semua email boleh. Hanya berlaku saat mendaftar: akun yang sudah ada tetap bisa masuk.
// Ini saringan di halaman daftar; yang menjaga data tetap persetujuan admin (akun baru tidak bisa melihat apa pun sebelum disetujui).
export const DOMAIN_EMAIL = 'kemenkeu.go.id';
// Untuk halaman "Ketentuan dan privasi". WILAYAH_DATA: lokasi server Supabase yang dipilih saat pemasangan.
// KONTAK_PRIVASI: email atau nomor untuk urusan data pribadi; TAMPIL UNTUK UMUM. Bila kosong, pembaca diarahkan ke admin.
export const WILAYAH_DATA = 'Singapura';
export const KONTAK_PRIVASI = '';
