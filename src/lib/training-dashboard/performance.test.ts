import {describe,it,expect} from 'vitest';
import {parsePgn} from '$lib/pgn';
import type {Game} from '$lib/personal-history/history';
import {reportId,VERSION,type SavedReport} from '$lib/bulk-analysis/model';
import {performance,DIMENSIONS} from './performance';
const now=Date.UTC(2026,11,12);
const game=(id:string,extra:Partial<Game>={}):Game=>({id,source:'chess.com',white:'Me',black:'Other',result:'1-0',date:'2026.12.01',opening:'Scotch',eco:'C45',url:'',importedAt:0,pgn:'[WhiteElo "850"]\n[TimeControl "600+0"]\n\n1. e4 e5 2. Nf3 *',...extra});
const accounts=[{source:'any' as const,username:'me'}];
function report(id:string):SavedReport{const moves=parsePgn('1. e4 e5 2. Nf3 *').moves;return {id:reportId(id,100),gameId:id,signature:'a',quality:100,version:VERSION,completedAt:0,moves,report:{evals:[{cp:0,bestUci:'d2d4',pv:[]},{cp:-400,bestUci:'e7e5',pv:[]},{cp:0,bestUci:'g1f3',pv:[]},{cp:0,bestUci:null,pv:[]}],moves:[{ply:0,san:'e4',quality:'blunder',accuracy:20,winPctAfter:20},{ply:1,san:'e5',quality:'blunder',accuracy:20,winPctAfter:50},{ply:2,san:'Nf3',quality:'book',accuracy:100,winPctAfter:50}],accuracy:{white:60,black:20},counts:{white:{blunder:1,book:1},black:{blunder:1}}}};}
describe('history performance breakdown',()=>{
 it('reconciles each dimension and distinguishes verified, pending and stale reports',()=>{
  const r=performance([game('a'),game('b',{source:'lichess',result:'*'}),game('c',{date:'????.??.??'})],accounts,new Map([['a',report('a')]]),new Set(['a','c']),now);
  for(const d of DIMENSIONS){const rows=r.groups[d];expect(rows.reduce((n,x)=>n+x.games,0)).toBe(3);expect(rows.reduce((n,x)=>n+x.verified,0)).toBe(1);expect(rows.reduce((n,x)=>n+x.pending,0)).toBe(1);expect(rows.reduce((n,x)=>n+x.unverified,0)).toBe(1);}
  expect(r.groups.account).toHaveLength(2);expect(r.groups.rating).toHaveLength(2);expect(r.unknownDate).toBe(1);expect(r.qualityCounts[100]).toBe(1);
 });
 it('uses only the owned side and nonbook graded moves, with exact evidence',()=>{
  const r=performance([game('a')],accounts,new Map([['a',report('a')]]),new Set(['a']),now);
  expect(r.phases[0]).toMatchObject({label:'Opening',games:1,graded:1,errors:1,examples:[{gameId:'a',ply:0,played:'e4'}]});expect(r.groups.color[0]).toMatchObject({label:'white',graded:1,errors:1});
 });
 it('does not invent a denominator when there are no verified moves',()=>{const r=performance([game('a')],accounts,new Map(),new Set(),now);expect(r.phases).toEqual([]);expect(r.groups.color[0]).toMatchObject({games:1,graded:0,errors:0,pending:1});});
});
