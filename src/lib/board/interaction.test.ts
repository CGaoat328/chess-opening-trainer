import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {legalDestinations} from './interaction';
describe('common board interactions',()=>{
 it('lists only legal destinations',()=>{const d=legalDestinations(new Chess());expect(d.get('e2')).toEqual(expect.arrayContaining(['e3','e4']));expect(d.get('e2')).toHaveLength(2);expect(d.has('a8')).toBe(false);expect(d.has('c1')).toBe(false);});
 it('deduplicates promotion destinations',()=>{expect(legalDestinations(new Chess('7k/4P3/8/8/8/8/8/K7 w - - 0 1')).get('e7')).toEqual(['e8']);});
 it('includes castling and en passant',()=>{expect(legalDestinations(new Chess('4k3/8/8/8/8/8/8/4K2R w K - 0 1')).get('e1')).toContain('g1');expect(legalDestinations(new Chess('7k/8/8/3pP3/8/8/8/K7 w - d6 0 2')).get('e5')).toContain('d6');});
});