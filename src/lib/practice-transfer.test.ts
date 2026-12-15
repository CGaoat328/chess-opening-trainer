import {expect,it} from 'vitest';
import {Chess} from 'chess.js';
import {validatePracticeTransfer} from './practice';
function line(sans:string[]){
 const chess=new Chess();const moves=sans.map(san=>{const m=chess.move(san);return {uci:m.lan,san:m.san,fenBefore:m.before,fenAfter:m.after};});
 return {fen:chess.fen(),label:'Test position',moves};
}
it('accepts a legal variation reaching the exact displayed FEN',()=>{
 expect(validatePracticeTransfer(line(['e4','c5','Nf3'])).moves).toHaveLength(3);
});
it('rejects a recorded line substituted for the displayed variation',()=>{
 const variation=line(['e4','c5']),recorded=line(['e4','e5']);
 expect(()=>validatePracticeTransfer({...variation,moves:recorded.moves})).toThrow('does not reach');
});
it('accepts a custom starting position without a prelude',()=>{
 const request={fen:'7k/8/8/8/8/8/4P3/K7 w - - 0 1',label:'Custom'};
 expect(validatePracticeTransfer(request)).toEqual(request);
});
