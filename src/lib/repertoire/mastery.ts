import {parseLine,type Line,type ParsedLine} from './model';
export type DrillEvent={id:string;lineId:string;fingerprint:string;completedAt:number;wrong:number;hints:number;backtracks:number};
export const masteryKey='oct.repertoire-drills.v1';
const count=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
export function fingerprint(line:Line,parsed:ParsedLine=parseLine(line.pgn)){
 return JSON.stringify([line.color,parsed.start,...parsed.steps.map(s=>s.uci)]);
}
export function validEvent(x:unknown):x is DrillEvent{
 if(!x||typeof x!=='object'||Array.isArray(x))return false;
 const e=x as Record<string,unknown>;
 return typeof e.id==='string'&&e.id.length>0&&typeof e.lineId==='string'&&e.lineId.length>0&&typeof e.fingerprint==='string'&&e.fingerprint.length>0&&count(e.completedAt)&&e.completedAt<=8640000000000000&&count(e.wrong)&&count(e.hints)&&count(e.backtracks);
}
export function decodeEvents(raw:string|null):DrillEvent[]{
 if(raw===null)return [];
 const x:unknown=JSON.parse(raw);
 if(!Array.isArray(x)||!x.every(validEvent)||new Set(x.map(e=>e.id)).size!==x.length)throw Error('Invalid repertoire drill history. Existing data was not overwritten.');
 return x;
}
export function readEvents(storage:Pick<Storage,'getItem'>){return decodeEvents(storage.getItem(masteryKey));}
export function appendEvent(storage:Pick<Storage,'getItem'|'setItem'>,e:DrillEvent){
 if(!validEvent(e))throw Error('Invalid drill event');
 const existing=readEvents(storage);
 if(existing.some(old=>old.id===e.id))throw Error('Duplicate drill event');
 const next=[...existing,e];storage.setItem(masteryKey,JSON.stringify(next));return next;
}
export function isClean(e:DrillEvent){return e.wrong===0&&e.hints===0&&e.backtracks===0;}
export function mastery(line:Line,events:DrillEvent[],now=Date.now()){
 const key=fingerprint(line),matching=events.filter(e=>e.lineId===line.id&&e.fingerprint===key&&e.completedAt<=now).sort((a,b)=>a.completedAt-b.completedAt||a.id.localeCompare(b.id));
 const last=matching.at(-1),clean=matching.filter(isClean).length;
 let streak=0;for(let i=matching.length-1;i>=0&&isClean(matching[i]);i--)streak++;
 // A clean completion is evidence of recall, not comprehensive opening knowledge.
 const distinctDays=new Set(matching.filter(isClean).map(e=>new Date(e.completedAt).toISOString().slice(0,10))).size;
 const status=!last?'Unpractised':!isClean(last)?'Needs practice':streak>=3&&distinctDays>=2?'Consistent recall':'Building recall';
 const due=last?last.completedAt+(isClean(last)?Math.min(14,2**Math.min(streak-1,4))*86400000:10*60000):0;
 return {attempts:matching.length,clean,streak,status,due,last:last?.completedAt??null};
}
