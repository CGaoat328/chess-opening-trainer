import {describe,it,expect} from 'vitest';
import {emptyGroupHistory,recordGroupRound,summarizeGroup,MAX_GROUP_ROUNDS} from './group-results';
import {Room,type RoomAction} from './protocol';

const command=(revision:number,action:RoomAction)=>({id:crypto.randomUUID(),revision,action});
describe('revealed group training results',()=>{
 it('counts matched, different, unscored and missed answers separately',()=>{
  let h=emptyGroupHistory();
  h=recordGroupRound(h,{id:'a',scored:true,participants:['Guest 1','Guest 2'],answers:[{name:'Guest 1',correct:true}]});
  h=recordGroupRound(h,{id:'b',scored:true,participants:['Guest 1','Guest 3'],answers:[{name:'Guest 1',correct:false},{name:'Guest 3',correct:true}]});
  h=recordGroupRound(h,{id:'c',scored:false,participants:['Guest 1','Guest 3'],answers:[{name:'Guest 1'}]});
  expect(summarizeGroup(h)).toEqual({rounds:3,omitted:0,scoredRounds:2,hintedRounds:0,guests:[
   {name:'Guest 1',invited:3,submitted:3,afterHint:0,missed:0,scored:2,matched:1,different:1,unscored:1},
   {name:'Guest 2',invited:1,submitted:0,afterHint:0,missed:1,scored:0,matched:0,different:0,unscored:0},
   {name:'Guest 3',invited:2,submitted:1,afterHint:0,missed:1,scored:1,matched:1,different:0,unscored:0}
  ]});
  expect(recordGroupRound(h,h.rounds[0])).toBe(h);
 });
 it('retains only the latest bounded rounds and reports omitted rounds',()=>{
  let h=emptyGroupHistory();
  for(let i=0;i<MAX_GROUP_ROUNDS+2;i++)h=recordGroupRound(h,{id:String(i),scored:true,participants:['Guest 1'],answers:[]});
  expect(h.rounds[0].id).toBe('2');
  expect(summarizeGroup(h)).toMatchObject({rounds:100,omitted:2,scoredRounds:100,guests:[{missed:100}]});
 });
 it('records reveal once, excludes cancelled rounds and protects host-only totals',()=>{
  const r=new Room('study'),h=r.hostToken;
  const a=r.apply(h,command(0,{kind:'add-guest'})).guests![0];
  const b=r.apply(h,command(1,{kind:'add-guest'})).guests![1];
  r.apply(h,command(2,{kind:'challenge-start',prompt:'First',expected:'e2e4'}));
  r.apply(a.token,command(3,{kind:'guess',uci:'e2e4'}));
  expect(r.read(h).groupSummary).toBeUndefined();
  expect(r.read(b.token).groupSummary).toBeUndefined();
  const reveal=command(4,{kind:'challenge-reveal'});
  const revealed=r.apply(h,reveal);
  expect(revealed.groupSummary).toMatchObject({rounds:1,scoredRounds:1,guests:[{name:a.name,matched:1},{name:b.name,missed:1}]});
  expect(r.apply(h,reveal).groupSummary).toEqual(revealed.groupSummary);
  expect(r.read(b.token).groupSummary).toBeUndefined();
  expect(JSON.stringify(revealed.groupSummary)).not.toContain(a.token);
  expect(()=>r.apply(h,command(5,{kind:'group-results-reset'}))).toThrow();
  r.apply(h,command(5,{kind:'challenge-end'}));
  r.apply(h,command(6,{kind:'challenge-start',prompt:'Cancelled'}));
  r.apply(h,command(7,{kind:'challenge-end'}));
  expect(r.read(h).groupSummary?.rounds).toBe(1);
  expect(()=>r.apply(b.token,command(8,{kind:'group-results-reset'}))).toThrow();
  expect(r.apply(h,command(8,{kind:'group-results-reset'})).groupSummary).toBeUndefined();
 });
});


describe('shared hints',()=>{
 it('reveals only the starting square by explicit host action, and counts only later submissions as after-hint',()=>{
  const r=new Room('study'),h=r.hostToken;
  const a=r.apply(h,command(0,{kind:'add-guest'})).guests![0];
  const b=r.apply(h,command(1,{kind:'add-guest'})).guests![1];
  r.apply(h,command(2,{kind:'challenge-start',prompt:'Find the recorded move',expected:'e2e4'}));
  r.apply(a.token,command(3,{kind:'guess',uci:'e2e4'}));
  const before=r.read(b.token).snapshot.challenge!;
  expect(before.hintAvailable).toBe(true);expect(before.hintFrom).toBeUndefined();
  expect(before.expected).toBeUndefined();expect(before.answers).toBeUndefined();
  expect(()=>r.apply(b.token,command(4,{kind:'challenge-hint'}))).toThrow();
  const hint=command(4,{kind:'challenge-hint'});
  r.apply(h,hint);
  const after=r.read(b.token);
  expect(after.snapshot.challenge?.hintFrom).toBe('e2');
  expect(after.snapshot.challenge?.expected).toBeUndefined();
  expect(after.snapshot.challenge?.answers).toBeUndefined();
  expect(after.ownGuess).toBeUndefined();
  expect(r.apply(h,hint).duplicate).toBe(true);
  expect(()=>r.apply(h,command(5,{kind:'challenge-hint'}))).toThrow();
  r.apply(b.token,command(5,{kind:'guess',uci:'e2e3'}));
  const revealed=r.apply(h,command(6,{kind:'challenge-reveal'}));
  expect(revealed.snapshot.challenge?.expected).toBe('e4');
  expect(revealed.groupSummary).toMatchObject({rounds:1,hintedRounds:1,guests:[{name:a.name,afterHint:0,matched:1},{name:b.name,afterHint:1,different:1}]});
  r.apply(h,command(7,{kind:'challenge-end'}));
  r.apply(h,command(8,{kind:'challenge-start',prompt:'Open question'}));
  expect(r.read(b.token).snapshot.challenge?.hintFrom).toBeUndefined();
  expect(r.read(b.token).snapshot.challenge?.hintAvailable).toBeUndefined();
  expect(()=>r.apply(h,command(9,{kind:'challenge-hint'}))).toThrow();
 });
 it('cannot add a hint after all guests submit or after reveal',()=>{
  const r=new Room('study'),h=r.hostToken,a=r.apply(h,command(0,{kind:'add-guest'})).guests![0];
  r.apply(h,command(1,{kind:'challenge-start',prompt:'Find the move',expected:'e2e4'}));
  r.apply(a.token,command(2,{kind:'guess',uci:'e2e4'}));
  expect(()=>r.apply(h,command(3,{kind:'challenge-hint'}))).toThrow();
  r.apply(h,command(3,{kind:'challenge-reveal'}));
  expect(()=>r.apply(h,command(4,{kind:'challenge-hint'}))).toThrow();
 });
});
