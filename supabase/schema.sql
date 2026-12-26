-- =====================================================================
-- NALAR — Skema database Supabase
-- Jalankan SELURUH file ini sekali di Supabase > SQL Editor > New query > Run
-- Aman dijalankan ulang (idempotent sebagian besar).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. PROFIL PENGGUNA & PERAN
--    pending  : baru daftar, belum disetujui admin (tidak bisa melihat apa pun)
--    viewer   : hanya membaca topik yang diikutinya
--    editor   : mengisi dan mengesahkan di topik yang diikutinya
--    pimpinan : seperti editor, ditambah membaca semua topik di unitnya dan jenjang di bawahnya
--    admin    : membaca semua topik + kelola pengguna dan unit + membuka kembali rapat final
--    Topik mana yang terbuka bagi siapa diatur di bagian 8D.
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  jabatan     text,
  unit        text,
  role        text not null default 'pending' check (role in ('pending','viewer','editor','pimpinan','admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create or replace function public.app_role() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select role from public.profiles where id = auth.uid()), 'anon');
$$;
create or replace function public.is_viewer() returns boolean language sql stable as $$ select public.app_role() in ('viewer','editor','pimpinan','admin'); $$;
create or replace function public.is_editor() returns boolean language sql stable as $$ select public.app_role() in ('editor','pimpinan','admin'); $$;
create or replace function public.is_admin()  returns boolean language sql stable as $$ select public.app_role() = 'admin'; $$;

-- Pengguna pertama otomatis menjadi admin, sisanya 'pending'
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)),
          case when not exists (select 1 from public.profiles) then 'admin' else 'pending' end)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Hanya admin yang boleh mengubah peran; admin tidak bisa menurunkan dirinya sendiri
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if; -- dijalankan dari SQL editor
  if new.id <> old.id or new.email is distinct from old.email then
    raise exception 'Kolom id/email tidak boleh diubah';
  end if;
  if new.role is distinct from old.role then
    if not public.is_admin() then raise exception 'Hanya admin yang dapat mengubah peran'; end if;
    if old.id = auth.uid() then raise exception 'Admin tidak dapat mengubah perannya sendiri'; end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists trg_guard_profile on public.profiles;
create trigger trg_guard_profile before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ---------------------------------------------------------------------
-- 2. TABEL UTAMA
-- ---------------------------------------------------------------------
create table if not exists public.topics (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  description  text,
  background   text,            -- latar belakang untuk pendatang baru
  status       text not null default 'aktif' check (status in ('aktif','selesai','ditunda')),
  created_by   uuid default auth.uid() references public.profiles(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.meetings (
  id            uuid primary key default gen_random_uuid(),
  topic_id      uuid not null references public.topics(id) on delete cascade,
  title         text not null,
  meeting_date  date not null,
  start_time    time,
  end_time      time,
  location      text,
  mode          text default 'luring' check (mode in ('luring','daring','hybrid')),
  chair         text,           -- pimpinan rapat
  secretary     text,           -- notulis
  invitation_ref text,          -- nomor undangan / ND
  objective     text,           -- tujuan rapat
  summary       text,           -- ringkasan eksekutif
  minutes       text,           -- notulensi lengkap
  status        text not null default 'draft' check (status in ('draft','final')),
  finalized_at  timestamptz,
  finalized_by  uuid references public.profiles(id),
  content_hash  text,
  reopen_reason text,
  created_by    uuid default auth.uid() references public.profiles(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists idx_meetings_topic on public.meetings(topic_id, meeting_date);

create table if not exists public.meeting_participants (
  id             uuid primary key default gen_random_uuid(),
  meeting_id     uuid not null references public.meetings(id) on delete cascade,
  name           text not null,
  position       text,     -- jabatan
  organization   text,     -- unit / instansi
  role_in_meeting text default 'peserta' check (role_in_meeting in ('pimpinan','notulis','narasumber','peserta','pengamat')),
  attendance     text default 'hadir' check (attendance in ('hadir','daring','izin','tidak_hadir','diwakilkan')),
  represented_by text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists idx_part_meeting on public.meeting_participants(meeting_id);

create table if not exists public.agenda_items (
  id          uuid primary key default gen_random_uuid(),
  meeting_id  uuid not null references public.meetings(id) on delete cascade,
  seq         int not null default 1,
  title       text not null,
  discussion  text,       -- jalannya pembahasan
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists idx_agenda_meeting on public.agenda_items(meeting_id, seq);

create table if not exists public.proposals (
  id              uuid primary key default gen_random_uuid(),
  meeting_id      uuid not null references public.meetings(id) on delete cascade,
  agenda_item_id  uuid not null references public.agenda_items(id) on delete cascade,
  proposed_by     uuid references public.meeting_participants(id),
  content         text not null,
  rationale       text,
  outcome         text default 'dibahas' check (outcome in ('dibahas','diterima','diterima_revisi','ditolak','ditunda')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.proposal_positions (
  id              uuid primary key default gen_random_uuid(),
  meeting_id      uuid not null references public.meetings(id) on delete cascade,
  proposal_id     uuid not null references public.proposals(id) on delete cascade,
  participant_id  uuid not null references public.meeting_participants(id),
  position        text not null check (position in ('setuju','setuju_bersyarat','tidak_setuju','abstain')),
  note            text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (proposal_id, participant_id)
);

create table if not exists public.decisions (
  id              uuid primary key default gen_random_uuid(),
  meeting_id      uuid not null references public.meetings(id) on delete cascade,
  agenda_item_id  uuid not null references public.agenda_items(id) on delete cascade,
  proposal_id     uuid references public.proposals(id) on delete set null,
  kind            text not null default 'keputusan' check (kind in ('keputusan','kesimpulan')),
  content         text not null,
  basis           text,   -- dasar pertimbangan
  decided_by      uuid references public.meeting_participants(id),
  concluded_by    uuid references public.meeting_participants(id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- Tindak lanjut TETAP bisa diperbarui setelah rapat final (status progres), semua perubahan diaudit
create table if not exists public.action_items (
  id           uuid primary key default gen_random_uuid(),
  meeting_id   uuid not null references public.meetings(id) on delete cascade,
  decision_id  uuid references public.decisions(id) on delete set null,
  task         text not null,
  pic          text,
  due_date     date,
  status       text not null default 'belum' check (status in ('belum','proses','selesai','batal')),
  progress_note text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.transcripts (
  id               uuid primary key default gen_random_uuid(),
  meeting_id       uuid not null references public.meetings(id) on delete cascade,
  title            text not null default 'Transkrip',
  content          text not null,
  speaker_map      jsonb not null default '{}'::jsonb,   -- {"Speaker 1": "Prof. X"}
  source_filename  text,
  sha256           text,
  created_by       uuid default auth.uid() references public.profiles(id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists public.attachments (
  id            uuid primary key default gen_random_uuid(),
  meeting_id    uuid not null references public.meetings(id) on delete cascade,
  kind          text not null default 'materi' check (kind in ('materi','undangan','daftar_hadir','notulen_ttd','foto','rekaman','lainnya')),
  file_name     text not null,
  storage_path  text not null unique,
  mime_type     text,
  size_bytes    bigint,
  sha256        text,
  description   text,
  uploaded_by   uuid default auth.uid() references public.profiles(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Addendum: koreksi/tambahan setelah final. Append-only.
create table if not exists public.amendments (
  id          uuid primary key default gen_random_uuid(),
  meeting_id  uuid not null references public.meetings(id) on delete cascade,
  content     text not null,
  reason      text,
  author_name text,
  created_by  uuid default auth.uid() references public.profiles(id),
  created_at  timestamptz not null default now()
);

-- Paraf/konfirmasi elektronik atas notulen final. Append-only.
create table if not exists public.meeting_acknowledgments (
  id            uuid primary key default gen_random_uuid(),
  meeting_id    uuid not null references public.meetings(id) on delete cascade,
  user_id       uuid not null default auth.uid() references public.profiles(id),
  full_name     text,
  content_hash  text,
  note          text,
  created_at    timestamptz not null default now(),
  unique (meeting_id, user_id, content_hash)
);

-- Snapshot notulen pada saat finalisasi (bukti isi pada waktu tertentu)
create table if not exists public.meeting_snapshots (
  id          bigserial primary key,
  meeting_id  uuid not null references public.meetings(id) on delete cascade,
  snapshot    jsonb not null,
  hash        text not null,
  created_by  uuid references public.profiles(id),
  created_at  timestamptz not null default now()
);

-- Jejak audit berantai hash (tamper-evident). Tidak bisa diubah/dihapus.
create table if not exists public.audit_log (
  id          bigserial primary key,
  table_name  text not null,
  record_id   uuid,
  meeting_id  uuid,
  action      text not null,
  old_data    jsonb,
  new_data    jsonb,
  actor       uuid,
  actor_email text,
  at          timestamptz not null,
  prev_hash   text,
  hash        text not null
);
create index if not exists idx_audit_meeting on public.audit_log(meeting_id, id);

-- ---------------------------------------------------------------------
-- 3. TRIGGER: updated_at, audit berantai, kunci rapat final
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create or replace function public.audit_hash_input(
  p_prev text, p_table text, p_action text, p_rid uuid, p_old jsonb, p_new jsonb, p_actor uuid, p_at timestamptz
) returns text language sql stable as $$
  select encode(sha256(convert_to(
    coalesce(p_prev,'GENESIS') || '|' || p_table || '|' || p_action || '|' || coalesce(p_rid::text,'') || '|' ||
    coalesce(p_old::text,'') || '|' || coalesce(p_new::text,'') || '|' || coalesce(p_actor::text,'') || '|' ||
    to_char(p_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 'UTF8')), 'hex');
$$;

create or replace function public.audit_trigger() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_old jsonb; v_new jsonb; v_rid uuid; v_mid uuid; v_prev text; v_at timestamptz := clock_timestamp();
  v_actor uuid := auth.uid();
  v_email text := coalesce(auth.jwt() ->> 'email', current_user);
begin
  if tg_op <> 'INSERT' then v_old := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_new := to_jsonb(new); end if;
  if tg_op = 'UPDATE' and (v_old - 'updated_at') = (v_new - 'updated_at') then return new; end if;
  -- meeting_snapshots & app_settings ber-id angka: record_id dikosongkan, id tetap ada di old_data/new_data
  v_rid := case when coalesce(v_new->>'id', v_old->>'id') ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
                then coalesce(v_new->>'id', v_old->>'id')::uuid end;
  if tg_table_name = 'meetings' then v_mid := v_rid;
  else v_mid := nullif(coalesce(v_new->>'meeting_id', v_old->>'meeting_id'), '')::uuid; end if;

  perform pg_advisory_xact_lock(732001);
  select hash into v_prev from public.audit_log order by id desc limit 1;

  insert into public.audit_log(table_name, record_id, meeting_id, action, old_data, new_data, actor, actor_email, at, prev_hash, hash)
  values (tg_table_name, v_rid, v_mid, tg_op, v_old, v_new, v_actor, v_email, v_at, v_prev,
          public.audit_hash_input(v_prev, tg_table_name, tg_op, v_rid, v_old, v_new, v_actor, v_at));
  return coalesce(new, old);
end $$;

-- Pembuat data selalu diambil dari sesi login, dan tidak bisa diganti sesudahnya (tidak bisa dipalsukan dari klien)
create or replace function public.set_creator() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null then
    if tg_op = 'UPDATE' then
      if tg_table_name = 'attachments' then new.uploaded_by := old.uploaded_by; else new.created_by := old.created_by; end if;
      return new;
    end if;
    if tg_table_name = 'attachments' then new.uploaded_by := auth.uid(); else new.created_by := auth.uid(); end if;
  end if;
  return new;
end $$;

create or replace function public.block_modification() returns trigger language plpgsql as $$
begin raise exception 'Data % bersifat permanen dan tidak dapat diubah/dihapus', tg_table_name; end $$;

-- Kunci baris rapat
create or replace function public.enforce_meeting_row_lock() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'final' then raise exception 'Rapat sudah FINAL dan tidak dapat dihapus'; end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'draft'; new.content_hash := null; new.finalized_at := null; new.finalized_by := null;
    return new;
  end if;
  if old.status = 'final' then
    if coalesce(current_setting('app.allow_reopen', true), '') = 'on' then return new; end if;
    raise exception 'Rapat sudah FINAL; data terkunci. Gunakan Addendum untuk koreksi.';
  end if;
  if coalesce(current_setting('app.allow_finalize', true), '') <> 'on' then
    if new.status is distinct from old.status or new.content_hash is distinct from old.content_hash
       or new.finalized_at is distinct from old.finalized_at or new.finalized_by is distinct from old.finalized_by then
      raise exception 'Status final hanya dapat diubah melalui tombol Finalisasi';
    end if;
  end if;
  return new;
end $$;

-- Judul topik ikut dalam sidik digital notulen final; kunci agar verifikasi tidak rusak
create or replace function public.enforce_topic_title_lock() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.title is distinct from old.title
     and exists (select 1 from public.meetings where topic_id = old.id and status = 'final') then
    raise exception 'Judul topik terkunci karena sudah ada rapat FINAL di dalamnya';
  end if;
  return new;
end $$;
drop trigger if exists trg_title_lock on public.topics;
create trigger trg_title_lock before update on public.topics for each row execute function public.enforce_topic_title_lock();

-- Kunci data turunan rapat (peserta, agenda, usulan, sikap, keputusan, transkrip, file)
create or replace function public.enforce_child_lock() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_status text;
begin
  -- "for share": menunggu pengesahan yang sedang berjalan, supaya tidak ada isian yang menyusup setelah sidik digital dihitung
  if tg_op in ('UPDATE','DELETE') then
    select status into v_status from public.meetings where id = old.meeting_id for share;
    if v_status = 'final' then raise exception 'Rapat sudah FINAL; data terkunci. Gunakan Addendum untuk koreksi.'; end if;
  end if;
  if tg_op in ('INSERT','UPDATE') then
    select status into v_status from public.meetings where id = new.meeting_id for share;
    if v_status = 'final' then raise exception 'Rapat sudah FINAL; data terkunci. Gunakan Addendum untuk koreksi.'; end if;
  end if;
  return coalesce(new, old);
end $$;

-- Konsistensi: usulan/keputusan/sikap harus berada pada rapat yang sama dengan agenda/usulan/peserta
create or replace function public.enforce_same_meeting() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name in ('proposals','decisions') then
    if not exists (select 1 from public.agenda_items where id = new.agenda_item_id and meeting_id = new.meeting_id) then
      raise exception 'Agenda tidak berada pada rapat ini'; end if;
  end if;
  if tg_table_name = 'proposal_positions' then
    if not exists (select 1 from public.proposals where id = new.proposal_id and meeting_id = new.meeting_id) then
      raise exception 'Usulan tidak berada pada rapat ini'; end if;
    if not exists (select 1 from public.meeting_participants where id = new.participant_id and meeting_id = new.meeting_id) then
      raise exception 'Peserta tidak berada pada rapat ini'; end if;
  end if;
  return new;
end $$;

-- Paraf hanya untuk rapat final, hash dicatat otomatis
create or replace function public.prepare_ack() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_status text; v_hash text;
begin
  select status, content_hash into v_status, v_hash from public.meetings where id = new.meeting_id;
  if v_status <> 'final' then raise exception 'Paraf hanya dapat diberikan pada rapat yang sudah FINAL'; end if;
  new.user_id := auth.uid();
  new.content_hash := v_hash;
  new.full_name := (select coalesce(full_name, email) from public.profiles where id = auth.uid());
  new.created_at := now();
  return new;
end $$;

create or replace function public.prepare_amendment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_by := auth.uid();
  new.author_name := (select coalesce(full_name, email) from public.profiles where id = auth.uid());
  new.created_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  -- updated_at
  foreach t in array array['topics','meetings','meeting_participants','agenda_items','proposals','proposal_positions',
                           'decisions','action_items','transcripts','attachments'] loop
    execute format('drop trigger if exists trg_touch on public.%I', t);
    execute format('create trigger trg_touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
  -- audit
  foreach t in array array['profiles','topics','meetings','meeting_participants','agenda_items','proposals','proposal_positions',
                           'decisions','action_items','transcripts','attachments','amendments','meeting_acknowledgments','meeting_snapshots'] loop
    execute format('drop trigger if exists trg_audit on public.%I', t);
    execute format('create trigger trg_audit after insert or update or delete on public.%I for each row execute function public.audit_trigger()', t);
  end loop;
  -- kunci data turunan rapat
  foreach t in array array['meeting_participants','agenda_items','proposals','proposal_positions','decisions','transcripts','attachments'] loop
    execute format('drop trigger if exists trg_lock on public.%I', t);
    execute format('create trigger trg_lock before insert or update or delete on public.%I for each row execute function public.enforce_child_lock()', t);
  end loop;
  foreach t in array array['proposals','decisions','proposal_positions'] loop
    execute format('drop trigger if exists trg_same_meeting on public.%I', t);
    execute format('create trigger trg_same_meeting before insert or update on public.%I for each row execute function public.enforce_same_meeting()', t);
  end loop;
  foreach t in array array['topics','meetings','transcripts','attachments'] loop
    execute format('drop trigger if exists trg_creator on public.%I', t);
    execute format('create trigger trg_creator before insert or update on public.%I for each row execute function public.set_creator()', t);
  end loop;
  -- append-only
  foreach t in array array['audit_log','amendments','meeting_acknowledgments','meeting_snapshots'] loop
    execute format('drop trigger if exists trg_immutable on public.%I', t);
    execute format('create trigger trg_immutable before update or delete on public.%I for each row execute function public.block_modification()', t);
  end loop;
end $$;

-- Catatan: penghapusan rapat DRAFT dengan cascade tetap boleh; append-only di atas akan
-- menolak penghapusan rapat yang sudah punya snapshot/paraf/addendum (sengaja, demi bukti).

drop trigger if exists trg_meeting_lock on public.meetings;
create trigger trg_meeting_lock before insert or update or delete on public.meetings
  for each row execute function public.enforce_meeting_row_lock();

drop trigger if exists trg_ack on public.meeting_acknowledgments;
create trigger trg_ack before insert on public.meeting_acknowledgments
  for each row execute function public.prepare_ack();

drop trigger if exists trg_amend on public.amendments;
create trigger trg_amend before insert on public.amendments
  for each row execute function public.prepare_amendment();

-- ---------------------------------------------------------------------
-- 4. FUNGSI: snapshot, finalisasi, buka kembali, verifikasi
-- ---------------------------------------------------------------------
create or replace function public.meeting_snapshot(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'meeting', (select to_jsonb(m) - 'status' - 'finalized_at' - 'finalized_by' - 'content_hash' - 'reopen_reason' - 'updated_at'
                from public.meetings m where m.id = p_id),
    'topic', (select jsonb_build_object('id', t.id, 'title', t.title) from public.topics t
              join public.meetings m on m.topic_id = t.id where m.id = p_id),
    'participants', coalesce((select jsonb_agg(to_jsonb(x) - 'updated_at' order by x.created_at, x.id) from public.meeting_participants x where x.meeting_id = p_id), '[]'::jsonb),
    'agenda_items', coalesce((select jsonb_agg(to_jsonb(x) - 'updated_at' order by x.seq, x.created_at, x.id) from public.agenda_items x where x.meeting_id = p_id), '[]'::jsonb),
    'proposals',    coalesce((select jsonb_agg(to_jsonb(x) - 'updated_at' order by x.created_at, x.id) from public.proposals x where x.meeting_id = p_id), '[]'::jsonb),
    'positions',    coalesce((select jsonb_agg(to_jsonb(x) - 'updated_at' order by x.created_at, x.id) from public.proposal_positions x where x.meeting_id = p_id), '[]'::jsonb),
    'decisions',    coalesce((select jsonb_agg(to_jsonb(x) - 'updated_at' order by x.created_at, x.id) from public.decisions x where x.meeting_id = p_id), '[]'::jsonb),
    'transcripts',  coalesce((select jsonb_agg(to_jsonb(x) - 'updated_at' order by x.created_at, x.id) from public.transcripts x where x.meeting_id = p_id), '[]'::jsonb),
    'attachments',  coalesce((select jsonb_agg(to_jsonb(x) - 'updated_at' order by x.created_at, x.id) from public.attachments x where x.meeting_id = p_id), '[]'::jsonb)
  );
$$;

create or replace function public.finalize_meeting(p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_snap jsonb; v_hash text; v_status text;
begin
  if not public.is_editor() then raise exception 'Hanya editor/admin yang dapat memfinalisasi'; end if;
  if p_id not in (select public.writable_meetings()) then raise exception 'Hanya anggota tim topik yang dapat memfinalisasi'; end if;
  select status into v_status from public.meetings where id = p_id for update;
  if v_status is null then raise exception 'Rapat tidak ditemukan'; end if;
  if v_status = 'final' then raise exception 'Rapat sudah final'; end if;
  if exists (select 1 from public.meeting_schedules where meeting_id = p_id and status in ('ditunda','dibatalkan')) then
    raise exception 'Rapat ini tercatat ditunda atau dibatalkan. Ubah statusnya dulu bila ternyata berlangsung.';
  end if;
  if not exists (select 1 from public.decisions where meeting_id = p_id and btrim(content) <> '') then
    raise exception 'Tulis dulu paling sedikit satu keputusan atau kesimpulan rapat ini';
  end if;
  v_snap := public.meeting_snapshot(p_id);
  v_hash := encode(sha256(convert_to(v_snap::text, 'UTF8')), 'hex');
  perform set_config('app.allow_finalize', 'on', true);
  update public.meetings set status = 'final', finalized_at = now(), finalized_by = auth.uid(),
         content_hash = v_hash, reopen_reason = null where id = p_id;
  perform set_config('app.allow_finalize', 'off', true);
  insert into public.meeting_snapshots(meeting_id, snapshot, hash, created_by) values (p_id, v_snap, v_hash, auth.uid());
  return v_hash;
end $$;

create or replace function public.reopen_meeting(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Hanya admin yang dapat membuka kembali rapat final'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'Alasan wajib diisi'; end if;
  perform set_config('app.allow_reopen', 'on', true);
  update public.meetings set status = 'draft', content_hash = null, finalized_at = null, finalized_by = null,
         reopen_reason = p_reason where id = p_id and status = 'final';
  perform set_config('app.allow_reopen', 'off', true);
end $$;

-- verify_meeting ada di bagian 8D karena memeriksa keanggotaan tim

create or replace function public.verify_audit_chain()
returns table (total bigint, valid boolean, first_broken_id bigint)
language plpgsql stable security definer set search_path = public as $$
declare r record; v_prev text := null; v_n bigint := 0; v_calc text;
begin
  if not public.is_viewer() then raise exception 'Tidak berwenang'; end if;
  for r in select * from public.audit_log order by id loop
    v_n := v_n + 1;
    v_calc := public.audit_hash_input(v_prev, r.table_name, r.action, r.record_id, r.old_data, r.new_data, r.actor, r.at);
    if r.prev_hash is distinct from v_prev or r.hash <> v_calc then
      total := v_n; valid := false; first_broken_id := r.id; return next; return;
    end if;
    v_prev := r.hash;
  end loop;
  total := v_n; valid := true; first_broken_id := null; return next;
end $$;

grant execute on function public.finalize_meeting(uuid), public.reopen_meeting(uuid, text), public.verify_audit_chain() to authenticated;
revoke execute on function public.meeting_snapshot(uuid) from anon, public;
revoke execute on function public.meeting_snapshot(uuid) from authenticated;

-- ---------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles','topics','meetings','meeting_participants','agenda_items','proposals','proposal_positions',
                           'decisions','action_items','transcripts','attachments','amendments','meeting_acknowledgments',
                           'meeting_snapshots','audit_log'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Policy tabel yang memuat isi topik ada di bagian 8D, setelah tabel tim topik dibuat
drop policy if exists p_read on public.profiles;
create policy p_read on public.profiles for select to authenticated using (public.is_viewer());
drop policy if exists p_read_own on public.profiles;
create policy p_read_own on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists p_upd_profile on public.profiles;
create policy p_upd_profile on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------
-- 6. STORAGE (file materi) — bucket privat, maks 50 MB per file
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('meeting-files', 'meeting-files', false, 52428800)
on conflict (id) do update set public = false; -- kembali privat bila pernah dibuka tanpa sengaja

-- Policy baca, unggah, dan hapus ada di bagian 8D.
-- Tidak ada policy UPDATE: file yang sudah diunggah tidak dapat ditimpa.

-- =====================================================================
-- 7. VERSI 2: ekstraksi dokumen, laporan ND, pengaturan, log AI
--    (aman dijalankan ulang di atas versi 1)
-- =====================================================================
alter table public.attachments add column if not exists extracted_text text;
alter table public.attachments add column if not exists extract_note text;
alter table public.attachments add column if not exists parsed jsonb;   -- hasil urai undangan/ND

alter table public.meeting_participants drop constraint if exists meeting_participants_attendance_check;
alter table public.meeting_participants add constraint meeting_participants_attendance_check
  check (attendance in ('hadir','daring','izin','tidak_hadir','diwakilkan','diundang'));

-- Laporan rapat format Nota Dinas (satu per rapat)
create table if not exists public.meeting_reports (
  id               uuid primary key default gen_random_uuid(),
  meeting_id       uuid not null unique references public.meetings(id) on delete cascade,
  nd_nomor         text default '[@NomorND]',
  nd_tanggal       text default '[@TanggalND]',
  yth              text,
  dari             text,
  sifat            text default 'Segera',
  lampiran         text default '-',
  hal              text,
  pembuka          text,
  butir            jsonb not null default '[]'::jsonb,  -- [{teks, sub:[{judul, teks, poin:[..]}]}]
  penutup          text,
  ttd_jabatan      text,
  ttd_nama         text,
  lampiran_tabel   text default 'none' check (lampiran_tabel in ('none','keputusan','tindak_lanjut','peserta')),
  generated_by     text,           -- 'manual' | 'data' | 'claude:<model>' | 'gemini:<model>'
  created_by       uuid default auth.uid() references public.profiles(id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- Pengaturan aplikasi (satu baris)
create table if not exists public.app_settings (
  id            int primary key default 1 check (id = 1),
  ai_provider   text not null default 'none' check (ai_provider in ('none','claude','gemini')),
  org_name      text,
  nd_dari       text,
  nd_yth        text,
  nd_ttd_jabatan text,
  nd_ttd_nama   text,
  updated_at    timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict (id) do nothing;

-- Catatan setiap pemakaian AI (transparansi: bagian mana yang disusun mesin)
create table if not exists public.ai_runs (
  id             bigserial primary key,
  meeting_id     uuid references public.meetings(id) on delete cascade,
  task           text not null,
  provider       text not null,
  model          text,
  input_tokens   int,
  output_tokens  int,
  status         text,
  created_by     uuid default auth.uid() references public.profiles(id),
  created_at     timestamptz not null default now()
);

-- Log AI permanen, kecuali ikut terhapus bersama rapat DRAFT-nya (cascade: baris rapat sudah tidak ada)
create or replace function public.protect_ai_runs() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' and old.meeting_id is not null
     and not exists (select 1 from public.meetings where id = old.meeting_id) then
    return old;
  end if;
  raise exception 'Data % bersifat permanen dan tidak dapat diubah/dihapus', tg_table_name;
end $$;

do $$
declare t text;
begin
  execute 'drop trigger if exists trg_touch on public.meeting_reports';
  execute 'create trigger trg_touch before update on public.meeting_reports for each row execute function public.touch_updated_at()';
  execute 'drop trigger if exists trg_touch on public.app_settings';
  execute 'create trigger trg_touch before update on public.app_settings for each row execute function public.touch_updated_at()';
  foreach t in array array['meeting_reports','app_settings'] loop
    execute format('drop trigger if exists trg_audit on public.%I', t);
    execute format('create trigger trg_audit after insert or update or delete on public.%I for each row execute function public.audit_trigger()', t);
  end loop;
  execute 'drop trigger if exists trg_lock on public.meeting_reports';
  execute 'create trigger trg_lock before insert or update or delete on public.meeting_reports for each row execute function public.enforce_child_lock()';
  execute 'drop trigger if exists trg_creator on public.meeting_reports';
  execute 'create trigger trg_creator before insert or update on public.meeting_reports for each row execute function public.set_creator()';
  execute 'drop trigger if exists trg_creator on public.ai_runs';
  execute 'create trigger trg_creator before insert on public.ai_runs for each row execute function public.set_creator()';
  execute 'drop trigger if exists trg_immutable on public.ai_runs';
  execute 'create trigger trg_immutable before update or delete on public.ai_runs for each row execute function public.protect_ai_runs()';

  foreach t in array array['meeting_reports','app_settings','ai_runs'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
  drop policy if exists p_read on public.app_settings;
  create policy p_read on public.app_settings for select to authenticated using (public.is_viewer());
  drop policy if exists p_upd on public.app_settings;
  create policy p_upd on public.app_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());
end $$;

-- set_creator menangani kolom created_by; ai_runs & meeting_reports memakai created_by
-- Snapshot final kini juga mencakup laporan ND
create or replace function public.meeting_snapshot(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'meeting', (select to_jsonb(m) - 'status' - 'finalized_at' - 'finalized_by' - 'content_hash' - 'reopen_reason' - 'updated_at'
                from public.meetings m where m.id = p_id),
    'topic', (select jsonb_build_object('id', t.id, 'title', t.title) from public.topics t
              join public.meetings m on m.topic_id = t.id where m.id = p_id),
    'participants', coalesce((select jsonb_agg(to_jsonb(x) - 'updated_at' order by x.created_at, x.id) from public.meeting_participants x where x.meeting_id = p_id), '[]'::jsonb),
    'agenda_items', coalesce((select jsonb_agg(to_jsonb(x) - 'updated_at' order by x.seq, x.created_at, x.id) from public.agenda_items x where x.meeting_id = p_id), '[]'::jsonb),
    'proposals',    coalesce((select jsonb_agg(to_jsonb(x) - 'updated_at' order by x.created_at, x.id) from public.proposals x where x.meeting_id = p_id), '[]'::jsonb),
    'positions',    coalesce((select jsonb_agg(to_jsonb(x) - 'updated_at' order by x.created_at, x.id) from public.proposal_positions x where x.meeting_id = p_id), '[]'::jsonb),
    'decisions',    coalesce((select jsonb_agg(to_jsonb(x) - 'updated_at' order by x.created_at, x.id) from public.decisions x where x.meeting_id = p_id), '[]'::jsonb),
    'transcripts',  coalesce((select jsonb_agg(to_jsonb(x) - 'updated_at' order by x.created_at, x.id) from public.transcripts x where x.meeting_id = p_id), '[]'::jsonb),
    'attachments',  coalesce((select jsonb_agg(to_jsonb(x) - 'updated_at' order by x.created_at, x.id) from public.attachments x where x.meeting_id = p_id), '[]'::jsonb),
    'report',       (select to_jsonb(x) - 'updated_at' from public.meeting_reports x where x.meeting_id = p_id)
  );
$$;
revoke execute on function public.meeting_snapshot(uuid) from anon, public, authenticated;

alter table public.attachments drop constraint if exists attachments_kind_check;
alter table public.attachments add constraint attachments_kind_check
  check (kind in ('materi','undangan','daftar_hadir','notulen_ttd','foto','rekaman','transkrip','lainnya'));

-- =====================================================================
-- 8. NOTULEN BERTANDA TANGAN (pindaian, diunggah SETELAH final)
--    Sengaja di luar attachments dan meeting_snapshot: menambahkannya tidak mengubah sidik digital,
--    dan setiap pindaian mencatat hash versi notulen yang ditandatangani. Append-only.
-- =====================================================================
create table if not exists public.signed_minutes (
  id            uuid primary key default gen_random_uuid(),
  meeting_id    uuid not null references public.meetings(id) on delete cascade,
  file_name     text not null,
  storage_path  text not null unique,
  mime_type     text,
  size_bytes    bigint,
  sha256        text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  content_hash  text not null,   -- diisi trigger: hash notulen final saat pindaian diunggah
  note          text,
  uploaded_by   uuid references public.profiles(id),
  created_at    timestamptz not null default now()
);
create index if not exists idx_signed_meeting on public.signed_minutes(meeting_id, created_at);

create or replace function public.prepare_signed_minutes() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_status text; v_hash text;
begin
  select status, content_hash into v_status, v_hash from public.meetings where id = new.meeting_id for share;
  if v_status is distinct from 'final' then
    raise exception 'Notulen bertanda tangan hanya dapat diunggah pada rapat yang sudah FINAL';
  end if;
  if split_part(new.storage_path, '/', 1) <> new.meeting_id::text then
    raise exception 'Lokasi file tidak berada pada rapat ini';
  end if;
  new.content_hash := v_hash;
  new.uploaded_by := auth.uid();
  new.created_at := now();
  return new;
end $$;
drop trigger if exists trg_signed on public.signed_minutes;
create trigger trg_signed before insert on public.signed_minutes
  for each row execute function public.prepare_signed_minutes();
drop trigger if exists trg_audit on public.signed_minutes;
create trigger trg_audit after insert or update or delete on public.signed_minutes
  for each row execute function public.audit_trigger();
drop trigger if exists trg_immutable on public.signed_minutes;
create trigger trg_immutable before update or delete on public.signed_minutes
  for each row execute function public.block_modification();

alter table public.signed_minutes enable row level security;
-- =====================================================================
-- 8B. NASKAH NADINE PER TOPIK
--    Kepala surat (nomor, tanggal, hal) dari Nadine yang dikumpulkan menurut tagnya, dan tindak lanjut
--    yang berasal dari surat, bukan dari rapat. Isi surat tidak disimpan. Di luar meeting_snapshot,
--    jadi tetap dapat ditambah setelah rapat di topik itu final dan tidak mengubah sidik digital.
-- =====================================================================
alter table public.topics add column if not exists nadine_tags text[] not null default '{}';

create table if not exists public.topic_letters (
  id          uuid primary key default gen_random_uuid(),
  topic_id    uuid not null references public.topics(id) on delete cascade,
  nomor       text,
  hal         text not null check (btrim(hal) <> ''),
  jenis       text not null default 'lain' check (jenis in ('undangan','jadwal','permintaan','hasil','tanggapan','aturan','lain')),
  asal        text not null default 'masuk' check (asal in ('masuk','keluar')),
  -- Sengaja tanpa rahasia/terbatas: naskah tertutup tidak dicatat di sini
  urgensi     text check (urgensi in ('biasa','segera','sangat segera','penting')),
  tanggal     date,
  nadine_id   text check (nadine_id ~ '^[0-9]{5,12}$'),
  tag         text[] not null default '{}',
  rujukan     text[] not null default '{}',   -- nomor surat lain yang disebut di isinya
  note        text,
  -- Satu surat bisa datang lewat dua disposisi; nomor yang sama hanya dicatat sekali per topik
  kunci       text not null generated always as (coalesce(upper(regexp_replace(nomor, '\s+', '', 'g')), 'ID:' || nadine_id)) stored,
  created_by  uuid default auth.uid() references public.profiles(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (topic_id, kunci),
  unique (id, topic_id)
);

create table if not exists public.topic_actions (
  id             uuid primary key default gen_random_uuid(),
  topic_id       uuid not null references public.topics(id) on delete cascade,
  letter_id      uuid,
  task           text not null check (btrim(task) <> ''),
  pic            text,
  due_date       date,
  status         text not null default 'belum' check (status in ('belum','proses','selesai','batal')),
  progress_note  text,
  created_by     uuid default auth.uid() references public.profiles(id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  -- Surat asalnya harus di topik yang sama; bila suratnya dikeluarkan, tindak lanjutnya tetap ada
  foreign key (letter_id, topic_id) references public.topic_letters(id, topic_id) on delete set null (letter_id)
);
create index if not exists idx_topic_actions on public.topic_actions(topic_id, status, due_date);

do $$
declare t text;
begin
  foreach t in array array['topic_letters','topic_actions'] loop
    execute format('drop trigger if exists trg_touch on public.%I', t);
    execute format('create trigger trg_touch before update on public.%I for each row execute function public.touch_updated_at()', t);
    execute format('drop trigger if exists trg_audit on public.%I', t);
    execute format('create trigger trg_audit after insert or update or delete on public.%I for each row execute function public.audit_trigger()', t);
    execute format('drop trigger if exists trg_creator on public.%I', t);
    execute format('create trigger trg_creator before insert or update on public.%I for each row execute function public.set_creator()', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- =====================================================================
-- 8C. BERKAS PERKARA PER TOPIK
--    Peristiwa, isu, posisi terkini, dan dokumen tingkat topik. Di luar meeting_snapshot.
-- =====================================================================
alter table public.topic_letters add column if not exists lini_masa boolean not null default true;
-- Kartu dari tab Disposisi di Nadine hanya memuat tanggal disposisi. Benar bila "tanggal" bukan tanggal suratnya
alter table public.topic_letters add column if not exists tanggal_disposisi boolean not null default false;
-- Sasaran kunci asing (rapat, topik); hanya indeks, isi baris rapat tidak berubah
create unique index if not exists meetings_id_topic on public.meetings(id, topic_id);

create table if not exists public.topic_events (
  id          uuid primary key default gen_random_uuid(),
  topic_id    uuid not null references public.topics(id) on delete cascade,
  tanggal     date not null,
  sampai      date check (sampai >= tanggal),
  ketelitian  text not null default 'hari' check (ketelitian in ('hari','bulan','tahun')),
  isi         text not null check (btrim(isi) <> ''),
  sumber      text,
  created_by  uuid default auth.uid() references public.profiles(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists idx_topic_events on public.topic_events(topic_id, tanggal);

create table if not exists public.topic_issues (
  id            uuid primary key default gen_random_uuid(),
  topic_id      uuid not null references public.topics(id) on delete cascade,
  pertanyaan    text not null check (btrim(pertanyaan) <> ''),
  penjelasan    text,
  penjawab      text,           -- pihak yang berwenang menjawab
  status        text not null default 'terbuka' check (status in ('terbuka','menunggu','terjawab','gugur')),
  dibuka_pada   date not null default current_date,
  ditutup_pada  date,
  jawaban       text,           -- jawaban, atau alasan bila gugur
  meeting_id    uuid,           -- rapat atau surat yang menjawab
  letter_id     uuid,
  created_by    uuid default auth.uid() references public.profiles(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, topic_id),
  constraint isu_ditutup_lengkap check (status in ('terbuka','menunggu') or (ditutup_pada is not null and btrim(coalesce(jawaban, '')) <> '')),
  foreign key (meeting_id, topic_id) references public.meetings(id, topic_id) on delete set null (meeting_id),
  foreign key (letter_id, topic_id) references public.topic_letters(id, topic_id) on delete set null (letter_id)
);
create index if not exists idx_topic_issues on public.topic_issues(topic_id, status);

create table if not exists public.topic_issue_notes (
  id          uuid primary key default gen_random_uuid(),
  topic_id    uuid not null references public.topics(id) on delete cascade,
  issue_id    uuid not null,
  tanggal     date not null,
  isi         text not null check (btrim(isi) <> ''),
  meeting_id  uuid,
  letter_id   uuid,
  created_by  uuid default auth.uid() references public.profiles(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  foreign key (issue_id, topic_id) references public.topic_issues(id, topic_id) on delete cascade,
  foreign key (meeting_id, topic_id) references public.meetings(id, topic_id) on delete set null (meeting_id),
  foreign key (letter_id, topic_id) references public.topic_letters(id, topic_id) on delete set null (letter_id)
);
create index if not exists idx_topic_issue_notes on public.topic_issue_notes(issue_id, tanggal);

create table if not exists public.topic_positions (
  id           uuid primary key default gen_random_uuid(),
  topic_id     uuid not null references public.topics(id) on delete cascade,
  per_tanggal  date not null,
  isi          text not null check (btrim(isi) <> ''),
  created_by   uuid default auth.uid() references public.profiles(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists idx_topic_positions on public.topic_positions(topic_id, per_tanggal desc);

create table if not exists public.topic_documents (
  id          uuid primary key default gen_random_uuid(),
  topic_id    uuid not null references public.topics(id) on delete cascade,
  judul       text not null check (btrim(judul) <> ''),
  jenis       text not null default 'lainnya' check (jenis in ('aturan','bahan','laporan','konsep','data','lainnya')),
  tanggal     date,
  note        text,
  lini_masa   boolean not null default false,
  created_by  uuid default auth.uid() references public.profiles(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, topic_id)
);

create table if not exists public.topic_document_files (
  id              uuid primary key default gen_random_uuid(),
  topic_id        uuid not null references public.topics(id) on delete cascade,
  document_id     uuid not null,
  versi           int not null,
  file_name       text not null,
  storage_path    text not null unique,
  mime_type       text,
  size_bytes      bigint,
  sha256          text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  extracted_text  text,
  extract_note    text,
  created_by      uuid default auth.uid() references public.profiles(id),
  created_at      timestamptz not null default now(),
  unique (document_id, versi),
  foreign key (document_id, topic_id) references public.topic_documents(id, topic_id) on delete cascade
);
create index if not exists idx_topic_document_files_sha on public.topic_document_files(sha256);

-- Nomor versi diberikan database, dan file harus berada di folder topiknya
create or replace function public.prepare_document_file() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if split_part(new.storage_path, '/', 1) <> 'topik' or split_part(new.storage_path, '/', 2) <> new.topic_id::text then
    raise exception 'Lokasi file tidak berada pada topik ini';
  end if;
  perform 1 from public.topic_documents where id = new.document_id for update;
  select coalesce(max(versi), 0) + 1 into new.versi from public.topic_document_files where document_id = new.document_id;
  return new;
end $$;
drop trigger if exists trg_versi on public.topic_document_files;
create trigger trg_versi before insert on public.topic_document_files for each row execute function public.prepare_document_file();

do $$
declare t text;
begin
  foreach t in array array['topic_events','topic_issues','topic_issue_notes','topic_positions','topic_documents','topic_document_files'] loop
    execute format('drop trigger if exists trg_touch on public.%I', t);
    if t <> 'topic_document_files' then
      execute format('create trigger trg_touch before update on public.%I for each row execute function public.touch_updated_at()', t);
    end if;
    execute format('drop trigger if exists trg_audit on public.%I', t);
    execute format('create trigger trg_audit after insert or update or delete on public.%I for each row execute function public.audit_trigger()', t);
    execute format('drop trigger if exists trg_creator on public.%I', t);
    execute format('create trigger trg_creator before insert or update on public.%I for each row execute function public.set_creator()', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- =====================================================================
-- 8C-2. UNDANGAN DAN STATUS RAPAT
--    Di luar meeting_snapshot: menambah kolom di meetings akan mengubah sidik digital notulen lama.
-- =====================================================================
alter table public.topic_letters add column if not exists pengundang text;   -- unit atau instansi yang mengundang
alter table public.topic_letters add column if not exists petunjuk text;     -- petunjuk disposisi, diketik pengguna
alter table public.topic_letters add column if not exists diundang text;     -- satu baris satu pihak

-- Hanya berkasnya; teks isinya sengaja tidak disimpan
create table if not exists public.topic_letter_files (
  id            uuid primary key default gen_random_uuid(),
  topic_id      uuid not null references public.topics(id) on delete cascade,
  letter_id     uuid not null,
  file_name     text not null,
  storage_path  text not null unique,
  mime_type     text,
  size_bytes    bigint,
  sha256        text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  created_by    uuid default auth.uid() references public.profiles(id),
  created_at    timestamptz not null default now(),
  unique (letter_id, sha256),
  constraint berkas_di_folder_topik check (split_part(storage_path, '/', 1) = 'topik' and split_part(storage_path, '/', 2) = topic_id::text),
  foreign key (letter_id, topic_id) references public.topic_letters(id, topic_id) on delete cascade
);
create index if not exists idx_topic_letter_files on public.topic_letter_files(topic_id);

-- Tanpa baris di sini, statusnya mengikuti tanggal rapat (js/jadwal.js). Sudah disahkan dibaca dari meetings.status
create table if not exists public.meeting_schedules (
  meeting_id  uuid primary key references public.meetings(id) on delete cascade,
  status      text not null check (status in ('dijadwalkan','ditunda','dibatalkan','berlangsung')),
  alasan      text,
  created_by  uuid default auth.uid() references public.profiles(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['topic_letter_files','meeting_schedules'] loop
    execute format('drop trigger if exists trg_audit on public.%I', t);
    execute format('create trigger trg_audit after insert or update or delete on public.%I for each row execute function public.audit_trigger()', t);
    execute format('drop trigger if exists trg_creator on public.%I', t);
    execute format('create trigger trg_creator before insert or update on public.%I for each row execute function public.set_creator()', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
drop trigger if exists trg_touch on public.meeting_schedules;
create trigger trg_touch before update on public.meeting_schedules for each row execute function public.touch_updated_at();
drop trigger if exists trg_lock on public.meeting_schedules;
create trigger trg_lock before insert or update or delete on public.meeting_schedules for each row execute function public.enforce_child_lock();

-- =====================================================================
-- 8D. TIM TOPIK DAN HAK AKSES
--    Isi topik hanya terbuka bagi anggota timnya, pimpinan unit pemiliknya, dan admin.
--    Mengisi hanya boleh anggota tim. Di luar meeting_snapshot.
-- =====================================================================

-- ---------- Unit dan peran (hanya diatur admin) ----------
create table if not exists public.units (
  kode        text primary key check (kode = upper(btrim(kode)) and kode <> ''),
  nama        text not null check (btrim(nama) <> ''),
  induk       text references public.units(kode) check (induk <> kode),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.profiles add column if not exists unit_kode text references public.units(kode);
alter table public.topics add column if not exists unit_kode text references public.units(kode);
alter table public.profiles drop constraint if exists profiles_role_check;   -- database lama belum mengenal pimpinan
alter table public.profiles add constraint profiles_role_check check (role in ('pending','viewer','editor','pimpinan','admin'));

create or replace function public.guard_unit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then   -- hanya topics: unit pemilik diambil dari profil pembuatnya, bukan dari klien
    if auth.uid() is not null then new.unit_kode := (select unit_kode from public.profiles where id = auth.uid()); end if;
    return new;
  end if;
  if new.unit_kode is distinct from old.unit_kode and auth.uid() is not null and not public.is_admin() then
    raise exception 'Unit hanya dapat diatur admin';
  end if;
  return new;
end $$;
drop trigger if exists trg_unit on public.profiles;
create trigger trg_unit before update on public.profiles for each row execute function public.guard_unit();
drop trigger if exists trg_unit on public.topics;
create trigger trg_unit before insert or update on public.topics for each row execute function public.guard_unit();

-- ---------- Anggota tim dan permintaan bergabung ----------
create table if not exists public.topic_members (
  id          uuid primary key default gen_random_uuid(),
  topic_id    uuid not null references public.topics(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  sebagai     text not null default 'anggota' check (sebagai in ('anggota','atasan')),  -- keterangan saja, haknya sama
  added_by    uuid references public.profiles(id),
  created_at  timestamptz not null default now(),
  unique (topic_id, user_id)
);
create index if not exists idx_topic_members_user on public.topic_members(user_id);

create table if not exists public.topic_join_requests (
  id          uuid primary key default gen_random_uuid(),
  topic_id    uuid not null references public.topics(id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  pesan       text,
  status      text not null default 'menunggu' check (status in ('menunggu','disetujui','ditolak')),
  decided_by  uuid references public.profiles(id),
  decided_at  timestamptz,
  created_at  timestamptz not null default now()
);
create unique index if not exists idx_join_menunggu on public.topic_join_requests(topic_id, user_id) where status = 'menunggu';

-- File yang catatannya sudah dihapus: penghapusnya masih perlu izin untuk membuang filenya dari penyimpanan
create table if not exists public.deleted_files (
  storage_path  text primary key,
  deleted_by    uuid references public.profiles(id),
  created_at    timestamptz not null default now()
);

create or replace function public.prepare_topic_member() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = new.user_id and role <> 'pending') then
    raise exception 'Akun ini belum disetujui admin';
  end if;
  new.added_by := auth.uid();
  new.created_at := now();
  return new;
end $$;
drop trigger if exists trg_member on public.topic_members;
create trigger trg_member before insert on public.topic_members for each row execute function public.prepare_topic_member();

-- Topik tidak boleh kehilangan anggota terakhirnya, kecuali topiknya sendiri dihapus
create or replace function public.keep_last_member() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from public.topics where id = old.topic_id for update;
  if found and not exists (select 1 from public.topic_members where topic_id = old.topic_id and id <> old.id) then
    raise exception 'Topik harus punya paling sedikit satu anggota. Tambahkan penggantinya dulu.';
  end if;
  return old;
end $$;
drop trigger if exists trg_last_member on public.topic_members;
create trigger trg_last_member before delete on public.topic_members for each row execute function public.keep_last_member();

create or replace function public.add_topic_creator() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.created_by is not null then
    insert into public.topic_members (topic_id, user_id) values (new.id, new.created_by) on conflict do nothing;
  end if;
  return null;
end $$;
drop trigger if exists trg_creator_member on public.topics;
create trigger trg_creator_member after insert on public.topics for each row execute function public.add_topic_creator();

create or replace function public.prepare_join_request() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid(); new.status := 'menunggu'; new.decided_by := null; new.decided_at := null; new.created_at := now();
  if exists (select 1 from public.topic_members where topic_id = new.topic_id and user_id = new.user_id) then
    raise exception 'Anda sudah menjadi anggota topik ini';
  end if;
  return new;
end $$;
drop trigger if exists trg_join on public.topic_join_requests;
create trigger trg_join before insert on public.topic_join_requests for each row execute function public.prepare_join_request();

create or replace function public.note_deleted_file() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Hanya jalur di folder rapat atau topiknya sendiri, supaya catatan palsu tidak membuka file topik lain
  if (tg_table_name = 'attachments' and split_part(old.storage_path, '/', 1) = to_jsonb(old)->>'meeting_id')
     or (tg_table_name in ('topic_document_files','topic_letter_files') and split_part(old.storage_path, '/', 2) = to_jsonb(old)->>'topic_id') then
    insert into public.deleted_files (storage_path, deleted_by) values (old.storage_path, auth.uid())
      on conflict (storage_path) do update set deleted_by = excluded.deleted_by, created_at = now();
  end if;
  return null;
end $$;
drop trigger if exists trg_deleted_file on public.attachments;
create trigger trg_deleted_file after delete on public.attachments for each row execute function public.note_deleted_file();
drop trigger if exists trg_deleted_file on public.topic_document_files;
create trigger trg_deleted_file after delete on public.topic_document_files for each row execute function public.note_deleted_file();
drop trigger if exists trg_deleted_file on public.topic_letter_files;
create trigger trg_deleted_file after delete on public.topic_letter_files for each row execute function public.note_deleted_file();

-- ---------- PIC yang anggota tim ----------
-- pic_user menautkan tugas ke akun anggota tim. pic tetap berisi namanya, atau orang dan unit lain yang ditulis bebas.
alter table public.action_items add column if not exists pic_user uuid references public.profiles(id) on delete set null;
alter table public.topic_actions add column if not exists pic_user uuid references public.profiles(id) on delete set null;
create index if not exists idx_action_items_pic on public.action_items(pic_user) where pic_user is not null;
create index if not exists idx_topic_actions_pic on public.topic_actions(pic_user) where pic_user is not null;

create or replace function public.guard_pic() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_topic uuid; v_nama text;
begin
  if new.pic_user is null then return new; end if;
  select coalesce(full_name, email) into v_nama from public.profiles where id = new.pic_user;
  if tg_op = 'UPDATE' and new.pic_user = old.pic_user then
    -- Nama PIC diganti tanpa memilih orang (aplikasi versi lama): tautan ke orang sebelumnya dilepas
    if new.pic is distinct from old.pic and new.pic is distinct from v_nama then new.pic_user := null; end if;
    return new;
  end if;
  v_topic := coalesce((to_jsonb(new) ->> 'topic_id')::uuid,
                      (select topic_id from public.meetings where id = (to_jsonb(new) ->> 'meeting_id')::uuid));
  if not exists (select 1 from public.topic_members where topic_id = v_topic and user_id = new.pic_user) then
    raise exception 'PIC yang dipilih bukan anggota tim topik ini';
  end if;
  new.pic := v_nama;
  return new;
end $$;
drop trigger if exists trg_pic on public.action_items;
create trigger trg_pic before insert or update on public.action_items for each row execute function public.guard_pic();
drop trigger if exists trg_pic on public.topic_actions;
create trigger trg_pic before insert or update on public.topic_actions for each row execute function public.guard_pic();

-- ---------- Siapa boleh apa: semua policy bertumpu pada empat fungsi ini ----------
create or replace function public.visible_topics() returns setof uuid
language sql stable security definer set search_path = public as $$
  with recursive saya as (
    select id, role, unit_kode from public.profiles where id = auth.uid() and role <> 'pending'
  ), lingkup as (
    select unit_kode as kode from saya where role = 'pimpinan' and unit_kode is not null
    union
    select u.kode from public.units u join lingkup l on u.induk = l.kode
  )
  select t.id from public.topics t
  where exists (select 1 from saya where role = 'admin')
     or exists (select 1 from public.topic_members a join saya s on s.id = a.user_id where a.topic_id = t.id)
     or t.unit_kode in (select kode from lingkup);
$$;
create or replace function public.writable_topics() returns setof uuid
language sql stable security definer set search_path = public as $$
  select topic_id from public.topic_members where user_id = auth.uid() and public.is_editor();
$$;
create or replace function public.visible_meetings() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from public.meetings where topic_id in (select public.visible_topics());
$$;
create or replace function public.writable_meetings() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from public.meetings where topic_id in (select public.writable_topics());
$$;

-- Topik asal satu catatan audit. Kosong berarti hanya admin yang melihatnya
create or replace function public.audit_topic(p_table text, p_rid uuid, p_mid uuid, p_old jsonb, p_new jsonb) returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(case when p_table = 'topics' then p_rid end,
                  (coalesce(p_new, p_old) ->> 'topic_id')::uuid,
                  (select topic_id from public.meetings where id = p_mid));
$$;

-- Topik asal satu file: folder "topik/<id topik>/" atau "<id rapat>/"
create or replace function public.file_topic(p_name text) returns uuid
language sql stable security definer set search_path = public as $$
  select case when split_part(p_name, '/', 1) = 'topik'
    then (select id from public.topics where id::text = split_part(p_name, '/', 2))
    else (select topic_id from public.meetings where id::text = split_part(p_name, '/', 1)) end;
$$;
create or replace function public.my_deleted_file(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_viewer()
     and exists (select 1 from public.deleted_files where storage_path = p_name and (deleted_by = auth.uid() or public.is_admin()))
     and not exists (select 1 from public.attachments where storage_path = p_name)
     and not exists (select 1 from public.topic_document_files where storage_path = p_name)
     and not exists (select 1 from public.topic_letter_files where storage_path = p_name);
$$;
create or replace function public.file_locked(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.meetings where id::text = split_part(p_name, '/', 1) and status = 'final')
      or exists (select 1 from public.signed_minutes where storage_path = p_name)
      or exists (select 1 from public.topic_document_files where storage_path = p_name)
      or exists (select 1 from public.topic_letter_files where storage_path = p_name);
$$;

-- ---------- Yang boleh dilihat dan dilakukan bukan anggota ----------
create or replace function public.topic_directory()
returns table (id uuid, title text, status text, pembuat text, anggota text[], saya_anggota boolean, bisa_dibuka boolean, sudah_minta boolean)
language sql stable security definer set search_path = public as $$
  select t.id, t.title, t.status, (select full_name from public.profiles where profiles.id = t.created_by),
    (select array_agg(coalesce(p.full_name, 'Tanpa nama') order by a.created_at, a.id) from public.topic_members a join public.profiles p on p.id = a.user_id where a.topic_id = t.id),
    exists (select 1 from public.topic_members a where a.topic_id = t.id and a.user_id = auth.uid()),
    t.id in (select public.visible_topics()),
    exists (select 1 from public.topic_join_requests r where r.topic_id = t.id and r.user_id = auth.uid() and r.status = 'menunggu')
  from public.topics t where public.is_viewer();
$$;
-- Topik lain yang mencatat surat bernomor sama: menurut daftar nomor, atau semua surat di satu topik (p_topic, yang tidak ikut di hasilnya).
-- Hanya judul dan pembuatnya. Surat tanpa nomor tidak ikut, supaya ID Nadine tidak bisa dipakai mencari.
drop function if exists public.topics_with_letter(text);
create or replace function public.topics_with_letters(p_nomor text[] default '{}', p_topic uuid default null)
returns table (kunci text, topic_id uuid, title text, pembuat text, saya_anggota boolean, bisa_dibuka boolean, sudah_minta boolean)
language sql stable security definer set search_path = public as $$
  with dicari as (
    select upper(regexp_replace(n, '\s+', '', 'g')) as k from unnest(p_nomor[1:500]) n
    union
    select x.kunci from public.topic_letters x where x.topic_id = p_topic and x.nomor is not null and p_topic in (select public.visible_topics())
  )
  select l.kunci, t.id, t.title, (select full_name from public.profiles where profiles.id = t.created_by),
    exists (select 1 from public.topic_members a where a.topic_id = t.id and a.user_id = auth.uid()),
    t.id in (select public.visible_topics()),
    exists (select 1 from public.topic_join_requests r where r.topic_id = t.id and r.user_id = auth.uid() and r.status = 'menunggu')
  from public.topic_letters l join public.topics t on t.id = l.topic_id
  where public.is_viewer() and l.nomor is not null and l.kunci in (select k from dicari) and l.topic_id is distinct from p_topic
  order by l.kunci, t.created_at;
$$;
create or replace function public.answer_join_request(p_id uuid, p_setuju boolean) returns void
language plpgsql security definer set search_path = public as $$
declare r public.topic_join_requests;
begin
  select * into r from public.topic_join_requests where id = p_id for update;
  if r.id is null or not (public.is_admin() or r.topic_id in (select public.writable_topics())) then
    raise exception 'Hanya anggota tim atau admin yang dapat menjawab permintaan ini';
  end if;
  if r.status <> 'menunggu' then raise exception 'Permintaan ini sudah dijawab'; end if;
  update public.topic_join_requests set status = case when p_setuju then 'disetujui' else 'ditolak' end,
         decided_by = auth.uid(), decided_at = now() where id = p_id;
  if p_setuju then
    insert into public.topic_members (topic_id, user_id) values (r.topic_id, r.user_id) on conflict do nothing;
  end if;
end $$;
create or replace function public.set_topic_unit(p_topic uuid, p_unit text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Unit hanya dapat diatur admin'; end if;
  update public.topics set unit_kode = p_unit where id = p_topic;
end $$;

-- Melewati RLS, jadi keanggotaannya diperiksa di sini (finalize_meeting di bagian 4 juga begitu)
create or replace function public.verify_meeting(p_id uuid)
returns table (status text, stored_hash text, current_hash text, valid boolean)
language sql stable security definer set search_path = public as $$
  select m.status, m.content_hash, k.hash, m.content_hash = k.hash
  from public.meetings m, lateral (select encode(sha256(convert_to(public.meeting_snapshot(m.id)::text, 'UTF8')), 'hex') as hash) k
  where m.id = p_id and m.id in (select public.visible_meetings());
$$;

-- ---------- Policy ----------
do $$
declare t text; r record;
begin
  -- Semua policy pada tabel ini ditulis ulang dari awal, supaya tidak ada aturan lama yang tertinggal
  for r in select tablename, policyname from pg_policies where schemaname = 'public'
           and tablename not in ('profiles','app_settings') loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;

  foreach t in array array['units','topic_members','topic_join_requests','deleted_files'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
  foreach t in array array['units','topic_members','topic_join_requests'] loop
    execute format('drop trigger if exists trg_audit on public.%I', t);
    execute format('create trigger trg_audit after insert or update or delete on public.%I for each row execute function public.audit_trigger()', t);
  end loop;
  drop trigger if exists trg_touch on public.units;
  create trigger trg_touch before update on public.units for each row execute function public.touch_updated_at();

  -- Milik topik
  foreach t in array array['meetings','topic_letters','topic_actions','topic_events','topic_issues','topic_issue_notes','topic_positions',
                           'topic_documents','topic_document_files','topic_letter_files'] loop
    execute format('create policy p_read on public.%I for select to authenticated using (topic_id in (select public.visible_topics()))', t);
    execute format('create policy p_ins on public.%I for insert to authenticated with check (topic_id in (select public.writable_topics()))', t);
    if t not in ('topic_document_files','topic_letter_files') then
      execute format('create policy p_upd on public.%I for update to authenticated using (topic_id in (select public.writable_topics())) with check (topic_id in (select public.writable_topics()))', t);
    end if;
    execute format('create policy p_del on public.%I for delete to authenticated using (topic_id in (select public.writable_topics()))', t);
  end loop;
  create policy p_read on public.topics for select to authenticated using (id in (select public.visible_topics()));
  create policy p_ins on public.topics for insert to authenticated with check (public.is_editor());
  create policy p_upd on public.topics for update to authenticated using (id in (select public.writable_topics())) with check (id in (select public.writable_topics()));
  -- Permanen dan ikut menghapus seluruh isinya, jadi hanya admin yang menjadi anggota timnya, sama seperti tombolnya
  create policy p_del on public.topics for delete to authenticated using (public.is_admin() and id in (select public.writable_topics()));

  -- Milik rapat
  foreach t in array array['meeting_participants','agenda_items','proposals','proposal_positions','decisions','action_items','transcripts',
                           'attachments','meeting_reports','meeting_schedules','amendments','meeting_acknowledgments','meeting_snapshots','signed_minutes'] loop
    execute format('create policy p_read on public.%I for select to authenticated using (meeting_id in (select public.visible_meetings()))', t);
  end loop;
  create policy p_read on public.ai_runs for select to authenticated using (public.is_admin() or meeting_id in (select public.visible_meetings()));
  foreach t in array array['meeting_participants','agenda_items','proposals','proposal_positions','decisions','action_items','transcripts',
                           'attachments','meeting_reports','meeting_schedules'] loop
    execute format('create policy p_upd on public.%I for update to authenticated using (meeting_id in (select public.writable_meetings())) with check (meeting_id in (select public.writable_meetings()))', t);
    execute format('create policy p_del on public.%I for delete to authenticated using (meeting_id in (select public.writable_meetings()))', t);
  end loop;
  foreach t in array array['meeting_participants','agenda_items','proposals','proposal_positions','decisions','action_items','transcripts',
                           'attachments','meeting_reports','meeting_schedules','amendments','signed_minutes','ai_runs'] loop
    execute format('create policy p_ins on public.%I for insert to authenticated with check (meeting_id in (select public.writable_meetings()))', t);
  end loop;
  -- Paraf: siapa pun yang boleh membaca notulennya
  create policy p_ins on public.meeting_acknowledgments for insert to authenticated with check (meeting_id in (select public.visible_meetings()));

  create policy p_read on public.audit_log for select to authenticated using (public.is_admin()
    or public.audit_topic(table_name, record_id, meeting_id, old_data, new_data) in (select public.visible_topics()));

  -- Tim, permintaan bergabung, unit
  create policy p_read on public.topic_members for select to authenticated using (topic_id in (select public.visible_topics()));
  create policy p_ins on public.topic_members for insert to authenticated with check (public.is_admin() or topic_id in (select public.writable_topics()));
  create policy p_del on public.topic_members for delete to authenticated using (public.is_admin() or user_id = auth.uid() or topic_id in (select public.writable_topics()));
  create policy p_read on public.topic_join_requests for select to authenticated using ((user_id = auth.uid() and public.is_viewer()) or topic_id in (select public.visible_topics()));
  create policy p_ins on public.topic_join_requests for insert to authenticated with check (public.is_viewer() and user_id = auth.uid());
  create policy p_read on public.units for select to authenticated using (public.is_viewer());
  create policy p_ins on public.units for insert to authenticated with check (public.is_admin());
  create policy p_upd on public.units for update to authenticated using (public.is_admin()) with check (public.is_admin());
  create policy p_del on public.units for delete to authenticated using (public.is_admin());
  create policy p_read on public.deleted_files for select to authenticated using (public.is_admin());
end $$;

-- ---------- File ----------
drop policy if exists "mf_read" on storage.objects;
create policy "mf_read" on storage.objects for select to authenticated using (bucket_id = 'meeting-files'
  and (public.is_admin() or public.file_topic(name) in (select public.visible_topics()) or public.my_deleted_file(name)));
drop policy if exists "mf_insert" on storage.objects;
create policy "mf_insert" on storage.objects for insert to authenticated with check (bucket_id = 'meeting-files'
  and public.file_topic(name) in (select public.writable_topics()));
drop policy if exists "mf_delete" on storage.objects;
create policy "mf_delete" on storage.objects for delete to authenticated using (bucket_id = 'meeting-files'
  and not public.file_locked(name)
  and (public.file_topic(name) in (select public.writable_topics()) or public.my_deleted_file(name)));

-- ---------- Anggota awal untuk topik lama ----------
-- Pembuat dan semua yang pernah mengisinya. Hanya topik yang belum punya anggota sama sekali,
-- jadi menjalankan ulang file ini tidak mengembalikan orang yang sudah dikeluarkan.
insert into public.topic_members (topic_id, user_id)
select distinct x.topic_id, x.user_id from (
  select t.id as topic_id, t.created_by as user_id from public.topics t
  union
  select public.audit_topic(a.table_name, a.record_id, a.meeting_id, a.old_data, a.new_data), a.actor from public.audit_log a
  where a.table_name not in ('profiles','app_settings','units','meeting_acknowledgments','topic_members','topic_join_requests')
) x
join public.topics t on t.id = x.topic_id
join public.profiles p on p.id = x.user_id and p.role in ('editor','pimpinan','admin')
where not exists (select 1 from public.topic_members a where a.topic_id = x.topic_id);

-- File rapat harus berada di folder rapatnya. Tanpa ini, file yang tercatat di rapat final bisa dititipkan di folder rapat lain lalu dihapus dari sana
create or replace function public.guard_attachment_path() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if split_part(new.storage_path, '/', 1) <> new.meeting_id::text then raise exception 'Lokasi file tidak berada pada rapat ini'; end if;
  return new;
end $$;
drop trigger if exists trg_path on public.attachments;
create trigger trg_path before insert or update of storage_path, meeting_id on public.attachments for each row execute function public.guard_attachment_path();

-- =====================================================================
-- 8E. KUOTA AI
--    Dihitung di database sebelum Edge Function memanggil penyedia AI, supaya akun yang disalahgunakan
--    tidak bisa menghabiskan biaya. Batasnya diubah di fungsi ini. Hari menurut WIB.
-- =====================================================================
create table if not exists public.ai_usage (
  hari     date not null,
  user_id  uuid not null references public.profiles(id) on delete cascade,
  jumlah   int not null default 0,
  primary key (hari, user_id)
);
alter table public.ai_usage enable row level security;
drop policy if exists p_read on public.ai_usage;
create policy p_read on public.ai_usage for select to authenticated using (public.is_viewer() and (user_id = auth.uid() or public.is_admin()));

create or replace function public.pakai_kuota_ai(p_meeting uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  c_per_orang constant int := 20;
  c_semua constant int := 100;
  v_hari date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if not public.is_editor() or not exists (select 1 from public.writable_meetings() w where w = p_meeting) then
    raise exception 'Hanya anggota tim topik yang dapat memakai AI';
  end if;
  if not exists (select 1 from public.app_settings where id = 1 and ai_provider <> 'none') then
    raise exception 'Fitur AI belum diaktifkan admin (menu Admin → Pengaturan)';
  end if;
  perform pg_advisory_xact_lock(732002);
  if coalesce((select jumlah from public.ai_usage where hari = v_hari and user_id = auth.uid()), 0) >= c_per_orang then
    raise exception 'Batas pemakaian AI Anda hari ini (% kali) sudah tercapai. Coba lagi besok.', c_per_orang;
  end if;
  if coalesce((select sum(jumlah) from public.ai_usage where hari = v_hari), 0) >= c_semua then
    raise exception 'Batas pemakaian AI semua pengguna hari ini (% kali) sudah tercapai. Coba lagi besok.', c_semua;
  end if;
  insert into public.ai_usage (hari, user_id, jumlah) values (v_hari, auth.uid(), 1)
    on conflict (hari, user_id) do update set jumlah = public.ai_usage.jumlah + 1;
end $$;

-- =====================================================================
-- 9. IZIN AKSES API (GRANT)
--    Sejak 30-10-2026 Supabase tidak lagi memberi izin otomatis untuk tabel baru.
--    GRANT hanya membuka pintu ke tabel; baris yang boleh dilihat/diubah tetap diatur RLS di atas.
--    anon (belum login) sengaja tidak diberi izin ke tabel mana pun.
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['profiles','topics','meetings','meeting_participants','agenda_items','proposals','proposal_positions',
                           'decisions','action_items','transcripts','attachments','amendments','meeting_acknowledgments',
                           'meeting_snapshots','audit_log','meeting_reports','app_settings','ai_runs','signed_minutes',
                           'topic_letters','topic_actions','topic_events','topic_issues','topic_issue_notes','topic_positions','topic_documents',
                           'topic_document_files','topic_letter_files','meeting_schedules','units','topic_members','topic_join_requests','deleted_files','ai_usage'] loop
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select on table public.%I to authenticated', t);
    execute format('grant all on table public.%I to service_role', t);
  end loop;
  foreach t in array array['topics','meetings','meeting_participants','agenda_items','proposals','proposal_positions',
                           'decisions','action_items','transcripts','attachments','meeting_reports','topic_letters','topic_actions',
                           'topic_events','topic_issues','topic_issue_notes','topic_positions','topic_documents','meeting_schedules'] loop
    execute format('grant insert, update, delete on table public.%I to authenticated', t);
  end loop;
  foreach t in array array['amendments','meeting_acknowledgments','ai_runs','signed_minutes'] loop
    execute format('grant insert on table public.%I to authenticated', t);
  end loop;
  grant insert, delete on table public.topic_document_files, public.topic_letter_files to authenticated;   -- file tidak dapat diubah
  grant insert, update, delete on table public.units to authenticated;
  grant insert, delete on table public.topic_members to authenticated;          -- keanggotaan ditambah atau dicabut, tidak diubah
  grant insert on table public.topic_join_requests to authenticated;            -- dijawab lewat answer_join_request
  foreach t in array array['profiles','app_settings'] loop
    execute format('grant update on table public.%I to authenticated', t);
  end loop;
end $$;
do $$
declare f text;
begin
  foreach f in array array['verify_meeting(uuid)','visible_topics()','writable_topics()','visible_meetings()','writable_meetings()',
                           'audit_topic(text, uuid, uuid, jsonb, jsonb)','file_topic(text)','my_deleted_file(text)','file_locked(text)',
                           'topic_directory()','topics_with_letters(text[], uuid)','answer_join_request(uuid, boolean)','set_topic_unit(uuid, text)',
                           'pakai_kuota_ai(uuid)','finalize_meeting(uuid)','reopen_meeting(uuid, text)','verify_audit_chain()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
grant usage on sequence public.ai_runs_id_seq to authenticated;
grant usage, select on all sequences in schema public to service_role;

-- Dipanggil harian oleh .github/workflows/ping-supabase.yml agar project gratis tidak di-pause.
-- Tidak membuka data apa pun.
create or replace function public.ping() returns text
language sql volatile set search_path = public as $$ select 'ok ' || now()::text; $$;
grant execute on function public.ping() to anon, authenticated;
