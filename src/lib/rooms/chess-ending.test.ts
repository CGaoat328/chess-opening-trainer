import {describe,it,expect} from 'vitest';
import {Room,type RoomAction} from './protocol';
const now=1000;
const command=(revision:number,action:RoomAction)=>({id:crypto.randomUUID(),revision,action});
function game(){
 const r=new Room('play',now),h=r.hostToken,invites=r.read(h,now).invites!;
 return {r,h,w:invites.white!,b:invites.black!,spectator:invites.spectator!};
}
describe('competitive chess endings',()=>{
 it('permits only the seat to resign and restores a completed resignation',()=>{
  const {r,h,w,b,spectator}=game();
  expect(()=>r.apply(h,command(0,{kind:'chess-resign'}),now)).toThrow();
  expect(()=>r.apply(spectator,command(0,{kind:'chess-resign'}),now)).toThrow();
  const action=command(0,{kind:'chess-resign'});
  const v=r.apply(w,action,now);
  expect(v.snapshot.result).toBe('0-1');
  expect(v.snapshot.chessEnding).toEqual({kind:'resignation',by:'white'});
  expect(r.apply(w,action,now).duplicate).toBe(true);
  expect(()=>r.apply(b,command(1,{kind:'move',uci:'e7e5'}),now)).toThrow();
  const restored=Room.restoreGameAuthority(r.exportGameAuthority());
  expect(restored.read(h,now).snapshot.chessEnding).toEqual(v.snapshot.chessEnding);
 });
 it('requires a receiving player to accept an offer and preserves pending offers on restart',()=>{
  const {r,h,w,b}=game();
  expect(()=>r.apply(w,command(0,{kind:'chess-offer'}),now)).toThrow();
  r.apply(w,command(0,{kind:'move',uci:'e2e4'}),now);
  r.apply(w,command(1,{kind:'chess-offer'}),now);
  expect(()=>r.apply(w,command(2,{kind:'chess-accept'}),now)).toThrow();
  expect(()=>r.apply(h,command(2,{kind:'chess-accept'}),now)).toThrow();
  const restored=Room.restoreGameAuthority(r.exportGameAuthority());
  restored.read(h,now);
  expect(restored.read(b,now).snapshot.chessDrawOffer).toBe('white');
  const v=restored.apply(b,command(2,{kind:'chess-accept'}),now);
  expect(v.snapshot.result).toBe('1/2-1/2');
  expect(v.snapshot.chessEnding).toEqual({kind:'agreement'});
  expect(v.snapshot.chessDrawOffer).toBeUndefined();
  expect(Room.restoreGameAuthority(restored.exportGameAuthority()).read(h,now).snapshot.result).toBe('1/2-1/2');
 });
 it('declines offers explicitly or when the receiving player makes a move',()=>{
  const {r,w,b}=game();
  r.apply(w,command(0,{kind:'move',uci:'e2e4'}),now);
  r.apply(w,command(1,{kind:'chess-offer'}),now);
  r.apply(b,command(2,{kind:'chess-decline'}),now);
  expect(r.read(w,now).snapshot.chessDrawOffer).toBeUndefined();
  r.apply(w,command(3,{kind:'chess-offer'}),now);
  expect(r.apply(b,command(4,{kind:'move',uci:'e7e5'}),now).snapshot.chessDrawOffer).toBeUndefined();
 });
 it('rejects inconsistent restored endings and unrelated modes',()=>{
  const {r,w}=game();
  r.apply(w,command(0,{kind:'chess-resign'}),now);
  const data=r.exportGameAuthority();
  data.snapshot.result='1-0';
  expect(()=>Room.restoreGameAuthority(data)).toThrow('ending');
  const study=new Room('study',now);
  expect(()=>study.apply(study.hostToken,command(0,{kind:'chess-resign'}),now)).toThrow();
 });
});
