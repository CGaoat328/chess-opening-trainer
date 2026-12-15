import {fixtures,tournamentStatus,type Tournament} from '../players/tournament';
import {roundPlayers,type SeriesRound} from '../players/series';

import {describe,it,expect} from 'vitest';
import {planBackupMerge} from './merge-plan';
import type {Backup} from './model';
import type {Game} from '../personal-history/history';
import type {Line} from '../repertoire/model';
const empty=():Backup=>({format:'personal-chess-backup',version:1,createdAt:'2026-01-01',games:[],repertoire:[],reports:[],progress:[],accounts:''});
const game:Game={id:'a',source:'pgn',pgn:'1. e4 *',white:'White',black:'Black',result:'*',date:'',opening:'',eco:'',url:'',importedAt:1};
const line:Line={id:'a',name:'Scotch',color:'white',pgn:'1. e4 e5 2. Nf3 *',notes:'local',createdAt:1,updatedAt:1};
describe('backup merge preview',()=>{
 it('counts additions, retained IDs and orphan analysis reports without mutating either snapshot',async()=>{
  const local={...empty(),games:[game],repertoire:[line]};
  const incoming={...empty(),games:[{...game,pgn:'1. d4 *'},{...game,id:'b'}],repertoire:[{...line,notes:'different'}],reports:[{id:'orphan',gameId:'missing'} as Backup['reports'][number]]};
  const before=JSON.stringify([local,incoming]),p=await planBackupMerge(incoming,local);
  expect(p.summary.games).toEqual({incoming:2,add:1,existing:1,ineligible:0});
  expect(p.summary.repertoire).toEqual({incoming:1,add:0,existing:1,ineligible:0});
  expect(p.summary.reports).toEqual({incoming:1,add:0,existing:0,ineligible:1});
  expect(p.rows.games.map(g=>g.id)).toEqual(['b']);
  expect(p.summary.gameConflicts).toBe(1);
  expect(JSON.stringify([local,incoming])).toBe(before);
 });
 it('reports conflicting study sessions and respects the local settings policy',async()=>{
  const session={id:'a',day:'2026-01-01',activity:'Tactics' as const,minutes:20};
  const log={version:1 as const,goals:{minutes:20,due:10,fresh:5},sessions:[session]};
  const prefs:NonNullable<Backup['boardPreferences']>={theme:'blue',input:'both',coordinates:true,legalMoves:false,animation:true,duration:150,drawing:true};
  const local={...empty(),trainingLog:log,boardPreferences:prefs,accounts:'Alice'};
  const incoming={...empty(),trainingLog:{...log,sessions:[{...session,minutes:30},{...session,id:'b'}]},boardPreferences:prefs,accounts:'Bob'};
  const p=await planBackupMerge(incoming,local);
  expect(p.summary.sessions).toMatchObject({incoming:2,add:1,existing:1});
  expect(p.summary.sessionConflicts).toBe(1);
  expect(p.training?.log.sessions).toEqual([session,{...session,id:'b'}]);
  expect(p.summary).toMatchObject({goalsRestored:false,boardRestored:false,accounts:false});
  expect((await planBackupMerge(incoming,local,true)).summary.boardRestored).toBe(true);
  expect((await planBackupMerge(incoming,empty())).summary).toMatchObject({goalsRestored:true,boardRestored:true,accounts:true});
 });
});

it('merges new profiles, cards and lesson completions while retaining conflicting local identities',async()=>{
 const player={id:'00000000-0000-4000-8000-000000000001',name:'Local name',createdAt:1,updatedAt:1,archived:false};
 const other={...player,id:'00000000-0000-4000-8000-000000000002'};
 const local:Backup={...empty(),version:2,players:[player],learning:['pawn']};
 const incoming:Backup={...empty(),version:2,players:[{...player,name:'Incoming name'},other],learning:['pawn','knight']};
 const p=await planBackupMerge(incoming,local);
 expect(p.rows.players).toEqual([other]);
 expect(p.learning).toEqual(['knight']);
 expect(p.summary).toMatchObject({playerConflicts:1,players:{add:1,existing:1},learning:{add:1,existing:1},missingPlayers:0});
});

const uuid=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const local:Game={...game,source:'local',id:'local:one',mode:'local',result:'1-0'};
function rounds(n:number):Game{
 const series:SeriesRound={id:uuid(42),first:uuid(1),second:uuid(2),limit:3,round:n,format:'fixed'};
 return {...local,id:'local:round'+n,series,...roundPlayers(series)};
}
describe('merge integrity across recreational game IDs',()=>{
 it('rejects another ID for a saved round and a round after an unfinished local game',async()=>{
  const first=rounds(1);
  const duplicate={...first,id:'local:other'};
  await expect(planBackupMerge({...empty(),games:[duplicate]},{...empty(),games:[first]})).rejects.toThrow(/series/i);
  await expect(planBackupMerge({...empty(),games:[first,rounds(2)]},{...empty(),games:[{...first,result:'*'}]})).rejects.toThrow(/series/i);
  const plan=await planBackupMerge({...empty(),games:[rounds(3),rounds(2)]},{...empty(),games:[first]});
  expect(plan.rows.games).toHaveLength(2);
 });
 for(const n of [3,4])it('restores a '+n+' player schedule twice and rejects a duplicate fixture before writing',async()=>{
  const plan:Tournament={id:uuid(50),title:'Weekend',players:Array.from({length:n},(_,i)=>uuid(i+1)),kind:'chess',legs:1};
  const games=fixtures(plan).map(({white,black,index})=>({...local,id:'local:'+index,whitePlayerId:white,blackPlayerId:black,tournament:{plan,fixture:index}}));
  const incoming={...empty(),games};
  const restored=(await planBackupMerge(incoming,empty())).rows.games;
  const status=tournamentStatus(plan,restored);
  expect(status.complete).toBe(true);
  expect(status.standings.every(p=>p.played===n-1)).toBe(true);
  expect((await planBackupMerge(incoming,{...empty(),games:restored})).rows.games).toEqual([]);
  const collision={...games[0],id:'local:collision'};
  await expect(planBackupMerge({...empty(),games:[collision]},incoming)).rejects.toThrow(/tournament/i);
  await expect(planBackupMerge({...empty(),games:[games[0],collision]},empty())).rejects.toThrow(/tournament/i);
  expect((await planBackupMerge({...empty(),games:[game]},{...empty(),games:[games[0],collision]})).rows.games).toEqual([game]);
 });
});

it('compares JSON content without treating field order or omitted values as edits',async()=>{
 const original={...game,paths:[[1,2],[3,4]],startFen:undefined};
 const other={...Object.fromEntries(Object.entries(game).reverse()),paths:[[1,2],[3,4]]} as Game;
 const current={...empty(),games:[original]};
 expect((await planBackupMerge({...empty(),games:[other]},current)).summary.gameConflicts).toBe(0);
 other.paths?.reverse();
 expect((await planBackupMerge({...empty(),games:[other]},current)).summary.gameConflicts).toBe(1);
});

it('preserves the local timed computer clock on ID conflict and imports it intact on a new device',async()=>{
 const timed:Game={...local,id:'local:timed-bot',mode:'computer',humanColor:'black',blackPlayerId:uuid(1),white:'Computer',black:'Player',result:'*',clock:{initialMs:300000,incrementMs:2000,whiteMs:299000,blackMs:300000}};
 const incoming={...empty(),games:[timed]};
 const fresh=await planBackupMerge(incoming,empty());
 expect(fresh.rows.games).toEqual([timed]);
 const current={...empty(),games:[{...timed,clock:{...timed.clock!,blackMs:290000}}]};
 const conflict=await planBackupMerge(incoming,current);
 expect(conflict.summary.gameConflicts).toBe(1);
 expect(conflict.rows.games).toEqual([]);
 expect(current.games[0].clock.blackMs).toBe(290000);
});
