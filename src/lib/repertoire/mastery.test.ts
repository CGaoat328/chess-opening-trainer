import {describe,it,expect} from 'vitest';
import {fingerprint,mastery,appendEvent,readEvents,masteryKey,type DrillEvent} from './mastery';
import type {Line} from './model';
const line:Line={id:'a',name:'Scotch',color:'white',pgn:'1. e4 e5 2. Nf3 Nc6 3. d4 *',notes:'',createdAt:1,updatedAt:1};
const day=86400000;
const event=(id:string,completedAt:number,extra:Partial<DrillEvent>={}):DrillEvent=>({id,lineId:line.id,fingerprint:fingerprint(line),completedAt,wrong:0,hints:0,backtracks:0,...extra});
function memory(){const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};}
describe('repertoire recall',()=>{
 it('distinguishes clean and assisted completion',()=>{const a=mastery(line,[event('a',day),event('b',2*day,{hints:1})],3*day);expect(a.clean).toBe(1);expect(a.attempts).toBe(2);expect(a.status).toBe('Needs practice');expect(a.due).toBe(2*day+600000);});
 it('requires consecutive clean attempts across multiple dates for consistent recall',()=>{expect(mastery(line,[event('a',day),event('b',day+1),event('c',day+2)],2*day).status).toBe('Building recall');expect(mastery(line,[event('a',day),event('b',2*day),event('c',3*day)],4*day).status).toBe('Consistent recall');});
 it('keeps recall for note changes but not edited move sequences or side',()=>{const events=[event('a',day)];expect(mastery({...line,notes:'New'},events,2*day).attempts).toBe(1);expect(mastery({...line,pgn:'1. e4 c5 *'},events,2*day).attempts).toBe(0);expect(mastery({...line,color:'black'},events,2*day).attempts).toBe(0);});
 it('counts backtracking as assisted and rejects duplicate writes',()=>{const m=memory();appendEvent(m,event('a',day,{backtracks:1}));expect(mastery(line,readEvents(m),2*day).clean).toBe(0);expect(()=>appendEvent(m,event('a',day))).toThrow();expect(readEvents(m)).toHaveLength(1);});
 it('preserves malformed storage rather than resetting',()=>{const m=memory();m.setItem(masteryKey,'bad');expect(()=>appendEvent(m,event('a',day))).toThrow();expect(m.getItem(masteryKey)).toBe('bad');});
});
