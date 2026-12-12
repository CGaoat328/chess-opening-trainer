import {describe,it,expect} from 'vitest';
import {cursorMove,selectSquare} from './spatial-input';
describe('spatial controller navigation',()=>{
 it('uses board orientation and clamps at edges',()=>{expect(cursorMove('a1','left')).toBe('a1');expect(cursorMove('a1','up')).toBe('a2');expect(cursorMove('h8','right')).toBe('h8');expect(cursorMove('e4','up','black')).toBe('e3');expect(cursorMove('e4','left','black')).toBe('f4');});
 it('only selects movable origins and legal destinations; preserves explicit promotion choices',()=>{const legal=[{from:'a7',to:'a8',promotion:'q',san:'a8=Q'},{from:'a7',to:'a8',promotion:'n',san:'a8=N'}];expect(selectSquare(legal,'','e4').selected).toBe('');expect(selectSquare(legal,'','a7').selected).toBe('a7');expect(selectSquare(legal,'a7','a8').choices).toHaveLength(2);expect(selectSquare(legal,'a7','a7').selected).toBe('');});
});
