import {expect,it} from 'vitest';
import {adaptiveBot,strengthPercent,targetRating,playerAdaptiveBot,playerBotGames,botPreferenceKey} from './adaptive-bot';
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

it('does not reuse results from an earlier visit to the same strength level',()=>{
 const rated=(i:number,rating:number)=>game(i,'1-0',{pgn:'[BotTarget "'+rating+'"]\n[BotStyle "balanced"]\n\n1. e4 e5 1-0'});
 const history=[rated(1,1000),rated(2,1000),rated(3,1000),rated(4,1096),rated(5,1000)];
 expect(adaptiveBot(history,1000,'balanced',true)).toMatchObject({rating:1000,samples:5});
});
it('deduplicates saved IDs before using adaptive evidence',()=>{
 const one=game(1);
 expect(adaptiveBot([one,{...one},{...one}],1000,'balanced',true)).toMatchObject({rating:1000,samples:1});
});

const alex='00000000-0000-4000-8000-000000000001',morgan='00000000-0000-4000-8000-000000000002';
it('adapts strength independently for named players on either side',()=>{
 const wins=[game(1,'1-0',{whitePlayerId:alex}),game(2,'0-1',{humanColor:'black',blackPlayerId:alex}),game(3,'1-0',{whitePlayerId:alex})];
 const losses=[4,5,6].map(i=>game(i,'0-1',{whitePlayerId:morgan}));
 const all=[...wins,...losses];
 expect(playerAdaptiveBot(all,alex,1000,'balanced',true)).toMatchObject({rating:1096,samples:3});
 expect(playerAdaptiveBot(all,morgan,1000,'balanced',true)).toMatchObject({rating:904,samples:3});
 expect(playerAdaptiveBot(all,'',1000,'balanced',true)).toMatchObject({rating:1000,samples:0});
});
it('never assigns old anonymous records, opponent-side IDs, or ambiguous records to a player',()=>{
 const all=[game(1),game(2,'1-0',{blackPlayerId:alex}),game(3,'1-0',{whitePlayerId:alex,blackPlayerId:morgan}),game(4,'1-0',{whitePlayerId:alex,mode:'local'}),game(5,'1-0',{whitePlayerId:alex,variant:'checkers'})];
 expect(playerBotGames(all,alex)).toEqual([]);
});
it('uses distinct preference keys and independent style evidence',()=>{
 const all=[game(1,'1-0',{whitePlayerId:alex})];
 expect(playerAdaptiveBot(all,alex,1000,'auto',true).style).not.toBe('balanced');
 expect(playerAdaptiveBot(all,morgan,1000,'auto',true).style).toBe('balanced');
 expect(botPreferenceKey(alex)).not.toBe(botPreferenceKey(morgan));
 expect(botPreferenceKey('')).toBeNull();
});
