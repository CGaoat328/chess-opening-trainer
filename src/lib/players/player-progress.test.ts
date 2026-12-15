import {describe,it,expect} from 'vitest';
import {playerProgress} from './player-progress';
import type {PlayerProfile} from './model';
import type {Game} from '$lib/personal-history/history';
const id='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
const profile:PlayerProfile={id,name:'Player',createdAt:1,updatedAt:1,archived:false,accounts:[{source:'chess.com',username:'One'},{source:'lichess',username:'Two'}]};
const g=(n:number,extra:Partial<Game>={}):Game=>({id:'game:'+n,source:'local',variant:'chess',mode:'local',white:'Player',black:'Other',whitePlayerId:id,blackPlayerId:other,result:'1-0',date:'2026.12.01',pgn:'',eco:'',opening:'',url:'',importedAt:n,...extra});
describe('local player progress',()=>{
 it('includes explicit identities, deduplicates records and separates variants',()=>{
  const first=g(1),rows=[first,first,g(2,{source:'chess.com',white:'Opponent',black:'one',result:'0-1'}),g(3,{source:'lichess',white:'two',black:'Opponent',result:'1/2-1/2',date:'2026.11.01'}),g(4,{whitePlayerId:undefined,blackPlayerId:undefined}),g(5,{source:'pgn'}),g(6,{variant:'checkers',result:'1-0'}),g(7,{mode:'computer'})];
  const s=playerProgress(rows,[profile],id,'chess');
  expect(s.totals).toMatchObject({games:3,wins:2,draws:1,losses:0,unknown:0});
  expect(s.months.map(x=>x.month)).toEqual(['2026-12','2026-11']);
  expect(playerProgress(rows,[profile],id,'checkers').totals).toMatchObject({games:1,losses:1});
 });
 it('excludes both-owned accounts and tracks unknown outcomes separately',()=>{
  const p={...profile,accounts:[...profile.accounts!,{source:'chess.com' as const,username:'OtherAccount'}]};
  const s=playerProgress([g(1,{source:'chess.com',white:'One',black:'OtherAccount'}),g(2,{result:'*',date:'????.??.??'})],[p],id,'chess');
  expect(s.totals).toMatchObject({games:1,unknown:1,wins:0});
  expect(s.months[0].month).toBe('Undated');
 });
 it('never attributes games by a matching name alone',()=>{
  expect(playerProgress([g(1,{whitePlayerId:undefined})],[profile],id,'chess').rows).toEqual([]);
  expect(playerProgress([g(1)],[profile],other,'chess').rows).toEqual([]);
 });
});
