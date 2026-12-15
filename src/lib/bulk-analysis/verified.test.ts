import {describe,it,expect} from 'vitest';
import {cachedSignature,verifiedReports,bestReports} from './verified';
import {reportId,signature,VERSION,type SavedReport,type Quality} from './model';
import type {Game} from '$lib/personal-history/history';
import {pgnToMoves} from '$lib/pgn';
import {matchingReports} from '$lib/backup/model';
const g=(id:string,pgn='1. e4 *'):Game=>({id,pgn,source:'pgn',white:'Me',black:'Other',date:'2026.12.01',result:'*',opening:'',eco:'',url:'',importedAt:0});
async function report(game:Game,quality:Quality):Promise<SavedReport>{const moves=pgnToMoves(game.pgn);return {id:reportId(game.id,quality),gameId:game.id,signature:await signature(game),quality,version:VERSION,completedAt:1,moves,report:{evals:Array.from({length:moves.length+1},()=>({cp:0,bestUci:null,pv:[]})),moves:moves.map((m,ply)=>({ply,san:m.san,quality:'good',accuracy:100,winPctAfter:50})),accuracy:{white:100,black:100},counts:{white:{},black:{}}}};}
describe('verified report pipeline',()=>{
 it('reuses exact PGN digests but not edited games',async()=>{const a=g('a');const first=cachedSignature(a);expect(cachedSignature({...a})).toBe(first);expect(await cachedSignature(g('a','1. d4 *'))).not.toBe(await first);});
 it('rejects stale, mismatched and orphan reports and chooses highest quality',async()=>{const a=g('a'),b=g('b'),quick=await report(a,100),deep=await report(a,800),stale=await report(g('a','1. d4 *'),300),orphan=await report(b,100);const result=await verifiedReports([a],[quick,deep,stale,orphan,{...quick,id:'bad'}]);expect(result).toEqual([quick,deep]);expect(bestReports(result).get('a')).toEqual(deep);});
 it('can stop before hashing a batch',async()=>{const a=g('a');expect(await verifiedReports([a],[await report(a,100)],()=>true)).toEqual([]);});
});

it('rejects a legal but different move sequence with the correct original signature',async()=>{
 const original=g('a','1. e4 e5 *'),good=await report(original,100);
 const wrong=await report(g('a','1. d4 d5 *'),300);
 wrong.signature=good.signature;
 expect(await verifiedReports([original],[wrong,good])).toEqual([good]);
 expect(await matchingReports([wrong,good],[original])).toEqual([good]);
});
it('rejects truncated reports, modified positions and misaligned grades despite matching hashes',async()=>{
 const original=g('a','1. e4 e5 *'),good=await report(original,100);
 const short={...good,moves:good.moves.slice(0,1),report:{...good.report,moves:good.report.moves.slice(0,1),evals:good.report.evals.slice(0,2)}};
 const badFen={...good,moves:good.moves.map((m,i)=>i===0?{...m,fenAfter:m.fenBefore}:m)};
 const badGrade={...good,report:{...good.report,moves:good.report.moves.map((m,i)=>i===0?{...m,san:'d4'}:m)}};
 expect(await verifiedReports([original],[short,badFen,badGrade,good])).toEqual([good]);
});
it('accepts an exact legal custom-position line without assuming White moves first',async()=>{
 const original=g('custom','[SetUp "1"]\n[FEN "7k/8/8/8/8/8/4P3/K7 b - - 0 1"]\n\n1... Kh7 *');
 const good=await report(original,800);
 expect(await verifiedReports([original],[good])).toEqual([good]);
});
