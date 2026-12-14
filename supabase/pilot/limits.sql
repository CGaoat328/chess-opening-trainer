-- Opt-in rehearsal only. Run after 202612120001_chess_sync.sql on a disposable copy.
begin;
alter table public.chess_sync_receipts
 add column accepted_at timestamptz not null default now(),
 add column redacted boolean not null default false;

-- The existing RPC holds the owner transaction lock. A quota failure here rolls
-- back both the revision change and the receipt. Exact retries bypass insertion.
create function public.check_pilot_budget() returns trigger
language plpgsql set search_path='' as $$
declare
 records bigint;
 used bigint;
 deleting boolean := (new.response_body->>'deleted')::boolean;
begin
 select count(*),coalesce(sum(octet_length(kind)+octet_length(record_id)+coalesce(octet_length(payload),0)+64),0)
 into records,used from public.chess_sync_records where owner_id=new.owner_id;
 if records>1000 then
  raise exception 'Pilot record limit' using errcode='PGR01';
 end if;
 select used+coalesce(sum(octet_length(request_body::text)+octet_length(response_body::text)+64),0)
 into used from public.chess_sync_receipts where owner_id=new.owner_id;
 used:=used+octet_length(new.request_body::text)+octet_length(new.response_body::text)+64;
 if used>(case when deleting then 52428800 else 50331648 end) then
  raise exception 'Pilot storage limit' using errcode='PGR01';
 end if;
 return new;
end $$;
revoke all on function public.check_pilot_budget() from public,anon,authenticated;
create trigger pilot_budget before insert on public.chess_sync_receipts
 for each row execute function public.check_pilot_budget();

-- Operator only. Retain the owner and operation ID so an old replay cannot
-- execute again. The RPC rejects the now-unmatchable request with 22023.
create function public.redact_pilot_receipts(target uuid) returns bigint
language plpgsql set search_path='' as $$
declare affected bigint;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target::text,0));
 update public.chess_sync_receipts set request_body='null',response_body='null',redacted=true
 where owner_id=target and not redacted and accepted_at<=now()-interval '90 days';
 get diagnostics affected=row_count;
 return affected;
end $$;
revoke all on function public.redact_pilot_receipts(uuid) from public,anon,authenticated;
commit;
