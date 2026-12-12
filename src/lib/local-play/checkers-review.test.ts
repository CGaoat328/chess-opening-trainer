import {describe,it,expect} from 'vitest';
import {initial,legal,play} from './checkers';
import {rankMoves} from './checkers-ai';
import {reviewTurn,reviewCheckers} from './checkers-review';
describe('checkers review',()=>{
 it('ranks all legal moves and assigns zero loss to the best',()=>{const s=initial(),rank=rankMoves(s,'medium');expect(rank).toHaveLength(legal(s).length);expect(reviewTurn(s,rank[0].move.path,0,'medium').loss).toBe(0);});
 it('uses the mover perspective for both colors',()=>{const s=initial(),n=play(s,legal(s)[0].path),rank=rankMoves(n,'easy');expect(reviewTurn(n,rank[0].move.path,1,'easy')).toMatchObject({side:'white',loss:0});});
 it('recognizes forced multi-jump turns',()=>{const s=initial();s.board.fill(0);s.board[17]=1;s.board[26]=-1;s.board[44]=-1;s.board[55]=-1;expect(reviewTurn(s,[17,35,53],0,'medium')).toMatchObject({forced:true,loss:0});});
 it('cancels a review without returning a partial report',async()=>{expect(await reviewCheckers([legal(initial())[0].path],'easy',{cancelled:true},()=>{})).toBeNull();});
});