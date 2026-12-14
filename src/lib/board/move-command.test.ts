import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {moveCommand} from './move-command';
describe('distance practice move commands',()=>{
 it('accepts SAN, coordinates, natural speech and phonetic files',()=>{
  const c=new Chess();
  for(const s of ['Nf3','knight f three','g1 to f3','golf one foxtrot three'])expect(moveCommand(c,s)).toMatchObject({kind:'move',uci:'g1f3'});
  expect(moveCommand(c,'pawn e four')).toMatchObject({kind:'move',uci:'e2e4'});
  expect(moveCommand(c,'e2 e5')).toEqual({kind:'invalid'});
 });
 it('requires disambiguation and respects legal moves',()=>{
  const c=new Chess('4k3/8/8/8/8/8/3N3N/4K3 w - - 0 1');
  expect(moveCommand(c,'knight f three')).toMatchObject({kind:'ambiguous'});
  expect(moveCommand(c,'knight d2 f3')).toMatchObject({kind:'move',uci:'d2f3'});
 });
 it('supports castling, captures and explicit promotion',()=>{
  const c=new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  expect(moveCommand(c,'castle kingside')).toMatchObject({kind:'move',uci:'e1g1'});
  expect(moveCommand(c,'rook takes a8')).toMatchObject({kind:'move',uci:'a1a8'});
  const p=new Chess('7k/P7/8/8/8/8/8/7K w - - 0 1');
  expect(moveCommand(p,'a7 a8 knight')).toMatchObject({kind:'move',uci:'a7a8n'});
  expect(moveCommand(p,'a7 a8')).toEqual({kind:'invalid'});
 });
});
