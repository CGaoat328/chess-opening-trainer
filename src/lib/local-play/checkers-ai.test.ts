import {describe,it,expect} from 'vitest';
import {initial,legal,play,type Position} from './checkers';
import {chooseMove,material} from './checkers-ai';
describe('checkers computer',()=>{
 it('selects legal moves for both sides at every difficulty',()=>{for(const d of ['easy','medium','hard'] as const){const a=initial(),m=chooseMove(a,d,()=>0)!;expect(legal(a)).toContainEqual(m);const b=play(a,m.path);expect(legal(b)).toContainEqual(chooseMove(b,d,()=>0));}});
 it('completes a compulsory multiple jump',()=>{const s=initial();s.board.fill(0);s.board[17]=1;s.board[26]=-1;s.board[44]=-1;s.board[55]=-1;expect(chooseMove(s,'hard')?.path).toEqual([17,35,53]);});
 it('returns no move in a finished game',()=>{const s:Position={...initial(),result:'1-0'};expect(chooseMove(s)).toBeNull();expect(material(s)).toBeGreaterThan(0);});
});