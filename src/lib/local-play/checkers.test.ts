import {describe,it,expect} from 'vitest';
import {initial,legal,play,replay,number,type Position} from './checkers';
function position(pieces:Record<number,number>):Position{const s=initial();s.board.fill(0);for(const [i,p] of Object.entries(pieces))s.board[Number(i)]=p as Position['board'][number];return s;}
describe('English checkers',()=>{
it('starts with 12 pieces each and seven legal turns',()=>{const s=initial();expect(s.board.filter(x=>x===1)).toHaveLength(12);expect(s.board.filter(x=>x===-1)).toHaveLength(12);expect(legal(s)).toHaveLength(7);expect(number(1)).toBe(1);});
it('forces a complete multiple jump',()=>{const s=position({17:1,26:-1,44:-1,55:-1});expect(legal(s).map(m=>m.path)).toEqual([[17,35,53]]);expect(()=>play(s,[17,35])).toThrow();const n=play(s,[17,35,53]);expect(n.board[26]).toBe(0);expect(n.board[44]).toBe(0);expect(n.turn).toBe(-1);});
it('crowns a man and ends the turn',()=>{const s=position({42:1,51:-1,53:-1});const n=play(s,[42,60]);expect(n.board[60]).toBe(2);expect(n.turn).toBe(-1);});
it('replays legal history',()=>{const s=initial(),m=legal(s)[0];expect(replay([m.path])[1]).toEqual(play(s,m.path));});
});