import {describe,it,expect} from 'vitest';
import {decode,defaults,validGoals,validDay,localDay,addSession,totals,changeLog,readLog,storageKey,type Session} from './training-log';
const s=(id:string,day:string,minutes=15):Session=>({id,day,minutes,activity:'Tactics'});
function memory(){const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};}
describe('training goals and session log',()=>{
 it('returns independent defaults and validates numeric targets',()=>{const a=decode(null);a.goals.minutes=99;expect(decode(null).goals).toEqual(defaults);expect(validGoals({minutes:0,due:5,fresh:5})).toBe(false);expect(validGoals({minutes:30,due:0,fresh:0})).toBe(true);expect(validGoals({minutes:30.5,due:5,fresh:5})).toBe(false);});
 it('uses calendar dates and rejects impossible dates',()=>{expect(localDay(new Date(2026,11,12,23,59))).toBe('2026-12-12');expect(validDay('2026-02-30')).toBe(false);expect(validDay('2024-02-29')).toBe(true);});
 it('rejects future sessions, duplicate IDs and invalid durations',()=>{const log=addSession(decode(null),s('a','2026-12-12'),'2026-12-12');expect(()=>addSession(log,s('a','2026-12-12'),'2026-12-12')).toThrow();expect(()=>addSession(log,s('b','2026-12-13'),'2026-12-12')).toThrow();expect(()=>addSession(log,s('b','2026-12-12',0),'2026-12-12')).toThrow();});
 it('counts inclusive seven calendar days, excluding older and future records',()=>{expect(totals([s('a','2026-12-12'),s('b','2026-12-12',5),s('c','2026-12-06'),s('d','2026-12-05'),s('e','2026-12-13')],'2026-12-12')).toEqual({today:20,week:35,days:2});});
 it('preserves sessions when changing goals and persists both',()=>{const m=memory();changeLog(m,l=>addSession(l,s('a','2026-12-12'),'2026-12-12'));changeLog(m,l=>({...l,goals:{minutes:40,due:12,fresh:4}}));expect(readLog(m)).toEqual({version:1,goals:{minutes:40,due:12,fresh:4},sessions:[s('a','2026-12-12')]});});
 it('does not overwrite malformed or future-version records',()=>{const m=memory();for(const raw of ['invalid JSON','{"version":2}']){m.setItem(storageKey,raw);expect(()=>changeLog(m,l=>l)).toThrow();expect(m.getItem(storageKey)).toBe(raw);}});
 it('rejects duplicate IDs in persisted data',()=>{const a=s('a','2026-12-12');expect(()=>decode(JSON.stringify({version:1,goals:defaults,sessions:[a,a]}))).toThrow();});
});
