import {Chess} from 'chess.js';
import {describe,it,expect} from 'vitest';
import {automaticResult,validateClaim,definitelyCannotMate,positionKey} from './competitive-rules';
const cycle=['Nf3','Nf6','Ng1','Ng8'];
describe('competitive draw rules',()=>{
 it('threefold is a claim, fivefold is automatic',()=>{const c=new Chess();for(let n=0;n<2;n++)for(const m of cycle)c.move(m);expect(validateClaim(c,'threefold')).toBe(true);expect(automaticResult(c)).toBe('*');for(let n=0;n<2;n++)for(const m of cycle)c.move(m);expect(automaticResult(c)).toBe('1/2-1/2');});
 it('validates intended repetition without making the move',()=>{const c=new Chess();for(const m of [...cycle,...cycle.slice(0,3)])c.move(m);const fen=c.fen();expect(validateClaim(c,'threefold')).toBe(false);expect(validateClaim(c,'threefold','f6g8')).toBe(true);expect(validateClaim(c,'threefold','a1a8')).toBe(false);expect(c.fen()).toBe(fen);expect(c.history()).toHaveLength(7);});
 it('separates 50 and 75 move thresholds',()=>{const c=new Chess('4k3/8/8/8/8/8/R7/4K3 w - - 99 51');expect(validateClaim(c,'fifty-move')).toBe(false);expect(validateClaim(c,'fifty-move','a2a3')).toBe(true);c.move('Ra3');expect(validateClaim(c,'fifty-move')).toBe(true);expect(automaticResult(c)).toBe('*');expect(automaticResult(new Chess('4k3/8/8/8/8/8/R7/4K3 w - - 150 80'))).toBe('1/2-1/2');});
 it('checkmate takes precedence at 150 halfmoves',()=>{const c=new Chess('7k/6Q1/6K1/8/8/8/8/8 b - - 150 80');expect(automaticResult(c)).toBe('1-0');});
 it('keeps castling and en passant in position identity',()=>{expect(positionKey('x w K - 0 1')).not.toBe(positionKey('x w - - 0 1'));expect(positionKey('x w - e6 0 1')).not.toBe(positionKey('x w - - 0 1'));expect(positionKey('x w - - 0 1')).toBe(positionKey('x w - - 4 3'));});
 it('does not confuse a lone king with a side that can possibly mate',()=>{const c=new Chess('4k3/8/8/8/8/8/R7/4K3 w - - 0 1');expect(definitelyCannotMate(c,'black')).toBe(true);expect(definitelyCannotMate(c,'white')).toBe(false);});
});