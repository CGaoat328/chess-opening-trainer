export type Grade='again'|'hard'|'good'|'easy';
export type Progress={id:string;due:number;interval:number;streak:number;reviews:number;solved:number;wrong:number;hints:number;lastReviewed:number};
export const DAY=86400000;
export function review(id:string,previous:Progress|undefined,grade:Grade,stats:{solved:boolean;wrong:number;hints:number},now=Date.now()):Progress{
 const p=previous||{id,due:now,interval:0,streak:0,reviews:0,solved:0,wrong:0,hints:0,lastReviewed:0};
 // Assisted and failed attempts cannot advance as an unassisted success.
 if(!stats.solved)grade='again';else if((stats.wrong||stats.hints)&&(grade==='good'||grade==='easy'))grade='hard';
 const interval=grade==='again'?0:grade==='hard'?1:grade==='good'?Math.max(1,Math.round(p.interval*2)):Math.max(3,Math.round(p.interval*3));
 const bounded=Math.min(180,interval);
 return {id,due:now+(grade==='again'?10*60000:bounded*DAY),interval:bounded,streak:grade==='again'?0:p.streak+1,reviews:p.reviews+1,solved:p.solved+(stats.solved?1:0),wrong:p.wrong+stats.wrong,hints:p.hints+stats.hints,lastReviewed:now};
}
export function dueOrder<T extends {id:string;loss:number;occurrences:number}>(puzzles:T[],progress:Map<string,Progress>,now=Date.now()):T[]{return puzzles.filter(p=>(progress.get(p.id)?.due??0)<=now).sort((a,b)=>Number(!progress.has(a.id))-Number(!progress.has(b.id))||(progress.get(a.id)?.due??0)-(progress.get(b.id)?.due??0)||b.occurrences-a.occurrences||b.loss-a.loss);}
