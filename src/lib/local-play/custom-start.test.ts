import {describe,it,expect} from 'vitest';
import {Chess,DEFAULT_POSITION} from 'chess.js';
import {playableStart,gameRoot,isCustomRoot} from './custom-start';
import {parsePgn} from '$lib/pgn';

describe('custom local chess start',()=>{
 it('preserves black to move, move number and custom PGN root across save and resume',()=>{
  const fen='7k/8/8/8/8/8/1R6/K7 b - - 0 42';
  const c=playableStart(fen);
  expect(c.turn()).toBe('b');expect(gameRoot(c)).toBe(fen);
  c.move('Kg8');
  const restored=new Chess();restored.loadPgn(c.pgn());
  expect(restored.fen()).toBe(c.fen());
  expect(gameRoot(restored)).toBe(fen);
  expect(isCustomRoot(restored)).toBe(true);
  expect(parsePgn(c.pgn()).moves[0].fenBefore).toBe(fen);
  restored.undo();expect(restored.fen()).toBe(fen);
  expect(restored.undo()).toBeNull();
 });
 it('rejects illegal or already finished starting positions',()=>{
  for(const fen of ['8/8/8/8/8/8/8/8 w - - 0 1','7k/6Q1/6K1/8/8/8/8/8 b - - 0 1','7k/8/8/8/8/8/8/K7 w - - 0 1'])expect(()=>playableStart(fen)).toThrow();
 });
 it('preserves castling and usable en passant rights',()=>{
  const castle=playableStart('4k3/8/8/8/8/8/8/4K2R w K - 0 9');expect(castle.moves()).toContain('O-O');
  const ep=playableStart('7k/8/8/3pP3/8/8/8/K7 w - d6 0 2');expect(ep.moves()).toContain('exd6');
  expect(isCustomRoot(playableStart(DEFAULT_POSITION))).toBe(false);
 });
});
