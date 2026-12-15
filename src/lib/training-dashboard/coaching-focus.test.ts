import {describe,it,expect} from 'vitest';
import {coachingFocus} from './coaching-focus';
import type {PhaseRow} from './performance';
import type {SessionTask} from './daily-session';
const phase=(label:string,graded=40,errors=10,games=5):PhaseRow=>({label,graded,errors,games,loss:0,examples:[]});
const task=(category:SessionTask['category'],priority=45,personal=true):SessionTask=>({id:category,category,title:category,reason:'synthetic',minutes:2,priority,path:'/personal-puzzles',personal});
describe('coaching focus',()=>{
 it('recommends a supported focus only when matching practice is available',()=>{
  expect(coachingFocus([phase('Endgame'),phase('Middlegame',40,5)],[task('endgames'),task('tactics')])).toMatchObject({focus:'endgames',sample:true});
  expect(coachingFocus([phase('Endgame'),phase('Opening',40,5)],[task('tactics')])).toMatchObject({focus:'tactics',sample:true});
 });
 it('does not mistake opening game errors for recall failures',()=>{
  expect(coachingFocus([phase('Opening')],[task('openings')])).toMatchObject({focus:'openings',sample:false});
 });
 it('does not diagnose small samples or use curated exercises as personal evidence',()=>{
  expect(coachingFocus([phase('Endgame',10,5,2)],[task('endgames',45,false)])).toMatchObject({focus:'balanced',sample:false});
 });
});
