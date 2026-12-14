import {describe,it,expect} from 'vitest';
import {personalStats,gameDay,trainingPlan} from './model';
import type {Game} from '$lib/personal-history/history';
import type {Puzzle} from '$lib/personal-puzzles/model';
import type {Progress} from '$lib/personal-puzzles/schedule';
const g=(id:string,rating:number,extra:Partial<Game>={}):Game=>({id,source:'chess.com',white:'Me',black:'Other',result:'1-0',date:'2026.12.01',opening:'',eco:'',url:'',importedAt:0,pgn:'[WhiteElo "'+rating+'"]\n[BlackElo "900"]\n[TimeControl "600+0"]\n\n1. e4 *',...extra});
const accounts=[{source:'any' as const,username:'me'}],now=Date.UTC(2026,11,12);
describe('training dashboard',()=>{
 it('keeps platform, username and speed separate and averages observations within a date',()=>{const r=personalStats([g('a',800),g('b',820),g('c',1200,{source:'lichess'}),g('d',700,{pgn:'[WhiteElo "700"]\n[TimeControl "180+0"]\n\n1. e4 *'})],accounts,now);expect(r.ratings).toHaveLength(3);expect(r.ratings[0].days[0]).toEqual({date:'2026-12-01',average:810,min:800,max:820,games:2});expect(r.recent.wins).toBe(4);});
 it('excludes ambiguous accounts and checkers, but preserves unknown dates and outcomes in totals',()=>{const r=personalStats([g('a',800,{black:'ME'}),g('b',800,{variant:'checkers'}),g('c',800,{date:'????.??.??',result:'*'}),g('d',800,{date:'2026.10.01'})],accounts,now);expect(r.totals.games).toBe(2);expect(r.totals.unknown).toBe(1);expect(r.recent.games).toBe(0);expect(gameDay('2026.02.30')).toBeNull();});
 it('reconciles duplicate URL records, both-owned games and unsupported variants without losing originals',()=>{
  const url='https://www.chess.com/game/live/42',games=[g('legacy',900,{url:'https://chess.com/analysis/game/live/42?foo=bar'}),g(url,800,{url}),g('both',800,{black:'Alt'}),g('variant',800,{pgn:'[Variant "Atomic"]\n\n1. e4 *'}),g('checkers',800,{variant:'checkers'}),g('other',800,{white:'Other',black:'Someone'}),g('unknown',800,{date:'????.??.??',result:'*'})];
  const selected=[...accounts,{source:'chess.com' as const,username:'Alt'}],r=personalStats(games,selected,now);
  expect(r.eligible.map(g=>g.id)).toEqual([url,'unknown']);expect(r.totals.games).toBe(2);expect(r.totals.unknown).toBe(1);
  expect(r.audit).toEqual({libraryRecords:7,duplicates:1,checkers:1,unsupported:1,unmatched:1,ambiguous:1});expect(games).toHaveLength(7);
  expect(personalStats([...games].reverse(),selected,now).eligible.map(g=>g.id).sort()).toEqual([url,'unknown'].sort());
 });
 it('uses the owned black rating and outcome',()=>{const r=personalStats([g('a',800,{white:'Other',black:'Me',result:'0-1'})],accounts,now);expect(r.ratings[0].days[0].average).toBe(900);expect(r.totals.wins).toBe(1);});
 it('prioritizes due reviews, new mistakes and incomplete analysis',()=>{const p=[{id:'due',loss:20,occurrences:1},{id:'new',loss:10,occurrences:2},{id:'later',loss:10,occurrences:1}] as Puzzle[];const progress=new Map<string,Progress>([['due',{due:now-1} as Progress],['later',{due:now+1} as Progress]]);const plan=trainingPlan({accounts:1,games:10,analyzed:5,lines:1,puzzles:p,progress,now});expect([plan.due,plan.newCount,plan.reviewed]).toEqual([1,1,2]);expect(plan.tasks.map(t=>t.path)).toEqual(['/personal-puzzles','/personal-puzzles','/bulk-analysis','/personal-explorer']);});
 it('provides onboarding before recommending practice',()=>{expect(trainingPlan({accounts:0,games:0,analyzed:0,lines:0,puzzles:[],progress:new Map(),now}).tasks[0].path).toBe('/accounts');});
});