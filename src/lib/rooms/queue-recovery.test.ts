import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {Room,type RoomAction} from './protocol';
import {sharePersonalQueue} from './shared-exercise';
import {QUEUE_RECOVERY_KEY,readQueueRecovery,saveQueueRecovery,forgetQueueRecovery,matchingQueueIndex,type QueueRecovery} from './queue-recovery';

const command=(revision:number,action:RoomAction)=>({id:crypto.randomUUID(),revision,action});
const store=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},removeItem:(k:string)=>{m.delete(k);}};};
function fixture():QueueRecovery{
 const c=new Chess(),first={fen:c.fen(),best:'e2e4',pv:['e2e4'],color:'white' as const};
 c.move('e4');
 return {version:1,roomId:crypto.randomUUID(),queueId:crypto.randomUUID(),index:0,queue:sharePersonalQueue([first,{fen:c.fen(),best:'c7c5',pv:['c7c5'],color:'black'}])};
}
describe('private remembered exercise queue',()=>{
 it('round trips a bounded queue without credentials and explicitly forgets it',()=>{
  const s=store(),r=fixture();
  expect(readQueueRecovery(s)).toBeNull();
  saveQueueRecovery(s,r);
  expect(readQueueRecovery(s)).toEqual(r);
  expect(Object.keys(JSON.parse(s.getItem(QUEUE_RECOVERY_KEY)!)).sort()).toEqual(['index','queue','queueId','roomId','version']);
  forgetQueueRecovery(s);expect(readQueueRecovery(s)).toBeNull();
 });
 it('rejects malformed data, wrong indices and injected credential fields',()=>{
  const s=store(),r=fixture();
  for(const bad of [{...r,token:'secret'},{...r,index:2},{...r,queueId:'bad'},{...r,version:2}]){
   s.setItem(QUEUE_RECOVERY_KEY,JSON.stringify(bad));
   expect(()=>readQueueRecovery(s)).toThrow();
  }
  s.setItem(QUEUE_RECOVERY_KEY,' '.repeat(70000));expect(()=>readQueueRecovery(s)).toThrow();
 });
 it('matches only the confirmed private authority cursor, not an unrelated queue',()=>{
  const r=fixture();
  expect(matchingQueueIndex(r,{queueId:r.queueId,index:1})).toBe(1);
  expect(matchingQueueIndex(r,{queueId:r.queueId,index:2})).toBeNull();
  expect(matchingQueueIndex(r,{queueId:crypto.randomUUID(),index:0})).toBeNull();
  expect(matchingQueueIndex(r,undefined)).toBeNull();
 });
 it('keeps the cursor host-only, survives repeated reads, and clears it on end',()=>{
  const r=new Room('study'),h=r.hostToken,guest=r.apply(h,command(0,{kind:'add-guest'})).guests![0],saved=fixture();
  const cursor={queueId:saved.queueId,index:1};
  expect(()=>r.apply(h,command(1,{kind:'challenge-exercise',exercise:saved.queue.exercises[1],cursor:{...cursor,index:30}}))).toThrow();
  const start=command(1,{kind:'challenge-exercise',exercise:saved.queue.exercises[1],cursor});
  expect(r.apply(h,start).exerciseCursor).toEqual(cursor);
  expect(r.apply(h,start).duplicate).toBe(true);
  expect(r.read(h).exerciseCursor).toEqual(cursor);
  expect(r.read(guest.token).exerciseCursor).toBeUndefined();
  expect(r.read(guest.token).snapshot.challenge?.expected).toBeUndefined();
  expect(r.apply(h,command(2,{kind:'challenge-end'})).exerciseCursor).toBeUndefined();
 });
});
