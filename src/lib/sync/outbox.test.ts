import {describe,it,expect,vi} from 'vitest';
import {connectTransport} from './supabase';
import {drain,type Outbox,type Pending,type Transport} from './outbox';
import {keyOf,type Mutation} from './protocol';
const scope='https://example.supabase.co|user-a';
const m:Mutation={kind:'training-session',id:'a',operationId:'00000000-0000-4000-8000-000000000001',baseRevision:0,value:{deleted:false,payload:'{}'}};
const pending:Pending={scope,key:keyOf(m),mutation:m,queuedAt:1};
function memory(){let rows=[pending];const outbox:Outbox={enqueue:async()=>{},list:async s=>rows.filter(r=>r.scope===s),acknowledge:async(s,x)=>{rows=rows.filter(r=>r.scope!==s||r.mutation.operationId!==x.operationId);}};return outbox;}
const snapshot={kind:m.kind,id:m.id,revision:1,value:m.value};
const config={url:'https://example.supabase.co',publishableKey:'sb_publishable_test'};
describe('sync transport and outbox drain',()=>{
 it('retains the exact pending operation after a network failure and acknowledges a retry',async()=>{const o=memory();const apply=vi.fn<Transport['apply']>().mockRejectedValueOnce(Error('offline')).mockResolvedValueOnce({status:'applied',snapshot});const t={scope,apply};expect((await drain(o,t)).error).toContain('offline');expect(await o.list(scope)).toEqual([pending]);expect((await drain(o,t)).applied).toBe(1);expect(await o.list(scope)).toEqual([]);expect(apply).toHaveBeenNthCalledWith(2,m);});
 it('keeps conflicts queued and never acknowledges unexpected revision',async()=>{const o=memory();expect((await drain(o,{scope,apply:async()=>({status:'conflict',snapshot})})).conflicts).toHaveLength(1);expect((await drain(o,{scope,apply:async()=>({status:'applied',snapshot:{...snapshot,revision:2}})})).error).toContain('revision');expect(await o.list(scope)).toHaveLength(1);});
 it('does not read or upload another account queue',async()=>{const o=memory(),apply=vi.fn<Transport['apply']>();expect((await drain(o,{scope:'other',apply})).applied).toBe(0);expect(apply).not.toHaveBeenCalled();});
 it('rejects secret keys and non-Supabase hosts before making requests',async()=>{const req=vi.fn<typeof fetch>();await expect(connectTransport({...config,publishableKey:'sb_secret_test'},'token','user-a',req)).rejects.toThrow();await expect(connectTransport({...config,url:'https://example.com'},'token','user-a',req)).rejects.toThrow();expect(req).not.toHaveBeenCalled();});
 it('rejects mismatched authenticated identity',async()=>{const req=vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({id:'user-b'})));await expect(connectTransport(config,'token','user-a',req)).rejects.toThrow('does not match');});
 it('sends only authenticated RPC mutations and validates replies',async()=>{const req=vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(JSON.stringify({id:'user-a'}))).mockResolvedValueOnce(new Response(JSON.stringify({status:'applied',revision:1,deleted:false,payload:'{}'})));const t=await connectTransport(config,'token','user-a',req);expect(t.scope).toBe(scope);expect(await t.apply(m)).toEqual({status:'applied',snapshot});expect(req.mock.calls[1][0]).toBe(config.url+'/rest/v1/rpc/chess_sync_apply');expect(JSON.parse(String(req.mock.calls[1][1]?.body)).p_operation_id).toBe(m.operationId);});
});
