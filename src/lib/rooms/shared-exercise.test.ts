import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {sharePersonalExercise,readSharedExercise,validateSharedExercise} from './shared-exercise';
import {Room,type RoomAction} from './protocol';
const command=(revision:number,action:RoomAction)=>({id:crypto.randomUUID(),revision,action});
const puzzle={fen:new Chess().fen(),best:'e2e4',pv:['e2e4','e7e5','g1f3'],color:'white' as const,gameId:'private-game',id:'private-puzzle',played:'d4',loss:500};
describe('shared personal exercise handoff',()=>{
 it('exports only the legal starting position and one recorded recommendation',()=>{
  const e=sharePersonalExercise(puzzle);
  expect(Object.keys(e).sort()).toEqual(['expected','fen','orientation','prompt','version']);
  const raw=JSON.stringify(e);expect(raw).not.toContain('private');expect(raw).not.toContain('e7e5');
  expect(readSharedExercise(raw)).toEqual(e);
  expect(e.expected).toBe('e2e4');
 });
 it('rejects illegal answers, missing promotion, wrong side, extra fields and oversized data',()=>{
  const e=sharePersonalExercise(puzzle);
  for(const bad of [{...e,expected:'e2e5'},{...e,orientation:'black'},{...e,id:'private'},{...e,version:2},{...e,prompt:''}]){
   expect(()=>validateSharedExercise(bad)).toThrow();
  }
  expect(()=>validateSharedExercise({...e,fen:'4k3/P7/8/8/8/8/8/4K3 w - - 0 1',expected:'a7a8'})).toThrow();
  expect(()=>readSharedExercise(' '.repeat(2049))).toThrow('transfer limit');
 });
 it('reveals the recommendation only after host instruction, without exposing personal metadata',()=>{
  const e=sharePersonalExercise(puzzle);
  const r=new Room('study',Date.now(),{seed:e.fen,studyPath:[],studyOrientation:e.orientation});
  const h=r.hostToken;
  const a=r.apply(h,command(0,{kind:'add-guest'})).guests![0];
  const b=r.apply(h,command(1,{kind:'add-guest'})).guests![1];
  r.apply(h,command(2,{kind:'challenge-start',prompt:e.prompt,expected:e.expected}));
  r.apply(a.token,command(3,{kind:'guess',uci:'e2e4'}));
  const waiting=r.read(b.token);
  expect(waiting.snapshot.tree.nodes).toHaveLength(1);
  expect(waiting.snapshot.challenge?.expected).toBeUndefined();
  expect(waiting.snapshot.challenge?.answers).toBeUndefined();
  expect(waiting.ownGuess).toBeUndefined();
  const revealed=r.apply(h,command(4,{kind:'challenge-reveal'})).snapshot.challenge;
  expect(revealed?.expected).toBe('e4');
  expect(revealed?.answers?.[0].correct).toBe(true);
 });
});
