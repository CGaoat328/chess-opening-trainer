import {DURATIONS,FOCUSES,type Duration,type SessionFocus,type SessionTask} from './daily-session';
import {validReviewEvent,cleanReview,type ReviewEvent} from '$lib/personal-puzzles/events';
import {validEvent,isClean,type DrillEvent} from '$lib/repertoire/mastery';

export const sessionKey='oct.active-practice.v1';
export type PlannedTask={id:string;title:string;reason:string;minutes:number;fingerprint?:string};
export type ActiveSession={version:1;id:string;startedAt:number;duration:Duration;focus:SessionFocus;tasks:PlannedTask[];skipped:string[];manual:string[]};
export type Evidence={puzzleIds:Set<string>;lineVersions:Map<string,string>;reviews:ReviewEvent[];drills:DrillEvent[];now:number};
export type TaskState='pending'|'unavailable'|'clean'|'assisted'|'unsolved'|'manual'|'skipped';
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const text=(x:unknown,max:number):x is string=>typeof x==='string'&&x.length>0&&x.length<=max;
const integer=(x:unknown,min:number,max:number):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max;
function validTask(x:unknown):x is PlannedTask{
 if(!object(x)||!text(x.id,1024)||!text(x.title,1024)||!text(x.reason,2048)||!integer(x.minutes,1,30))return false;
 if(x.id==='basic:endgames')return x.fingerprint===undefined;
 if(x.id.startsWith('puzzle:'))return text(x.id.slice(7),512)&&x.fingerprint===undefined;
 return x.id.startsWith('line:')&&text(x.id.slice(5),1000)&&text(x.fingerprint,100000);
}
export function decodeActive(raw:string|null):ActiveSession|null{
 if(raw===null)return null;
 const x:unknown=JSON.parse(raw);
 if(!object(x)||x.version!==1||!text(x.id,100)||!integer(x.startedAt,1,8640000000000000)||!DURATIONS.some(d=>d===x.duration)||!FOCUSES.some(f=>f===x.focus)||!Array.isArray(x.tasks)||!x.tasks.length||x.tasks.length>30||!x.tasks.every(validTask)||new Set(x.tasks.map(t=>t.id)).size!==x.tasks.length||!Array.isArray(x.skipped)||!Array.isArray(x.manual))throw Error('Invalid or unsupported saved practice session. Existing data was not overwritten.');
 const ids=new Set(x.tasks.map(t=>t.id)),skipped=x.skipped;
 if(x.tasks.reduce((n,t)=>n+t.minutes,0)>Number(x.duration)||!x.skipped.every(id=>ids.has(id))||new Set(x.skipped).size!==x.skipped.length||!x.manual.every(id=>id==='basic:endgames'&&ids.has(id)&&!skipped.includes(id))||new Set(x.manual).size!==x.manual.length)throw Error('Invalid saved practice activities. Existing data was not overwritten.');
 return x as ActiveSession;
}
export function startSession(id:string,startedAt:number,duration:Duration,focus:SessionFocus,tasks:SessionTask[]):ActiveSession{
 const snapshot={version:1,id,startedAt,duration,focus,tasks:tasks.map(t=>({id:t.id,title:t.title,reason:t.reason,minutes:t.minutes,...(t.fingerprint?{fingerprint:t.fingerprint}:{})})),skipped:[],manual:[]};
 return decodeActive(JSON.stringify(snapshot))!;
}
// URLs are reconstructed from validated task IDs rather than trusting stored hrefs.
export function taskPath(task:PlannedTask){
 return task.id.startsWith('puzzle:')?'/personal-puzzles?puzzle='+encodeURIComponent(task.id.slice(7)):task.id.startsWith('line:')?'/repertoire?line='+encodeURIComponent(task.id.slice(5)):'/endgames';
}
export function sessionStates(session:ActiveSession,evidence:Evidence){
 const reviews=new Map<string,ReviewEvent>(),drills=new Map<string,DrillEvent>();
 for(const e of evidence.reviews)if(validReviewEvent(e)&&e.at>session.startedAt&&e.at<=evidence.now){
  const old=reviews.get(e.puzzleId);if(!old||e.at<old.at||e.at===old.at&&e.id<old.id)reviews.set(e.puzzleId,e);
 }
 for(const e of evidence.drills)if(validEvent(e)&&e.completedAt>session.startedAt&&e.completedAt<=evidence.now){
  const key=JSON.stringify([e.lineId,e.fingerprint]),old=drills.get(key);if(!old||e.completedAt<old.completedAt||e.completedAt===old.completedAt&&e.id<old.id)drills.set(key,e);
 }
 return session.tasks.map(task=>{
  let state:TaskState='pending';
  if(session.skipped.includes(task.id))state='skipped';
  else if(session.manual.includes(task.id))state='manual';
  else if(task.id.startsWith('puzzle:')){
   const id=task.id.slice(7),event=reviews.get(id);
   if(event)state=!event.solved?'unsolved':cleanReview(event)?'clean':'assisted';
   else if(!evidence.puzzleIds.has(id))state='unavailable';
  }else if(task.id.startsWith('line:')){
   const id=task.id.slice(5),event=drills.get(JSON.stringify([id,task.fingerprint]));
   if(event)state=isClean(event)?'clean':'assisted';
   else if(evidence.lineVersions.get(id)!==task.fingerprint)state='unavailable';
  }
  return {task,state};
 });
}
export function markTask(session:ActiveSession,id:string,action:'skip'|'manual'){
 if(!session.tasks.some(t=>t.id===id)||session.skipped.includes(id)||session.manual.includes(id)||action==='manual'&&id!=='basic:endgames')throw Error('This activity cannot be marked that way.');
 return {...session,...(action==='skip'?{skipped:[...session.skipped,id]}:{manual:[...session.manual,id]})};
}
export function changeActive(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>,expected:string|null,next:ActiveSession|null){
 if(storage.getItem(sessionKey)!==expected)throw Error('Practice session changed in another tab. Reload the saved session and retry.');
 const raw=next?JSON.stringify(next):null;decodeActive(raw);
 if(raw===null)storage.removeItem(sessionKey);else storage.setItem(sessionKey,raw);
 return raw;
}
