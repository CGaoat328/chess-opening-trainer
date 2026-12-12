import {describe,it,expect} from 'vitest';
import {createTree,addMove,selectNode,pathTo,playedMoves,fromPgn,label,pvSan} from './tree';
describe('analysis variation tree',()=>{
it('keeps sibling variations when exploring an earlier position',()=>{let t=addMove(createTree(),'e2e4');t=addMove(t,'e7e5');t=addMove(selectNode(t,1),'c7c5');expect(t.nodes[1].children).toEqual([2,3]);expect(pathTo(t).map(n=>n.san)).toEqual(['','e4','c5']);expect(playedMoves(t).map(m=>m.uci)).toEqual(['e2e4','c7c5']);expect(addMove(selectNode(t,1),'e7e5').current).toBe(2);});
it('rejects illegal moves without modifying the tree',()=>{const t=createTree();expect(()=>addMove(t,'e2e5')).toThrow();expect(t.nodes).toHaveLength(1);});
it('loads PGN and retains the starting position',()=>{const t=fromPgn('1. e4 e5 2. Nf3 *');expect(t.current).toBe(0);expect(t.nodes).toHaveLength(4);expect(label(t.nodes[2],t.nodes[1])).toBe('1… e5');});
it('supports promotion and custom fullmove numbering',()=>{const t=addMove(createTree('7k/P7/8/8/8/8/8/7K w - - 0 42'),'a7a8n');expect(t.nodes[1].san).toBe('a8=N');expect(label(t.nodes[1],t.nodes[0])).toBe('42. a8=N');});
it('converts UCI suggestions to SAN',()=>{const t=createTree();expect(pvSan(t.nodes[0].fen,['e2e4','e7e5','g1f3'])).toEqual(['e4','e5','Nf3']);});
});