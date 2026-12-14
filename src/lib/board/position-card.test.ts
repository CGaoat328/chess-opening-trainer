import {describe,it,expect} from 'vitest';
import {Chess,DEFAULT_POSITION} from 'chess.js';
import {cardPosition,cardSquares} from './position-card';
describe('position cards',()=>{
 it('replays only the selected legal history and derives exact move number and turn',()=>{
  const c=new Chess();c.move('e4');c.move('e5');c.move('Nf3');
  const info=cardPosition({fen:c.fen(),orientation:'white',root:DEFAULT_POSITION,moves:['e2e4','e7e5','g1f3']});
  expect(info.history).toEqual(['1. e4','1… e5','2. Nf3']);
  expect(info.status).toBe('Black to move');expect(info.parsed.fullmove).toBe(2);expect(info.proven).toBe(true);
  expect(()=>cardPosition({fen:c.fen(),orientation:'white',root:DEFAULT_POSITION,moves:['e2e4']})).toThrow();
  expect(()=>cardPosition({fen:c.fen(),orientation:'white',root:DEFAULT_POSITION,moves:['e2e5']})).toThrow();
 });
 it('rotates both axes with the side facing the viewer',()=>{
  expect(cardSquares('white').squares[0].square).toBe('a8');expect(cardSquares('white').squares[63].square).toBe('h1');
  expect(cardSquares('black').squares[0].square).toBe('h1');expect(cardSquares('black').squares[63].square).toBe('a8');
 });
 it('preserves custom position numbering without claiming historic reachability',()=>{
  const info=cardPosition({fen:'7k/8/8/8/8/8/1R6/K7 b - - 0 42',orientation:'black'});
  expect(info.parsed.fullmove).toBe(42);expect(info.proven).toBe(false);expect(info.history).toEqual([]);
 });
 it('identifies a terminal position and rejects malformed positions',()=>{
  const c=new Chess();for(const m of ['f3','e5','g4','Qh4#'])c.move(m);
  expect(cardPosition({fen:c.fen(),orientation:'white',root:DEFAULT_POSITION,moves:['f2f3','e7e5','g2g4','d8h4']}).status).toBe('Checkmate');
  expect(()=>cardPosition({fen:'8/8/8/8/8/8/8/8 w - - 0 1',orientation:'white'})).toThrow();
 });
});
