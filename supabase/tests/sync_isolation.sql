-- Run only against a disposable Supabase development database after migration.
-- All synthetic users and records roll back.
begin;
insert into auth.users(id) values ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$
declare a jsonb; b jsonb;
begin
 a:=public.chess_sync_apply('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','game','fixture',0,false,'{"pgn":"1. e4 *"}');
 if a->>'status'<>'applied' or a->>'revision'<>'1' then raise exception 'Initial write failed'; end if;
 b:=public.chess_sync_apply('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','game','fixture',0,false,'{"pgn":"1. e4 *"}');
 if a<>b then raise exception 'Retry not idempotent'; end if;
 b:=public.chess_sync_apply('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','game','fixture',0,false,'different');
 if b->>'status'<>'conflict' or b->>'revision'<>'1' then raise exception 'Stale mutation not rejected'; end if;
 begin
  perform public.chess_sync_apply('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','game','fixture',1,false,'different');
  raise exception 'Operation ID reuse accepted';
 exception when invalid_parameter_value then null;
 end;
 b:=public.chess_sync_apply('cccccccc-cccc-4ccc-8ccc-cccccccccccc','game','fixture',1,true,null);
 if b->>'revision'<>'2' or b->>'deleted'<>'true' then raise exception 'Deletion not retained'; end if;
 if (select count(*) from public.chess_sync_records)<>1 then raise exception 'Expected one own record'; end if;
 if has_table_privilege(current_user,'public.chess_sync_records','INSERT') or has_table_privilege(current_user,'public.chess_sync_records','UPDATE') or has_table_privilege(current_user,'public.chess_sync_records','DELETE') or has_table_privilege(current_user,'public.chess_sync_receipts','SELECT') then raise exception 'Direct table access too broad'; end if;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$
declare a jsonb;
begin
 if (select count(*) from public.chess_sync_records)<>0 then raise exception 'Cross-owner read'; end if;
 a:=public.chess_sync_apply('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','game','fixture',0,false,'other owner');
 if a->>'revision'<>'1' or a->>'payload'<>'other owner' then raise exception 'Cross-owner write or receipt collision'; end if;
end $$;
-- A second owner cannot read the first owner's tombstone or spoof its revision.
do $$
declare b jsonb;
begin
 if exists(select 1 from public.chess_sync_records where owner_id<>auth.uid()) then raise exception 'Foreign row exposed'; end if;
 b:=public.chess_sync_apply('dddddddd-dddd-4ddd-8ddd-dddddddddddd','game','fixture',2,true,null);
 if b->>'status'<>'conflict' or b->>'revision'<>'1' then raise exception 'Foreign revision used'; end if;
 begin
  delete from public.chess_sync_records where false;
  raise exception 'Direct delete allowed';
 exception when insufficient_privilege then null;
 end;
end $$;
select set_config('request.jwt.claim.sub','',true);
do $$
begin
 if exists(select 1 from public.chess_sync_records) then raise exception 'Missing identity read'; end if;
 begin
  perform public.chess_sync_apply('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','game','fixture',0,false,'{}');
  raise exception 'Missing identity write';
 exception when insufficient_privilege then null;
 end;
end $$;
reset role;
do $$
begin
 if has_function_privilege('anon','public.chess_sync_apply(uuid,text,text,bigint,boolean,text)','EXECUTE') then raise exception 'Anonymous RPC access'; end if;
end $$;
rollback;
