import {describe,it,expect} from 'vitest';
import {createTree,addMove,selectNode} from './tree';
import {moveRows,navigationTarget,browseLine} from './navigation';
describe('analysis notation',()=>{
 it('pairs SAN by fullmove and includes future moves on the chosen path',()=>{let t=addMove(addMove(addMove(createTree(),'e2e4'),'e7e5'),'g1f3');t=selectNode(t,1);expect(moveRows(t).map(r=>[r.number,r.white?.san,r.black?.san])).toEqual([[1,'e4','e5'],[2,'Nf3',undefined]]);});
 it('handles custom black-to-move fullmove numbers',()=>{const t=addMove(createTree('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 12'),'e7e5');expect(moveRows(t)[0]).toMatchObject({number:12,black:{san:'e5'}});expect(moveRows(t)[0].white).toBeUndefined();});
 it('navigates sibling variations and follows current branch instead of jumping to a different main line',()=>{let t=addMove(addMove(createTree(),'e2e4'),'e7e5');t=addMove(selectNode(t,1),'c7c5');expect(navigationTarget(t,'ArrowUp')).toBe(2);expect(navigationTarget(t,'ArrowDown')).toBeNull();expect(navigationTarget(t,'ArrowLeft')).toBe(1);expect(navigationTarget(t,'Home')).toBe(0);expect(navigationTarget(t,'End')).toBe(3);expect(browseLine(t).map(n=>n.id)).toEqual([0,1,3]);});
});