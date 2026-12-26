-- Uji kesimpulan wajib dan PIC yang anggota tim (finalize_meeting dan bagian 8D). Dijalankan setelah uji-undangan.sql; data fiktif.
\set QUIET on
\pset tuples_only on
set client_min_messages = notice;

\set eka    '''00000000-0000-4000-8000-0000000001a2'''
\set gita   '''00000000-0000-4000-8000-0000000001a4'''
\set baca   '''00000000-0000-4000-8000-0000000001a7'''
\set v1 '''00000000-0000-4000-8000-0000000003b1'''
\set r1 '''00000000-0000-4000-8000-0000000003c1'''
\set a1 '''00000000-0000-4000-8000-0000000003e1'''
\set k1 '''00000000-0000-4000-8000-0000000003f1'''
\set k2 '''00000000-0000-4000-8000-0000000003f2'''
set role authenticated;
select uji.masuk(:gita,'gita@tim.test');
insert into public.topics (id,title) values (:v1,'Topik Tugas');
insert into public.topic_members (topic_id,user_id) values (:v1,:baca);
insert into public.meetings (id,topic_id,title,meeting_date) values (:r1,:v1,'Rapat Tugas','2026-12-01');
insert into public.agenda_items (id,meeting_id,title) values (:a1,:r1,'Agenda');

-- ---------- Kesimpulan wajib ----------
select uji.ditolak(format('select public.finalize_meeting(%L)', :r1), 'paling sedikit satu keputusan', 'rapat tanpa kesimpulan tidak dapat disahkan');
insert into public.decisions (meeting_id,agenda_item_id,kind,content) values (:r1,:a1,'kesimpulan',' ');
select uji.ditolak(format('select public.finalize_meeting(%L)', :r1), 'paling sedikit satu keputusan', 'kesimpulan yang kosong tidak dihitung');
update public.decisions set content='Disepakati' where meeting_id=:r1;

-- ---------- PIC ----------
insert into public.action_items (id,meeting_id,task,pic,pic_user) values (:k1,:r1,'Tugas rapat','Nama palsu',:baca);
insert into public.topic_actions (id,topic_id,task,pic_user) values (:k2,:v1,'Tugas topik',:gita);
select uji.benar((select pic='Baca' from public.action_items where id=:k1) and (select pic='Gita' from public.topic_actions where id=:k2), 'nama PIC diambil dari akun yang dipilih, bukan dari klien');
select uji.ditolak(format('insert into public.action_items (meeting_id,task,pic_user) values (%L,''x'',%L)', :r1, :eka), 'bukan anggota tim', 'PIC tindak lanjut rapat harus anggota tim topiknya');
select uji.ditolak(format('update public.topic_actions set pic_user=%L where id=%L', :eka, :k2), 'bukan anggota tim', 'PIC tindak lanjut topik harus anggota tim topiknya');
update public.action_items set pic='Unit Lain' where id=:k1;
select uji.benar((select pic='Unit Lain' and pic_user is null from public.action_items where id=:k1), 'mengganti nama PIC saja melepas tautan ke orang sebelumnya');
update public.action_items set pic='Baca', pic_user=:baca where id=:k1;
select uji.masuk(:baca,'baca@tim.test');
select uji.benar((select count(*)=1 from public.action_items where pic_user=:baca) and not exists (select 1 from public.topic_actions where pic_user=:baca), 'PIC berperan Pembaca melihat tugasnya sendiri');
select uji.nol_baris(format('update public.action_items set status=''selesai'' where id=%L', :k1), 'Pembaca tidak dapat mengubah tugas walau menjadi PIC');

-- ---------- Setelah disahkan dan setelah anggota keluar ----------
select uji.masuk(:gita,'gita@tim.test');
select uji.benar(length(public.finalize_meeting(:r1))=64, 'rapat yang punya kesimpulan dapat disahkan');
update public.action_items set pic='Gita', pic_user=:gita, status='proses' where id=:k1;
select uji.benar((select valid from public.verify_meeting(:r1)), 'PIC dapat diganti setelah disahkan tanpa mengubah sidik digital');
update public.action_items set pic='Baca', pic_user=:baca where id=:k1;
delete from public.topic_members where topic_id=:v1 and user_id=:baca;
update public.action_items set status='selesai' where id=:k1;
select uji.benar((select pic='Baca' and status='selesai' from public.action_items where id=:k1), 'tugas milik anggota yang sudah keluar tetap dapat diperbarui');
select uji.masuk(:baca,'baca@tim.test');
select uji.benar(not exists (select 1 from public.action_items where pic_user=:baca), 'PIC yang sudah keluar dari tim tidak lagi melihat tugasnya');
reset role;
