// SPDX-License-Identifier: GPL-3.0-or-later
// Development-only report transfer. Reports cannot be attached to a different
// original, quality or classifier version. No network or automatic writes.
import {Chess} from 'chess.js';
import {parsePgn} from '$lib/pgn';
import type {Game} from '$lib/personal-history/history';
import {signature,reportId,validReport,VERSION,type SavedReport} from '$lib/bulk-analysis/model';
import {buildGameReport,type PositionEval} from '$lib/review/analyse';
import {terminalEval} from '$lib/terminal';
import {encodeGame} from './game-record';
import {keyOf,type Snapshot,type Value} from './protocol';
const MAX_BYTES=2097152,MAX_PLIES=1024;
const grades=['book','great','best','excellent','good','inaccuracy','miss','mistake','blunder'];
function bounded(text:string){if(new TextEncoder().encode(text).length>MAX_BYTES)throw Error('Report exceeds sync limit');return text;}
function canonical(value:unknown):string{
 // Stable across insertion order, omits undefined exactly as JSON does.
 return JSON.stringify(value,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
}
function score(e:{cp?:number;mate?:number}){
 return e&&((Number.isSafeInteger(e.cp)&&e.mate===undefined&&Math.abs(e.cp!)<=100000)||(e.cp===undefined&&Number.isSafeInteger(e.mate)&&e.mate!==0&&Math.abs(e.mate!)<=10000));
}
function validateEval(e:PositionEval,fen:string){
 if(!score(e)||!Array.isArray(e.pv)||e.pv.length>128||e.second!==undefined&&!score(e.second))throw Error('Invalid report evaluation');
 const terminal=terminalEval(fen);
 if(terminal){
  if(e.bestUci!==null||e.pv.length||e.second!==undefined||e.cp!==terminal.cp||e.mate!==terminal.mate)throw Error('Invalid terminal evaluation');
  return;
 }
 if(typeof e.bestUci!=='string'||e.pv[0]!==e.bestUci)throw Error('Missing engine principal variation');
 const chess=new Chess(fen);
 for(const uci of e.pv){
  if(typeof uci!=='string'||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci))throw Error('Invalid engine move');
  chess.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});
 }
}
export async function encodeReport(item:SavedReport,game:Game):Promise<string>{
 // Same eligibility as the original-game pilot.
 await encodeGame(game);
 if(!item||item.gameId!==game.id||![100,300,800].includes(item.quality)||item.version!==VERSION||item.id!==reportId(game.id,item.quality)||!Number.isSafeInteger(item.completedAt)||item.completedAt<0)throw Error('Report identity or version mismatch');
 keyOf({kind:'report',id:item.id});
 const payload=bounded(canonical(item));
 const moves=parsePgn(game.pgn).moves;
 if(!moves.length||moves.length>MAX_PLIES||canonical(moves)!==canonical(item.moves)||!validReport(item,await signature(game),item.quality))throw Error('Report does not match the original game');
 for(const [i,e] of item.report.evals.entries())validateEval(e,i===0?moves[0].fenBefore:moves[i-1].fenAfter);
 let book=0;
 for(const [i,m] of item.report.moves.entries()){
  if(!grades.includes(m.quality)||m.ply!==i||m.san!==moves[i].san)throw Error('Invalid move report');
  if(m.quality==='book'){if(i!==book)throw Error('Invalid book prefix');book++;}
 }
 // Reproduce the derived scores/grades/explanations using this classifier.
 // Engine values themselves are supplied data, not authenticated engine runs.
 const rebuilt=buildGameReport(moves,item.report.evals,book);
 if(canonical(rebuilt)!==canonical(item.report))throw Error('Report totals or derived annotations differ');
 return payload;
}
export async function decodeReport(id:string,value:Value,game:Game):Promise<SavedReport|null>{
 keyOf({kind:'report',id});
 if(value.deleted===true)return null;
 if(value.deleted!==false||typeof value.payload!=='string')throw Error('Invalid report value');
 const item=JSON.parse(bounded(value.payload)) as SavedReport;
 if(!item||item.id!==id||await encodeReport(item,game)!==value.payload)throw Error('Noncanonical or mismatched report');
 return item;
}
export async function planReportDownload(snapshot:Snapshot,game:Game|undefined,existing?:SavedReport){
 if(snapshot.kind!=='report'||!Number.isSafeInteger(snapshot.revision)||snapshot.revision<1)throw Error('Invalid report snapshot');
 keyOf(snapshot);
 if(snapshot.value.deleted)return {status:'tombstone' as const,id:snapshot.id};
 if(!game)return {status:'missing-original' as const,id:snapshot.id};
 const report=await decodeReport(snapshot.id,snapshot.value,game);
 if(!report)throw Error('Unexpected deleted report');
 if(!existing)return {status:'missing' as const,report};
 if(existing.id!==snapshot.id)throw Error('Local report key mismatch');
 try{
  await encodeReport(existing,game);
  // Different completion dates alone are not a conflict.
  if(canonical({...existing,completedAt:0})===canonical({...report,completedAt:0}))return {status:'identical' as const,id:snapshot.id};
 }catch{/* Preserve unsupported or stale local reports for explicit review. */}
 return {status:'conflict' as const,local:existing,remote:report};
}
