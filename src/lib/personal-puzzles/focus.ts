import {dueOrder,type Progress} from './schedule';
import type {Puzzle} from './model';
export type Focus='all'|'due'|'new'|'struggling'|'recurring';
export function focusQueue(puzzles:Puzzle[],progress:Map<string,Progress>,focus:Focus,dueOnly:boolean,now:number):Puzzle[]{
 const available=puzzles.filter(p=>{
  const h=progress.get(p.id);
  switch(focus){
   case 'due':return !!h&&h.due<=now;
   case 'new':return !h;
   case 'struggling':return !!h&&(h.streak===0||h.solved<h.reviews||h.wrong+h.hints>=h.reviews);
   case 'recurring':return p.occurrences>1;
   default:return true;
  }
 });
 if(dueOnly||focus==='due')return dueOrder(available,progress,now);
 const due=dueOrder(available,progress,now),seen=new Set(due.map(p=>p.id));
 return [...due,...available.filter(p=>!seen.has(p.id)).sort((a,b)=>(progress.get(a.id)?.due??0)-(progress.get(b.id)?.due??0)||b.occurrences-a.occurrences||b.loss-a.loss)];
}
export function focusCounts(puzzles:Puzzle[],progress:Map<string,Progress>,now:number){
 return Object.fromEntries((['all','due','new','struggling','recurring'] as const).map(f=>[f,focusQueue(puzzles,progress,f,false,now).length])) as Record<Focus,number>;
}
