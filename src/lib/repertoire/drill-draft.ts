import {advanceOpponent,validateLine,type Line,type ParsedLine} from './model';
import {appendEvent,readEvents,fingerprint,type DrillEvent} from './mastery';
import {positionKey} from '$lib/opening-catalogue/catalogue';
export const draftKey='oct.repertoire-drill-draft.v1';
export type DrillDraft={version:1;id:string;lineId:string;fingerprint:string;ply:number;wrong:number;hints:number;backtracks:number;hint:boolean;finishedAt:number|null};
const integer=(x:unknown,max=Number.MAX_SAFE_INTEGER):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0&&x<=max;
export function decodeDraft(raw:string|null):DrillDraft|null{
 if(raw===null)return null;
 const x:unknown=JSON.parse(raw);
 if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Invalid paused drill.');
 const d=x as Record<string,unknown>;
 if(d.version!==1||typeof d.id!=='string'||!d.id||d.id.length>100||typeof d.lineId!=='string'||!d.lineId||typeof d.fingerprint!=='string'||!d.fingerprint||!integer(d.ply)||!integer(d.wrong)||!integer(d.hints)||!integer(d.backtracks)||typeof d.hint!=='boolean'||(d.finishedAt!==null&&(!integer(d.finishedAt,8640000000000000)||d.finishedAt===0)))throw Error('Invalid paused drill. Existing data was not overwritten.');
 return d as DrillDraft;
}
export function validateDraft(d:DrillDraft,line:Line,parsed=validateLine(line)){
 if(d.lineId!==line.id||d.fingerprint!==fingerprint(line,parsed)||d.ply<advanceOpponent(parsed,0,line.color)||d.ply>parsed.steps.length||d.ply<parsed.steps.length&&parsed.steps[d.ply].color!==line.color||(d.ply===parsed.steps.length)!==(d.finishedAt!==null)||d.hint&&(!parsed.steps[d.ply]||!d.hints))throw Error('The saved drill no longer matches the current repertoire line.');
 return parsed;
}
export function completionEvent(d:DrillDraft):DrillEvent{
 if(d.finishedAt===null)throw Error('The drill is not complete.');
 return {id:d.id,lineId:d.lineId,fingerprint:d.fingerprint,completedAt:d.finishedAt,wrong:d.wrong,hints:d.hints,backtracks:d.backtracks};
}
// Called under the existing write lock. An interrupted completion may already
// have been saved; an identical event is success, not another attempt.
export function commitCompletion(storage:Pick<Storage,'getItem'|'setItem'>,d:DrillDraft){
 const event=completionEvent(d),events=readEvents(storage),old=events.find(e=>e.id===event.id);
 if(old){
  if(old.lineId!==event.lineId||old.fingerprint!==event.fingerprint||old.completedAt!==event.completedAt||old.wrong!==event.wrong||old.hints!==event.hints||old.backtracks!==event.backtracks)throw Error('Conflicting drill completion. Existing history was preserved.');
  return events;
 }
 return appendEvent(storage,event);
}
export function notation(parsed:ParsedLine,ply:number){
 return parsed.steps.slice(0,ply).map((m,i)=>{const fields=m.before.split(' ');return (m.color==='white'?fields[5]+'. ':i===0?fields[5]+'… ':'')+m.san;}).join(' ');
}
// Identify alternatives by position, including transpositions, but start an
// exact-line drill from its own root. Never award recall for an unplayed prefix.
export function alternativeLines(lines:Line[],selected:Line,fen:string,expected?:string){
 const key=positionKey(fen),out:{id:string;name:string;san:string;ply:number}[]=[];
 for(const line of lines){
  if(line.id===selected.id||line.color!==selected.color)continue;
  try{const parsed=validateLine(line),i=parsed.steps.findIndex(m=>m.color===selected.color&&positionKey(m.before)===key&&m.uci!==expected);if(i>=0)out.push({id:line.id,name:line.name,san:parsed.steps[i].san,ply:i});}catch{/* Invalid line. */}
 }
 return out.sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
}
