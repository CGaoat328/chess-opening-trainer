import {describe,it,expect} from 'vitest';
import {DEFAULT_POSITION,Chess} from 'chess.js';
import {validateCard,resolveCardAnswer,answerCard,encodeCardCollection,decodeCardCollection,type SavedCard} from './card-collection';
const fixture:SavedCard={id:'test-card',createdAt:1,updatedAt:1,title:'First move',collection:'Openings',source:{fen:DEFAULT_POSITION,orientation:'white',root:DEFAULT_POSITION,moves:[]},options:{mode:'challenge',orientation:'white',theme:'green',question:'What would you play?',includeMoves:false},answer:{uci:'e2e4',explanation:'Control the centre.'}};
describe('position card collection',()=>{
 it('preserves a legal question and answer, with the answer separately derived',()=>{
  const c=validateCard(fixture);
  expect(c).toEqual(fixture);
  expect(resolveCardAnswer(c.source,'e4').uci).toBe('e2e4');
  const after=new Chess();after.move('e4');
  const back=answerCard(c);
  expect(back.source.fen).toBe(after.fen());
  expect(back.source.moves).toEqual(['e2e4']);
  expect(back.options.question).toContain('Answer: e4');
  expect(c.options.question).toBe('What would you play?');
  expect(c.source.fen).toBe(DEFAULT_POSITION);
 });
 it('rejects illegal moves, bad promotion choices, malformed records and duplicate IDs',()=>{
  expect(()=>resolveCardAnswer(fixture.source,'e2e5')).toThrow();
  expect(()=>validateCard({...fixture,answer:{uci:'e2e5',explanation:''}})).toThrow();
  expect(()=>validateCard({...fixture,options:{...fixture.options,mode:'diagram'}})).toThrow();
  expect(()=>validateCard({...fixture,source:{...fixture.source,moves:['e2e4']}})).toThrow();
  expect(()=>decodeCardCollection(JSON.stringify({format:'oct-position-cards',version:1,cards:[fixture,fixture]}))).toThrow();
  const source={fen:'7k/P7/8/8/8/8/8/K7 w - - 0 1',orientation:'white' as const};
  expect(resolveCardAnswer(source,'a7a8q').san).toBe('a8=Q+');
  expect(()=>resolveCardAnswer(source,'a7a8')).toThrow();
 });
 it('round-trips collection files without changing card identities',()=>{
  expect(decodeCardCollection(encodeCardCollection([fixture]))).toEqual([fixture]);
  expect(()=>decodeCardCollection('{"format":"oct-position-cards","version":2,"cards":[]}')).toThrow();
 });
 it('respects historical terminal status when resolving an answer',()=>{
  const chess=new Chess(),moves=['g1f3','g8f6','f3g1','f6g8','g1f3','g8f6','f3g1','f6g8'];
  for(const u of moves)chess.move({from:u.slice(0,2),to:u.slice(2,4)});
  expect(()=>resolveCardAnswer({fen:chess.fen(),orientation:'white',root:DEFAULT_POSITION,moves},'e4')).toThrow();
 });
});
