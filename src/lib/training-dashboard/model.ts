import {tags,type Game} from '$lib/personal-history/history';
import {owner,outcome,speedOf,counts,type Counts} from '$lib/personal-explorer/index';
import type {Account} from '$lib/personal-history/accounts';
import type {Puzzle} from '$lib/personal-puzzles/model';
import {dueOrder,type Progress} from '$lib/personal-puzzles/schedule';
export type RatingDay={date:string;average:number;min:number;max:number;games:number};
export type RatingSeries={key:string;source:string;username:string;speed:string;days:RatingDay[];games:number};
export function gameDay(date:string):string|null{const s=date.replaceAll('.','-');if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s?s:null;}
export function personalStats(games:Game[],accounts:Account[],now=Date.now()){
 const totals=counts(),recent=counts(),series=new Map<string,{source:string;username:string;speed:string;days:Map<string,{sum:number;min:number;max:number;games:number}>;games:number}>();
 const eligible:Game[]=[];const cutoff=new Date(now-29*86400000).toISOString().slice(0,10),today=new Date(now).toISOString().slice(0,10);
 for(const g of games){if(g.variant==='checkers')continue;const side=owner(g,accounts);if(side!=='white'&&side!=='black')continue;const h=tags(g.pgn);if(!['standard','chess','normal'].includes((h.Variant||'Standard').toLowerCase()))continue;eligible.push(g);
  const result=outcome(g,side);const tally=(c:Counts)=>{c.games++;if(result==='win')c.wins++;else if(result==='loss')c.losses++;else if(result==='draw')c.draws++;else c.unknown++;};tally(totals);
  const day=gameDay(g.date);if(day&&day>=cutoff&&day<=today)tally(recent);
  const value=side==='white'?h.WhiteElo:h.BlackElo,username=side==='white'?g.white:g.black;
  if(!day||day>today||!value||!/^\d{1,4}$/.test(value)||Number(value)<=0||Number(value)>4000||!['chess.com','lichess'].includes(g.source))continue;
  const rating=Number(value),speed=speedOf(g),key=JSON.stringify([g.source,username.toLowerCase(),speed]);const group=series.get(key)||{source:g.source,username,speed,days:new Map(),games:0};const d=group.days.get(day)||{sum:0,min:rating,max:rating,games:0};d.sum+=rating;d.min=Math.min(d.min,rating);d.max=Math.max(d.max,rating);d.games++;group.days.set(day,d);group.games++;series.set(key,group);
 }
 const ratings:RatingSeries[]=[...series].map(([key,s])=>({key,source:s.source,username:s.username,speed:s.speed,games:s.games,days:[...s.days].sort(([a],[b])=>a.localeCompare(b)).map(([date,d])=>({date,average:Math.round(d.sum/d.games),min:d.min,max:d.max,games:d.games}))})).sort((a,b)=>b.games-a.games||a.key.localeCompare(b.key));
 return {totals,recent,ratings,eligible};
}
export type Task={label:string;description:string;path:string};
export function trainingPlan(input:{accounts:number;games:number;analyzed:number;lines:number;puzzles:Puzzle[];progress:Map<string,Progress>;now:number}):{due:number;newCount:number;reviewed:number;tasks:Task[]}{
 const queue=dueOrder(input.puzzles,input.progress,input.now),due=queue.filter(p=>input.progress.has(p.id)).length,newCount=queue.length-due,reviewed=input.puzzles.filter(p=>input.progress.has(p.id)).length;
 const tasks:Task[]=[];
 if(!input.accounts)tasks.push({label:'Add your accounts',description:'Identify your games using saved public usernames.',path:'/accounts'});
 else if(!input.games)tasks.push({label:'Import your game history',description:'No matching standard chess games are saved yet.',path:'/my-games'});
 else{
  if(due)tasks.push({label:'Review due exercises',description:due+' previously studied positions are due. Use your daily puzzle target above.',path:'/personal-puzzles'});
  if(newCount)tasks.push({label:'Practise new mistakes',description:newCount+' new positions available. Use your daily puzzle target above; prioritize recurring and severe errors.',path:'/personal-puzzles'});
  if(input.analyzed<input.games)tasks.push({label:'Analyze more games',description:(input.games-input.analyzed)+' matching games have no valid completed report. Use bulk analysis on desktop.',path:'/bulk-analysis'});
  tasks.push({label:input.lines?'Review opening preparation':'Build your repertoire',description:input.lines?'Study your saved lines and compare them with the moves you actually face.':'Save a preferred opening line and practise its responses.',path:input.lines?'/personal-explorer':'/repertoire'});
 }
 return {due,newCount,reviewed,tasks};
}
