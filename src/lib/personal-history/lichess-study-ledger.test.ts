import {expect,it,vi} from 'vitest';
import {trackPrivateStudy,readTransfers,overlappingTransfers,transferKey} from './lichess-study-ledger';
import type {StudyPack} from './lichess-study';
const pack:StudyPack={ids:['game-a','game-b'],pgn:'1. e4 *\n\n1. d4 *',bytes:17,titles:['A','B']};
const json=(v:unknown)=>new Response(JSON.stringify(v),{status:200});
function memory(){const values=new Map<string,string>();return {getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);}};}
it('records confirmed transfers and prevents overlapping uploads on the same account after reload',async()=>{
 const store=memory(),mock=vi.fn<typeof fetch>().mockResolvedValueOnce(json({username:'Owner'})).mockResolvedValueOnce(json({id:'Study123'})).mockResolvedValueOnce(json({chapters:[{id:'Chapter1'},{id:'Chapter2'}],error:null}));
 await trackPrivateStudy(store,pack,'My study','Owner','secret-token',()=>{},mock);
 const rows=readTransfers(store);
 expect(rows[0]).toMatchObject({account:'owner',state:'complete',studyId:'Study123',chapterIds:['Chapter1','Chapter2']});
 expect(store.getItem(transferKey)).not.toContain('secret-token');expect(store.getItem(transferKey)).not.toContain(pack.pgn);
 const overlap={...pack,ids:['game-b','game-c']};
 await expect(trackPrivateStudy(store,overlap,'Other study','OWNER','token',()=>{},mock)).rejects.toThrow('already have');
 expect(mock).toHaveBeenCalledTimes(3);
 expect(overlappingTransfers(rows,'another',pack.ids)).toHaveLength(0);
});
it('retains a reservation if create may have committed without a response',async()=>{
 const store=memory(),mock=vi.fn<typeof fetch>().mockResolvedValueOnce(json({username:'Owner'})).mockRejectedValueOnce(Error('network'));
 await expect(trackPrivateStudy(store,pack,'Study','Owner','token',()=>{},mock)).rejects.toThrow();
 expect(readTransfers(store)[0].state).toBe('reserved');
 await expect(trackPrivateStudy(store,pack,'Study','owner','token',()=>{},mock)).rejects.toThrow('unresolved attempt');
 expect(mock).toHaveBeenCalledTimes(2);
});
it('does not reserve when account verification fails or storage is unavailable',async()=>{
 const store=memory(),bad=vi.fn<typeof fetch>().mockResolvedValueOnce(json({username:'Other'}));
 await expect(trackPrivateStudy(store,pack,'Study','Owner','token',()=>{},bad)).rejects.toThrow('different account');
 expect(readTransfers(store)).toEqual([]);
 const broken={...store,setItem(){throw Error('quota');}},mock=vi.fn<typeof fetch>().mockResolvedValueOnce(json({username:'Owner'}));
 await expect(trackPrivateStudy(broken,pack,'Study','Owner','token',()=>{},mock)).rejects.toThrow('quota');
 expect(mock).toHaveBeenCalledTimes(1);
});
it('fails closed for corrupt ledger rather than erasing history',async()=>{
 const store=memory();store.setItem(transferKey,'{"corrupt":true}');
 const mock=vi.fn<typeof fetch>();
 await expect(trackPrivateStudy(store,pack,'Study','Owner','token',()=>{},mock)).rejects.toThrow('validated');
 expect(mock).not.toHaveBeenCalled();
});
