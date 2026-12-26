-- Uji undangan, file naskah, status rapat, dan pencarian surat ganda (bagian 8C-2 dan 8D). Dijalankan setelah uji-tim.sql; data fiktif.
\set QUIET on
\pset tuples_only on
set client_min_messages = notice;

\set admin  '''00000000-0000-4000-8000-0000000000a1'''
\set eka    '''00000000-0000-4000-8000-0000000001a2'''
\set feri   '''00000000-0000-4000-8000-0000000001a3'''
\set gita   '''00000000-0000-4000-8000-0000000001a4'''
\set baca   '''00000000-0000-4000-8000-0000000001a7'''
\set baru   '''00000000-0000-4000-8000-0000000001a8'''
\set u1 '''00000000-0000-4000-8000-0000000002b1'''
\set u2 '''00000000-0000-4000-8000-0000000002b2'''
\set r1 '''00000000-0000-4000-8000-0000000002c1'''
\set r2 '''00000000-0000-4000-8000-0000000002c2'''
\set s1 '''00000000-0000-4000-8000-0000000002d1'''
set role authenticated;
select uji.masuk(:gita,'gita@tim.test');
insert into public.topics (id,title) values (:u1,'Topik Undangan');
insert into public.topic_members (topic_id,user_id) values (:u1,:baca);
insert into public.meetings (id,topic_id,title,meeting_date) values (:r1,:u1,'Rapat Pertama','2026-12-01'),(:r2,:u1,'Rapat Kedua','2027-01-05');
insert into public.topic_letters (id,topic_id,nomor,hal,jenis,pengundang,petunjuk,diundang) values (:s1,:u1,'UND-9/XX/2026','Undangan','undangan','Direktorat Contoh','Hadiri',E'Seksi Satu\nSeksi Dua');
insert into public.topic_letters (topic_id,nadine_id,hal) values (:u1,'900001','Surat tanpa nomor');

-- ---------- Status rapat ----------
insert into public.meeting_schedules (meeting_id,status,alasan) values (:r1,'ditunda','Pimpinan berhalangan');
select uji.benar((select created_by = :gita from public.meeting_schedules where meeting_id=:r1), 'pencatat status rapat diambil dari sesi login');
select uji.ditolak(format('select public.finalize_meeting(%L)', :r1), 'ditunda atau dibatalkan', 'rapat yang ditunda tidak dapat disahkan');
insert into public.meeting_schedules (meeting_id,status) values (:r1,'dibatalkan') on conflict (meeting_id) do update set status = excluded.status, alasan = excluded.alasan;
select uji.benar((select status='dibatalkan' and alasan is null from public.meeting_schedules where meeting_id=:r1), 'status rapat dapat diganti lewat upsert seperti di aplikasi');
select uji.ditolak(format('select public.finalize_meeting(%L)', :r1), 'ditunda atau dibatalkan', 'rapat yang dibatalkan tidak dapat disahkan');
select uji.ditolak(format('insert into public.meeting_schedules (meeting_id,status) values (%L,''selesai'')', :r2), 'check constraint', 'status rapat di luar daftar ditolak');
select uji.benar((select count(*)=2 from public.audit_log where table_name='meeting_schedules' and meeting_id=:r1), 'setiap perubahan status tercatat di jejak audit rapatnya');
select uji.masuk(:baca,'baca@tim.test');
select uji.benar((select count(*)=1 from public.meeting_schedules where meeting_id=:r1), 'Pembaca di dalam tim melihat status rapat');
select uji.nol_baris(format('update public.meeting_schedules set status=''berlangsung'' where meeting_id=%L', :r1), 'Pembaca tidak dapat mengubah status rapat');
select uji.masuk(:feri,'feri@tim.test');
select uji.benar(not exists (select 1 from public.meeting_schedules where meeting_id=:r1), 'bukan anggota tidak melihat status rapat');
select uji.ditolak(format('insert into public.meeting_schedules (meeting_id,status) values (%L,''dibatalkan'')', :r2), 'row-level security', 'bukan anggota tidak dapat membatalkan rapat');
select uji.masuk(:gita,'gita@tim.test');
update public.meeting_schedules set status='berlangsung' where meeting_id=:r1;
insert into public.agenda_items (id,meeting_id,title) values ('00000000-0000-4000-8000-0000000002e1',:r1,'Agenda');
insert into public.decisions (meeting_id,agenda_item_id,kind,content) values (:r1,'00000000-0000-4000-8000-0000000002e1','kesimpulan','Kesimpulan');
select public.finalize_meeting(:r1);
select uji.ditolak(format('update public.meeting_schedules set status=''dibatalkan'' where meeting_id=%L', :r1), 'FINAL', 'status rapat terkunci setelah notulennya disahkan');
select uji.ditolak(format('delete from public.meeting_schedules where meeting_id=%L', :r1), 'FINAL', 'catatan status tidak dapat dihapus setelah disahkan');
reset role;
alter table public.meeting_schedules disable trigger user;
update public.meeting_schedules set alasan='diubah paksa' where meeting_id=:r1;
alter table public.meeting_schedules enable trigger user;
set role authenticated;
select uji.masuk(:gita,'gita@tim.test');
select uji.benar((select valid from public.verify_meeting(:r1)), 'status rapat tidak ikut sidik digital');

-- ---------- File naskah ----------
insert into storage.objects (bucket_id,name) values ('meeting-files','topik/00000000-0000-4000-8000-0000000002b1/und.pdf');
insert into public.topic_letter_files (topic_id,letter_id,file_name,storage_path,sha256) values (:u1,:s1,'und.pdf','topik/00000000-0000-4000-8000-0000000002b1/und.pdf',repeat('d',64));
select uji.ditolak(format('insert into public.topic_letter_files (topic_id,letter_id,file_name,storage_path,sha256) values (%L,%L,''x'',''topik/00000000-0000-4000-8000-0000000001b1/u.pdf'',repeat(''e'',64))', :u1, :s1), 'berkas_di_folder_topik|unique', 'file naskah tidak dapat menunjuk folder topik lain');
select uji.ditolak(format('insert into public.topic_letter_files (topic_id,letter_id,file_name,storage_path,sha256) values (%L,%L,''x'',''topik/00000000-0000-4000-8000-0000000002b1/lain.pdf'',repeat(''d'',64))', :u1, :s1), 'duplicate key', 'file yang sama tidak tercatat dua kali di satu naskah');
select uji.ditolak('update public.topic_letter_files set file_name=''y''', 'permission denied', 'catatan file naskah tidak dapat diubah');
select uji.nol_baris('delete from storage.objects where name like ''%/und.pdf''', 'file naskah yang masih tercatat terkunci di penyimpanan');
select uji.masuk(:baca,'baca@tim.test');
select uji.benar((select count(*)=1 from storage.objects where name like '%/und.pdf'), 'anggota berperan Pembaca dapat membuka file naskah');
select uji.nol_baris('delete from public.topic_letter_files', 'Pembaca tidak dapat menghapus file naskah');
select uji.masuk(:feri,'feri@tim.test');
select uji.benar(not exists (select 1 from storage.objects where name like '%/und.pdf') and not exists (select 1 from public.topic_letter_files), 'bukan anggota tidak melihat file naskah');

-- ---------- Nomor surat yang juga ada di topik lain ----------
insert into public.topics (id,title) values (:u2,'Topik Cabang');
insert into public.topic_letters (topic_id,nomor,hal) values (:u2,'und-9/xx/2026','Undangan sama'),(:u2,'S-5/YY/2026','Hanya di sini');
select uji.benar((select count(*)=1 and bool_and(topic_id=:u1 and title='Topik Undangan' and pembuat='Gita' and not saya_anggota and not bisa_dibuka and not sudah_minta) from public.topics_with_letters(p_topic => :u2)), 'surat yang juga dicatat topik lain terlihat beserta judul dan pembuatnya');
select uji.benar((select count(*)=2 and count(*) filter (where kunci='S-5/YY/2026')=0 from public.topics_with_letters('{" UND-9/XX/ 2026","X-0/A/2026"}')), 'beberapa nomor dapat diperiksa sekaligus, spasi dan huruf kecil diabaikan');
select uji.benar(not exists (select 1 from public.topics_with_letters(p_topic => :u1)), 'surat di topik orang lain tidak dapat ditelusuri lewat id topiknya');
select uji.benar(not exists (select 1 from public.topics_with_letters('{ID:900001}')), 'surat tanpa nomor tidak dapat dicari lewat ID Nadine');
select uji.masuk(:baru,'baru@tim.test');
select uji.benar(not exists (select 1 from public.topics_with_letters('{UND-9/XX/2026}')), 'akun pending tidak dapat mencari nomor surat');

-- ---------- Menghapus naskah beserta filenya ----------
select uji.masuk(:feri,'feri@tim.test');
insert into public.topic_members (topic_id,user_id) values (:u2,:admin);
select uji.masuk(:admin,'admin@tim.test');
delete from public.topics where id=:u2; -- uji-pasang-ulang.sql memeriksa bahwa orang ini tidak ikut tim mana pun
select uji.masuk(:gita,'gita@tim.test');
delete from public.topic_letters where id=:s1;
select uji.benar(not exists (select 1 from public.topic_letter_files where letter_id=:s1), 'catatan file ikut terhapus bersama naskahnya');
select uji.masuk(:eka,'eka@tim.test');
select uji.nol_baris('delete from storage.objects where name like ''%/und.pdf''', 'orang lain tidak dapat membuang file sisa naskah yang dihapus');
select uji.masuk(:gita,'gita@tim.test');
delete from storage.objects where name like '%/und.pdf';
delete from public.meetings where id=:r2;
reset role;
select uji.benar(not exists (select 1 from storage.objects where name like '%/und.pdf'), 'penghapus naskah dapat membuang filenya');
