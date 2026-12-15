import {afterEach,describe,expect,it,vi} from 'vitest';
import {AUTO_HISTORY_KEY,AUTO_ATTEMPT_KEY,automaticHistory,dueHistory,attemptDue,day,retryInterval} from './automatic-history';
import type {Account} from './accounts';
const now=Date.UTC(2026,11,14);
const accounts:Account[]=[{source:'chess.com',username:'Old'},{source:'chess.com',username:'old'},{source:'lichess',username:'Recent'},{source:'lichess',username:'New'},{source:'local',username:'Old'}];
afterEach(()=>vi.unstubAllGlobals());
describe('automatic history eligibility',()=>{
 it('includes only deduplicated public accounts with a completed scan at least a day ago',()=>{
  const checkpoint=(_source:string,user:string)=>({archives:[],lastCompleted:user==='Old'?now-day:user==='Recent'?now-day+1:0});
  expect(dueHistory(accounts,now,checkpoint)).toEqual([{source:'chess.com',username:'Old'}]);
 });
 it('enforces the one-hour cooldown and fails closed on corrupt or future timestamps',()=>{
  expect(attemptDue(null,now)).toBe(true);
  expect(attemptDue(String(now-retryInterval),now)).toBe(true);
  for(const value of [String(now-retryInterval+1),String(now+1),'invalid','-1'])expect(attemptDue(value,now)).toBe(false);
 });
 it('records the attempt before the import and will not repeat on another tick',async()=>{
  const values=new Map([[AUTO_HISTORY_KEY,'1'],['chess-import-v1:chess.com:old',JSON.stringify({archives:[],lastCompleted:Date.now()-2*day})]]);
  vi.stubGlobal('localStorage',{getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>values.set(k,v)});
  const lock=vi.fn(async(_name:string,_options:unknown,callback:(lock:object|null)=>Promise<void>)=>callback({}));
  vi.stubGlobal('navigator',{locks:{request:lock}});
  const run=vi.fn(async()=>{expect(values.has(AUTO_ATTEMPT_KEY)).toBe(true);});
  await automaticHistory(()=>true,()=>accounts,run);
  await automaticHistory(()=>true,()=>accounts,run);
  expect(run).toHaveBeenCalledExactlyOnceWith([{source:'chess.com',username:'Old'}]);
  expect(lock.mock.calls[0][1]).toEqual({ifAvailable:true});
 });
 it('does not run when disabled, not eligible, or another tab owns the lock',async()=>{
  const values=new Map([[AUTO_HISTORY_KEY,'0'],['chess-import-v1:chess.com:old',JSON.stringify({archives:[],lastCompleted:Date.now()-2*day})]]);
  vi.stubGlobal('localStorage',{getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>values.set(k,v)});
  const lock=vi.fn(async(_name:string,_options:unknown,callback:(lock:object|null)=>Promise<void>)=>callback(null));
  vi.stubGlobal('navigator',{locks:{request:lock}});
  const run=vi.fn(async()=>{});
  await automaticHistory(()=>true,()=>accounts,run);expect(lock).not.toHaveBeenCalled();
  values.set(AUTO_HISTORY_KEY,'1');
  await automaticHistory(()=>false,()=>accounts,run);expect(lock).not.toHaveBeenCalled();
  await automaticHistory(()=>true,()=>accounts,run);expect(lock).toHaveBeenCalledTimes(1);
  expect(run).not.toHaveBeenCalled();expect(values.has(AUTO_ATTEMPT_KEY)).toBe(false);
 });
});
