import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {sharePersonalExercise,readSharedExercise,validateSharedExercise,sharePersonalQueue,readSharedExerciseQueue,validateSharedExerciseQueue,sharePersonalContinuation} from './shared-exercise';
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


describe('consecutive external group exercises',()=>{
 const c=new Chess();c.move('e4');
 const black={fen:c.fen(),best:'c7c5',pv:['c7c5'],color:'black' as const};
 it('deduplicates the selected queue, bounds its size and rejects injected fields',()=>{
  const pack=sharePersonalQueue([puzzle,puzzle,black]);
  expect(pack.exercises).toHaveLength(2);
  expect(readSharedExerciseQueue(JSON.stringify(pack))).toEqual(pack);
  expect(()=>validateSharedExerciseQueue({...pack,exercises:[pack.exercises[0],pack.exercises[0]]})).toThrow('Duplicate');
  expect(()=>validateSharedExerciseQueue({...pack,exercises:Array(31).fill(pack.exercises[0])})).toThrow();
  expect(()=>validateSharedExerciseQueue({...pack,owner:'private'})).toThrow();
  expect(()=>readSharedExerciseQueue(' '.repeat(65537))).toThrow('transfer limit');
 });
 it('advances only after reveal and preserves the original study and guest access',()=>{
  const r=new Room('study',Date.now(),{seed:'1. d4 {Study note} d5 *'}),h=r.hostToken;
  const a=r.apply(h,command(0,{kind:'add-guest'})).guests![0];
  const before=r.read(h).snapshot;
  const [first,second]=sharePersonalQueue([puzzle,black]).exercises;
  expect(()=>r.apply(a.token,command(1,{kind:'challenge-exercise',exercise:first}))).toThrow('Only the host');
  const started=r.apply(h,command(1,{kind:'challenge-exercise',exercise:first}));
  expect(started.snapshot.tree.nodes[0].fen).toBe(first.fen);
  expect(started.snapshot.comments).toBeUndefined();
  expect(started.snapshot.challenge?.expected).toBeUndefined();
  expect(()=>r.apply(h,command(2,{kind:'challenge-exercise',exercise:second}))).toThrow('after the current challenge');
  expect(()=>r.apply(h,command(2,{kind:'flip'}))).toThrow();
  r.apply(a.token,command(2,{kind:'guess',uci:'e2e4'}));
  r.apply(h,command(3,{kind:'challenge-reveal'}));
  const next=r.apply(h,command(4,{kind:'challenge-exercise',exercise:second}));
  expect(next.snapshot.challenge?.id).not.toBe(started.snapshot.challenge?.id);
  expect(next.snapshot.challenge?.submitted).toBe(0);
  expect(next.snapshot.challenge?.expected).toBeUndefined();
  expect(next.snapshot.challenge?.answers).toBeUndefined();
  expect(next.snapshot.orientation).toBe('black');
  expect(r.read(a.token).ownGuess).toBeUndefined();
  expect(()=>r.apply(a.token,command(5,{kind:'guess',uci:'e2e4'}))).toThrow();
  r.apply(a.token,command(5,{kind:'guess',uci:'c7c5'}));
  expect(r.apply(h,command(6,{kind:'challenge-reveal'})).snapshot.challenge?.expected).toBe('c5');
  const after=r.apply(h,command(7,{kind:'challenge-end'})).snapshot;
  expect(after.tree).toEqual(before.tree);
  expect(after.comments).toEqual(before.comments);
  expect(after.orientation).toBe(before.orientation);
 });
});


describe('recorded group continuation',()=>{
 it('includes the recorded opponent reply between successive decisions',()=>{
  const c=new Chess(),p={...puzzle,pv:['e2e4','e7e5','g1f3','b8c6','d2d4']};
  const queue=sharePersonalContinuation(p);
  expect(queue.exercises.map(e=>e.expected)).toEqual(['e2e4','g1f3','d2d4']);
  expect(queue.exercises[0].fen).toBe(c.fen());
  c.move('e4');c.move('e5');
  expect(queue.exercises[1].fen).toBe(c.fen());
  c.move('Nf3');c.move('Nc6');
  expect(queue.exercises[2].fen).toBe(c.fen());
  expect(readSharedExerciseQueue(JSON.stringify(queue))).toEqual(queue);
 });
 it('uses one round if the stored line has no complete further decision',()=>{
  expect(sharePersonalContinuation({...puzzle,pv:['e2e4','e7e5']}).exercises).toHaveLength(1);
 });
});
