import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {judgeAlternative} from './alternatives';
import type {EvalResult} from '$lib/engine/engine';
const fen=new Chess().fen();
function result(cp=35,depth=12):EvalResult{return {cp:50,bestUci:'e2e4',pv:['e2e4','e7e5','g1f3'],lines:[{score:{cp:50},pv:['e2e4','e7e5','g1f3'],depth:12},{score:{cp},pv:['d2d4','d7d5','c2c4'],depth}]};}
describe('alternative decisions',()=>{
 it('accepts comparable same-depth lines and preserves requested continuation',()=>{const v=judgeAlternative(fen,'white','d2d4',2,result());expect(v.kind).toBe('accepted');if(v.kind==='accepted')expect(v.steps.map(s=>s.uci)).toEqual(['d2d4','d7d5','c2c4']);});
 it('does not penalize missing, shallow, mixed-depth or borderline evidence',()=>{expect(judgeAlternative(fen,'white','c2c4',1,result()).kind).toBe('uncertain');expect(judgeAlternative(fen,'white','d2d4',1,result(35,11)).kind).toBe('uncertain');expect(judgeAlternative(fen,'white','d2d4',1,result(0)).kind).toBe('uncertain');});
 it('penalizes only substantially inferior comparable lines',()=>expect(judgeAlternative(fen,'white','d2d4',1,result(-40)).kind).toBe('inferior'));
 it('does not accept a truncated continuation or invalid move',()=>{expect(judgeAlternative(fen,'white','d2d4',3,result()).kind).toBe('uncertain');expect(judgeAlternative(fen,'white','d2d5',1,result()).kind).toBe('uncertain');});
 it('normalizes scores for black',()=>{const c=new Chess();c.move('e4');const r:EvalResult={bestUci:'e7e5',pv:['e7e5'],lines:[{score:{cp:-50},pv:['e7e5'],depth:12},{score:{cp:-35},pv:['c7c5'],depth:12}]};expect(judgeAlternative(c.fen(),'black','c7c5',1,r).kind).toBe('accepted');});
 it('does not accept a centipawn score in place of a winning mate',()=>{const r=result();r.lines[0].score={mate:2};expect(judgeAlternative(fen,'white','d2d4',1,r).kind).toBe('inferior');r.lines[1].score={mate:2};expect(judgeAlternative(fen,'white','d2d4',1,r).kind).toBe('accepted');});
 it('accepts a legal immediate checkmate even if not listed',()=>{const c=new Chess();c.loadPgn('1. f3 e5 2. g4 *');expect(judgeAlternative(c.fen(),'black','d8h4',3,{bestUci:null,pv:[],lines:[]}).kind).toBe('accepted');});
});
