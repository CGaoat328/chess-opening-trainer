import {describe,it,expect} from 'vitest';
import {DEFAULT_POSITION,Chess} from 'chess.js';
import {recordCardReview,sameExercise,cardAt,answerLines,advanceCardAnswer,resolveCardLine,validateCard,resolveCardAnswer,answerCard,encodeCardCollection,decodeCardCollection,type SavedCard} from './card-collection';
import {decode} from '$lib/backup/model';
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
  expect(()=>decodeCardCollection('{"format":"oct-position-cards","version":3,"cards":[]}')).toThrow();
 });
 it('respects historical terminal status when resolving an answer',()=>{
  const chess=new Chess(),moves=['g1f3','g8f6','f3g1','f6g8','g1f3','g8f6','f3g1','f6g8'];
  for(const u of moves)chess.move({from:u.slice(0,2),to:u.slice(2,4)});
  expect(()=>resolveCardAnswer({fen:chess.fen(),orientation:'white',root:DEFAULT_POSITION,moves},'e4')).toThrow();
 });
});

describe('card sequences and spaced review',()=>{
 it('accepts SAN or coordinates, replays both sides and preserves the old single-move representation',()=>{
  const line=resolveCardLine(fixture.source,['e4','e7e5','Nf3']);
  expect(line.steps.map(m=>m.uci)).toEqual(['e2e4','e7e5','g1f3']);
  const card=validateCard({...fixture,answer:{...fixture.answer!,continuation:['e7e5','g1f3']}});
  expect(cardAt(card,2).fen).toBe(line.steps[1].fen);
  expect(answerCard(card).source.fen).toBe(line.steps[2].fen);
  expect(answerCard(card).options.question).toContain('e4 e5 Nf3');
  expect(()=>resolveCardLine(fixture.source,['e4','Nf3'])).toThrow();
  expect(()=>resolveCardLine(fixture.source,['f3','e5','g4','Qh4#','e4'])).toThrow();
  expect(JSON.parse(encodeCardCollection([fixture])).version).toBe(1);
  expect(JSON.parse(encodeCardCollection([card])).version).toBe(2);
  expect(decodeCardCollection(encodeCardCollection([card]))).toEqual([card]);
  expect(()=>decodeCardCollection(JSON.stringify({format:'oct-position-cards',version:1,cards:[card]}))).toThrow();
 });
 it('practises shared branches, renders the chosen legal answer and preserves all lines in both backups',()=>{
  const card=validateCard({...fixture,answer:{...fixture.answer!,continuation:['e7e5','g1f3'],variations:[['d2d4','d7d5','c2c4'],['e2e4','e7e5','f1c4'],['e2e4','c7c5','g1f3']]}});
  const lines=answerLines(card);
  const next=advanceCardAnswer(lines,[0,1,2,3],0,'e2e4');
  expect(next).toEqual({step:2,solved:false,candidates:[0,2]});
  expect(advanceCardAnswer(lines,next!.candidates,2,'f1c4')).toEqual({step:3,solved:true,candidates:[2]});
  expect(advanceCardAnswer(lines,[0,1,2,3],0,'d2d4')?.candidates).toEqual([1]);
  expect(advanceCardAnswer(lines,[0,1,2,3],0,'g1f3')).toBeNull();
  const image=answerCard(card,1);
  expect(image.source.fen).toBe(resolveCardLine(fixture.source,['d4','d5','c4']).chess.fen());
  expect(image.options).toMatchObject({face:'answer',question:'Answer: d4 d5 c4 — Control the centre.'});
  expect(card.options).toEqual(fixture.options);
  expect(sameExercise(card,{...card,answer:{...card.answer!,variations:undefined}})).toBe(false);
  const raw=encodeCardCollection([card]);
  expect(JSON.parse(raw).version).toBe(2);
  expect(decodeCardCollection(raw)).toEqual([card]);
  expect(()=>decodeCardCollection(JSON.stringify({...JSON.parse(raw),version:1}))).toThrow('Extended cards require version 2.');
  const backup={format:'personal-chess-backup',version:2,createdAt:'2026-01-01',games:[],repertoire:[],reports:[],progress:[],accounts:'',cards:[card,{...fixture,id:'old-card'}]};
  expect(decode(JSON.stringify(backup))).toEqual(backup);
 });
 it('rejects illegal, duplicate and unfinished alternative lines',()=>{
  for(const variations of [[['e2e5']],[['e2e4']],[['e2e4','e7e5']],[['d2d4'],['d2d4','d7d5']]]){
   expect(()=>validateCard({...fixture,answer:{...fixture.answer!,variations}})).toThrow();
  }
 });
 it('schedules successful and assisted reviews, preserving counters in portable backup',()=>{
  const now=1000000,good=recordCardReview(fixture,'good',{solved:true,wrong:0,hints:0},now);
  expect(good.progress).toMatchObject({reviews:1,solved:1,interval:1,due:now+86400000});
  const again=recordCardReview(good,'easy',{solved:false,wrong:1,hints:1},now+1000);
  expect(again.progress).toMatchObject({reviews:2,solved:1,wrong:1,hints:1,interval:0,due:now+1000+600000});
  const assisted=recordCardReview(again,'easy',{solved:true,wrong:0,hints:1},now+2000);
  expect(assisted.progress?.interval).toBe(1);
  expect(decodeCardCollection(encodeCardCollection([assisted]))).toEqual([assisted]);
  expect(()=>validateCard({...good,progress:{...good.progress,id:'another'}})).toThrow();
  expect(()=>recordCardReview({...fixture,answer:undefined},'good',{solved:true,wrong:0,hints:0},now)).toThrow();
  expect(sameExercise(good,{...good,title:'New title'})).toBe(true);
  expect(sameExercise(good,{...good,answer:{...fixture.answer!,uci:'d2d4'}})).toBe(false);
 });
});
