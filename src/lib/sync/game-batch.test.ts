import {describe,it,expect,vi} from 'vitest';
import {makeGame} from '$lib/personal-history/history';
import {encodeImportedGame} from './imported-games';
import {stageImportedBatch,pullImportedPage,flushImportedBatch,type GameStore} from './game-batch';
import {keyOf,type Snapshot,type Mutation} from './protocol';
import type {Outbox,Pending} from './outbox';
const scope='https://example.supabase.co|owner';
const op='00000000-0000-4000-8000-000000000001';
const game=async()=>makeGame('[White "Fixture"]\n[Black "Other"]\n[Result "*"]\n\n1. e4 *','pgn');
function store(known:Snapshot[]=[],pending:Pending[]=[]):GameStore{return {known:vi.fn(async()=>known),list:vi.fn(async()=>pending),stage:vi.fn(async()=>true),ingest:vi.fn(async(_scope,rows)=>rows.length)};}
describe('bounded game batches',()=>{
 it('stages only explicitly selected new games at revision zero',async()=>{const g=await game(),s=store();expect(await stageImportedBatch(scope,[g],s,()=>op)).toEqual([{id:g.id,status:'queued'}]);expect(s.stage).toHaveBeenCalledWith(scope,expect.objectContaining({kind:'game',id:g.id,baseRevision:0}));});
 it('skips known duplicates and tombstones',async()=>{const g=await game(),row:Snapshot={kind:'game',id:g.id,revision:1,value:{deleted:false,payload:await encodeImportedGame(g)}};for(const value of [row.value,{deleted:true as const}]){const s=store([{...row,value}]);expect((await stageImportedBatch(scope,[g],s))[0].status).toBe(value.deleted?'deleted':'unchanged');expect(s.stage).not.toHaveBeenCalled();}});
 it('rejects duplicate or oversized selections',async()=>{const g=await game(),s=store();await expect(stageImportedBatch(scope,[g,g],s)).rejects.toThrow();await expect(stageImportedBatch(scope,Array.from({length:21},(_,i)=>({...g,id:String(i)})),s)).rejects.toThrow();expect(s.stage).not.toHaveBeenCalled();});
 it('validates full download page before ingesting it',async()=>{const g=await game(),row:Snapshot={kind:'game',id:g.id,revision:1,value:{deleted:false,payload:await encodeImportedGame(g)}},s=store(),apply=vi.fn();expect(await pullImportedPage({scope,pull:async()=>[row],apply},null,s)).toEqual({applied:1,received:1,next:null});expect(s.ingest).toHaveBeenCalledWith(scope,[row]);const bad=store();await expect(pullImportedPage({scope,pull:async()=>[row,{...row,id:'wrong'}],apply},null,bad)).rejects.toThrow();expect(bad.ingest).not.toHaveBeenCalled();});
 it('never flushes unrelated record kinds',async()=>{const g=await game(),m:Mutation={kind:'game',id:g.id,operationId:op,baseRevision:0,value:{deleted:false,payload:await encodeImportedGame(g)}},other:Mutation={...m,kind:'repertoire',id:'line'};const pending=[other,m].map(mutation=>({scope,key:keyOf(mutation),mutation,queuedAt:1}));const outbox:Outbox={enqueue:vi.fn(),list:async()=>pending,acknowledge:vi.fn()};const apply=vi.fn(async(x:Mutation)=>({status:'applied' as const,snapshot:{kind:x.kind,id:x.id,revision:1,value:x.value}}));expect((await flushImportedBatch({scope,apply,pull:async()=>[]},outbox)).applied).toBe(1);expect(apply).toHaveBeenCalledTimes(1);expect(apply).toHaveBeenCalledWith(m);});
});