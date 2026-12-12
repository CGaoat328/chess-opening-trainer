import {describe,it,expect} from 'vitest';
import {DEFAULT_POSITION} from 'chess.js';
import {explorerUrl,parseStats,total} from './public-stats';
describe('public opening statistics',()=>{
 it('uses official endpoint and selected rating band',()=>{const u=new URL(explorerUrl(DEFAULT_POSITION,0,'rapid'));expect(u.origin).toBe('https://explorer.lichess.org');expect(u.searchParams.get('ratings')).toBe('0');expect(u.searchParams.get('fen')).toBe(DEFAULT_POSITION);});
 it('validates moves and counts',()=>{const stats=parseStats({white:10,draws:2,black:8,moves:[{uci:'e2e4',white:5,draws:1,black:3},{uci:'e2e5',white:2,draws:0,black:1}]},DEFAULT_POSITION);expect(total(stats)).toBe(20);expect(stats.moves).toEqual([{uci:'e2e4',san:'e4',white:5,draws:1,black:3}]);});
 it('rejects malformed totals',()=>{expect(()=>parseStats({white:-1,draws:0,black:0,moves:[]},DEFAULT_POSITION)).toThrow();});
});