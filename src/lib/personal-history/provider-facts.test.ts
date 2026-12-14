import {expect,it} from 'vitest';
import {attachProviderFacts,enrichProviderFacts,validProviderFacts} from './provider-facts';
import {classifyGame} from './population';
import {makeGame} from './history';
const url='https://lichess.org/AbCd1234',header='[Site "'+url+'"]\n[White "Me"]\n[Black "Robot"]\n[Result "1-0"]\n\n';
const accounts=[{source:'lichess' as const,username:'Me'}];
it('retains explicit false and positively identified bots without guessing from names',async()=>{
 const g=await makeGame(header+'1. e4 e5 1-0','lichess');
 const next=attachProviderFacts(g,'lichess',{rated:false,players:{black:{user:{name:'Robot',title:'BOT'}}}});
 expect(next.providerFacts).toEqual({rated:false,blackBot:true});
 expect(classifyGame(next,accounts,[])).toBe('bot');
 expect(attachProviderFacts(g,'lichess',{rated:'false',players:{black:{user:{name:'Other',title:'BOT'}}}})).toBe(g);
 expect(attachProviderFacts(g,'lichess',{players:{black:{aiLevel:3}}}).providerFacts).toEqual({blackBot:true});
 expect(validProviderFacts({rated:'false'},g)).toBe(false);
});
it('enriches existing originals once without replacing annotations or conflicting facts',async()=>{
 const original=await makeGame(header+'1. e4 {keep} e5 1-0','lichess');
 const incoming=attachProviderFacts(await makeGame(header+'1. e4 e5 1-0','lichess'),'lichess',{rated:true});
 const next=enrichProviderFacts(original,incoming);
 expect(next).toEqual({...original,providerFacts:{rated:true}});
 expect(classifyGame(next,accounts,[])).toBe('rated');
 expect(enrichProviderFacts(next,incoming)).toBe(next);
 expect(enrichProviderFacts(next,{...incoming,providerFacts:{rated:false}})).toBe(next);
 expect(enrichProviderFacts(original,{...incoming,pgn:header+'1. d4 d5 1-0'})).toBe(original);
 expect(enrichProviderFacts(original,{...incoming,black:'Other'})).toBe(original);
});
it('supports Chess.com rated metadata without changing original game identity',async()=>{
 const g=await makeGame('[White "Me"]\n[Black "Other"]\n[Result "1-0"]\n\n1. e4 e5 1-0','chess.com','https://www.chess.com/game/live/123');
 const next=attachProviderFacts(g,'chess.com',{rated:false});
 expect(classifyGame(next,[{source:'chess.com',username:'Me'}],[])).toBe('casual');
 expect(next.pgn).toBe(g.pgn);expect(next.id).toBe(g.id);
});
