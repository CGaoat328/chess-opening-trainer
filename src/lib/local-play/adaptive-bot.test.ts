import {expect,it} from 'vitest';
import {adaptiveBot,strengthPercent,targetRating} from './adaptive-bot';
import type {Game} from '$lib/personal-history/history';
const game=(i:number,result='1-0',extra:Partial<Game>={}):Game=>({id:'local:'+i,source:'local',mode:'computer',variant:'chess',humanColor:'white',result,importedAt:i,pgn:'[BotTarget "1000"]\n[BotStyle "balanced"]\n\n1. e4 e5 '+result,...extra} as Game);
it('maps the full percentage range and round-trips slider positions',()=>{
 expect(targetRating(0)).toBe(400);expect(targetRating(50)).toBe(1600);expect(targetRating(100)).toBe(2800);
 for(let p=0;p<=100;p++)expect(strengthPercent(targetRating(p))).toBe(p);
});
it('keeps the baseline in manual mode and increases only after enough wins',()=>{
 const wins=[game(1),game(2),game(3)];
 expect(adaptiveBot(wins,1000,'balanced',false).rating).toBe(1000);
 expect(adaptiveBot(wins.slice(0,2),1000,'balanced',true).rating).toBe(1000);
 expect(adaptiveBot(wins,1000,'balanced',true).rating).toBe(1096);
});
it('lowers after losses and excludes imports, unfinished games and custom starts',()=>{
 const losses=[game(1,'0-1'),game(2,'0-1'),game(3,'0-1')];
 expect(adaptiveBot(losses,1000,'balanced',true).rating).toBe(904);
 const ignored=[game(4,'*'),game(5,'1-0',{source:'pgn'}),game(6,'1-0',{pgn:'[BotTarget "1000"]\n[BotStyle "balanced"]\n[SetUp "1"]'})];
 expect(adaptiveBot(ignored,1000,'auto',true).samples).toBe(0);
 expect(adaptiveBot(losses,1000,'auto',true).style).not.toBe('balanced');
});
