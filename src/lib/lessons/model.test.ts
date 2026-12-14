import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {lessons,attemptLesson,lessonHint,coreLessonIds,specialLessonIds} from './model';
describe('beginner curriculum',()=>{
 it('provides a legal nonterminal position and solvable objective for every lesson',()=>{expect(new Set(lessons.map(l=>l.id)).size).toBe(lessons.length);for(const l of lessons){const c=new Chess(l.fen);expect(c.turn(),l.id).toBe('w');expect(c.isGameOver(),l.id).toBe(false);const hint=lessonHint(l);expect(hint,l.id).toBeTruthy();expect(attemptLesson(l,hint!).correct,l.id).toBe(true);for(const u of l.accepted)expect(attemptLesson(l,u).correct,l.id).toBe(true);}});
 it('puts the nine core lessons before three special moves',()=>{expect(lessons.map(l=>l.id)).toEqual([...coreLessonIds,...specialLessonIds]);});
 it('accepts every legal escape from check without accepting a move that leaves the king attacked',()=>{const l=lessons.find(l=>l.id==='escape-check')!,c=new Chess(l.fen);expect(c.isCheck()).toBe(true);expect(c.moves({verbose:true}).map(m=>m.lan).sort()).toEqual([...l.accepted].sort());for(const m of l.accepted){const r=attemptLesson(l,m);expect(r.correct).toBe(true);}expect(attemptLesson(l,'e1e2').correct).toBe(false);});
 it('keeps the position unchanged after legal non-target moves or illegal moves',()=>{const l=lessons[0];expect(attemptLesson(l,'e2e3')).toEqual({correct:false,fen:l.fen});expect(attemptLesson(l,'e2e5')).toEqual({correct:false,fen:l.fen});});
 it('applies both castling piece movements',()=>{const l=lessons.find(l=>l.id==='castle')!,r=attemptLesson(l,'e1g1'),c=new Chess(r.fen);expect(c.get('g1')?.type).toBe('k');expect(c.get('f1')?.type).toBe('r');});
 it('removes the captured pawn en passant',()=>{const l=lessons.find(l=>l.id==='en-passant')!,r=attemptLesson(l,'e5d6'),c=new Chess(r.fen);expect(c.get('d6')?.color).toBe('w');expect(c.get('d5')).toBeUndefined();});
 it('requires queen promotion in the specified lesson',()=>{const l=lessons.find(l=>l.id==='promote')!;expect(attemptLesson(l,'e7e8n').correct).toBe(false);expect(new Chess(attemptLesson(l,'e7e8q').fen).get('e8')?.type).toBe('q');});
 it('accepts all actual checkmating moves',()=>{const l=lessons.find(l=>l.id==='mate')!;for(const m of new Chess(l.fen).moves({verbose:true}))expect(attemptLesson(l,m.lan).correct).toBe(m.san.endsWith('#'));});
});