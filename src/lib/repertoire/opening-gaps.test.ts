import {describe,it,expect} from 'vitest';
import {branchBook} from './branch-practice';
import {addOpeningGaps,rankedOpeningGaps,type OpeningGap} from './opening-gaps';
import {parseOpening} from '$lib/personal-explorer/index';
import type {Line} from './model';
import type {Game} from '$lib/personal-history/history';
const line=(id:string,pgn:string,color:Line['color']='white'):Line=>({id,name:id,pgn,color,notes:'',createdAt:0,updatedAt:0});
const moves=(pgn:string)=>parseOpening({pgn} as Game)!;
describe('opening preparation gaps',()=>{
 it('ranks the first unprepared opponent reply and preserves exact game position evidence',()=>{
  const book=branchBook([line('Scotch','1. e4 e5 2. Nf3 Nc6 3. d4 *')],'white'),gaps=new Map<string,OpeningGap>();
  addOpeningGaps(book,gaps,moves('1. e4 c5 2. Nf3 *'),'first');
  addOpeningGaps(book,gaps,moves('1. e4 c5 2. c3 *'),'second');
  addOpeningGaps(book,gaps,moves('1. e4 e5 2. Nf3 d6 *'),'third');
  const result=rankedOpeningGaps(book,gaps);
  expect(result.map(g=>[g.san,g.count])).toEqual([['c5',2],['d6',1]]);
  expect(result[0]).toMatchObject({gameId:'first',ply:2,context:'1. e4',path:['e2e4'],uci:'c7c5'});
  expect(result[0].fen.split(' ')[1]).toBe('w');
 });
 it('does not count own deviations, prepared replies or games ending early',()=>{
  const book=branchBook([line('Scotch','1. e4 e5 2. Nf3 Nc6 3. d4 *')],'white'),gaps=new Map<string,OpeningGap>();
  for(const pgn of ['1. d4 d5 *','1. e4 e5 2. Bc4 Nf6 *','1. e4 e5 *'])addOpeningGaps(book,gaps,moves(pgn),pgn);
  expect(rankedOpeningGaps(book,gaps)).toEqual([]);
 });
 it('identifies Black repertoire gaps including the opening move',()=>{
  const book=branchBook([line('Caro','1. e4 c6 2. d4 d5 *','black')],'black'),gaps=new Map<string,OpeningGap>();
  addOpeningGaps(book,gaps,moves('1. d4 d5 *'),'a');
  addOpeningGaps(book,gaps,moves('1. e4 c6 2. Nc3 *'),'b');
  expect(rankedOpeningGaps(book,gaps).map(g=>[g.san,g.ply])).toEqual([['d4',1],['Nc3',3]]);
 });
});
