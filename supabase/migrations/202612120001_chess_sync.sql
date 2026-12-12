-- Chess sync schema. Privileged mutation implementation lives outside the exposed API schema.
begin;
create table public.chess_sync_records (
 owner_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check (kind in ('game','repertoire','report','review-event','training-session','goals','account','drill-event')),
 record_id text not null check (length(record_id) between 1 and 512),
 revision bigint not null check (revision between 1 and 9007199254740991),
 deleted boolean not null,
 payload text,
 primary key (owner_id,kind,record_id),
 check ((deleted and payload is null) or (not deleted and payload is not null and octet_length(payload)<=2097152))
);
create table public.chess_sync_receipts (
 owner_id uuid not null references auth.users(id) on delete cascade,
 operation_id uuid not null,
 request_body jsonb not null,
 response_body jsonb not null,
 primary key(owner_id,operation_id)
);
alter table public.chess_sync_records enable row level security;
alter table public.chess_sync_receipts enable row level security;
revoke all on public.chess_sync_records,public.chess_sync_receipts from public,anon,authenticated;
grant select on public.chess_sync_records to authenticated;
create policy chess_sync_owner_read on public.chess_sync_records for select to authenticated using ((select auth.uid())=owner_id);

-- No client writes to tables. Explicit caller identity and serialized per-owner
-- transactions enforce compare-and-swap, including concurrent first inserts.
create schema chess_sync_private;
revoke all on schema chess_sync_private from public,anon,authenticated;
grant usage on schema chess_sync_private to authenticated;
create function chess_sync_private.apply_mutation(p_operation_id uuid,p_kind text,p_record_id text,p_base_revision bigint,p_deleted boolean,p_payload text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid();
 old public.chess_sync_records%rowtype;
 prior public.chess_sync_receipts%rowtype;
 request jsonb;
 response jsonb;
 current_revision bigint;
begin
 if u is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_operation_id is null or p_kind is null or p_kind not in ('game','repertoire','report','review-event','training-session','goals','account','drill-event')
 or p_record_id is null or length(p_record_id) not between 1 and 512
 or p_base_revision is null or p_base_revision not between 0 and 9007199254740990
 or p_deleted is null or (p_deleted and p_payload is not null)
 or (not p_deleted and (p_payload is null or octet_length(p_payload)>2097152))
 then raise exception 'Invalid mutation' using errcode='22023'; end if;
 request:=jsonb_build_array(p_kind,p_record_id,p_base_revision,p_deleted,p_payload);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,0));
 select * into prior from public.chess_sync_receipts where owner_id=u and operation_id=p_operation_id;
 if found then
  if prior.request_body<>request then raise exception 'Operation ID reused with different content' using errcode='22023'; end if;
  return prior.response_body;
 end if;
 select * into old from public.chess_sync_records where owner_id=u and kind=p_kind and record_id=p_record_id;
 current_revision:=coalesce(old.revision,0);
 if current_revision<>p_base_revision then
  return jsonb_build_object('status','conflict','revision',current_revision,'deleted',old.deleted,'payload',old.payload);
 end if;
 insert into public.chess_sync_records(owner_id,kind,record_id,revision,deleted,payload)
 values(u,p_kind,p_record_id,current_revision+1,p_deleted,p_payload)
 on conflict(owner_id,kind,record_id) do update set revision=excluded.revision,deleted=excluded.deleted,payload=excluded.payload;
 response:=jsonb_build_object('status','applied','revision',current_revision+1,'deleted',p_deleted,'payload',p_payload);
 insert into public.chess_sync_receipts(owner_id,operation_id,request_body,response_body) values(u,p_operation_id,request,response);
 return response;
end;
$$;
revoke all on function chess_sync_private.apply_mutation(uuid,text,text,bigint,boolean,text) from public,anon,authenticated;
grant execute on function chess_sync_private.apply_mutation(uuid,text,text,bigint,boolean,text) to authenticated;
-- Public RPC is an invoker wrapper. Keep chess_sync_private outside exposed Data API schemas.
create function public.chess_sync_apply(p_operation_id uuid,p_kind text,p_record_id text,p_base_revision bigint,p_deleted boolean,p_payload text)
returns jsonb language sql security invoker set search_path='' as $wrapper$
 select chess_sync_private.apply_mutation(p_operation_id,p_kind,p_record_id,p_base_revision,p_deleted,p_payload)
$wrapper$;
revoke all on function public.chess_sync_apply(uuid,text,text,bigint,boolean,text) from public,anon,authenticated;
grant execute on function public.chess_sync_apply(uuid,text,text,bigint,boolean,text) to authenticated;
commit;
