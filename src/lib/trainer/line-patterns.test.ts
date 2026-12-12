import {describe,it,expect} from 'vitest';
import {linePatterns,missedCapture} from './line-patterns';
describe('line pattern evidence',()=>{
 it('detects newly created absolute pin',()=>{expect(linePatterns('4k3/4n3/8/8/8/8/3R4/K7 w - - 0 1',['d2e2'])).toContain('absolute-pin');});
 it('requires a follow-up capture for a king skewer',()=>{const fen='4q3/4k3/8/8/8/8/3R4/K7 w - - 0 1';expect(linePatterns(fen,['d2e2','e7d6','e2e8'])).toContain('king-skewer');expect(linePatterns(fen,['d2e2'])).not.toContain('king-skewer');});
 it('recognizes discovered check',()=>{expect(linePatterns('4k3/8/8/8/4B3/8/8/K3R3 w - - 0 1',['e4f5'])).toContain('discovered-check');});
 it('identifies missed higher-value capture and rejects illegal moves',()=>{expect(missedCapture('4k3/8/8/4q3/8/8/4R3/K7 w - - 0 1','e2e5','e2d2')).toBe(true);expect(linePatterns('4k3/8/8/8/8/8/4R3/K7 w - - 0 1',['e2f4'])).toEqual([]);});
});