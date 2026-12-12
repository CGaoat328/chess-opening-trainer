import {describe,it,expect} from 'vitest';
import {cachedSignature,verifiedReports,bestReports} from './verified';
import {reportId,signature,VERSION,type SavedReport,type Quality} from './model';
import type {Game} from '$lib/personal-history/history';
const g=(id:string,pgn='1. e4 *'):Game=>({id,pgn,source:'pgn',white:'Me',black:'Other',date:'2026.12.01',result:'*',opening:'',eco:'',url:'',importedAt:0});
async function report(game:Game,quality:Quality):Promise<SavedReport>{return {id:reportId(game.id,quality),gameId:game.id,signature:await signature(game),quality,version:VERSION,completedAt:1,moves:[],report:{evals:[{cp:0,bestUci:null,pv:[]}],moves:[],accuracy:{white:0,black:0},counts:{white:{},black:{}}}};}
describe('verified report pipeline',()=>{
 it('reuses exact PGN digests but not edited games',async()=>{const a=g('a');const first=cachedSignature(a);expect(cachedSignature({...a})).toBe(first);expect(await cachedSignature(g('a','1. d4 *'))).not.toBe(await first);});
 it('rejects stale, mismatched and orphan reports and chooses highest quality',async()=>{const a=g('a'),b=g('b'),quick=await report(a,100),deep=await report(a,800),stale=await report(g('a','1. d4 *'),300),orphan=await report(b,100);const result=await verifiedReports([a],[quick,deep,stale,orphan,{...quick,id:'bad'}]);expect(result).toEqual([quick,deep]);expect(bestReports(result).get('a')).toEqual(deep);});
 it('can stop before hashing a batch',async()=>{const a=g('a');expect(await verifiedReports([a],[await report(a,100)],()=>true)).toEqual([]);});
});
