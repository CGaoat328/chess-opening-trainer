import {tags,type Game} from '$lib/personal-history/history';
import {owner,outcome,speedOf,counts,type Counts} from '$lib/personal-explorer/index';
import type {Account} from '$lib/personal-history/accounts';
import {sideOf,type SavedReport} from '$lib/bulk-analysis/model';
import {phase,type Example} from '$lib/bulk-analysis/weaknesses';
import {winPctFor} from '$lib/review/accuracy';
import {gameDay} from './model';

export const DIMENSIONS=['account','color','speed','rating','month'] as const;
export type Dimension=(typeof DIMENSIONS)[number];
export type PerformanceRow=Counts&{key:string;label:string;verified:number;pending:number;unverified:number;graded:number;errors:number};
export type PhaseRow={label:string;games:number;graded:number;errors:number;loss:number;examples:Example[]};
const errorLabels=new Set(['miss','mistake','blunder']);
const gradedLabels=new Set(['great','best','excellent','good','inaccuracy',...errorLabels]);

// Inputs are the already reconciled personal games and the highest-quality verified
// report per game. Counts describe observed records, not the complete online history.
export function performance(games:Game[],accounts:Account[],best:ReadonlyMap<string,SavedReport>,storedIds:ReadonlySet<string>,now:number){
 const dimensions=Object.fromEntries(DIMENSIONS.map(d=>[d,new Map<string,PerformanceRow>()])) as Record<Dimension,Map<string,PerformanceRow>>;
 const phases=new Map<string,PhaseRow>(),qualityCounts={100:0,300:0,800:0};
 const today=new Date(now).toISOString().slice(0,10);
 let unknownDate=0;
 for(const g of games){
  const color=owner(g,accounts);if(color!=='white'&&color!=='black')continue;
  const name=(color==='white'?g.white:g.black).toLowerCase(),h=tags(g.pgn),raw=color==='white'?h.WhiteElo:h.BlackElo;
  const rating=raw&&/^\d{1,4}$/.test(raw)&&Number(raw)>0&&Number(raw)<=4000?Number(raw):null;
  const band=rating===null?'Unknown / untagged':Math.floor(rating/200)*200+'–'+(Math.floor(rating/200)*200+199);
  const day=gameDay(g.date),month=day&&day<=today?day.slice(0,7):'Unknown / future';
  if(month==='Unknown / future')unknownDate++;
  const saved=best.get(g.id),result=outcome(g,color);
  let graded=0,errors=0;
  if(saved){
   qualityCounts[saved.quality]++;
   const seenPhases=new Set<string>();
   for(let i=0;i<saved.moves.length;i++){
    const m=saved.moves[i],r=saved.report.moves[i],before=saved.report.evals[i],after=saved.report.evals[i+1];
    if(sideOf(m)!==color||!r||!before||!after||!gradedLabels.has(r.quality))continue;
    const label=phase(m.fenBefore,i),row=phases.get(label)||{label,games:0,graded:0,errors:0,loss:0,examples:[]};
    if(!seenPhases.has(label)){row.games++;seenPhases.add(label);}
    graded++;row.graded++;
    if(errorLabels.has(r.quality)){
     const loss=Math.max(0,winPctFor(before,color)-winPctFor(after,color));
     errors++;row.errors++;row.loss+=loss;
     row.examples.push({gameId:g.id,ply:i,fen:m.fenBefore,played:m.san,best:before.bestUci,loss,quality:r.quality});
     row.examples.sort((a,b)=>b.loss-a.loss||a.gameId.localeCompare(b.gameId)||a.ply-b.ply);
     if(row.examples.length>3)row.examples.pop();
    }
    phases.set(label,row);
   }
  }
  const labels:Record<Dimension,string>={account:g.source+' · '+name,color,speed:speedOf(g),rating:g.source+' · '+speedOf(g)+' · '+band,month};
  for(const d of DIMENSIONS){
   const label=labels[d],map=dimensions[d],row=map.get(label)||{...counts(),key:label,label,verified:0,pending:0,unverified:0,graded:0,errors:0};
   row.games++;if(result==='win')row.wins++;else if(result==='draw')row.draws++;else if(result==='loss')row.losses++;else row.unknown++;
   if(saved)row.verified++;else if(storedIds.has(g.id))row.unverified++;else row.pending++;
   row.graded+=graded;row.errors+=errors;map.set(label,row);
  }
 }
 const groups=Object.fromEntries(DIMENSIONS.map(d=>[d,[...dimensions[d].values()].sort((a,b)=>b.games-a.games||a.label.localeCompare(b.label))])) as Record<Dimension,PerformanceRow[]>;
 return {groups,phases:['Opening','Middlegame','Endgame'].flatMap(label=>{const row=phases.get(label);return row?[row]:[];}),qualityCounts,unknownDate};
}
