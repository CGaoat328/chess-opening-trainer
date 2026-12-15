import type {LibraryRow} from '$lib/personal-history/library';
import {score,counts,type Counts} from '$lib/personal-explorer/index';
import {sideOf,type Quality,type SavedReport} from '$lib/bulk-analysis/model';
import {phase} from '$lib/bulk-analysis/weaknesses';
import {winPctFor} from '$lib/review/accuracy';
import type {EvalScore} from '$lib/engine/uci';

export const MOVE_GRADES=['great','best','excellent','good','inaccuracy','miss','mistake','blunder'] as const;
export type MoveGrade=typeof MOVE_GRADES[number];
export type OutcomeExample={gameId:string;ply:number;fen:string;side:'white'|'black';result:'win'|'draw'|'loss';opponent:string;date:string};
const validGrade=(value:unknown):value is MoveGrade=>MOVE_GRADES.some(grade=>grade===value);
export type ErrorExample={gameId:string;ply:number;before:string;after:string;san:string;quality:string;loss:number;side:'white'|'black'};
export type MoveMetrics={moves:number;errors:number;misses:number;cpPairs:number;cpLoss:number;accuracySum:number;modelLoss:number;examples:ErrorExample[]};
export type Group=MoveMetrics&{key:string};
const empty=():MoveMetrics=>({moves:0,errors:0,misses:0,cpPairs:0,cpLoss:0,accuracySum:0,modelLoss:0,examples:[]});
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);
function scored(e:EvalScore|undefined):e is EvalScore{return !!e&&(e.mate!==undefined?finite(e.mate)&&e.mate!==0:finite(e.cp));}
function ownCp(e:EvalScore,side:'white'|'black'){return e.mate===undefined&&finite(e.cp)?e.cp*(side==='white'?1:-1):null;}
function result(c:Counts,r:string){c.games++;if(r==='win')c.wins++;else if(r==='loss')c.losses++;else if(r==='draw')c.draws++;else c.unknown++;}
export function engineMetrics(rows:LibraryRow[],verified:SavedReport[],quality:Quality){
 const byId=new Map(verified.filter(r=>r.quality===quality).map(r=>[r.gameId,r]));
 const total=empty(),phaseGroups=new Map<string,Group>(),openings=new Map<string,Group>(),numbers=new Map<string,Group>(),months=new Map<string,Group>();
 const advantage=counts(),disadvantage=counts(),seen=new Set<string>();let covered=0,book=0,ungraded=0;
 const qualityCounts=Object.fromEntries(MOVE_GRADES.map(grade=>[grade,0])) as Record<MoveGrade,number>;
 const comebackGames:OutcomeExample[]=[],lostAdvantageGames:OutcomeExample[]=[],savedDrawGames:OutcomeExample[]=[];

 function group(map:Map<string,Group>,key:string){let g=map.get(key);if(!g){g={key,...empty()};map.set(key,g);}return g;}
 for(const row of rows){
  if(row.game.variant==='checkers'||seen.has(row.game.id)||row.side!=='white'&&row.side!=='black')continue;
  seen.add(row.game.id);const saved=byId.get(row.game.id);if(!saved)continue;covered++;
  const side=row.side;let ahead:number|null=null,behind:number|null=null;
  for(const [i,m] of saved.moves.entries()){
   if(sideOf(m)!==side)continue;
   const grade=saved.report.moves[i],before=saved.report.evals[i],after=saved.report.evals[i+1];
   if(grade?.quality==='book'){book++;continue;}
   if(!grade||!validGrade(grade.quality)||!scored(before)||!scored(after)||!finite(grade.accuracy)||grade.accuracy<0||grade.accuracy>100){ungraded++;continue;}
   const b=ownCp(before,side),a=ownCp(after,side);
   // Mate scores remain usable for model-win loss but never become fictitious centipawns.
   if(ahead===null&&(b!==null?b>=200:before.mate!==undefined&&before.mate*(side==='white'?1:-1)>0))ahead=i;
   if(behind===null&&(b!==null?b<=-200:before.mate!==undefined&&before.mate*(side==='white'?1:-1)<0))behind=i;
   qualityCounts[grade.quality]++;
   const loss=Math.max(0,winPctFor(before,side)-winPctFor(after,side));
   const serious=['miss','mistake','blunder'].includes(grade.quality);
   const cp=b!==null&&a!==null?Math.max(0,b-a):null;
   const fullmove=Number(m.fenBefore.split(' ')[5]),label=Number.isInteger(fullmove)&&fullmove>0?(fullmove>=60?'60+':String(fullmove)):'Unknown';
   const targets=[total,group(phaseGroups,phase(m.fenBefore,i)),group(openings,row.game.opening||row.game.eco||'Unclassified'),group(numbers,label),group(months,row.date.slice(0,7)||'Undated')];
   for(const g of targets){
    g.moves++;g.accuracySum+=grade.accuracy;g.modelLoss+=loss;
    if(cp!==null){g.cpPairs++;g.cpLoss+=cp;}
    if(grade.quality==='miss')g.misses++;
    if(serious){g.errors++;if(g.examples.length<5||loss>g.examples[g.examples.length-1].loss){g.examples.push({gameId:saved.gameId,ply:i,before:m.fenBefore,after:m.fenAfter,san:m.san,quality:grade.quality,loss,side});g.examples.sort((a,b)=>b.loss-a.loss);if(g.examples.length>5)g.examples.pop();}}
   }
  }
  if(ahead!==null)result(advantage,row.result);
  if(behind!==null)result(disadvantage,row.result);
  const example=(ply:number,result:OutcomeExample['result']):OutcomeExample=>({gameId:row.game.id,ply,fen:saved.moves[ply].fenBefore,side,result,opponent:side==='white'?row.game.black:row.game.white,date:row.date});
  if(behind!==null&&row.result==='win')comebackGames.push(example(behind,'win'));
  if(behind!==null&&row.result==='draw')savedDrawGames.push(example(behind,'draw'));
  if(ahead!==null&&row.result==='loss')lostAdvantageGames.push(example(ahead,'loss'));
 }
 const ranked=(m:Map<string,Group>)=>[...m.values()].sort((a,b)=>b.errors-a.errors||b.moves-a.moves||a.key.localeCompare(b.key));
 const completed=(c:Counts)=>c.wins+c.draws+c.losses;
 const recommendation=ranked(phaseGroups).filter(g=>g.moves>=20&&g.errors>=3).sort((a,b)=>b.errors/b.moves-a.errors/a.moves)[0];
 return {eligible:seen.size,covered,book,ungraded,qualityCounts,comebackGames,lostAdvantageGames,savedDrawGames,total,phases:ranked(phaseGroups),openings:ranked(openings),numbers:[...numbers.values()].sort((a,b)=>(parseInt(a.key)||999)-(parseInt(b.key)||999)),months:[...months.values()].sort((a,b)=>a.key.localeCompare(b.key)),advantage,disadvantage,conversion:completed(advantage)?advantage.wins/completed(advantage):null,recovery:completed(disadvantage)?(disadvantage.wins+disadvantage.draws)/completed(disadvantage):null,advantageScore:score(advantage),recommendation};
}
