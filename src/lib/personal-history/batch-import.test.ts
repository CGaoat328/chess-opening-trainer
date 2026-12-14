import {expect,it,vi} from 'vitest';
import {publicAccounts,updateAccounts,type ImportOutcome} from './batch-import';
import type {Account} from './accounts';
import type {Game} from './history';
const accounts:Account[]=[{source:'chess.com',username:'First'},{source:'chess.com',username:'first'},{source:'chess.com',username:'Second'},{source:'lichess',username:'First'},{source:'any',username:'Other'},{source:'local',username:'Local'}];
it('selects explicit public accounts once per provider and username',()=>{
 expect(publicAccounts(accounts)).toEqual([accounts[0],accounts[2],accounts[3]]);
});
it('imports sequentially and isolates provider errors without losing earlier batches',async()=>{
 const outcomes:ImportOutcome[]=[],calls:string[]=[];
 const save=vi.fn(async(_:Game[])=>1);
 const chess:typeof import('./importers').importChessCom=async(user,sink,_signal,full)=>{expect(full).toBe(false);calls.push(user);await sink([{} as Game,{} as Game],'batch');if(user==='First')throw Error('HTTP 429');};
 const lichess:typeof chess=async(user)=>{calls.push('lichess:'+user);};
 await updateAccounts(accounts,new AbortController().signal,save,()=>{},r=>outcomes.push(r),{chess,lichess});
 expect(calls).toEqual(['First','Second','lichess:First']);
 expect(outcomes.map(r=>[r.status,r.added,r.received])).toEqual([['failed',1,2],['complete',1,2],['complete',0,0]]);
});
it('cancels remaining accounts without marking them complete',async()=>{
 const c=new AbortController(),outcomes:ImportOutcome[]=[];
 const chess:typeof import('./importers').importChessCom=async()=>{c.abort();};
 const lichess=vi.fn(async()=>{});
 await updateAccounts(accounts,c.signal,async()=>0,()=>{},r=>outcomes.push(r),{chess,lichess});
 expect(outcomes.map(r=>r.status)).toEqual(['cancelled']);expect(lichess).not.toHaveBeenCalled();
});
