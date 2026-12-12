export const activities = ['Opening practice','Tactics','Game analysis','Endgames','Other study'] as const;
export type Activity = typeof activities[number];
export type Goals = { minutes: number; due: number; fresh: number };
export type Session = { id: string; day: string; activity: Activity; minutes: number };
export type TrainingLog = { version: 1; goals: Goals; sessions: Session[] };
export const defaults: Goals = {minutes:20,due:10,fresh:5};
export const storageKey = 'oct.training-log.v1';
const integer=(x:unknown,min:number,max:number):x is number => typeof x==='number'&&Number.isInteger(x)&&x>=min&&x<=max;
const record=(x:unknown):x is Record<string,unknown>=>typeof x==='object'&&x!==null&&!Array.isArray(x);
export function validDay(day:unknown):day is string {
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return false;
 const d=new Date(day+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===day;
}
export function localDay(d=new Date()):string {
 return [String(d.getFullYear()).padStart(4,'0'),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export function validGoals(g:unknown):g is Goals {
 return record(g)&&integer(g.minutes,1,480)&&integer(g.due,0,200)&&integer(g.fresh,0,200);
}
export function validSession(s:unknown):s is Session {
 return record(s)&&typeof s.id==='string'&&s.id.length>0&&s.id.length<=100&&validDay(s.day)&&activities.some(a=>a===s.activity)&&integer(s.minutes,1,480);
}
export function decode(raw:string|null):TrainingLog {
 if(raw===null)return {version:1,goals:{...defaults},sessions:[]};
 const x:unknown=JSON.parse(raw);
 if(!record(x)||x.version!==1||!validGoals(x.goals)||!Array.isArray(x.sessions)||!x.sessions.every(validSession)||new Set(x.sessions.map(s=>s.id)).size!==x.sessions.length)throw new Error('Training log is invalid or uses an unsupported version. Existing data has not been overwritten.');
 return {version:1,goals:x.goals,sessions:x.sessions};
}
export function readLog(storage:Pick<Storage,'getItem'>):TrainingLog {return decode(storage.getItem(storageKey));}
export function changeLog(storage:Pick<Storage,'getItem'|'setItem'>,change:(log:TrainingLog)=>TrainingLog):TrainingLog {
 const next=decode(JSON.stringify(change(readLog(storage))));
 storage.setItem(storageKey,JSON.stringify(next));return next;
}
export function totals(sessions:Session[],today:string){
 if(!validDay(today))throw new Error('Invalid day');
 const start=new Date(today+'T00:00:00Z');start.setUTCDate(start.getUTCDate()-6);
 const cutoff=start.toISOString().slice(0,10);
 return {today:sessions.filter(s=>s.day===today).reduce((n,s)=>n+s.minutes,0),week:sessions.filter(s=>s.day>=cutoff&&s.day<=today).reduce((n,s)=>n+s.minutes,0),days:new Set(sessions.filter(s=>s.day>=cutoff&&s.day<=today).map(s=>s.day)).size};
}
export function addSession(log:TrainingLog,session:Session,today:string):TrainingLog {
 if(!validSession(session)||!validDay(today)||session.day>today)throw new Error('Enter a valid past or current date, activity and 1–480 minutes.');
 if(log.sessions.some(s=>s.id===session.id))throw new Error('Duplicate session.');
 return {...log,sessions:[...log.sessions,session]};
}
