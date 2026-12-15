// Observed tactical evidence from existing reports, not an engine search or
// a proprietary rating/classification. All counts are scoped to the owner.
import {Chess} from 'chess.js';
import type {SavedReport} from '$lib/bulk-analysis/model';
import {sideOf} from '$lib/bulk-analysis/model';
import type {Color} from '$lib/game.svelte';
import {winPctFor} from '$lib/review/accuracy';
import {generatePuzzles,themeCounts,THEMES} from '$lib/personal-puzzles/model';
import type {PositionEval} from '$lib/review/analyse';
const value:Record<string,number>={p:1,n:3,b:3,r:5,q:9,k:0};
function material(c:Chess,side:Color){
 const own=side==='white'?'w':'b';
 return c.board().flat().reduce((n,p)=>n+(p?(p.color===own?1:-1)*value[p.type]:0),0);
}
function usable(e:PositionEval|undefined){
 return !!e&&(e.mate!==undefined?Number.isFinite(e.mate)&&e.mate!==0:Number.isFinite(e.cp));
}
// Conservative candidate: engine best, a sizeable material concession on
// the opponent's principal response, no large drop, and not already crushing.
// A candidate is explicitly not a confirmed brilliant move.
export function sacrificeCandidate(saved:SavedReport,ply:number,side:Color){
 const m=saved.moves[ply],grade=saved.report.moves[ply],before=saved.report.evals[ply],after=saved.report.evals[ply+1];
 if(!m||sideOf(m)!==side||!grade||!['best','great'].includes(grade.quality)||!usable(before)||!usable(after)||before.bestUci!==m.uci||!after.pv?.length||after.bestUci!==after.pv[0]||!usable(before.second?{...before.second,bestUci:null,pv:[]}:undefined))return null;
 const start=winPctFor(before,side),end=winPctFor(after,side);
 if(start<35||start>85||end<40||start-end>3||start-winPctFor(before.second!,side)<5)return null;
 try{
  const chess=new Chess(m.fenBefore),initial=material(chess,side);
  const played=chess.move({from:m.uci.slice(0,2),to:m.uci.slice(2,4),promotion:m.uci[4]});
  if(played.after!==m.fenAfter)return null;
  const uci=after.pv[0],response=chess.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});
  const concession=initial-material(chess,side);
  if(!response.captured||value[response.captured]<3||concession<2)return null;
  return {gameId:saved.gameId,ply,fen:m.fenBefore,side,san:m.san,reply:response.san,concession,modelDrop:Math.max(0,start-end),quality:saved.quality};
 }catch{return null;}
}
export function tacticalEvidence(items:{saved:SavedReport;color:Color}[]){
 const unique=[...new Map(items.map(item=>[item.saved.gameId,item])).values()];
 const puzzles=generatePuzzles(unique);
 const themes=themeCounts(puzzles).map(t=>({...t,label:THEMES[t.theme]||'Other decision',examples:puzzles.filter(p=>p.theme===t.theme).slice(0,3)}));
 const sacrifices=unique.flatMap(({saved,color})=>saved.moves.flatMap((_,i)=>{
  const candidate=sacrificeCandidate(saved,i,color);return candidate?[candidate]:[];
 }));
 return {themes,positions:puzzles.length,occurrences:puzzles.reduce((n,p)=>n+p.occurrences,0),sacrifices};
}
