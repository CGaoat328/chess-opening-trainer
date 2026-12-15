import {describe,it,expect} from 'vitest';
import {initial,legal} from './checkers';
import {reviewTurn} from './checkers-review';
import {practiceOptions,checkPractice,reviewSummary} from './checkers-practice';
describe('focused checkers practice',()=>{
 it('only offers legal starting pieces and landing squares',()=>{
  const s=initial(),moves=legal(s);
  expect(practiceOptions(s,[]).targets.sort()).toEqual([...new Set(moves.map(m=>m.path[0]))].sort());
  expect(practiceOptions(s,[0]).targets).toEqual([]);
  const path=moves[0].path;
  expect(practiceOptions(s,path).complete?.path).toEqual(path);
  expect(checkPractice(s,path,0,'easy')).toEqual(reviewTurn(s,path,0,'easy'));
 });
 it('requires the entire compulsory capture sequence before completing',()=>{
  const s=initial();s.board.fill(0);s.board[17]=1;s.board[26]=-1;s.board[44]=-1;s.board[55]=-1;
  expect(practiceOptions(s,[]).targets).toEqual([17]);
  expect(practiceOptions(s,[17]).targets).toEqual([35]);
  expect(practiceOptions(s,[17,35])).toMatchObject({targets:[53],complete:undefined});
  expect(practiceOptions(s,[17,35,53]).complete?.path).toEqual([17,35,53]);
 });
 it('keeps forced turns separate from decisions and ranks filtered examples',()=>{
  const row=reviewTurn(initial(),legal(initial())[0].path,0,'easy');
  const rows=[{...row,side:'black' as const,loss:10,forced:false},{...row,ply:1,side:'white' as const,loss:40,forced:false},{...row,ply:2,loss:0,forced:true},{...row,ply:3,loss:0,forced:false}];
  expect(reviewSummary(rows,'all')).toMatchObject({turns:4,forced:1,best:1,improvable:2});
  expect(reviewSummary(rows,'all').examples.map(x=>x.ply)).toEqual([1,0]);
  expect(reviewSummary(rows,'white')).toMatchObject({turns:1,improvable:1});
 });
});
