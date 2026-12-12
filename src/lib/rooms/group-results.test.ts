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
  expect(summarizeGroup(h)).toEqual({rounds:3,omitted:0,scoredRounds:2,guests:[
   {name:'Guest 1',invited:3,submitted:3,missed:0,scored:2,matched:1,different:1,unscored:1},
   {name:'Guest 2',invited:1,submitted:0,missed:1,scored:0,matched:0,different:0,unscored:0},
   {name:'Guest 3',invited:2,submitted:1,missed:1,scored:1,matched:1,different:0,unscored:0}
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
