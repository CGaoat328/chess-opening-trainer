import {validReviewEvent,cleanReview,type ReviewEvent} from '$lib/personal-puzzles/events';
import {validEvent,isClean,type DrillEvent} from '$lib/repertoire/mastery';
import {owner,outcome,speedOf,counts,type Counts} from '$lib/personal-explorer/index';
import type {Game} from '$lib/personal-history/history';
import type {Account} from '$lib/personal-history/accounts';
import {sideOf,type SavedReport} from '$lib/bulk-analysis/model';
import {phase} from '$lib/bulk-analysis/weaknesses';
import {gameDay} from './model';

const DAY=86400000;
const date=(at:number)=>new Date(at).toISOString().slice(0,10);
const severe=new Set(['miss','mistake','blunder']);
const graded=new Set(['great','best','excellent','good','inaccuracy',...severe]);
export type Pair={matched:number;priorClean:number;recentClean:number;improved:number;regressed:number;unchanged:number};
export type PeriodCounts=Counts&{verified:number};
export type ErrorCounts={games:number;graded:number;errors:number};
type OpeningRow={key:string;opening:string;source:string;username:string;speed:string;color:string;prior:PeriodCounts;recent:PeriodCounts};
type ErrorRow={key:string;phase:string;quality:number;source:string;username:string;speed:string;color:string;prior:ErrorCounts;recent:ErrorCounts};
type DayRow={day:string;reviews:number;clean:number;drills:number;cleanDrills:number};
const outcomes=():PeriodCounts=>({...counts(),verified:0});
const errors=():ErrorCounts=>({games:0,graded:0,errors:0});
function paired<T extends {id:string}>(events:T[],key:(e:T)=>string,time:(e:T)=>number,clean:(e:T)=>boolean,period:(at:number)=>'prior'|'recent'|null):Pair{
 const maps={prior:new Map<string,T>(),recent:new Map<string,T>()};
 for(const e of events){
  const p=period(time(e));if(!p)continue;
  const k=key(e),old=maps[p].get(k);
  if(!old||time(e)<time(old)||time(e)===time(old)&&e.id<old.id)maps[p].set(k,e);
 }
 const r:Pair={matched:0,priorClean:0,recentClean:0,improved:0,regressed:0,unchanged:0};
 for(const [k,a] of maps.prior){
  const b=maps.recent.get(k);if(!b)continue;
  const x=clean(a),y=clean(b);r.matched++;r.priorClean+=Number(x);r.recentClean+=Number(y);
  if(x===y)r.unchanged++;else if(y)r.improved++;else r.regressed++;
 }
 return r;
}
// Duplicate transferred event IDs count once. Conflicting copies are excluded
// rather than choosing one arbitrarily. Event histories remain unmodified.
function unique<T extends {id:string}>(events:T[],valid:(x:unknown)=>boolean,identity:(e:T)=>string){
 const map=new Map<string,T>(),conflicts=new Set<string>();
 for(const e of events){if(!valid(e))continue;const old=map.get(e.id);if(old&&identity(old)!==identity(e))conflicts.add(e.id);else if(!old)map.set(e.id,e);}
 return [...map.values()].filter(e=>!conflicts.has(e.id));
}
export function progressTrends(games:Game[],accounts:Account[],best:ReadonlyMap<string,SavedReport>,reviews:ReviewEvent[],drills:DrillEvent[],now:number){
 const today=date(now),recentStart=date(now-29*DAY),priorStart=date(now-59*DAY),priorEnd=date(now-30*DAY);
 const dayPeriod=(day:string):'prior'|'recent'|null=>day>=recentStart&&day<=today?'recent':day>=priorStart&&day<=priorEnd?'prior':null;
 const period=(at:number)=>at<=now?dayPeriod(date(at)):null;
 const rs=unique(reviews,validReviewEvent,e=>JSON.stringify([e.puzzleId,e.at,e.grade,e.solved,e.wrong,e.hints,e.mode,e.decisions,e.alternatives]));
 const ds=unique(drills,validEvent,e=>JSON.stringify([e.lineId,e.fingerprint,e.completedAt,e.wrong,e.hints,e.backtracks]));
 const days=new Map<string,DayRow>();for(let i=29;i>=0;i--){const day=date(now-i*DAY);days.set(day,{day,reviews:0,clean:0,drills:0,cleanDrills:0});}
 for(const e of rs){if(e.at>now)continue;const d=days.get(date(e.at));if(d){d.reviews++;d.clean+=Number(cleanReview(e));}}
 for(const e of ds){if(e.completedAt>now)continue;const d=days.get(date(e.completedAt));if(d){d.drills++;d.cleanDrills+=Number(isClean(e));}}
 const puzzlePair=paired(rs,e=>JSON.stringify([e.puzzleId,e.mode??'legacy',e.decisions??null]),e=>e.at,cleanReview,period);
 const drillPair=paired(ds,e=>JSON.stringify([e.lineId,e.fingerprint]),e=>e.completedAt,isClean,period);
 const openings=new Map<string,OpeningRow>(),errorGroups=new Map<string,ErrorRow>();let excludedDates=0;
 for(const g of games){
  const color=owner(g,accounts);if(color!=='white'&&color!=='black'||g.variant==='checkers')continue;
  const day=gameDay(g.date);if(!day||day>today){excludedDates++;continue;}const p=dayPeriod(day);if(!p)continue;
  const source=g.source,username=(color==='white'?g.white:g.black).toLowerCase(),speed=speedOf(g),opening=g.opening.trim()||g.eco.trim()||'Unclassified';
  const key=JSON.stringify([source,username,speed,color,opening]);
  const row=openings.get(key)||{key,opening,source,username,speed,color,prior:outcomes(),recent:outcomes()};
  const count=row[p],result=outcome(g,color);count.games++;if(result==='win')count.wins++;else if(result==='draw')count.draws++;else if(result==='loss')count.losses++;else count.unknown++;
  const report=best.get(g.id);if(report){
   count.verified++;
   const seen=new Set<string>();
   for(let i=0;i<report.moves.length;i++){
    const m=report.moves[i],r=report.report.moves[i];if(sideOf(m)!==color||!r||!graded.has(r.quality)||!report.report.evals[i]||!report.report.evals[i+1])continue;
    const label=phase(m.fenBefore,i),k=JSON.stringify([source,username,speed,color,report.quality,label]);
    const entry=errorGroups.get(k)||{key:k,phase:label,quality:report.quality,source,username,speed,color,prior:errors(),recent:errors()};
    const n=entry[p];if(!seen.has(k)){n.games++;seen.add(k);}n.graded++;n.errors+=Number(severe.has(r.quality));errorGroups.set(k,entry);
   }
  }
  openings.set(key,row);
 }
 const openingRows=[...openings.values()].sort((a,b)=>b.recent.games+b.prior.games-a.recent.games-a.prior.games||a.key.localeCompare(b.key));
 const errorRows=[...errorGroups.values()].sort((a,b)=>b.recent.graded+b.prior.graded-a.recent.graded-a.prior.graded||a.key.localeCompare(b.key));
 return {today,recentStart,priorStart,priorEnd,puzzlePair,drillPair,days:[...days.values()],activeDays:[...days.values()].filter(d=>d.reviews+d.drills>0).length,openings:openingRows,errors:errorRows,excludedDates};
}
export function changePoints(a:number,an:number,b:number,bn:number,minimum=5){
 return an>=minimum&&bn>=minimum?100*(b/bn-a/an):null;
}
