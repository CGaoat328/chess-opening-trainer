import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {lessonLine,lesson} from './lesson';
import type {Puzzle} from './model';
describe('puzzle lesson evidence',()=>{
 it('describes real captures and stops at illegal moves',()=>{const c=new Chess();const steps=lessonLine(c.fen(),['e2e4','d7d5','e4d5','a1a8','g8f6']);expect(steps).toHaveLength(3);expect(steps[2].fact).toContain('captures a pawn');});
 it('compares finite lines from the original position',()=>{const c=new Chess();const p={fen:c.fen(),color:'white',best:'e2e4',pv:['e2e4','d7d5','e4d5'],playedUci:'d2d4',refutation:['e7e5','d4e5']} as Puzzle;const l=lesson(p);expect(l.bestMaterial).toBe(1);expect(l.originalMaterial).toBe(1);expect(l.original[0].san).toBe('d4');});
 it('labels a verified checkmate',()=>{const c=new Chess();c.loadPgn('1. f3 e5 2. g4 *');expect(lessonLine(c.fen(),['d8h4'])[0].fact).toContain('checkmate');});
});