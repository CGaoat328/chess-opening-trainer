import {describe,it,expect} from 'vitest';
import {Room,roomPosition,type RoomAction} from './protocol';
import {makeGameCheckpoint,readGameCheckpoint,validateGameCheckpoint} from './game-checkpoint';
import {drawClaims,replay} from '../local-play/checkers';

const now=1000;
const cmd=(revision:number,action:RoomAction)=>({id:crypto.randomUUID(),revision,action});

describe('unfinished two-player game checkpoints',()=>{
 it('restores full chess history, turn, orientation and repetition context with new credentials',()=>{
  const a=new Room('play',now),invites=a.read(a.hostToken,now).invites!;
  const moves=['g1f3','g8f6','f3g1','f6g8','g1f3','g8f6','f3g1'];
  for(const [i,uci] of moves.entries())a.apply(i%2?invites.black!:invites.white!,cmd(i,{kind:'move',uci}),now);
  const saved=a.apply(a.hostToken,cmd(7,{kind:'flip'}),now).snapshot;
  const checkpoint=readGameCheckpoint(JSON.stringify(makeGameCheckpoint(saved)));
  const b=new Room('play',now,{gameCheckpoint:checkpoint}),v=b.read(b.hostToken,now);
  expect(v.snapshot.orientation).toBe('black');expect(v.snapshot.tree).toEqual(saved.tree);
  expect(roomPosition(v.snapshot.tree).history()).toHaveLength(7);
  expect(v.snapshot.revision).toBe(0);expect(b.id).not.toBe(a.id);
  expect(()=>b.read(invites.black!,now)).toThrow();
  expect(b.apply(v.invites!.black!,cmd(0,{kind:'move',uci:'f6g8'}),now).snapshot.result).toBe('1/2-1/2');
  expect(a.read(a.hostToken,now).snapshot.result).toBe('*');
 });
 it('restores checkers turns and draw history without old draw offers',()=>{
  const a=new Room('checkers',now),invites=a.read(a.hostToken,now).invites!;
  a.apply(invites.black!,cmd(0,{kind:'checker-move',path:[17,24]}),now);
  const v=a.apply(invites.white!,cmd(1,{kind:'checker-offer'}),now);
  const b=new Room('checkers',now,{gameCheckpoint:makeGameCheckpoint(v.snapshot)});
  const recovered=b.read(b.hostToken,now);
  expect(recovered.snapshot.checkers?.position).toEqual(v.snapshot.checkers?.position);
  expect(recovered.snapshot.checkers?.paths).toEqual([[17,24]]);
  expect(recovered.snapshot.checkers?.drawOffer).toBeUndefined();
  expect(drawClaims(replay(recovered.snapshot.checkers!.paths))).toEqual(drawClaims(replay(v.snapshot.checkers!.paths)));
  expect(()=>b.apply(recovered.invites!.black!,cmd(0,{kind:'checker-move',path:[17,24]}),now)).toThrow();
 });
 it('rejects illegal, completed, mismatched or credential-bearing checkpoints',()=>{
  const base={version:1,mode:'play',orientation:'white',moves:[]};
  for(const bad of [{...base,moves:['e2e5']},{...base,moves:['f2f3','e7e5','g2g4','d8h4']},{...base,token:'secret'},{...base,version:2},{...base,orientation:'other'},{...base,moves:Array(513).fill('e2e4')}]){
   expect(()=>validateGameCheckpoint(bad)).toThrow();
  }
  expect(()=>validateGameCheckpoint({version:1,mode:'checkers',orientation:'white',paths:[[17,31]]})).toThrow();
  expect(()=>new Room('checkers',now,{gameCheckpoint:validateGameCheckpoint(base)})).toThrow('does not match');
  expect(()=>readGameCheckpoint(' '.repeat(12001))).toThrow('transfer limit');
 });
});
