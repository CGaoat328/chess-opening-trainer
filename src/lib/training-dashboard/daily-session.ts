import {THEMES,type Puzzle} from '$lib/personal-puzzles/model';
import type {Progress} from '$lib/personal-puzzles/schedule';
import {phase} from '$lib/bulk-analysis/weaknesses';
import {validateLine,type Line} from '$lib/repertoire/model';
import {fingerprint,mastery,type DrillEvent} from '$lib/repertoire/mastery';

export const DURATIONS=[5,10,15,20,30] as const;
export const FOCUSES=['balanced','openings','tactics','endgames'] as const;
export type Duration=(typeof DURATIONS)[number];
export type SessionFocus=(typeof FOCUSES)[number];
type Category=Exclude<SessionFocus,'balanced'>;
export type SessionTask={id:string;category:Category;title:string;reason:string;minutes:number;priority:number;path:string;evidence?:string;personal:boolean;fingerprint?:string};
const DAY=86400000;
const categories:Category[]=['openings','tactics','endgames'];
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
const compare=(a:SessionTask,b:SessionTask)=>b.priority-a.priority||a.id.localeCompare(b.id);

export function sessionCandidates(puzzles:Puzzle[],progress:Map<string,Progress>,lines:Line[],events:DrillEvent[],now:number,gameDates:ReadonlyMap<string,string>=new Map()):SessionTask[]{
 const out=new Map<string,SessionTask>();
 for(const p of puzzles){
  const h=progress.get(p.id);
  if(h&&h.due>now)continue;
  const recurring=Math.max(1,p.occurrences),struggling=!!h&&(h.streak===0||h.solved<h.reviews||h.wrong+h.hints>=h.reviews);
  const overdue=h?clamp((now-h.due)/DAY,0,14):0;
  const date=Date.parse((gameDates.get(p.gameId)||'').replaceAll('.','-')+'T00:00:00Z');
  const recent=Number.isFinite(date)&&date<=now?clamp(30-(now-date)/DAY,0,30)/10:0;
  const label=phase(p.fen,p.ply),category:Category=label==='Endgame'?'endgames':'tactics';
  const reason=[h?'Scheduled review due':'New position from your analyzed games',recurring>1?recurring+' observed occurrences':'',struggling?'Previous review difficulty':'',Number.isFinite(p.loss)?'Estimated '+Math.round(p.loss)+' percentage-point evaluation loss':''].filter(Boolean).join(' · ');
  const task:SessionTask={id:'puzzle:'+p.id,category,title:THEMES[p.theme]||'Review a decision',reason,minutes:2,priority:(h?40:0)+(struggling?20:0)+overdue+Math.min(recurring,10)*3+clamp(Number.isFinite(p.loss)?p.loss:0,0,100)/5+recent,path:'/personal-puzzles?puzzle='+encodeURIComponent(p.id),evidence:'/analysis?game='+encodeURIComponent(p.gameId)+'&ply='+p.ply,personal:true};
  const old=out.get(task.id);if(!old||compare(task,old)<0)out.set(task.id,task);
 }
 for(const line of lines){
  try{
   const parsed=validateLine(line),m=mastery(line,events,now);
   if(m.due>now)continue;
   const decisions=parsed.steps.filter(s=>s.color===line.color).length;
   const task:SessionTask={id:'line:'+line.id,category:'openings',title:line.name+' · '+line.color,reason:m.status+' · '+m.clean+'/'+m.attempts+' clean completions',minutes:clamp(Math.ceil(decisions/4)+1,2,10),priority:(m.attempts?40:0)+(m.status==='Needs practice'?20:0)+(m.attempts?clamp((now-m.due)/DAY,0,14):0),path:'/repertoire?line='+encodeURIComponent(line.id),personal:true,fingerprint:fingerprint(line,parsed)};
   out.set(task.id,task);
  }catch{/* Invalid lines are not practice candidates. */}
 }
 return [...out.values()].sort(compare);
}

export function dailySession(candidates:SessionTask[],minutes:Duration,focus:SessionFocus){
 const remaining=new Map(categories.map(c=>[c,candidates.filter(t=>t.category===c).sort(compare)]));
 const chosen:SessionTask[]=[],seen=new Set<string>();let used=0;
 // One clearly labelled curated option, not a claim about the user's weaknesses.
 const basic:SessionTask={id:'basic:endgames',category:'endgames',title:'Basic endgame practice',reason:'Curated exercise, not derived from your games',minutes:5,priority:-1,path:'/endgames',personal:false};
 if(!remaining.get('endgames')!.length&&(focus==='endgames'||focus==='balanced'&&minutes>=10))remaining.get('endgames')!.push(basic);
 const selected=focus==='balanced'?categories:[focus];
 const take=(c:Category)=>{
  const list=remaining.get(c)!;
  const i=list.findIndex(t=>!seen.has(t.id)&&t.minutes<=minutes-used);
  if(i<0)return false;
  const [task]=list.splice(i,1);chosen.push(task);seen.add(task.id);used+=task.minutes;return true;
 };
 // Rotate categories in balanced mode, beginning with the strongest eligible
 // evidence. Focused sessions stay within the requested category.
 const order=[...selected].sort((a,b)=>(remaining.get(b)![0]?.priority??-Infinity)-(remaining.get(a)![0]?.priority??-Infinity)||a.localeCompare(b));
 let advanced=true;
 while(advanced&&used<minutes){advanced=false;for(const c of order)if(take(c))advanced=true;}
 return {tasks:chosen,used,remaining:minutes-used,personal:chosen.filter(t=>t.personal).length};
}
