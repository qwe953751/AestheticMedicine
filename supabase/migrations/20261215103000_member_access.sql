-- The database is shared with other personal projects, and so are its login
-- accounts. Everything here is prefixed with skin_ and nothing is attached to
-- auth.users, so other projects keep working and their accounts gain no access.
--
-- Accounts have a role (owner, member) and a status (pending, active, disabled).
-- The first sign-in to this site files a pending request for an owner to approve.
-- Only active accounts can reach their own data. An owner manages accounts but
-- has no access to other people's records or files.
create table public.skin_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  role text not null default 'member' check (role in ('owner', 'member')),
  status text not null default 'pending' check (status in ('pending', 'active', 'disabled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.skin_members enable row level security;
-- No policies: the table is reached only through the functions below.
revoke all privileges on table public.skin_members from public, anon, authenticated;

-- Definer functions live outside the API schema. Each one checks the caller.
create schema skin_private;
revoke all on schema skin_private from public, anon, authenticated;
grant usage on schema skin_private to authenticated;

create function skin_private.is_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.skin_members where user_id = auth.uid() and status = 'active');
$$;
create function skin_private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.skin_members where user_id = auth.uid() and status = 'active' and role = 'owner');
$$;

-- Returns the caller's own access. The first call files a pending request.
create function skin_private.my_access()
returns table (display_name text, role text, status text)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if not exists (select 1 from public.skin_members m where m.user_id = auth.uid()) then
    insert into public.skin_members (user_id, display_name)
    select u.id, coalesce(nullif(left(split_part(u.email, '@', 1), 40), ''), '使用者')
    from auth.users u where u.id = auth.uid()
    on conflict (user_id) do nothing;
  end if;
  return query select m.display_name, m.role, m.status from public.skin_members m where m.user_id = auth.uid();
end;
$$;

create function skin_private.list_members()
returns table (user_id uuid, email text, display_name text, role text, status text, created_at timestamptz, records integer, last_saved_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not skin_private.is_owner() then raise exception 'owner required' using errcode = '42501'; end if;
  return query
    select m.user_id, u.email::text, m.display_name, m.role, m.status, m.created_at,
      coalesce(jsonb_array_length(j.entries), 0), j.updated_at
    from public.skin_members m
    join auth.users u on u.id = m.user_id
    left join public.journal_states j on j.user_id = m.user_id
    order by m.role = 'owner' desc, m.status = 'pending' desc, m.created_at;
end;
$$;

create function skin_private.update_member(target uuid, new_role text, new_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Serialize owner changes so two owners cannot demote each other at once.
  perform 1 from public.skin_members where role = 'owner' order by user_id for update;
  if not skin_private.is_owner() then raise exception 'owner required' using errcode = '42501'; end if;
  -- The caller stays an active owner, so at least one always remains.
  if target = auth.uid() then raise exception 'cannot change own access' using errcode = 'PT403'; end if;
  if new_role = 'owner' and new_status <> 'active' then
    raise exception 'owner must be active' using errcode = 'PT400';
  end if;
  update public.skin_members set role = new_role, status = new_status, updated_at = now() where user_id = target;
  if not found then raise exception 'member not found' using errcode = 'PT404'; end if;
end;
$$;

-- Setup only: run by the project administrator. No API role can execute it.
create function skin_private.grant_owner(account_email text, name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  insert into public.skin_members as m (user_id, display_name, role, status)
  select u.id, name, 'owner', 'active' from auth.users u
  where lower(u.email) = lower(account_email) and u.email_confirmed_at is not null
  on conflict (user_id) do update set display_name = name, role = 'owner', status = 'active', updated_at = now()
  returning m.user_id into target;
  if target is null then raise exception 'no confirmed account for this email'; end if;
  return target;
end;
$$;

revoke execute on all functions in schema skin_private from public, anon, authenticated;
grant execute on function skin_private.is_active(), skin_private.is_owner(), skin_private.my_access(), skin_private.list_members(), skin_private.update_member(uuid, text, text) to authenticated;

create function public.skin_my_access() returns table (display_name text, role text, status text)
language sql security invoker set search_path = '' as $$ select * from skin_private.my_access(); $$;
create function public.skin_list_members()
returns table (user_id uuid, email text, display_name text, role text, status text, created_at timestamptz, records integer, last_saved_at timestamptz)
language sql stable security invoker set search_path = '' as $$ select * from skin_private.list_members(); $$;
create function public.skin_update_member(target uuid, new_role text, new_status text) returns void
language sql security invoker set search_path = '' as $$ select skin_private.update_member(target, new_role, new_status); $$;
revoke execute on function public.skin_my_access(), public.skin_list_members(), public.skin_update_member(uuid, text, text) from public, anon;
grant execute on function public.skin_my_access(), public.skin_list_members(), public.skin_update_member(uuid, text, text) to authenticated;

-- Pending and disabled accounts lose access immediately, even with a valid session.
alter policy own_journal_select on public.journal_states using ((select auth.uid()) = user_id and (select skin_private.is_active()));
alter policy own_journal_insert on public.journal_states with check ((select auth.uid()) = user_id and (select skin_private.is_active()));
alter policy own_journal_update on public.journal_states using ((select auth.uid()) = user_id and (select skin_private.is_active())) with check ((select auth.uid()) = user_id and (select skin_private.is_active()));
alter policy own_journal_files_select on storage.objects using (bucket_id = 'journal-files' and (storage.foldername(name))[1] = (select auth.uid())::text and (select skin_private.is_active()));
alter policy own_journal_files_insert on storage.objects with check (bucket_id = 'journal-files' and (storage.foldername(name))[1] = (select auth.uid())::text and (select skin_private.is_active()));
alter policy own_journal_files_delete on storage.objects using (bucket_id = 'journal-files' and (storage.foldername(name))[1] = (select auth.uid())::text and (select skin_private.is_active()));
