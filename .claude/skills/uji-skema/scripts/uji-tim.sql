-- Uji tim topik dan hak akses (bagian 8D). Dijalankan setelah uji.sql di database yang sama; data fiktif.
\set QUIET on
\pset tuples_only on
set client_min_messages = notice;

\set admin  '''00000000-0000-4000-8000-0000000000a1'''
\set eka    '''00000000-0000-4000-8000-0000000001a2'''
\set feri   '''00000000-0000-4000-8000-0000000001a3'''
\set gita   '''00000000-0000-4000-8000-0000000001a4'''
\set pim    '''00000000-0000-4000-8000-0000000001a5'''
\set pimlain '''00000000-0000-4000-8000-0000000001a6'''
\set baca   '''00000000-0000-4000-8000-0000000001a7'''
\set baru   '''00000000-0000-4000-8000-0000000001a8'''
\set t1 '''00000000-0000-4000-8000-0000000001b1'''
\set t2 '''00000000-0000-4000-8000-0000000001b2'''
\set r1 '''00000000-0000-4000-8000-0000000001c1'''
\set r2 '''00000000-0000-4000-8000-0000000001c2'''
insert into auth.users (id, email, raw_user_meta_data) values (:eka,'eka@tim.test','{"full_name":"Eka"}'),(:feri,'feri@tim.test','{"full_name":"Feri"}'),(:gita,'gita@tim.test','{"full_name":"Gita"}'),
 (:pim,'pim@tim.test','{"full_name":"Pimpinan"}'),(:pimlain,'pimlain@tim.test','{"full_name":"Pimpinan Lain"}'),(:baca,'baca@tim.test','{"full_name":"Baca"}'),(:baru,'baru@tim.test','{"full_name":"Baru"}');
set role authenticated;
select uji.masuk(:admin,'admin@tim.test');
insert into public.units (kode,nama,induk) values ('XX','Direktorat Contoh',null),('XX.1','Subdit Satu','XX'),('XX.11','Seksi Satu','XX.1'),('YY','Direktorat Lain',null);
update public.profiles set role='editor', unit_kode='XX.11' where id in (:eka,:gita);
update public.profiles set role='editor', unit_kode='YY' where id = :feri;
update public.profiles set role='pimpinan', unit_kode='XX.1' where id = :pim;
update public.profiles set role='pimpinan', unit_kode='YY' where id = :pimlain;
update public.profiles set role='viewer' where id = :baca;
select uji.masuk(:eka,'eka@tim.test');
select uji.ditolak(format('update public.profiles set unit_kode = ''XX'' where id = %L', :eka), 'Unit hanya', 'pengguna tidak dapat mengubah unitnya sendiri');
select uji.ditolak('insert into public.units (kode,nama) values (''ZZ'',''x'')', 'row-level security', 'hanya admin yang menambah unit');
insert into public.topics (id,title,unit_kode) values (:t1,'Topik Eka','YY');
select uji.benar((select unit_kode='XX.11' from public.topics where id=:t1), 'unit pemilik diambil dari profil pembuat, bukan dari klien');
select uji.benar((select count(*)=1 and bool_and(user_id=:eka) from public.topic_members where topic_id=:t1), 'pembuat topik otomatis menjadi anggota');
insert into public.meetings (id,topic_id,title,meeting_date) values (:r1,:t1,'Rapat Eka','2026-12-01') returning id;
insert into public.meeting_participants (meeting_id,name) values (:r1,'Peserta') returning id;
insert into public.agenda_items (id,meeting_id,title) values ('00000000-0000-4000-8000-0000000001e1',:r1,'Agenda');
insert into public.proposals (id,meeting_id,agenda_item_id,content) values ('00000000-0000-4000-8000-0000000001f1',:r1,'00000000-0000-4000-8000-0000000001e1','Usulan');
insert into public.proposal_positions (meeting_id,proposal_id,participant_id,position) select :r1,'00000000-0000-4000-8000-0000000001f1',id,'setuju' from public.meeting_participants;
insert into public.decisions (meeting_id,agenda_item_id,content) values (:r1,'00000000-0000-4000-8000-0000000001e1','Keputusan');
insert into public.action_items (meeting_id,task) values (:r1,'Tugas');
insert into public.transcripts (meeting_id,content) values (:r1,'Ucapan');
insert into storage.objects (bucket_id,name) values ('meeting-files','00000000-0000-4000-8000-0000000001c1/a.pdf'),('meeting-files','topik/00000000-0000-4000-8000-0000000001b1/d.pdf');
insert into public.attachments (meeting_id,file_name,storage_path) values (:r1,'a.pdf','00000000-0000-4000-8000-0000000001c1/a.pdf');
insert into public.meeting_reports (meeting_id,hal) values (:r1,'Laporan');
insert into public.ai_runs (meeting_id,task,provider) values (:r1,'notulen','claude');
insert into public.topic_letters (id,topic_id,nomor,hal) values ('00000000-0000-4000-8000-0000000001e4',:t1,'UND-1/XX 1/2026','Undangan');
insert into public.topic_letter_files (topic_id,letter_id,file_name,storage_path,sha256) values (:t1,'00000000-0000-4000-8000-0000000001e4','u.pdf','topik/00000000-0000-4000-8000-0000000001b1/u.pdf',repeat('c',64));
insert into public.meeting_schedules (meeting_id,status) values (:r1,'berlangsung');
insert into public.topic_actions (topic_id,task) values (:t1,'Tugas topik');
insert into public.topic_events (topic_id,tanggal,isi) values (:t1,'2026-12-01','Peristiwa');
insert into public.topic_issues (id,topic_id,pertanyaan) values ('00000000-0000-4000-8000-0000000001e2',:t1,'Isu?');
insert into public.topic_issue_notes (topic_id,issue_id,tanggal,isi) values (:t1,'00000000-0000-4000-8000-0000000001e2','2026-12-01','Catatan');
insert into public.topic_positions (topic_id,per_tanggal,isi) values (:t1,'2026-12-01','Posisi');
insert into public.topic_documents (id,topic_id,judul) values ('00000000-0000-4000-8000-0000000001e3',:t1,'Dokumen');
insert into public.topic_document_files (topic_id,document_id,versi,file_name,storage_path,sha256) values (:t1,'00000000-0000-4000-8000-0000000001e3',1,'d.pdf','topik/00000000-0000-4000-8000-0000000001b1/d.pdf',repeat('a',64));
select public.finalize_meeting(:r1);
insert into public.amendments (meeting_id,content) values (:r1,'Koreksi');
insert into public.meeting_acknowledgments (meeting_id) values (:r1);
insert into public.signed_minutes (meeting_id,file_name,storage_path,sha256) values (:r1,'t.pdf','00000000-0000-4000-8000-0000000001c1/t.pdf',repeat('b',64));

-- Hitung baris yang terlihat di setiap tabel berisi topik, sebagai pengguna yang sedang masuk
reset role;
create function uji.terlihat() returns table (tabel text, n bigint) language plpgsql as $$
begin
  for tabel in select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' and relname not in ('profiles','app_settings','units','deleted_files','topic_join_requests','ai_usage') order by 1 loop
    execute format('select count(*) from public.%I', tabel) into n; return next;
  end loop;
  tabel := 'storage.objects'; select count(*) into n from storage.objects; return next;
end $$;
grant usage on schema uji to authenticated;
set role authenticated;
select uji.masuk(:eka,'eka@tim.test');
select uji.benar((select bool_and(n>0) from uji.terlihat()), 'anggota melihat isi semua tabel: ' || (select count(*) from uji.terlihat()) || ' tabel dan file');
select uji.masuk(:feri,'feri@tim.test');
select uji.benar((select sum(n)=0 from uji.terlihat()), 'bukan anggota tidak melihat satu baris pun, termasuk jejak audit, snapshot, dan file');
select uji.masuk(:baca,'baca@tim.test');
select uji.benar((select sum(n)=0 from uji.terlihat()), 'pembaca di luar tim tidak melihat apa pun');
select uji.masuk(:pimlain,'pimlain@tim.test');
select uji.benar((select sum(n)=0 from uji.terlihat()), 'pimpinan unit lain tidak melihat apa pun');
select uji.masuk(:baru,'baru@tim.test');
select uji.benar((select sum(n)=0 from uji.terlihat()) and not exists (select 1 from public.topic_directory()) and not exists (select 1 from public.topics_with_letters('{UND-1/XX1/2026}')), 'akun pending tidak melihat apa pun, termasuk daftar judul');
select uji.masuk(:pim,'pim@tim.test');
select uji.benar((select bool_and(n>0) from uji.terlihat()), 'pimpinan unit di atasnya melihat semuanya tanpa menjadi anggota');
select uji.nol_baris('update public.meetings set title=''x''', 'pimpinan yang bukan anggota tidak dapat mengubah rapat');
select uji.ditolak(format('insert into public.topic_letters (topic_id,nomor,hal) values (%L,''x'',''x'')', :t1), 'row-level security', 'pimpinan yang bukan anggota tidak dapat menambah surat');
select uji.masuk(:admin,'admin@tim.test');
select uji.benar((select bool_and(n>0) from uji.terlihat()), 'admin melihat semuanya');
select uji.nol_baris(format('update public.topic_actions set status=''selesai'' where topic_id=%L', :t1), 'admin yang bukan anggota tidak dapat mengubah isi');

-- Jalan samping bagi bukan anggota
select uji.masuk(:feri,'feri@tim.test');
select uji.benar((select valid is null from (select (select valid from public.verify_meeting(:r1)) as valid) x), 'bukan anggota tidak mendapat hasil verifikasi');
select uji.ditolak(format('select public.finalize_meeting(%L)', :r1), 'Hanya anggota tim', 'bukan anggota tidak dapat mengesahkan lewat fungsi');
select uji.ditolak(format('insert into public.topic_members (topic_id,user_id) values (%L,%L)', :t1, :feri), 'row-level security', 'bukan anggota tidak dapat memasukkan dirinya');
select uji.ditolak(format('insert into public.meeting_acknowledgments (meeting_id) values (%L)', :r1), 'row-level security', 'bukan anggota tidak dapat memberi paraf');
select uji.ditolak('insert into storage.objects (bucket_id,name) values (''meeting-files'',''00000000-0000-4000-8000-0000000001c1/x.pdf'')', 'row-level security', 'bukan anggota tidak dapat mengunggah ke folder rapat itu');
insert into public.topics (id,title) values (:t2,'Topik Feri');
insert into public.meetings (id,topic_id,title,meeting_date) values (:r2,:t2,'Rapat Feri','2026-12-02');
select uji.ditolak(format('insert into public.attachments (meeting_id,file_name,storage_path) values (%L,''x'',''topik/00000000-0000-4000-8000-0000000001b1/d.pdf'')', :r2), 'Lokasi file', 'file rapat tidak dapat menunjuk folder lain');
select uji.benar(not exists (select 1 from storage.objects), 'catatan lampiran palsu tidak membuka file topik lain');
select uji.ditolak(format('update public.meetings set topic_id=%L where id=%L', :t1, :r2), 'row-level security', 'rapat tidak dapat dipindah ke topik yang bukan timnya');

-- Daftar judul, nomor surat, dan permintaan bergabung
select uji.benar((select title='Topik Eka' and anggota='{Eka}' and not saya_anggota and not bisa_dibuka from public.topic_directory() where id=:t1), 'bukan anggota melihat judul dan nama tim saja');
insert into public.topic_letters (topic_id,nomor,hal) values (:t2,'UND-1/XX1/2026','Undangan yang sama');
select uji.benar((select count(*)=2 and count(*) filter (where saya_anggota)=1 and bool_or(pembuat='Eka') from public.topics_with_letters('{und-1/xx1/2026}')), 'nomor surat menunjukkan topik cabang dan pembuatnya');
insert into public.topic_join_requests (topic_id,user_id,status,pesan) values (:t1,:feri,'menunggu','Saya juga menerima disposisinya') returning id;
select uji.benar((select sudah_minta from public.topic_directory() where id=:t1), 'permintaan bergabung tercatat');
select uji.ditolak(format('insert into public.topic_join_requests (topic_id) values (%L)', :t1), 'duplicate key', 'permintaan yang sama tidak dapat dikirim dua kali');
select uji.ditolak('select public.answer_join_request((select id from public.topic_join_requests), true)', 'Hanya anggota tim', 'peminta tidak dapat menyetujui dirinya sendiri');
select uji.ditolak('update public.topic_join_requests set status=''disetujui''', 'permission denied', 'status permintaan tidak dapat diubah langsung');
select uji.masuk(:pim,'pim@tim.test');
select uji.ditolak('select public.answer_join_request((select id from public.topic_join_requests), true)', 'Hanya anggota tim', 'pimpinan yang bukan anggota tidak dapat menyetujui');
select uji.masuk(:eka,'eka@tim.test');
select public.answer_join_request((select id from public.topic_join_requests), true);
select uji.benar((select added_by=:eka from public.topic_members where topic_id=:t1 and user_id=:feri), 'satu anggota cukup untuk menyetujui, dan penyetujunya tercatat');
select uji.ditolak('select public.answer_join_request((select id from public.topic_join_requests), false)', 'sudah dijawab', 'permintaan tidak dapat dijawab dua kali');
select uji.masuk(:feri,'feri@tim.test');
update public.topic_actions set status='proses' where topic_id=:t1;
select uji.benar((select status='proses' from public.topic_actions where topic_id=:t1), 'anggota baru langsung dapat mengisi');
select uji.benar((select count(*)>0 from public.audit_log where table_name='topic_members' and action='INSERT'), 'penambahan anggota ada di jejak audit');

-- Mengeluarkan anggota
insert into public.topic_members (topic_id,user_id,sebagai) values (:t1,:gita,'atasan'),(:t1,:baca,'anggota');
select uji.ditolak(format('insert into public.topic_members (topic_id,user_id) values (%L,%L)', :t1, :baru), 'belum disetujui', 'akun pending tidak dapat dimasukkan ke tim');
select uji.masuk(:baca,'baca@tim.test');
select uji.benar((select count(*)=1 from public.meetings), 'akun Pembaca yang menjadi anggota dapat membaca');
select uji.nol_baris('update public.topic_actions set status=''selesai''', 'akun Pembaca tetap tidak dapat mengubah');
select uji.masuk(:gita,'gita@tim.test');
delete from public.topic_members where topic_id=:t1 and user_id in (:eka,:feri,:baca);
select uji.ditolak(format('delete from public.topic_members where topic_id=%L', :t1), 'paling sedikit satu anggota', 'anggota terakhir tidak dapat dikeluarkan');
select uji.masuk(:eka,'eka@tim.test');
select uji.benar((select sum(n)=0 from uji.terlihat()), 'pembuat yang sudah dikeluarkan tidak lagi melihat isinya');

-- Unit topik, pencabutan akses, penghapusan berikut filenya
select uji.ditolak(format('select public.set_topic_unit(%L,''YY'')', :t1), 'hanya dapat diatur admin', 'anggota tidak dapat mengganti unit pemilik lewat fungsi');
select uji.masuk(:gita,'gita@tim.test');
select uji.ditolak(format('update public.topics set unit_kode=''YY'' where id=%L', :t1), 'Unit hanya', 'anggota tidak dapat mengganti unit pemilik langsung');
select uji.masuk(:admin,'admin@tim.test');
select public.set_topic_unit(:t1,'YY');
select uji.masuk(:pimlain,'pimlain@tim.test');
select uji.benar((select count(*)=2 from public.topics), 'setelah unit topik diganti admin, pimpinan unit barunya dapat melihat');
select uji.masuk(:admin,'admin@tim.test');
insert into public.topic_members (topic_id,user_id) values (:t2,:admin);
delete from public.topic_members where user_id=:feri;
select uji.masuk(:feri,'feri@tim.test');
select uji.benar((select sum(n)=0 from uji.terlihat()), 'admin dapat mencabut satu orang dari semua topik sekaligus');
select uji.masuk(:gita,'gita@tim.test');
select uji.nol_baris(format('delete from public.topics where id=%L', :t1), 'anggota tim yang bukan admin tidak dapat menghapus topik');
insert into public.topics (id,title) values ('00000000-0000-4000-8000-0000000001b3','Topik Gita');
insert into public.meetings (id,topic_id,title,meeting_date) values ('00000000-0000-4000-8000-0000000001c3','00000000-0000-4000-8000-0000000001b3','Rapat Gita','2026-12-03');
insert into storage.objects (bucket_id,name) values ('meeting-files','00000000-0000-4000-8000-0000000001c3/g.pdf');
insert into public.attachments (meeting_id,file_name,storage_path) values ('00000000-0000-4000-8000-0000000001c3','g.pdf','00000000-0000-4000-8000-0000000001c3/g.pdf');
select uji.masuk(:admin,'admin@tim.test');
select uji.nol_baris(format('delete from public.topics where id=%L', '00000000-0000-4000-8000-0000000001b3'), 'admin yang bukan anggota tidak dapat menghapus topik');
insert into public.topic_members (topic_id,user_id) values ('00000000-0000-4000-8000-0000000001b3',:admin);
delete from public.topics where id='00000000-0000-4000-8000-0000000001b3';
select uji.benar(not exists (select 1 from public.topics where id='00000000-0000-4000-8000-0000000001b3'), 'admin yang menjadi anggota dapat menghapus topik');
select uji.masuk(:eka,'eka@tim.test');
select uji.nol_baris('delete from storage.objects where name like ''%/g.pdf''', 'file sisa topik yang dihapus tidak dapat disentuh orang lain');
select uji.masuk(:admin,'admin@tim.test');
delete from storage.objects where name like '%/g.pdf';
reset role;
select uji.benar(not exists (select 1 from storage.objects where name like '%/g.pdf'), 'penghapus topik masih dapat membuang filenya');
select uji.ditolak(format('delete from public.topics where id=%L', :t1), 'FINAL|permanen', 'topik dengan notulen yang disahkan tetap tidak dapat dihapus, juga tanpa RLS');
set role authenticated;
select uji.masuk(:gita,'gita@tim.test');
select uji.nol_baris('delete from storage.objects', 'file rapat yang disahkan dan dokumen yang tercatat tetap terkunci');
select uji.benar((select valid from public.verify_meeting(:r1)), 'sidik digital tetap cocok');
select uji.masuk(:admin,'admin@tim.test');
select uji.benar((select valid from public.verify_audit_chain()), 'rantai audit utuh');
reset role;
select uji.benar(not exists (select 1 from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity)
  and not exists (select 1 from pg_class c where relnamespace='public'::regnamespace and relkind='r' and has_table_privilege('anon',c.oid,'select,insert,update,delete')), 'semua tabel memakai RLS dan anon tidak punya izin');
select uji.benar(not exists (select 1 from pg_policies where schemaname='public' and tablename not in ('profiles','app_settings','units') and qual ~ '^\(?is_viewer\(\)\)?$'), 'tidak ada lagi policy yang terbuka untuk semua pengguna');

-- ---------- Cara aplikasi menyimpannya ----------
set role authenticated;
select uji.masuk(:eka,'eka@tim.test');
insert into public.topics (id,title) values ('00000000-0000-4000-8000-0000000001ba','Topik dari aplikasi');
insert into public.topic_members (topic_id,user_id,sebagai) values ('00000000-0000-4000-8000-0000000001ba',:eka,'anggota'),('00000000-0000-4000-8000-0000000001ba',:pim,'atasan') on conflict (topic_id,user_id) do nothing;
select uji.benar((select count(*)=2 and count(*) filter (where sebagai='atasan')=1 from public.topic_members where topic_id='00000000-0000-4000-8000-0000000001ba'), 'topik beserta timnya tersimpan, anggota yang sudah ada dilewati');
reset role;

-- ---------- Pengaturan unit oleh admin, lewat jalur yang dipakai halaman Admin ----------
set role authenticated;
select uji.masuk(:admin,'admin@contoh.test');
insert into public.units (kode,nama,induk) values ('ZZ','Unit Sementara','YY');
update public.profiles set unit_kode = 'ZZ' where id = :feri;
select uji.benar((select unit_kode = 'ZZ' from public.profiles where id = :feri), 'admin dapat mengatur unit orang lain');
select uji.ditolak('delete from public.units where kode = ''ZZ''', 'foreign key', 'unit yang masih dipakai tidak dapat dihapus');
update public.profiles set unit_kode = 'YY' where id = :feri;
delete from public.units where kode = 'ZZ';
select uji.benar(not exists (select 1 from public.units where kode = 'ZZ'), 'unit yang tidak dipakai dapat dihapus');
reset role;

-- ---------- Pembuat data dan kuota AI ----------
\set r9 '''00000000-0000-4000-8000-0000000001d9'''
\set t9 '''00000000-0000-4000-8000-0000000001d8'''
select uji.benar(not exists (select 1 from pg_proc p where pronamespace = 'public'::regnamespace and prosecdef and prorettype <> 'trigger'::regtype
  and proname not in ('app_role') and has_function_privilege('anon', p.oid, 'execute')), 'fungsi yang melewati RLS tidak dapat dipanggil tanpa login');
set role authenticated;
select uji.masuk(:eka,'eka@tim.test');
insert into public.topics (id,title) values (:t9,'Topik kuota');
insert into public.meetings (id,topic_id,title,meeting_date) values (:r9,:t9,'Rapat kuota','2026-12-01');
update public.meetings set created_by = :feri, title = 'Rapat kuota baru' where id = :r9;
select uji.benar((select created_by = :eka and title = 'Rapat kuota baru' from public.meetings where id = :r9), 'pembuat rapat tidak dapat diganti');
insert into public.attachments (meeting_id,file_name,storage_path) values (:r9,'q.pdf','00000000-0000-4000-8000-0000000001d9/q.pdf');
update public.attachments set uploaded_by = :feri where meeting_id = :r9;
select uji.benar((select uploaded_by = :eka from public.attachments where meeting_id = :r9), 'pengunggah file tidak dapat diganti');
select uji.ditolak(format('update public.attachments set storage_path = ''00000000-0000-4000-8000-0000000001c1/z.pdf'' where meeting_id = %L', :r9), 'Lokasi file', 'jalur file tidak dapat dipindah ke rapat lain');
select uji.ditolak(format('select public.pakai_kuota_ai(%L)', :r9), 'belum diaktifkan', 'AI ditolak bila admin menonaktifkannya');
reset role; update public.app_settings set ai_provider = 'claude' where id = 1; set role authenticated;
select uji.masuk(:feri,'feri@tim.test');
select uji.ditolak(format('select public.pakai_kuota_ai(%L)', :r9), 'anggota tim', 'bukan anggota tim tidak dapat memakai kuota AI');
select uji.masuk(:admin,'admin@tim.test');
select uji.ditolak(format('select public.pakai_kuota_ai(%L)', :r9), 'anggota tim', 'admin di luar tim juga tidak');
select uji.masuk(:eka,'eka@tim.test');
select uji.ditolak('select public.pakai_kuota_ai(null)', 'anggota tim', 'kuota AI perlu rapat yang jelas');
select count(public.pakai_kuota_ai(:r9)) from generate_series(1,20);
select uji.ditolak(format('select public.pakai_kuota_ai(%L)', :r9), '20 kali', 'kuota AI per orang dibatasi');
select uji.ditolak('update public.ai_usage set jumlah = 0', 'permission denied', 'kuota AI tidak dapat diatur ulang pengguna');
select uji.benar((select jumlah = 20 from public.ai_usage), 'pemakaian yang ditolak tidak dihitung');
select uji.masuk(:gita,'gita@tim.test');
select uji.benar(not exists (select 1 from public.ai_usage), 'pemakaian orang lain tidak terlihat');
reset role; update public.ai_usage set user_id = :feri, jumlah = 100; set role authenticated;
select uji.masuk(:eka,'eka@tim.test');
select uji.ditolak(format('select public.pakai_kuota_ai(%L)', :r9), '100 kali', 'kuota AI semua pengguna dibatasi');
reset role; update public.app_settings set ai_provider = 'none' where id = 1;

-- ---------- Bahan untuk uji pasang ulang: topik lama yang belum punya tim ----------
\set lama '\'00000000-0000-4000-8000-0000000001b9\''
set role authenticated;
select uji.masuk(:eka,'eka@tim.test');
insert into public.topics (id,title) values (:lama,'Topik lama');
insert into public.topic_members (topic_id,user_id) values (:lama,:gita),(:lama,:baca),(:lama,:pim);
insert into public.meetings (id,topic_id,title,meeting_date) values ('00000000-0000-4000-8000-0000000001c9',:lama,'Rapat lama','2026-11-01');
insert into public.agenda_items (id,meeting_id,title) values ('00000000-0000-4000-8000-0000000001e9','00000000-0000-4000-8000-0000000001c9','Agenda');
insert into public.decisions (meeting_id,agenda_item_id,content) values ('00000000-0000-4000-8000-0000000001c9','00000000-0000-4000-8000-0000000001e9','Keputusan');
select public.finalize_meeting('00000000-0000-4000-8000-0000000001c9');
select uji.masuk(:gita,'gita@tim.test');
insert into public.topic_letters (topic_id,nomor,hal) values (:lama,'S-1/XX/2026','Surat');
select uji.masuk(:pim,'pim@tim.test');
insert into public.meeting_acknowledgments (meeting_id) values ('00000000-0000-4000-8000-0000000001c9');
reset role;
alter table public.topic_members disable trigger user;
delete from public.topic_members where topic_id=:lama;
alter table public.topic_members enable trigger user;
