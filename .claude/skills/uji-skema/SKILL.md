---
name: uji-skema
description: Menguji supabase/schema.sql NALAR di Postgres sekali pakai (Docker) sebelum dijalankan di Supabase - pemasangan ulang, peran dan RLS, penguncian rapat final, sidik digital, serta rantai audit. Gunakan setiap kali schema.sql diubah, saat menambah tabel, kolom, trigger, atau policy, atau saat ditanya apakah skema aman dijalankan.
---

# Uji skema NALAR

```bash
.claude/skills/uji-skema/scripts/uji-skema.sh
```

Perlu Docker yang sedang berjalan dan image `postgres:18-alpine`. Skrip memakai kontainer sendiri tanpa jaringan, lalu menghapusnya. Supabase tidak tersentuh. Versi lain: awali dengan `PG_IMAGE=postgres:17-alpine`. Unduh image baru hanya atas izin pengguna.

## Langkah

1. Jalankan skrip. Skema dipasang di database kosong, dipasang ulang, diuji, lalu dipasang ulang lagi di atas notulen yang sudah final.
2. Bila gagal, perbaiki `supabase/schema.sql`. Ubah uji hanya bila aturannya memang sengaja diganti, dan sebutkan itu kepada pengguna.
3. Untuk aturan baru, tambahkan uji di `scripts/uji.sql` (hak dan keanggotaan tim: `scripts/uji-tim.sql`; undangan, file naskah, dan status rapat: `scripts/uji-undangan.sql`; akibat pasang ulang: `scripts/uji-pasang-ulang.sql`) dengan `uji.benar`, `uji.ditolak`, atau `uji.nol_baris`. Pakai data fiktif; repo ini publik.
4. Bila skema memakai bagian Supabase yang belum ada tiruannya, tambahkan di `scripts/tiruan-supabase.sql`.
5. Setelah lulus, minta pengguna menjalankan seluruh `schema.sql` di SQL Editor Supabase. Jangan menjalankannya sendiri.

## Yang tidak diuji

- Auth, Storage, dan Edge Function yang sebenarnya; hanya tabel dan fungsi yang dirujuk skema yang ditiru. Dari policy Storage, yang diuji aturan baca, unggah, dan hapusnya pada tabel tiruan.
- Hak pengguna `postgres` di Supabase, yang bukan superuser seperti di sini.
- Notulen final yang **dibuat dengan skema lama**. Bila `meeting_snapshot` berubah atau tabel di dalamnya mendapat kolom baru, uji ini tetap lulus walau notulen final di produksi akan terbaca TIDAK COCOK.
