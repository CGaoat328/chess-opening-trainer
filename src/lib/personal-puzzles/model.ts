import {Chess} from 'chess.js';
import {positionKey} from '$lib/opening-catalogue/catalogue';
import {sideOf, type SavedReport} from '$lib/bulk-analysis/model';
import {winPctFor} from '$lib/review/accuracy';
import {linePatterns,missedCapture} from '$lib/trainer/line-patterns';
import {detectMotif,motifText} from '$lib/trainer/explain';
import type {Color} from '$lib/game.svelte';
export const THEMES:Record<string,string>={'allows-mate':'Allowed checkmate','missed-mate':'Missed checkmate','hangs-piece':'Hanging piece','fork':'Opponent fork','loses-material':'Material loss','absolute-pin':'Opponent absolute pin','king-skewer':'Opponent king skewer','discovered-check':'Opponent discovered check','missed-capture':'Missed higher-value capture','opponent-capture':'Opponent capture','unclassified':'Other decision'};
export type Puzzle={id:string;gameId:string;ply:number;fen:string;color:Color;played:string;playedUci?:string;best:string;bestSan:string;pv:string[];refutation:string[];theme:string;reason:string;loss:number;quality:number;occurrences:number};
export function generatePuzzles(items:{saved:SavedReport;color:Color}[]):Puzzle[]{
 const result=new Map<string,Puzzle>();
 for(const {saved,color} of items)for(let i=0;i<saved.moves.length;i++){
  const m=saved.moves[i],r=saved.report.moves[i],before=saved.report.evals[i],after=saved.report.evals[i+1];
  if(sideOf(m)!==color||!r||!before||!after||!['miss','mistake','blunder'].includes(r.quality)||!before.bestUci||before.bestUci===m.uci)continue;
  try{
   const c=new Chess(m.fenBefore),best=before.bestUci,bestSan=c.move({from:best.slice(0,2),to:best.slice(2,4),promotion:best[4]}).san;
   const id=positionKey(m.fenBefore)+'|'+best,previous=result.get(id);
   const loss=Math.max(0,winPctFor(before,color)-winPctFor(after,color));
   const motif=r.explain?.motif||detectMotif(m,before,after,color);
   const patterns=linePatterns(m.fenAfter,after.pv||[]);const extra=patterns.find(p=>p!=='opponent-capture')||(missedCapture(m.fenBefore,best,m.uci)?'missed-capture':undefined)||patterns[0];
   const puzzle:Puzzle={id,gameId:saved.gameId,ply:i,fen:m.fenBefore,color,played:m.san,playedUci:m.uci,best,bestSan,pv:before.pv[0]===best?before.pv:[best],refutation:after.pv||[],theme:motif&&motif.kind!=='loses-material'?motif.kind:extra||motif?.kind||'unclassified',reason:r.explain?.reason||motifText(motif,color)||'',loss,quality:saved.quality,occurrences:(previous?.occurrences||0)+1};
   if(!previous||puzzle.quality>previous.quality||(puzzle.quality===previous.quality&&loss>previous.loss))result.set(id,puzzle);else result.set(id,{...previous,occurrences:puzzle.occurrences});
  }catch{/* Invalid or stale engine recommendations are not exercises. */}
 }
 return [...result.values()].sort((a,b)=>b.occurrences-a.occurrences||b.loss-a.loss);
}
export function themeCounts(puzzles:Puzzle[]){const out=new Map<string,{theme:string;positions:number;occurrences:number}>();for(const p of puzzles){const item=out.get(p.theme)||{theme:p.theme,positions:0,occurrences:0};item.positions++;item.occurrences+=p.occurrences;out.set(p.theme,item);}return [...out.values()].sort((a,b)=>b.occurrences-a.occurrences);}
