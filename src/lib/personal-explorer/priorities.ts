import {DEFAULT_POSITION} from 'chess.js';
import {positionKey} from '$lib/opening-catalogue/catalogue';
import {validateLine,type Line,type Color} from '$lib/repertoire/model';
import {mastery,type DrillEvent} from '$lib/repertoire/mastery';
import {winPctFor} from '$lib/review/accuracy';
import type {SavedReport} from '$lib/bulk-analysis/model';
import {generatePuzzles} from '$lib/personal-puzzles/model';
import type {Index,MoveStats,OpeningExample} from './index';

type PreparedLine={id:string;name:string;needsPractice:boolean};
type Point={fen:string;path:string[];moves:Map<string,string>;lines:Map<string,PreparedLine>};
type Example=OpeningExample&{loss:number;quality:string;best:string|null};
export type Priority=MoveStats&{key:string;fen:string;path:string[];prepared:string[];deviation:boolean;positionGames:number;lines:PreparedLine[];graded:number;errors:number;loss:number;example?:Example;puzzleId?:string;priority:number};
const severe=new Set(['miss','mistake','blunder']);
const graded=new Set(['great','best','excellent','good','inaccuracy',...severe]);
const rowKey=(key:string,uci:string)=>key+'|'+uci;

// All observed decisions at prepared positions, not just each game's first gap.
// Reports must already be signature-verified and restricted to the indexed games.
export function repertoirePriorities(index:Index,lines:Line[],color:Color,reports:ReadonlyMap<string,SavedReport>,events:DrillEvent[],now:number,maxPlies:number,minGames=2){
 const points=new Map<string,Point>();
 for(const line of lines){
  if(line.color!==color)continue;
  try{
   const parsed=validateLine(line);if(parsed.start!==DEFAULT_POSITION)continue;
   const recall=mastery(line,events,now),info={id:line.id,name:line.name,needsPractice:recall.status==='Needs practice'};
   for(let i=0;i<Math.min(parsed.steps.length,maxPlies);i++){
    const m=parsed.steps[i];if(m.color!==color)continue;
    const key=positionKey(m.before),path=parsed.steps.slice(0,i).map(s=>s.uci);
    const p=points.get(key)||{fen:m.before,path,moves:new Map<string,string>(),lines:new Map<string,PreparedLine>()};
    if(path.length<p.path.length){p.path=path;p.fen=m.before;}
    p.moves.set(m.uci,m.san);p.lines.set(line.id,info);points.set(key,p);
   }
  }catch{/* Skip invalid saved lines. */}
 }
 const rows=new Map<string,Priority>();
 for(const [key,p] of points){
  const position=index.positions.get(key);if(!position)continue;
  for(const m of position.moves.values()){
   if(m.games<minGames)continue;
   const id=rowKey(key,m.uci);
   rows.set(id,{...m,key:id,fen:p.fen,path:p.path,prepared:[...p.moves.values()].sort(),deviation:!p.moves.has(m.uci),positionGames:position.games,lines:[...p.lines.values()].sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id)),graded:0,errors:0,loss:0,priority:0});
  }
 }
 for(const [gameId,saved] of reports){
  if(saved.gameId!==gameId)continue;
  const seen=new Set<string>();
  for(let i=0;i<Math.min(saved.moves.length,maxPlies);i++){
   const m=saved.moves[i],key=positionKey(m.fenBefore);
   if(seen.has(key))continue;seen.add(key);
   if(m.fenBefore.split(' ')[1]!== (color==='white'?'w':'b'))continue;
   const row=rows.get(rowKey(key,m.uci)),r=saved.report.moves[i],before=saved.report.evals[i],after=saved.report.evals[i+1];
   if(!row||!r||!before||!after||!graded.has(r.quality))continue;
   const loss=Math.max(0,winPctFor(before,color)-winPctFor(after,color));
   if(!Number.isFinite(loss))continue;
   row.graded++;
   if(severe.has(r.quality)){
    row.errors++;row.loss+=loss;
    const e={gameId,ply:i,fen:m.fenBefore,loss,quality:r.quality,best:before.bestUci};
    if(!row.example||e.loss>row.example.loss||e.loss===row.example.loss&&e.gameId<row.example.gameId)row.example=e;
   }
  }
 }
 const ranked=[...rows.values()].filter(r=>r.deviation||r.errors>=minGames);
 for(const r of ranked){
  // Frequency and error evidence are distinct. Recall is line-wide, not a
  // diagnosis of a particular move. Cap each term so rare large losses don't dominate.
  r.priority=Math.min(r.games,100)*0.25+(r.deviation?10*r.games/r.positionGames:0)+Math.min(r.errors,20)*3+(r.errors?Math.min(20,r.loss/r.errors)/2:0)+(r.lines.some(l=>l.needsPractice)?2:0);
 }
 ranked.sort((a,b)=>b.priority-a.priority||b.games-a.games||a.key.localeCompare(b.key));
 // Resolve exact puzzle IDs only for displayed evidence; reuse the existing
 // generator so links agree with personal puzzle availability. Bound temporary work.
 const generated=new Map<string,Set<string>>();
 for(const r of ranked.slice(0,50)){
  const e=r.example;if(!e?.best)continue;
  let ids=generated.get(e.gameId);
  if(!ids){const saved=reports.get(e.gameId);if(!saved)continue;ids=new Set(generatePuzzles([{saved,color}]).map(p=>p.id));generated.set(e.gameId,ids);}
  const id=positionKey(r.fen)+'|'+e.best;if(ids.has(id))r.puzzleId=id;
 }
 return ranked;
}
