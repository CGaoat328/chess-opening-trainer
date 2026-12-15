import {expect,it} from 'vitest';
import {Chess} from 'chess.js';
import {chooseBotMove,readBotConfig,botBudget} from './chess-bot';
const start=new Chess().fen();
const c=(uci:string,cp:number)=>({score:{cp},pv:[uci]});
it('validates saved bot metadata and supports finer target increments',()=>{
 expect(readBotConfig({BotTarget:'900',BotStyle:'attacking'})).toEqual({rating:900,style:'attacking'});
 expect(readBotConfig({BotTarget:'901.5',BotStyle:'balanced'})).toBeUndefined();
 expect(readBotConfig({BotTarget:'900',BotStyle:'unknown'})).toBeUndefined();
 expect(readBotConfig({})).toBeUndefined();
});
it('rejects illegal candidates and forced losses where alternatives are known',()=>{
 expect(chooseBotMove(start,[c('e2e5',999),{score:{mate:-3},pv:['d2d4']},c('e2e4',10)],{rating:400,style:'attacking'},()=>.99)).toBe('e2e4');
});
it('uses a narrower strength window at high targets',()=>{
 const lines=[c('e2e4',20),c('a2a3',-400)];
 expect(chooseBotMove(start,lines,{rating:2800,style:'balanced'},()=>.9999)).toBe('e2e4');
 expect(chooseBotMove(start,lines,{rating:400,style:'balanced'},()=>.9999)).toBe('a2a3');
 expect(botBudget(400).multiPv).toBeGreaterThan(botBudget(2800).multiPv);
});
it('positional style favors a developing move at equal evaluation',()=>{
 const lines=[c('a2a3',0),c('g1f3',0)];
 expect(chooseBotMove(start,lines,{rating:1000,style:'balanced'},()=>.25)).toBe('a2a3');
 expect(chooseBotMove(start,lines,{rating:1000,style:'positional'},()=>.25)).toBe('g1f3');
});
it('normalizes Black evaluation and takes a known forced win',()=>{
 const chess=new Chess();chess.move('e4');const fen=chess.fen();
 expect(chooseBotMove(fen,[c('e7e5',-100),c('a7a6',200)],{rating:2800,style:'balanced'},()=>.5)).toBe('e7e5');
 expect(chooseBotMove(fen,[{score:{mate:-2},pv:['a7a6']},c('e7e5',-100)],{rating:400,style:'defensive'},()=>.5)).toBe('a7a6');
});
it('tactical style favors an absolute pin within the existing strength window',()=>{
 const fen='4k3/4n3/8/8/8/8/3R4/K7 w - - 0 1';
 const lines=[c('d2c2',0),c('d2e2',0)];
 expect(chooseBotMove(fen,lines,{rating:1000,style:'balanced'},()=>.25)).toBe('d2c2');
 expect(chooseBotMove(fen,lines,{rating:1000,style:'tactical'},()=>.25)).toBe('d2e2');
 expect(chooseBotMove(fen,[lines[0],c('d2e2',-300)],{rating:2800,style:'tactical'},()=>.99)).toBe('d2c2');
 expect(readBotConfig({BotStyle:'tactical',BotTarget:'1000'})).toEqual({style:'tactical',rating:1000});
});
