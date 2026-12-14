begin;
insert into auth.users(id) values ('11111111-1111-4111-8111-111111111111');
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
insert into public.chess_sync_records(owner_id,kind,record_id,revision,deleted,payload)
 select auth.uid(),'repertoire',n::text,1,false,'test' from generate_series(1,1000) n;
set local role authenticated;
do $$
begin
 if has_function_privilege(current_user,'public.redact_pilot_receipts(uuid)','execute') then raise exception 'Maintenance exposed'; end if;
 begin
  perform public.chess_sync_apply(gen_random_uuid(),'repertoire','extra',0,false,'value');
  raise exception 'Over quota insert succeeded';
 exception when sqlstate 'PGR01' then null;
 end;
 if exists(select 1 from public.chess_sync_records where record_id='extra') then raise exception 'Partial write'; end if;
 perform public.chess_sync_apply('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','repertoire','1',1,true,null);
end $$;
reset role;
update public.chess_sync_receipts set accepted_at=now()-interval '91 days';
do $$
begin
 if public.redact_pilot_receipts(auth.uid())<>1 then raise exception 'Retention failed'; end if;
 if public.redact_pilot_receipts(auth.uid())<>0 then raise exception 'Repeated retention'; end if;
 begin
  perform public.chess_sync_apply('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','repertoire','1',1,true,null);
  raise exception 'Expired retry accepted';
 exception when invalid_parameter_value then null;
 end;
 if not exists(select 1 from public.chess_sync_records where record_id='1' and deleted and revision=2) then raise exception 'Lost tombstone'; end if;
end $$;
-- Fill the logical byte budget with compressible synthetic payloads.
update public.chess_sync_records set payload=repeat('x',2097152)
 where owner_id=auth.uid() and record_id in (select generate_series(2,25)::text);
set local role authenticated;
do $$
begin
 begin
  perform public.chess_sync_apply(gen_random_uuid(),'repertoire','26',1,false,'new');
  raise exception 'Over budget update succeeded';
 exception when sqlstate 'PGR01' then null;
 end;
 if not exists(select 1 from public.chess_sync_records where record_id='26' and revision=1 and payload='test')
 then raise exception 'Over budget update changed record'; end if;
 perform public.chess_sync_apply(gen_random_uuid(),'repertoire','26',1,true,null);
end $$;
reset role;
rollback;
