import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {exercises,outcome,matingMoves} from './model';
describe('endgame exercises',()=>{
 it('all presets are legal, ongoing and begin with the learner to move',()=>{for(const e of exercises){const c=new Chess(e.fen);expect(c.isGameOver(),e.id).toBe(false);expect(c.isCheck(),e.id).toBe(false);expect(c.turn(),e.id).toBe(e.color==='white'?'w':'b');expect(outcome(c,e,false)).toBe('ongoing');}});
 it('accepts every legal mating move, not a fixed engine choice',()=>{for(const e of exercises.filter(x=>x.goal==='mate-one')){const moves=matingMoves(e.fen);expect(moves.length,e.id).toBeGreaterThan(0);for(const u of moves){const c=new Chess(e.fen);c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});expect(outcome(c,e,true)).toBe('success');}}});
 it('fails an ordinary nonmating move in mate-in-one mode',()=>{const e=exercises.find(e=>e.id==='rook-mate')!,c=new Chess(e.fen);c.move('Ra2');expect(outcome(c,e,true)).toBe('failed');});
 it('counts a promotion including underpromotion as goal completion, not a claim of victory',()=>{const e=exercises.find(e=>e.id==='pawn-promote')!,c=new Chess(e.fen);c.move('e8=N');expect(c.isDraw()).toBe(true);expect(outcome(c,e,true,true)).toBe('success');});
 it('distinguishes checkmate of either side and drawn conversion',()=>{const e=exercises.find(e=>e.id==='queen-convert')!;expect(outcome(new Chess('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1'),e,true)).toBe('success');expect(outcome(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'),e,true)).toBe('draw');expect(outcome(new Chess('8/8/8/8/8/1k6/1q6/K7 w - - 0 1'),e,true)).toBe('failed');});
});