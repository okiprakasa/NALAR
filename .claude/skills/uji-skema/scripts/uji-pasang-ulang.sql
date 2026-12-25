-- Dijalankan setelah schema.sql dipasang ulang di atas data dari uji.sql dan uji-tim.sql.
\set QUIET on
\pset tuples_only on
set client_min_messages = notice;
\set lama '\'00000000-0000-4000-8000-0000000001b9\''
select uji.masuk('00000000-0000-4000-8000-0000000000a1', 'admin@contoh.test');
select uji.benar((select count(*) > 0 and bool_and(v.valid) from public.meetings m, public.verify_meeting(m.id) v where m.status = 'final'), 'sidik digital notulen final tetap cocok');
select uji.benar((select valid from public.verify_audit_chain()), 'rantai audit tetap cocok');
select uji.benar((select array_agg(p.full_name order by p.full_name) = '{Eka,Gita}' from public.topic_members a join public.profiles p on p.id = a.user_id where a.topic_id = :lama),
  'topik tanpa tim: pembuat dan pengisinya menjadi anggota, pemberi paraf tidak');
select uji.benar(not exists (select 1 from public.topic_members where user_id = '00000000-0000-4000-8000-0000000001a3'), 'orang yang sudah dikeluarkan tidak kembali');
