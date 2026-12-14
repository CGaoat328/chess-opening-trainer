import {describe,it,expect} from 'vitest';
import {createClock,tickClock,completeClockMove,clockText,validateClock} from './chess-clock';
import {Room,type RoomAction} from './protocol';
const now=1000;
const command=(revision:number,action:RoomAction)=>({id:crypto.randomUUID(),revision,action});
function game(){
 const r=new Room('play',now,{clock:{minutes:1,incrementSeconds:2}}),h=r.hostToken,v=r.read(h,now).invites!;
 return {r,h,w:v.white!,b:v.black!};
}
describe('Fischer clock authority',()=>{
 it('charges elapsed authority time and credits increment only for accepted moves',()=>{
  const {r,h,w,b}=game();
  expect(()=>r.apply(w,command(0,{kind:'move',uci:'e2e4'}),now)).toThrow();
  expect(()=>r.apply(w,command(0,{kind:'clock-start'}),now)).toThrow();
  r.apply(h,command(0,{kind:'clock-start'}),now);
  const first=command(1,{kind:'move',uci:'e2e4'});
  const moved=r.apply(w,first,now+5000);
  expect(moved.snapshot.clock).toMatchObject({whiteMs:57000,blackMs:60000,running:'black'});
  expect(r.apply(w,first,now+7000).duplicate).toBe(true);
  expect(r.read(b,now+7000).snapshot.clock?.whiteMs).toBe(57000);
  expect(()=>r.apply(b,command(2,{kind:'move',uci:'e7e4'}),now+8000)).toThrow();
  const reply=r.apply(b,command(2,{kind:'move',uci:'e7e5'}),now+9000);
  expect(reply.snapshot.clock).toMatchObject({whiteMs:57000,blackMs:58000,running:'white'});
  expect(r.apply(h,command(3,{kind:'clock-pause'}),now+10000).snapshot.clock).toMatchObject({whiteMs:56000,running:null});
  expect(r.read(h,now+15000).snapshot.clock?.whiteMs).toBe(56000);
 });
 it('pauses at the host inactivity deadline and stays paused on reconnect',()=>{
  const {r,h,w}=game();r.apply(h,command(0,{kind:'clock-start'}),now);
  const disconnected=r.read(w,now+40000);
  expect(disconnected.snapshot.clock).toMatchObject({whiteMs:30000,running:null});
  expect(disconnected.snapshot.hostActive).toBe(false);
  const resumed=r.read(h,now+41000);
  expect(resumed.snapshot.hostActive).toBe(true);
  expect(resumed.snapshot.clock?.running).toBeNull();
  expect(r.apply(h,command(2,{kind:'clock-start'}),now+42000).snapshot.clock?.running).toBe('white');
 });
 it('freezes the flagged side before a late move, then requires host ruling',()=>{
  const {r,h,w,b}=game();r.apply(h,command(0,{kind:'clock-start'}),now);
  r.read(h,now+20000);r.read(h,now+40000);
  expect(()=>r.apply(w,command(1,{kind:'move',uci:'e2e4'}),now+60000)).toThrow();
  const flagged=r.read(h,now+60000).snapshot;
  expect(flagged.clock).toMatchObject({whiteMs:0,flagged:'white',running:null});
  expect(flagged.result).toBe('*');
  expect(()=>r.apply(b,command(2,{kind:'clock-adjudicate',draw:false}),now+60000)).toThrow();
  const ended=r.apply(h,command(2,{kind:'clock-adjudicate',draw:true}),now+60000).snapshot;
  expect(ended.result).toBe('1/2-1/2');expect(ended.chessEnding).toEqual({kind:'timeout',by:'white',draw:true});
  expect(Room.restoreGameAuthority(r.exportGameAuthority()).read(h,now+60000).snapshot.result).toBe('1/2-1/2');
 });
 it('restores last saved balances paused, without charging downtime',()=>{
  const {r,h,w}=game();r.apply(h,command(0,{kind:'clock-start'}),now);
  r.read(h,now+12000);
  const restored=Room.restoreGameAuthority(r.exportGameAuthority());
  const v=restored.read(h,now+20000);
  expect(v.snapshot.revision).toBe(2);
  expect(v.snapshot.clock).toMatchObject({whiteMs:48000,blackMs:60000,running:null});
  expect(()=>restored.apply(w,command(2,{kind:'move',uci:'e2e4'}),now+20000)).toThrow();
 });
 it('rejects invalid settings, corrupt clocks and backwards elapsed time',()=>{
  expect(()=>createClock({minutes:0,incrementSeconds:0},now)).toThrow();
  expect(()=>createClock({minutes:1,incrementSeconds:61},now)).toThrow();
  expect(()=>new Room('study',now,{clock:{minutes:5,incrementSeconds:0}})).toThrow();
  const base={...createClock({minutes:5,incrementSeconds:0},now),running:'white' as const};
  expect(tickClock(base,now-1000).whiteMs).toBe(base.whiteMs);
  expect(()=>validateClock({...base,blackMs:-1},'white')).toThrow();
  expect(()=>completeClockMove(base,'black',now)).toThrow();
  expect(clockText(59901)).toBe('1:00');
 });
});
