import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {solution,advance} from './sequence';
const start=new Chess().fen();
const p={fen:start,best:'e2e4',pv:['e2e4','e7e5','g1f3','b8c6','f1b5','a7a6'],color:'white' as const};
describe('stored puzzle continuations',()=>{
 it('preserves single move mode and bounds continuation to three decisions',()=>{expect(solution(p,'single').map(s=>s.uci)).toEqual(['e2e4']);expect(solution(p,'continuation').map(s=>s.uci)).toEqual(p.pv.slice(0,5));});
 it('plays only stored legal moves and ends on a player decision',()=>{expect(solution({...p,pv:['e2e4','e7e5','g1g8']},'continuation').map(s=>s.uci)).toEqual(['e2e4']);expect(solution({...p,pv:['d2d4']},'continuation')).toHaveLength(1);});
 it('requires each decision and leaves cursor unchanged on errors',()=>{const s=solution(p,'continuation');expect(advance(s,0,'d2d4')).toEqual({correct:false,cursor:0,solved:false});expect(advance(s,0,'e2e4')).toEqual({correct:true,cursor:2,solved:false});expect(advance(s,2,'g1f3')).toEqual({correct:true,cursor:4,solved:false});expect(advance(s,4,'f1b5')).toEqual({correct:true,cursor:5,solved:true});});
 it('rejects wrong side and illegal first move',()=>{expect(()=>solution({...p,color:'black'},'single')).toThrow();expect(()=>solution({...p,best:'e2e5'},'single')).toThrow();});
 it('supports black decisions and underpromotion',()=>{const c=new Chess();c.move('e4');expect(solution({fen:c.fen(),color:'black',best:'e7e5',pv:['e7e5','g1f3','b8c6']},'continuation')).toHaveLength(3);const x=solution({fen:'7k/P7/8/8/8/8/8/7K w - - 0 1',best:'a7a8n',pv:['a7a8n'],color:'white'},'single');expect(x[0].san).toContain('=N');});
 it('does not accept moves after completion',()=>{expect(()=>advance(solution(p,'single'),1,'e7e5')).toThrow();});
});