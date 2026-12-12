-- Synthetic SQL tests; use only disposable databases.
begin;
insert into auth.users(id) values ('33333333-3333-4333-8333-333333333333');
set local role authenticated;
select set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',true);
do $$
declare v jsonb;
begin
 begin
  perform public.chess_sync_apply('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','invalid','x',0,false,'bad');
  raise exception 'Invalid kind accepted';
 exception when invalid_parameter_value then null;
 end;
 begin
  perform public.chess_sync_apply('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','game','x',0,false,repeat('x',2097153));
  raise exception 'Oversized payload accepted';
 exception when invalid_parameter_value then null;
 end;
 begin
  perform public.chess_sync_apply('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','game','x',0,true,'bad');
  raise exception 'Tombstone with payload accepted';
 exception when invalid_parameter_value then null;
 end;
 v:=public.chess_sync_apply('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','game','x',0,false,'fixture');
 if v->>'status' is distinct from 'applied' or v->>'revision' is distinct from '1' then raise exception 'Fixture failed'; end if;
 v:=public.chess_sync_apply('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','game','x',1,true,null);
 if v->>'deleted' is distinct from 'true' then raise exception 'Delete failed'; end if;
 v:=public.chess_sync_apply('cccccccc-cccc-4ccc-8ccc-cccccccccccc','game','x',0,false,'stale');
 if v->>'status' is distinct from 'conflict' or v->>'revision' is distinct from '2' then raise exception 'Stale resurrection accepted'; end if;
end $$;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if (select count(*) from public.chess_sync_records)<>0 then raise exception 'Unauthenticated read'; end if;
 begin
  perform public.chess_sync_apply('dddddddd-dddd-4ddd-8ddd-dddddddddddd','game','x',0,false,'bad');
  raise exception 'Unauthenticated RPC accepted';
 exception when insufficient_privilege then null;
 end;
end $$;
reset role;
delete from auth.users where id='33333333-3333-4333-8333-333333333333';
do $$ begin
 if exists(select 1 from public.chess_sync_records where owner_id='33333333-3333-4333-8333-333333333333') or exists(select 1 from public.chess_sync_receipts where owner_id='33333333-3333-4333-8333-333333333333') then raise exception 'Owner deletion did not cascade'; end if;
end $$;
rollback;
