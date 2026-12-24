-- Uji perilaku supabase/schema.sql. Setiap kegagalan menghentikan skrip.
-- Data di sini fiktif. Menambah uji: pakai uji.benar / uji.ditolak / uji.nol_baris.
\set QUIET on
\pset tuples_only on
set client_min_messages = notice;

create schema uji;
grant usage on schema uji to anon, authenticated;

create function uji.benar(syarat boolean, nama text) returns void language plpgsql as $$
begin
  if syarat is not true then raise exception 'GAGAL - %', nama; end if;
  raise notice 'LULUS - %', nama;
end $$;

-- Perintah harus menghasilkan error yang cocok dengan pola
create function uji.ditolak(perintah text, pola text, nama text) returns void language plpgsql as $$
declare pesan text;
begin
  begin
    execute perintah;
  exception when others then pesan := sqlerrm;
  end;
  if pesan is null then raise exception 'GAGAL - % (perintah justru berhasil)', nama; end if;
  if pesan !~* pola then raise exception 'GAGAL - % (error lain: %)', nama, pesan; end if;
  raise notice 'LULUS - %', nama;
end $$;

-- RLS pada UPDATE/DELETE tidak memunculkan error, hanya nol baris yang berubah
create function uji.nol_baris(perintah text, nama text) returns void language plpgsql as $$
declare n bigint;
begin
  execute perintah;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'GAGAL - % (% baris berubah)', nama, n; end if;
  raise notice 'LULUS - %', nama;
end $$;

create function uji.masuk(p_id uuid, p_email text) returns void language sql as
$$ select set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'email', p_email)::text, false) $$;

\set admin  '''00000000-0000-4000-8000-0000000000a1'''
\set editor '''00000000-0000-4000-8000-0000000000a2'''
\set viewer '''00000000-0000-4000-8000-0000000000a3'''
\set baru   '''00000000-0000-4000-8000-0000000000a4'''
\set topik  '''00000000-0000-4000-8000-0000000000b1'''
\set rapat  '''00000000-0000-4000-8000-0000000000c1'''
\set rapat2 '''00000000-0000-4000-8000-0000000000c2'''

-- ---------- Struktur: berlaku juga untuk tabel yang ditambahkan kemudian ----------
select uji.benar(not exists (select 1 from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity),
  'semua tabel public memakai RLS');
select uji.benar(not exists (select 1 from pg_class c where relnamespace = 'public'::regnamespace and relkind = 'r'
    and has_table_privilege('anon', c.oid, 'select,insert,update,delete')),
  'anon tidak punya izin ke tabel mana pun');
select uji.benar(not exists (select 1 from pg_class c where relnamespace = 'public'::regnamespace and relkind = 'r'
    and not has_table_privilege('authenticated', c.oid, 'select')),
  'authenticated punya GRANT select ke semua tabel');

-- ---------- Akun dan peran ----------
insert into auth.users (id, email) values (:admin, 'admin@contoh.test');
insert into auth.users (id, email) values (:editor, 'editor@contoh.test'), (:viewer, 'viewer@contoh.test'), (:baru, 'baru@contoh.test');
select uji.benar((select role from public.profiles where id = :admin) = 'admin', 'pengguna pertama menjadi admin');
select uji.benar((select count(*) from public.profiles where role = 'pending') = 3, 'pengguna berikutnya berstatus pending');

set role authenticated;
select uji.masuk(:admin, 'admin@contoh.test');
update public.profiles set role = 'editor' where id = :editor;
update public.profiles set role = 'viewer' where id = :viewer;
select uji.benar((select count(*) from public.profiles where role in ('editor', 'viewer')) = 2, 'admin dapat memberi peran');
select uji.ditolak(format('update public.profiles set role = ''viewer'' where id = %L', :admin), 'perannya sendiri', 'admin tidak dapat menurunkan dirinya');
update public.app_settings set nd_yth = 'Direktur Contoh' where id = 1;
select uji.benar((select nd_yth from public.app_settings) = 'Direktur Contoh', 'admin dapat menyimpan pengaturan');

-- ---------- Editor mencatat rapat ----------
select uji.masuk(:editor, 'editor@contoh.test');
select uji.nol_baris('update public.app_settings set nd_yth = ''x''', 'editor tidak dapat mengubah pengaturan');
select uji.ditolak(format('update public.profiles set role = ''admin'' where id = %L', :editor), 'Hanya admin', 'editor tidak dapat menaikkan perannya');
insert into public.topics (id, title) values (:topik, 'Topik contoh');
insert into public.meetings (id, topic_id, title, meeting_date, status) values
  (:rapat, :topik, 'Rapat contoh', '2026-01-05', 'final'), (:rapat2, :topik, 'Rapat contoh kedua', '2026-01-12', 'draft');
select uji.benar((select bool_and(status = 'draft') from public.meetings), 'rapat baru selalu draft walau klien mengirim final');
insert into public.meeting_participants (id, meeting_id, name, attendance) values
  ('00000000-0000-4000-8000-0000000000d1', :rapat, 'Peserta A', 'hadir'),
  ('00000000-0000-4000-8000-0000000000d2', :rapat2, 'Peserta B', 'diundang');
insert into public.agenda_items (id, meeting_id, title) values
  ('00000000-0000-4000-8000-0000000000e1', :rapat, 'Agenda A'),
  ('00000000-0000-4000-8000-0000000000e2', :rapat2, 'Agenda B');
insert into public.proposals (id, meeting_id, agenda_item_id, proposed_by, content) values
  ('00000000-0000-4000-8000-0000000000f1', :rapat, '00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000d1', 'Usulan A');
insert into public.proposal_positions (meeting_id, proposal_id, participant_id, position) values
  (:rapat, '00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000d1', 'setuju');
insert into public.decisions (meeting_id, agenda_item_id, content, decided_by) values
  (:rapat, '00000000-0000-4000-8000-0000000000e1', 'Keputusan A', '00000000-0000-4000-8000-0000000000d1');
insert into public.action_items (meeting_id, task) values (:rapat, 'Tugas A');
insert into public.transcripts (meeting_id, content) values (:rapat, 'Speaker 1: contoh');
insert into public.attachments (meeting_id, kind, file_name, storage_path) values (:rapat, 'materi', 'a.pdf', 'contoh/a.pdf');
insert into public.meeting_reports (meeting_id, hal) values (:rapat, 'Laporan contoh');
insert into public.ai_runs (meeting_id, task, provider) values (:rapat2, 'notulen', 'claude');
select uji.benar((select created_by from public.meetings where id = :rapat) = :editor, 'pembuat data diambil dari sesi login');
select uji.ditolak(format('insert into public.decisions (meeting_id, agenda_item_id, content) values (%L, %L, ''x'')', :rapat, '00000000-0000-4000-8000-0000000000e2'),
  'Agenda tidak berada', 'keputusan harus memakai agenda rapat yang sama');
select uji.ditolak(format('insert into public.proposal_positions (meeting_id, proposal_id, participant_id, position) values (%L, %L, %L, ''setuju'')',
  :rapat, '00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000d2'), 'Peserta tidak berada', 'sikap harus memakai peserta rapat yang sama');
select uji.ditolak(format('update public.meetings set status = ''final'' where id = %L', :rapat), 'tombol Finalisasi', 'status final tidak dapat diisi langsung');
select uji.ditolak(format('select public.meeting_snapshot(%L)', :rapat), 'permission denied', 'meeting_snapshot tidak dapat dipanggil klien');

-- ---------- Pembaca, akun baru, dan anon ----------
select uji.masuk(:viewer, 'viewer@contoh.test');
select uji.benar((select count(*) from public.meetings) = 2, 'pembaca dapat melihat rapat');
select uji.ditolak('insert into public.topics (title) values (''x'')', 'row-level security', 'pembaca tidak dapat membuat topik');
select uji.nol_baris('update public.meetings set title = ''x''', 'pembaca tidak dapat mengubah rapat');
select uji.ditolak(format('select public.finalize_meeting(%L)', :rapat), 'Hanya editor/admin', 'pembaca tidak dapat memfinalisasi');
select uji.masuk(:baru, 'baru@contoh.test');
select uji.benar((select count(*) from public.meetings) + (select count(*) from public.audit_log) = 0, 'akun pending tidak melihat data');
select uji.ditolak('insert into public.topics (title) values (''x'')', 'row-level security', 'akun pending tidak dapat menulis');
set role anon;
select set_config('request.jwt.claims', '', false);
select uji.ditolak('select * from public.meetings', 'permission denied', 'anon tidak dapat membaca rapat');
select uji.benar(public.ping() like 'ok %', 'anon dapat memanggil ping');

-- ---------- Finalisasi dan penguncian ----------
set role authenticated;
select uji.masuk(:editor, 'editor@contoh.test');
select uji.benar(length(public.finalize_meeting(:rapat)) = 64, 'editor dapat memfinalisasi');
select uji.benar((select valid from public.verify_meeting(:rapat)), 'sidik digital cocok setelah finalisasi');
select uji.ditolak(format('update public.meetings set title = ''x'' where id = %L', :rapat), 'sudah FINAL', 'rapat final tidak dapat diubah');
select uji.ditolak(format('delete from public.meetings where id = %L', :rapat), 'sudah FINAL', 'rapat final tidak dapat dihapus');
select uji.ditolak(format('update public.%I set updated_at = now() where meeting_id = %L', t, :rapat), 'sudah FINAL', 'terkunci setelah final: ' || t)
  from unnest(array['meeting_participants','agenda_items','proposals','proposal_positions','decisions','transcripts','attachments','meeting_reports']) t;
select uji.ditolak(format('insert into public.attachments (meeting_id, kind, file_name, storage_path) values (%L, ''notulen_ttd'', ''ttd.pdf'', ''contoh/ttd.pdf'')', :rapat),
  'sudah FINAL', 'file baru (termasuk notulen_ttd) ditolak setelah final');
select uji.ditolak(format('update public.topics set title = ''x'' where id = %L', :topik), 'Judul topik terkunci', 'judul topik terkunci bila ada rapat final');
update public.action_items set status = 'selesai' where meeting_id = :rapat;
select uji.benar((select status from public.action_items where meeting_id = :rapat) = 'selesai', 'tindak lanjut tetap dapat diperbarui setelah final');

insert into public.amendments (meeting_id, content) values (:rapat, 'Koreksi contoh');
insert into public.meeting_acknowledgments (meeting_id) values (:rapat);
select uji.benar((select content_hash from public.meeting_acknowledgments) = (select content_hash from public.meetings where id = :rapat), 'paraf mencatat hash versi final');
select uji.ditolak(format('insert into public.meeting_acknowledgments (meeting_id) values (%L)', :rapat2), 'sudah FINAL', 'paraf ditolak pada rapat draft');
select uji.benar((select valid from public.verify_meeting(:rapat)), 'sidik digital tetap cocok setelah tindak lanjut, addendum, dan paraf');

-- ---------- Notulen bertanda tangan ----------
\set sha '''aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
\set ttd  '\'00000000-0000-4000-8000-0000000000c1/ttd.pdf\''
\set lain '\'00000000-0000-4000-8000-0000000000c1/lain.pdf\''
insert into storage.objects (bucket_id, name) values ('meeting-files', :ttd), ('meeting-files', :lain);
insert into public.signed_minutes (meeting_id, file_name, storage_path, sha256, content_hash, uploaded_by)
  values (:rapat, 'ttd.pdf', :ttd, :sha, 'palsu', :admin);
select uji.benar((select content_hash = (select content_hash from public.meetings where id = :rapat) and uploaded_by = :editor from public.signed_minutes),
  'pindaian mencatat hash final dan pengunggah dari server, bukan dari klien');
select uji.benar((select valid from public.verify_meeting(:rapat)), 'sidik digital tetap cocok setelah pindaian diunggah');
select uji.ditolak(format('insert into public.signed_minutes (meeting_id, file_name, storage_path, sha256) values (%L, ''x'', %L, %L)', :rapat2, '00000000-0000-4000-8000-0000000000c2/x.pdf', :sha),
  'sudah FINAL', 'pindaian ditolak pada rapat draft');
select uji.ditolak(format('insert into public.signed_minutes (meeting_id, file_name, storage_path, sha256) values (%L, ''x'', %L, %L)', :rapat, '00000000-0000-4000-8000-0000000000c2/x.pdf', :sha),
  'tidak berada pada rapat ini', 'pindaian harus tersimpan di folder rapatnya');
select uji.ditolak('delete from public.signed_minutes', 'permission denied', 'pindaian tidak dapat dihapus editor');
select uji.nol_baris(format('delete from storage.objects where name = %L', :lain), 'file rapat final tidak dapat dihapus dari storage');
select uji.masuk(:viewer, 'viewer@contoh.test');
select uji.benar((select count(*) from public.signed_minutes) = 1, 'pembaca dapat melihat pindaian');
select uji.ditolak(format('insert into public.signed_minutes (meeting_id, file_name, storage_path, sha256) values (%L, ''x'', %L, %L)', :rapat, '00000000-0000-4000-8000-0000000000c1/x.pdf', :sha),
  'row-level security', 'pembaca tidak dapat mengunggah pindaian');
select uji.masuk(:editor, 'editor@contoh.test');

-- ---------- Buka kembali ----------
select uji.ditolak(format('select public.reopen_meeting(%L, ''alasan'')', :rapat), 'Hanya admin', 'editor tidak dapat membuka kembali');
select uji.masuk(:admin, 'admin@contoh.test');
select uji.ditolak(format('select public.reopen_meeting(%L, '' '')', :rapat), 'Alasan wajib', 'buka kembali wajib beralasan');
select public.reopen_meeting(:rapat, 'uji');
select uji.benar((select status from public.meetings where id = :rapat) = 'draft' and (select count(*) from public.meeting_snapshots) = 1, 'buka kembali: draft lagi, snapshot lama tersimpan');
select uji.ditolak(format('delete from public.meetings where id = %L', :rapat), 'permanen', 'rapat yang pernah final tidak dapat dihapus');
select uji.nol_baris(format('delete from storage.objects where name = %L', :ttd), 'file pindaian tetap terkunci walau rapat dibuka kembali');
delete from storage.objects where name = :lain;
select uji.benar(not exists (select 1 from storage.objects where name = :lain), 'file biasa dapat dihapus lagi saat rapat dibuka kembali');
update public.meetings set summary = 'Diperbaiki' where id = :rapat;
select public.finalize_meeting(:rapat);
select uji.benar((select s.content_hash <> m.content_hash from public.signed_minutes s join public.meetings m on m.id = s.meeting_id), 'pindaian lama menunjuk versi lama setelah final ulang');
delete from public.meetings where id = :rapat2;
select uji.benar(not exists (select 1 from public.meetings where id = :rapat2), 'rapat draft yang memakai AI dapat dihapus');

-- ---------- Naskah Nadine per topik ----------
select uji.masuk(:editor, 'editor@contoh.test');
update public.topics set nadine_tags = '{TOPIK_A}' where id = :topik;
insert into public.topic_letters (id, topic_id, nomor, hal, jenis, urgensi, created_by) values ('00000000-0000-4000-8000-0000000000d1', :topik, 'UND-1/CTH 5/2026', 'Undangan rapat contoh', 'undangan', 'segera', :viewer);
select uji.benar((select kunci = 'UND-1/CTH5/2026' and created_by = :editor from public.topic_letters), 'naskah dapat ditambah pada topik yang punya rapat final, pencatatnya dari sesi login');
select uji.benar((select valid from public.verify_meeting(:rapat)), 'menambah naskah dan tag topik tidak mengubah sidik digital');
insert into public.topic_letters (topic_id, nomor, hal) values (:topik, 'und-1/CTH5/2026', 'Undangan rapat contoh') on conflict (topic_id, kunci) do nothing;
select uji.benar((select count(*) from public.topic_letters) = 1, 'nomor yang sama hanya tercatat sekali per topik');
select uji.ditolak(format('insert into public.topic_letters (topic_id, hal) values (%L, ''x'')', :topik), 'null value', 'naskah wajib bernomor atau ber-ID Nadine');
select uji.ditolak(format('insert into public.topic_letters (topic_id, nomor, hal, urgensi) values (%L, ''R-1/CTH/2026'', ''x'', ''rahasia'')', :topik), 'check constraint', 'urgensi rahasia ditolak database');
insert into public.topics (id, title) values ('00000000-0000-4000-8000-0000000000b9', 'Topik lain');
select uji.ditolak('insert into public.topic_actions (topic_id, letter_id, task) values (''00000000-0000-4000-8000-0000000000b9'', ''00000000-0000-4000-8000-0000000000d1'', ''x'')', 'foreign key', 'tindak lanjut tidak dapat menunjuk naskah topik lain');
insert into public.topic_actions (topic_id, letter_id, task, due_date) values (:topik, '00000000-0000-4000-8000-0000000000d1', 'Menyiapkan bahan contoh', '2026-12-30');
delete from public.topic_letters;
select uji.benar((select letter_id is null and topic_id = :topik from public.topic_actions), 'tindak lanjut tetap ada setelah naskahnya dikeluarkan');
select uji.masuk(:viewer, 'viewer@contoh.test');
select uji.benar((select count(*) from public.topic_actions) = 1, 'pembaca dapat melihat tindak lanjut topik');
select uji.nol_baris('update public.topic_actions set status = ''selesai'' ', 'pembaca tidak dapat mengubah tindak lanjut topik');
select uji.ditolak(format('insert into public.topic_letters (topic_id, nomor, hal) values (%L, ''ND-9/CTH/2026'', ''x'')', :topik), 'row-level security', 'pembaca tidak dapat menambah naskah');
select uji.masuk(:baru, 'baru@contoh.test');
select uji.benar((select count(*) from public.topic_actions) = 0, 'akun yang belum disetujui tidak melihat naskah dan tindak lanjut');
select uji.masuk(:admin, 'admin@contoh.test');
delete from public.topics where id = '00000000-0000-4000-8000-0000000000b9';

-- ---------- Jejak audit ----------
select uji.benar((select valid and total > 0 from public.verify_audit_chain()), 'rantai audit utuh');
select uji.ditolak('delete from public.audit_log', 'permission denied', 'admin aplikasi tidak dapat menghapus audit');
reset role;
select uji.ditolak('update public.audit_log set actor_email = ''x''', 'permanen', 'audit tidak dapat diubah walau dari SQL Editor');
select uji.ditolak('delete from public.signed_minutes', 'permanen', 'pindaian tidak dapat dihapus walau dari SQL Editor');
begin;
alter table public.audit_log disable trigger trg_immutable;
update public.audit_log set new_data = '{"diubah": true}' where id = (select min(id) + 3 from public.audit_log);
set local role authenticated;
select uji.benar((select not valid and first_broken_id is not null from public.verify_audit_chain()), 'perubahan diam-diam pada audit terdeteksi');
rollback;
