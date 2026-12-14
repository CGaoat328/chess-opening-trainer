import {describe,it,expect} from 'vitest';
import {linkHistorical,canLinkHistorical,headToHead,validateProfile,validPlayerRefs,encodeProfiles,decodeProfiles,nameMatches,parseContactAccounts} from './model';
import type {Game} from '$lib/personal-history/history';
const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',c='00000000-0000-4000-8000-000000000003';
const game:Game={id:'local:1',source:'local',white:'Sam',black:'Sam',pgn:'',result:'1-0',date:'2026-12-12',opening:'',eco:'',url:'',importedAt:1,whitePlayerId:a,blackPlayerId:b};
describe('recreational player identities',()=>{
 it('counts swapped colours and unfinished games without merging identical names',()=>{
  const rows=[game,{...game,id:'local:2',whitePlayerId:b,blackPlayerId:a},{...game,id:'local:3',result:'1/2-1/2'},{...game,id:'local:4',result:'*'},{...game,id:'local:5',blackPlayerId:c},{...game,id:'local:6',whitePlayerId:undefined},{...game,id:'local:7',mode:'computer' as const},game];
  expect(headToHead(rows,a,b,'chess').totals).toEqual({games:4,wins:1,losses:1,draws:1,unknown:1});
  expect(headToHead(rows,b,a,'chess').totals.wins).toBe(1);
  expect(headToHead(rows,a,a,'chess').totals.games).toBe(0);
 });
 it('keeps English checkers separate and interprets black as first mover',()=>{
  const rows=[game,{...game,id:'local:2',variant:'checkers' as const}];
  expect(headToHead(rows,a,b,'checkers').totals).toEqual({games:1,wins:0,losses:1,draws:0,unknown:0});
  expect(headToHead(rows,b,a,'checkers').totals.wins).toBe(1);
 });
 it('preserves distinct identities with identical names and rejects invalid files',()=>{
  const p={id:a,name:'Sam',createdAt:1,updatedAt:1,archived:false},q={...p,id:b};
  expect(decodeProfiles(encodeProfiles([p,q]))).toEqual([p,q]);
  expect(()=>decodeProfiles(encodeProfiles([p,p]))).toThrow();
  expect(()=>validateProfile({...p,name:'   '})).toThrow();
  expect(validPlayerRefs({whitePlayerId:a,blackPlayerId:a})).toBe(false);
  expect(validPlayerRefs({whitePlayerId:a,blackPlayerId:b})).toBe(true);
 });
});

describe('historical player assignment',()=>{
 it('changes references only and permits explicit correction and removal',()=>{
  const linked=linkHistorical(game,game,{whitePlayerId:b,blackPlayerId:c});
  expect(linked).toEqual({...game,whitePlayerId:b,blackPlayerId:c});
  expect(game.whitePlayerId).toBe(a);
  const cleared=linkHistorical(linked,linked,{});
  expect(cleared.whitePlayerId).toBeUndefined();
  expect(cleared.blackPlayerId).toBeUndefined();
  expect(cleared.pgn).toBe(game.pgn);
  expect(cleared.importedAt).toBe(game.importedAt);
 });
 it('rejects unfinished, computer, imported, series and stale records',()=>{
  expect(canLinkHistorical({...game,result:'*'})).toBe(false);
  expect(canLinkHistorical({...game,mode:'computer'})).toBe(false);
  expect(canLinkHistorical({...game,source:'pgn'})).toBe(false);
  expect(canLinkHistorical({...game,series:{id:c,first:a,second:b,limit:3,format:'fixed',round:1}})).toBe(false);
  expect(()=>linkHistorical({...game,importedAt:2},game,{whitePlayerId:a})).toThrow();
  expect(()=>linkHistorical({...game,whitePlayerId:c},game,{})).toThrow();
  expect(()=>linkHistorical(game,game,{whitePlayerId:a,blackPlayerId:a})).toThrow();
 });
});

describe('contact aliases and online identities',()=>{
 const p={id:a,name:'Sam',createdAt:1,updatedAt:1,archived:false,aliases:['S','Sammy'],accounts:parseContactAccounts('chess.com:SamOne\nchess.com:SamTwo\nlichess:SamL')},q={...p,id:b,name:'Alex',aliases:['S'],accounts:parseContactAccounts('lichess:AlexL\nchess.com:AlexC')};
 it('preserves aliases and multiple accounts and never claims an ambiguous nickname',()=>{
  expect(decodeProfiles(encodeProfiles([p,q]))).toEqual([p,q]);
  expect(nameMatches([p,q],' s ').map(x=>x.id)).toEqual([a,b]);
  expect(nameMatches([p,q],'samone').map(x=>x.id)).toEqual([a]);
  expect(nameMatches([{...p,archived:true},q],'Sammy')).toEqual([]);
  expect(()=>encodeProfiles([p,{...q,accounts:parseContactAccounts('CHESS.COM:samone')}])).toThrow(/already linked/);
  expect(()=>parseContactAccounts('password:secret')).toThrow();
 });
 it('combines explicitly linked online and local games without guessing names',()=>{
  const online:Game={...game,id:'online1',source:'chess.com',white:'samTWO',black:'AlexC',whitePlayerId:undefined,blackPlayerId:undefined};
  const lichess:Game={...online,id:'online2',source:'lichess',white:'AlexL',black:'SamL'};
  const unknown:Game={...online,id:'unknown',white:'Sammy'};
  const rows:Game[]=[game,online,online,lichess,unknown,{...game,id:'guest',whitePlayerId:undefined},{...online,id:'bot',providerFacts:{blackBot:true}}];
  expect(headToHead(rows,a,b,'chess',[p,q]).totals).toEqual({games:3,wins:2,losses:1,draws:0,unknown:0});
  expect(headToHead(rows,a,b,'checkers',[p,q]).totals.games).toBe(0);
 });
});

describe('player avatars',()=>{
 it('preserves validated avatars and retains legacy profiles',()=>{
  const legacy={id:a,name:'Sam',createdAt:1,updatedAt:1,archived:false};
  const player={...legacy,avatar:{piece:'knight' as const,color:'black' as const}};
  expect(decodeProfiles(encodeProfiles([player]))).toEqual([player]);
  expect(validateProfile(legacy)).toEqual(legacy);
  expect(()=>validateProfile({...legacy,avatar:{piece:'dragon',color:'white'}})).toThrow(/avatar/);
  expect(()=>validateProfile({...legacy,avatar:{piece:'pawn',color:'red'}})).toThrow(/avatar/);
 });
});
