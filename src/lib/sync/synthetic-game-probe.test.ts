import {describe,it,expect,vi} from 'vitest';
import {syntheticGameProbe} from './synthetic-game-probe';
const config={url:'https://example.supabase.co',publishableKey:'sb_publishable_test'};
const session={userId:'owner',accessToken:'test-token',expiresAt:Date.now()+60000};
const json=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status});
function mock(){
 let row:{owner_id:string;kind:string;record_id:string;revision:number;deleted:boolean;payload:string|null}|undefined;
 const receipts=new Map<string,unknown>();
 const fetcher=vi.fn<typeof fetch>(async(input,init)=>{
  const u=new URL(String(input));
  if(u.pathname==='/auth/v1/user')return json({id:'owner'});
  if(u.pathname.endsWith('/rpc/chess_sync_apply')){
   const m=JSON.parse(String(init?.body));
   if(receipts.has(m.p_operation_id))return json(receipts.get(m.p_operation_id));
   if((row?.revision??0)!==m.p_base_revision)return json({status:'conflict',revision:row?.revision??0,deleted:row?.deleted,payload:row?.payload});
   row={owner_id:'owner',kind:'game',record_id:m.p_record_id,revision:m.p_base_revision+1,deleted:m.p_deleted,payload:m.p_payload};
   const result={status:'applied',revision:row.revision,deleted:row.deleted,payload:row.payload};receipts.set(m.p_operation_id,result);return json(result);
  }
  expect(u.searchParams.get('record_id')).toBe('eq.'+row?.record_id);
  expect(u.searchParams.get('kind')).toBe('eq.game');
  return json(row?[row]:[]);
 });
 return {fetcher,getRow:()=>row,receipts};
}
describe('synthetic game probe',()=>{
 it('uses only a fabricated record, verifies retry, stale conflict and deletion',async()=>{const m=mock();const result=await syntheticGameProbe(config,session,m.fetcher);expect(result.id).toMatch(/^pgn:/);expect(result.revision).toBe(2);expect(m.getRow()).toMatchObject({deleted:true,payload:null,revision:2});expect(m.receipts.size).toBe(2);const writes=m.fetcher.mock.calls.filter(c=>c[1]?.method==='POST');expect(writes).toHaveLength(5);expect(writes[0][1]?.body).toBe(writes[1][1]?.body);expect(String(writes[0][1]?.body)).toContain('Fixture White');});
 it('rejects wrong verified identity without writes',async()=>{const f=vi.fn<typeof fetch>().mockResolvedValueOnce(json({id:'another'}));await expect(syntheticGameProbe(config,session,f)).rejects.toThrow('does not match');expect(f).toHaveBeenCalledTimes(1);});
});