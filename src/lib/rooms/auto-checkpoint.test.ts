import {describe,it,expect} from 'vitest';
import {Room} from './protocol';
import {AUTO_CHECKPOINT_KEY,readAutoCheckpoint,enableAutoCheckpoint,advanceAutoCheckpoint,pauseAutoCheckpoint,forgetAutoCheckpoint} from './auto-checkpoint';

function storage(){
 const values=new Map<string,string>();
 return {getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);},removeItem:(k:string)=>{values.delete(k);}};
}
function game(){
 const room=new Room('play'),host=room.hostToken,white=room.read(host).invites!.white!;
 const start=room.read(host).snapshot;
 const next=room.apply(white,{id:crypto.randomUUID(),revision:0,action:{kind:'move',uci:'e2e4'}}).snapshot;
 return {room,host,start,next};
}
describe('local automatic game checkpoints',()=>{
 it('requires explicit enablement and advances only confirmed newer revisions',()=>{
  const store=storage(),{start,next,host}=game();
  expect(advanceAutoCheckpoint(store,start)).toBeNull();
  enableAutoCheckpoint(store,start);advanceAutoCheckpoint(store,next);
  expect(readAutoCheckpoint(store)?.revision).toBe(1);
  advanceAutoCheckpoint(store,start);
  expect(readAutoCheckpoint(store)?.revision).toBe(1);
  const raw=store.getItem(AUTO_CHECKPOINT_KEY)!;
  expect(raw).not.toContain(host);
  const saved=readAutoCheckpoint(store)!;
  const fresh=new Room('play',Date.now(),{gameCheckpoint:saved.checkpoint});
  expect(fresh.read(fresh.hostToken).snapshot.tree).toEqual(next.tree);
 });
 it('does not replace another game without consent and retains paused checkpoints',()=>{
  const store=storage(),a=game(),b=game();
  enableAutoCheckpoint(store,a.start);
  expect(()=>enableAutoCheckpoint(store,b.start)).toThrow('different game');
  advanceAutoCheckpoint(store,b.next);
  expect(readAutoCheckpoint(store)?.roomId).toBe(a.room.id);
  pauseAutoCheckpoint(store,a.room.id);
  advanceAutoCheckpoint(store,a.next);
  expect(readAutoCheckpoint(store)?.revision).toBe(0);
  expect(readAutoCheckpoint(store)?.enabled).toBe(false);
  enableAutoCheckpoint(store,b.next,true);
  expect(readAutoCheckpoint(store)?.roomId).toBe(b.room.id);
 });
 it('clears completed games, retains closed unfinished games and supports forgetting',()=>{
  const store=storage(),{next}=game();
  enableAutoCheckpoint(store,next);
  advanceAutoCheckpoint(store,{...next,closed:true,revision:2});
  expect(readAutoCheckpoint(store)?.revision).toBe(2);
  advanceAutoCheckpoint(store,{...next,result:'1-0',revision:3});
  expect(readAutoCheckpoint(store)).toBeNull();
  enableAutoCheckpoint(store,next);
  forgetAutoCheckpoint(store);
  expect(readAutoCheckpoint(store)).toBeNull();
 });
 it('preserves the previous good record if writing fails and rejects corrupt content',()=>{
  const store=storage(),{start,next}=game();
  enableAutoCheckpoint(store,start);
  const blocked={...store,setItem:()=>{throw Error('Quota exceeded');}};
  expect(()=>advanceAutoCheckpoint(blocked,next)).toThrow('Quota exceeded');
  expect(readAutoCheckpoint(store)?.revision).toBe(0);
  store.setItem(AUTO_CHECKPOINT_KEY,'broken');
  expect(()=>readAutoCheckpoint(store)).toThrow();
 });
});
