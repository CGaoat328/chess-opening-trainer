import {THEMES,type Puzzle} from '$lib/personal-puzzles/model';
import {focusQueue} from '$lib/personal-puzzles/focus';
import type {Progress} from '$lib/personal-puzzles/schedule';
import {mastery,type DrillEvent} from '$lib/repertoire/mastery';
import type {Line} from '$lib/repertoire/model';
export function curriculum(puzzles:Puzzle[],progress:Map<string,Progress>,lines:Line[],events:DrillEvent[],now:number){
 const groups=new Map<string,{theme:string;label:string;positions:number;occurrences:number;loss:number;due:number;newCount:number;struggling:number}>();
 const struggling=new Set(focusQueue(puzzles,progress,'struggling',false,now).map(p=>p.id));
 for(const p of puzzles){
  const g=groups.get(p.theme)||{theme:p.theme,label:THEMES[p.theme]||'Other decision',positions:0,occurrences:0,loss:0,due:0,newCount:0,struggling:0};
  g.positions++;g.occurrences+=p.occurrences;g.loss+=p.loss;const h=progress.get(p.id);
  if(!h)g.newCount++;else if(h.due<=now)g.due++;
  if(struggling.has(p.id))g.struggling++;
  groups.set(p.theme,g);
 }
 const themes=[...groups.values()].sort((a,b)=>b.occurrences-a.occurrences||b.struggling-a.struggling||b.loss-a.loss||a.theme.localeCompare(b.theme));
 const openings=lines.flatMap(line=>{try{return [{id:line.id,name:line.name,color:line.color,...mastery(line,events,now)}];}catch{return [];}}).sort((a,b)=>a.due-b.due||a.name.localeCompare(b.name));
 return {themes:themes.slice(0,5),dueLines:openings.filter(l=>l.due<=now).slice(0,5),dueLineCount:openings.filter(l=>l.due<=now).length,lineCount:openings.length};
}
