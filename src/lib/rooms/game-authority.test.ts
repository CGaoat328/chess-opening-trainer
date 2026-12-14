import {describe,it,expect} from 'vitest';
import {Room,roomPosition,type RoomAction} from './protocol';
const cmd=(revision:number,action:RoomAction)=>({id:crypto.randomUUID(),revision,action});
const now=1000;
describe('private two-player room authority',()=>{
 it('restores original identity, revoked seat, move history and receipt without allowing play before host reconnects',()=>{
  const a=new Room('play',now),host=a.hostToken,old=a.read(host,now).invites!;
  const first=cmd(0,{kind:'move',uci:'e2e4'});
  a.apply(old.white!,first,now);
  const rotated=a.apply(host,cmd(1,{kind:'revoke',role:'black'}),now).invites!;
  const saved=a.exportGameAuthority(),b=Room.restoreGameAuthority(JSON.parse(JSON.stringify(saved)));
  expect(b.id).toBe(a.id);expect(b.hostToken).toBe(host);
  expect(b.read(rotated.black!,now).snapshot.hostActive).toBe(false);
  expect(()=>b.read(old.black!,now)).toThrow('revoked');
  expect(()=>b.apply(rotated.black!,cmd(2,{kind:'move',uci:'e7e5'}),now)).toThrow('paused');
  expect(b.apply(old.white!,first,now).duplicate).toBe(true);
  expect(b.read(host,now).snapshot.hostActive).toBe(true);
  expect(b.read(rotated.black!,now).invites).toBeUndefined();
  const result=b.apply(rotated.black!,cmd(2,{kind:'move',uci:'e7e5'}),now);
  expect(roomPosition(result.snapshot.tree).history()).toEqual(['e4','e5']);
  expect(a.exportGameAuthority()).toEqual(saved);
 });
 it('restores checkers draw offers and closed completed results',()=>{
  const a=new Room('checkers',now),h=a.hostToken,v=a.read(h,now).invites!;
  a.apply(v.black!,cmd(0,{kind:'checker-move',path:[17,24]}),now);
  a.apply(v.white!,cmd(1,{kind:'checker-offer'}),now);
  const b=Room.restoreGameAuthority(a.exportGameAuthority());
  b.read(h,now);
  expect(b.read(v.black!,now).snapshot.checkers?.drawOffer).toBe('white');
  b.apply(v.black!,cmd(2,{kind:'checker-accept'}),now);
  b.apply(h,cmd(3,{kind:'close'}),now);
  const c=Room.restoreGameAuthority(b.exportGameAuthority());
  expect(c.read(h,now).snapshot.result).toBe('1/2-1/2');
  expect(c.read(h,now).snapshot.closed).toBe(true);
  expect(c.read(h,now).snapshot.checkers?.drawReason).toBe('Draw agreed');
 });
 it('rejects corrupted board, duplicate credentials, receipt mismatch and unsupported activity',()=>{
  const a=new Room('play',now),v=a.read(a.hostToken,now).invites!;
  a.apply(v.white!,cmd(0,{kind:'move',uci:'e2e4'}),now);
  const data=a.exportGameAuthority();
  const bad=structuredClone(data);bad.snapshot.tree.nodes[1].fen=bad.snapshot.tree.nodes[0].fen;
  expect(()=>Room.restoreGameAuthority(bad)).toThrow();
  const same=structuredClone(data);same.invitations.black=same.invitations.white;
  expect(()=>Room.restoreGameAuthority(same)).toThrow('invitations');
  const receipt=structuredClone(data);receipt.receipts[0][1].signature='{}';
  expect(()=>Room.restoreGameAuthority(receipt)).toThrow();
  expect(()=>new Room('study',now).exportGameAuthority()).toThrow('Unsupported');
 });
});
