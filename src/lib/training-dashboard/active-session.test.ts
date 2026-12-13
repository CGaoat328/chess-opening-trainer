import {describe,it,expect} from 'vitest';
import {startSession,sessionStates,decodeActive,markTask,changeActive,sessionKey,taskPath,type Evidence} from './active-session';
import type {SessionTask} from './daily-session';
const t=1000;
const puzzle:SessionTask={id:'puzzle:p',category:'tactics',title:'Position',reason:'Due',minutes:2,priority:1,path:'/personal-puzzles?puzzle=p',personal:true};
const line:SessionTask={id:'line:l',category:'openings',title:'Line',reason:'Due',minutes:3,priority:1,path:'/repertoire?line=l',personal:true,fingerprint:'v1'};
const basic:SessionTask={id:'basic:endgames',category:'endgames',title:'Endgame',reason:'Curated',minutes:5,priority:0,path:'/endgames',personal:false};
const session=()=>startSession('s',t,10,'balanced',[puzzle,line,basic]);
const evidence=(extra:Partial<Evidence>={}):Evidence=>({puzzleIds:new Set(['p']),lineVersions:new Map([['l','v1']]),reviews:[],drills:[],now:t+100,...extra});
const review=(id:string,at:number,solved=true)=>({id,puzzleId:'p',at,grade:'good' as const,solved,wrong:0,hints:0});
const drill=(fingerprint:string)=>({id:'d',lineId:'l',fingerprint,completedAt:t+1,wrong:1,hints:0,backtracks:0});
describe('resumable practice sessions',()=>{
 it('round trips the fixed plan and rejects invalid or oversized saved data',()=>{
  const s=session();expect(decodeActive(JSON.stringify(s))).toEqual(s);expect(()=>decodeActive(JSON.stringify({...s,duration:5}))).toThrow();expect(()=>decodeActive(JSON.stringify({...s,manual:['puzzle:p']}))).toThrow();expect(taskPath(s.tasks[0])).toBe('/personal-puzzles?puzzle=p');
 });
 it('uses the first new committed attempt only and matches exact line versions',()=>{
  const s=session(),e=evidence({reviews:[review('old',t),review('first',t+1,false),review('second',t+2)],drills:[drill('v2')]});
  expect(sessionStates(s,e).map(x=>x.state)).toEqual(['unsolved','pending','pending']);
  expect(sessionStates(s,{...e,drills:[drill('v1')]}).map(x=>x.state)).toEqual(['unsolved','assisted','pending']);
  expect(sessionStates(s,evidence({reviews:[review('future',t+101)]}))[0].state).toBe('pending');
 });
 it('marks missing exercises unavailable, keeps skips separate and manually confirms only curated work',()=>{
  const s=markTask(markTask(session(),'line:l','skip'),'basic:endgames','manual');
  expect(sessionStates(s,evidence({puzzleIds:new Set(),lineVersions:new Map()})).map(x=>x.state)).toEqual(['unavailable','skipped','manual']);
  expect(()=>markTask(s,'puzzle:p','manual')).toThrow();
 });
 it('rejects stale writers without replacing the saved plan',()=>{
  const values=new Map<string,string>(),storage={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);},removeItem:(k:string)=>{values.delete(k);}};
  const raw=changeActive(storage,null,session());expect(()=>changeActive(storage,null,null)).toThrow();expect(storage.getItem(sessionKey)).toBe(raw);expect(changeActive(storage,raw,null)).toBeNull();
 });
});
