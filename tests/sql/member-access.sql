-- Synthetic accounts only; everything is rolled back.
begin;
insert into auth.users (id,aud,role,email,email_confirmed_at) values
('11111111-1111-4111-8111-111111111111','authenticated','authenticated','member-fixture-owner@example.invalid',now()),
('22222222-2222-4222-8222-222222222222','authenticated','authenticated','member-fixture-user@example.invalid',now()),
('33333333-3333-4333-8333-333333333333','authenticated','authenticated','member-fixture-unconfirmed@example.invalid',null);
do $$ begin
  if exists (select 1 from public.skin_members where user_id::text ~ '^(1{8}|2{8}|3{8})-') then raise exception 'shared accounts must not join by themselves'; end if;
  begin perform skin_private.grant_owner('member-fixture-unconfirmed@example.invalid','X'); raise exception 'unconfirmed owner not rejected'; exception when raise_exception then if sqlerrm not like 'no confirmed account%' then raise; end if; end;
  perform skin_private.grant_owner('member-fixture-owner@example.invalid','Owner');
end $$;

-- Before and after asking for access, an unapproved account cannot read, save,
-- upload, list, or promote itself.
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}';
do $$ begin
  begin perform public.save_journal(0,'[]'::jsonb); raise exception 'outsider save not rejected'; exception when insufficient_privilege then null; end;
  if (select a.role||'/'||a.status from public.skin_my_access() a) <> 'member/pending' then raise exception 'first sign-in must be pending'; end if;
  if (select count(*) from public.skin_my_access()) <> 1 then raise exception 'own access must be one row'; end if;
  begin perform public.save_journal(0,'[]'::jsonb); raise exception 'pending save not rejected'; exception when insufficient_privilege then null; end;
  begin insert into storage.objects (bucket_id,name) values ('journal-files','22222222-2222-4222-8222-222222222222/a'); raise exception 'pending upload not rejected'; exception when insufficient_privilege then null; end;
  begin perform public.skin_list_members(); raise exception 'member list not rejected'; exception when insufficient_privilege then null; end;
  begin perform public.skin_update_member(auth.uid(),'owner','active'); raise exception 'self promotion not rejected'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.skin_members; raise exception 'direct member read not rejected'; exception when insufficient_privilege then null; end;
  begin update public.skin_members set role='owner'; raise exception 'direct role change not rejected'; exception when insufficient_privilege then null; end;
  begin perform skin_private.grant_owner('member-fixture-user@example.invalid','X'); raise exception 'grant_owner exposed'; exception when insufficient_privilege then null; end;
end $$;

-- The owner approves the account, but cannot change their own access.
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
do $$ begin
  if (select count(*) from public.skin_list_members() where user_id::text ~ '^(1{8}|2{8}|3{8})-') <> 2 then raise exception 'owner list must show only people who joined'; end if;
  begin perform public.skin_update_member(auth.uid(),'member','active'); raise exception 'self change not rejected'; exception when sqlstate 'PT403' then null; end;
  begin perform public.skin_update_member('22222222-2222-4222-8222-222222222222','admin','active'); raise exception 'unknown role not rejected'; exception when check_violation then null; end;
  perform public.skin_update_member('22222222-2222-4222-8222-222222222222','member','active');
end $$;

-- The approved account saves. The owner sees a count, not the content or files.
set local request.jwt.claims = '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}';
do $$ begin
  perform public.save_journal(0,'[{"title":"synthetic"}]'::jsonb);
  insert into storage.objects (bucket_id,name) values ('journal-files','22222222-2222-4222-8222-222222222222/a');
  if (select count(*) from storage.objects) <> 1 then raise exception 'files outside own folder visible'; end if;
end $$;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
do $$ begin
  if (select records from public.skin_list_members() where user_id='22222222-2222-4222-8222-222222222222') <> 1 then raise exception 'record count wrong'; end if;
  if (select count(*) from public.journal_states) <> 0 then raise exception 'owner can read other records'; end if;
  if (select count(*) from storage.objects) <> 0 then raise exception 'owner can read other files'; end if;
  perform public.skin_update_member('22222222-2222-4222-8222-222222222222','member','disabled');
end $$;

-- A disabled account loses access at once, with the same session.
set local request.jwt.claims = '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}';
do $$ begin
  if (select a.status from public.skin_my_access() a) <> 'disabled' then raise exception 'asking again must not restore access'; end if;
  if (select count(*) from public.journal_states) <> 0 then raise exception 'disabled account can read'; end if;
  if (select count(*) from storage.objects) <> 0 then raise exception 'disabled account can read files'; end if;
  begin perform public.save_journal(1,'[]'::jsonb); raise exception 'disabled save not rejected'; exception when sqlstate 'PT409' then null; end;
end $$;
reset role;
do $$ begin
  if has_table_privilege('anon','public.skin_members','select') or has_table_privilege('authenticated','public.skin_members','select') or has_table_privilege('authenticated','public.skin_members','insert') or has_table_privilege('authenticated','public.skin_members','update') or has_table_privilege('authenticated','public.skin_members','delete') or has_table_privilege('authenticated','public.skin_members','truncate') then raise exception 'excess member grants'; end if;
  if has_function_privilege('anon','public.skin_my_access()','execute') or has_function_privilege('anon','public.skin_list_members()','execute') or has_function_privilege('anon','public.skin_update_member(uuid,text,text)','execute') then raise exception 'anonymous management exposed'; end if;
end $$;
rollback;
select 'no automatic join, pending, approval, self-change, owner privacy, disabled, least privilege: passed; fixtures rolled back' as verification;
