import {expect,it} from 'vitest';
import {classifyGame,scopedGames,communityLeaderboard,friendResults,validateOpponents,mergeOpponentLists,decodeOpponentFile,changeOpponent} from './population';
import type {Game} from './history';
import type {PlayerProfile} from '$lib/players/model';
const accounts=[{source:'any' as const,username:'Me'}];
const opponents=validateOpponents([{source:'chess.com',username:'Friend',kind:'friend'},{source:'lichess',username:'Robot',kind:'bot'}]);
function game(id:string,changes:Partial<Game>={}):Game{return {id,source:'chess.com',pgn:'[Event "Rated blitz game"]',white:'Me',black:'Other',result:'1-0',date:'',eco:'',opening:'',url:'',importedAt:0,...changes};}
it('excludes identified bot, friend, local and casual games but retains uncertain historical records by default',()=>{
 const games=[game('rated'),game('friend',{black:'FRIEND'}),game('bot',{pgn:'[BlackTitle "BOT"]'}),game('local',{source:'local'}),game('casual',{pgn:'[Event "Casual rapid game"]'}),game('unknown',{pgn:'[Event "Live Chess"]'}),game('other-site',{source:'lichess',black:'Friend'}),game('manual-bot',{source:'lichess',black:'Robot'})];
 expect(scopedGames(games,accounts,opponents).map(g=>g.id)).toEqual(['rated','unknown','other-site']);
 expect(scopedGames(games,accounts,opponents,'rated').map(g=>g.id)).toEqual(['rated','other-site']);
 expect(scopedGames(games,accounts,opponents,'all')).toHaveLength(8);
 expect(friendResults(games,accounts,opponents)[0].totals.wins).toBe(1);
 expect(classifyGame(game('black-owned',{white:'Robot',black:'Me',source:'lichess'}),accounts,opponents)).toBe('bot');
});
it('leaderboards separate variants and exclude computer or unlinked records',()=>{
 const a:PlayerProfile={id:'a',name:'Same',createdAt:0,updatedAt:0,archived:false},b:PlayerProfile={...a,id:'b'};
 const g=game('a',{source:'local',whitePlayerId:'a',blackPlayerId:'b',mode:'record'});
 const games=[g,g,{...g,id:'b',variant:'checkers' as const},{...g,id:'c',mode:'computer' as const},{...g,id:'d',blackPlayerId:undefined},{...g,id:'e',result:'*'}];
 expect(communityLeaderboard(games,[a,b],'chess').map(x=>[x.profile.id,x.totals.wins,x.totals.games])).toEqual([['a',1,2],['b',0,2]]);
 expect(communityLeaderboard(games,[a,b],'checkers')[0].profile.id).toBe('b');
});
it('validates manual opponent classifications without ambiguous duplicate names on the same platform',()=>{
 expect(()=>validateOpponents([{source:'lichess',username:'Friend',kind:'friend'},{source:'lichess',username:'FRIEND',kind:'bot'}])).toThrow('Duplicate');
});

it('merges portable classifications idempotently, retaining conflicting device choices',()=>{
 const incoming=decodeOpponentFile(JSON.stringify([{source:'chess.com',username:'FRIEND',kind:'bot'},{source:'lichess',username:'NewFriend',kind:'friend'}]));
 const first=mergeOpponentLists(opponents,incoming);
 expect([first.added,first.retained,first.conflicts]).toEqual([1,1,1]);
 expect(first.list.find(o=>o.username==='Friend')?.kind).toBe('friend');
 const repeat=mergeOpponentLists(first.list,incoming);
 expect([repeat.added,repeat.retained,repeat.conflicts]).toEqual([0,2,1]);
 expect(()=>decodeOpponentFile('{"invalid":true}')).toThrow();
 expect(changeOpponent(first.list,{source:'lichess',username:'newfriend',kind:'bot'}).find(o=>o.username==='newfriend')?.kind).toBe('bot');
 expect(changeOpponent(first.list,{source:'lichess',username:'NEWFRIEND',kind:'friend'},true)).toHaveLength(2);
});
