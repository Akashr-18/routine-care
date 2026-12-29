-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.
-- Every row and file belongs to one user; row level security hides it from everyone else.

create table if not exists public.rc_data (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  data jsonb not null,
  version int not null default 1
);

create table if not exists public.rc_docs (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  meta jsonb not null,
  primary key (user_id, id)
);

alter table public.rc_data enable row level security;
alter table public.rc_docs enable row level security;

drop policy if exists "own data" on public.rc_data;
create policy "own data" on public.rc_data for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "own docs" on public.rc_docs;
create policy "own docs" on public.rc_docs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.rc_data, public.rc_docs from anon;
grant select, insert, update, delete on public.rc_data, public.rc_docs to authenticated;

-- Private file storage, 10 MB a file. Each user can only touch the folder named after their own id.
insert into storage.buckets (id, name, public, file_size_limit)
values ('rc-vault', 'rc-vault', false, 10485760)
on conflict (id) do nothing;

drop policy if exists "own vault files" on storage.objects;
create policy "own vault files" on storage.objects for all to authenticated
  using (bucket_id = 'rc-vault' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'rc-vault' and (storage.foldername(name))[1] = (select auth.uid())::text);
