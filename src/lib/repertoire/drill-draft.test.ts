import {describe,it,expect} from 'vitest';
import {parseLine,type Line} from './model';
import {fingerprint,readEvents} from './mastery';
import {decodeDraft,validateDraft,commitCompletion,notation,alternativeLines,type DrillDraft} from './drill-draft';
const line:Line={id:'a',name:'Scotch',color:'white',pgn:'1. e4 e5 2. Nf3 Nc6 3. d4 *',notes:'',createdAt:0,updatedAt:0};
const parsed=parseLine(line.pgn);
const draft=(extra:Partial<DrillDraft>={}):DrillDraft=>({version:1,id:'attempt',lineId:'a',fingerprint:fingerprint(line),ply:2,wrong:1,hints:1,backtracks:0,hint:true,finishedAt:null,...extra});
describe('exact repertoire drill recovery',()=>{
 it('round trips a checkpoint and rejects wrong turn or changed line',()=>{const d=draft();expect(decodeDraft(JSON.stringify(d))).toEqual(d);expect(validateDraft(d,{...line,notes:'Edited notes'})).toEqual(parsed);expect(()=>validateDraft(draft({ply:1}),line)).toThrow();expect(()=>validateDraft(d,{...line,pgn:'1. e4 c5 *'})).toThrow();expect(()=>decodeDraft(JSON.stringify(draft({wrong:-1})))).toThrow();});
 it('requires a finished cursor for a completion and prevents duplicate events',()=>{const values=new Map<string,string>(),storage={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);}};const d=draft({ply:5,hint:false,finishedAt:1000});validateDraft(d,line);expect(()=>validateDraft(draft({ply:5}),line)).toThrow();expect(()=>commitCompletion(storage,draft())).toThrow();commitCompletion(storage,d);commitCompletion(storage,d);expect(readEvents(storage)).toHaveLength(1);expect(()=>commitCompletion(storage,{...d,wrong:2})).toThrow();});
 it('shows only the played prefix and discovers other prepared moves at the position',()=>{const other={...line,id:'b',name:'Italian',pgn:'1. e4 e5 2. Bc4 *'};expect(notation(parsed,2)).toBe('1. e4 e5');expect(alternativeLines([line,other],line,parsed.steps[2].before,'g1f3')).toEqual([{id:'b',name:'Italian',san:'Bc4',ply:2}]);});
});
