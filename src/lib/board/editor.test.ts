import {describe,it,expect} from 'vitest';
import {DEFAULT_POSITION} from 'chess.js';
import {startingEditorPosition,emptyEditorPosition,parseEditorFen,editorFen,editSquare,validateEditorPosition} from './editor';
describe('board editor',()=>{
 it('round trips standard FEN and permits incomplete editing drafts but blocks analysis',()=>{
  expect(editorFen(startingEditorPosition())).toBe(DEFAULT_POSITION);
  expect(validateEditorPosition(startingEditorPosition()).valid).toBe(true);
  expect(validateEditorPosition(emptyEditorPosition()).valid).toBe(false);
 });
 it('moves and removes pieces and clears incompatible rights and en passant',()=>{
  const p=editSquare(startingEditorPosition(),'h3','R','h1');
  expect(p.pieces.h1).toBeUndefined();expect(p.pieces.h3).toBe('R');expect(p.rights).toBe('Qkq');
  const ep=parseEditorFen('7k/8/8/3pP3/8/8/8/K7 w - d6 0 2');
  expect(validateEditorPosition(ep).valid).toBe(true);
  expect(editSquare(ep,'e5').ep).toBe('-');
 });
 it('rejects malformed FEN and impossible king/pawn/castling/en passant states',()=>{
  expect(()=>parseEditorFen('8/8/8/8/8/8/8/9 w - - 0 1')).toThrow();
  for(const fen of ['8/8/8/8/8/8/4k3/4K3 w - - 0 1','7k/8/8/8/8/8/8/PK6 w - - 0 1','7k/8/8/8/8/8/8/4K3 w K - 0 1','7k/8/8/8/8/8/8/K7 w - d6 0 2','4k3/8/8/8/8/8/4R3/K7 w - - 0 1'])expect(validateEditorPosition(parseEditorFen(fen)).valid,fen).toBe(false);
 });
 it('requires missing pawns for additional queens and same-colour bishops',()=>{
  expect(validateEditorPosition(parseEditorFen('7k/8/8/8/8/QQ6/PPPPPPPP/K7 w - - 0 1')).valid).toBe(false);
  expect(validateEditorPosition(parseEditorFen('7k/8/8/8/8/QQ6/1PPPPPPP/K7 w - - 0 1')).valid).toBe(true);
  expect(validateEditorPosition(parseEditorFen('8/7k/8/8/8/B1B5/PPPPPPPP/K7 w - - 0 1')).valid).toBe(false);
 });
 it('accepts an ordinary composed position with side to move in check',()=>{
  expect(validateEditorPosition(parseEditorFen('4r2k/8/8/8/8/8/8/4K3 w - - 0 1')).valid).toBe(true);
 });
});
