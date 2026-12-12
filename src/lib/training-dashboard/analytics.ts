import {owner,outcome,speedOf,counts,type Counts} from '$lib/personal-explorer/index';
import type {Game} from '$lib/personal-history/history';
import type {Account} from '$lib/personal-history/accounts';
import {cleanReview,validReviewEvent,type ReviewEvent} from '$lib/personal-puzzles/events';
import {isClean,type DrillEvent} from '$lib/repertoire/mastery';
const DAY=86400000;
export function analytics(games:Game[],accounts:Account[],reviews:ReviewEvent[],drills:DrillEvent[],now:number){
 const today=new Date(now).toISOString().slice(0,10),recent=new Date(now-29*DAY).toISOString().slice(0,10),prior=new Date(now-59*DAY).toISOString().slice(0,10);
 const openings=new Map<string,Counts&{source:string;username:string;speed:string;color:string;opening:string}>();
 for(const g of games){const color=owner(g,accounts);if(color!=='white'&&color!=='black'||g.variant==='checkers')continue;
  const opening=g.opening.trim()||g.eco.trim()||'Unclassified',username=(color==='white'?g.white:g.black).toLowerCase(),speed=speedOf(g),key=JSON.stringify([g.source,username,speed,color,opening]);const row=openings.get(key)||{...counts(),source:g.source,username,speed,color,opening};
  row.games++;const result=outcome(g,color);if(result==='win')row.wins++;else if(result==='draw')row.draws++;else if(result==='loss')row.losses++;else row.unknown++;openings.set(key,row);
 }
 const periods=[{label:'Latest 30 UTC dates',start:recent,end:today},{label:'Previous 30 UTC dates',start:prior,end:new Date(now-30*DAY).toISOString().slice(0,10)}].map(p=>{
  const within=(at:number)=>{if(at>now)return false;const day=new Date(at).toISOString().slice(0,10);return day>=p.start&&day<=p.end;};
  const rs=reviews.filter(e=>validReviewEvent(e)&&within(e.at)),ds=drills.filter(e=>within(e.completedAt));
  return {...p,reviews:rs.length,clean:rs.filter(cleanReview).length,assisted:rs.filter(e=>e.solved&&!cleanReview(e)).length,unsolved:rs.filter(e=>!e.solved).length,drills:ds.length,cleanDrills:ds.filter(isClean).length};
 });
 return {openings:[...openings.values()].sort((a,b)=>b.games-a.games||a.opening.localeCompare(b.opening)).slice(0,100),periods,reviewEvents:reviews.filter(validReviewEvent).length};
}
