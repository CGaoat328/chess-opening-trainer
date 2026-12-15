import {describe,it,expect} from 'vitest';
import {parsePgn} from '$lib/pgn';
import {indexLibrary} from '$lib/personal-history/library';
import {reportId,VERSION,type SavedReport} from '$lib/bulk-analysis/model';
import type {Game} from '$lib/personal-history/history';
import {engineMetrics} from './engine-metrics';
const pgn='1. e4 e5 2. Nf3 Nc6 *',moves=parsePgn(pgn).moves;
const game=(id:string,extra:Partial<Game>={}):Game=>({id,source:'chess.com',white:'Me',black:'Other',pgn,result:'1-0',date:'2026.12.01',opening:'Scotch',eco:'C45',url:'',importedAt:1,...extra});
function sample(id:string):SavedReport{return {id:reportId(id,100),gameId:id,signature:'test',quality:100,version:VERSION,completedAt:1,moves,report:{evals:[{cp:250,bestUci:'d2d4',pv:[]},{cp:-250,bestUci:'e7e5',pv:[]},{cp:-300,bestUci:'g1f3',pv:[]},{cp:-100,bestUci:'b8c6',pv:[]},{cp:100,bestUci:null,pv:[]}],moves:[{ply:0,san:'e4',quality:'miss',accuracy:20,winPctAfter:20},{ply:1,san:'e5',quality:'best',accuracy:100,winPctAfter:20},{ply:2,san:'Nf3',quality:'best',accuracy:100,winPctAfter:40},{ply:3,san:'Nc6',quality:'mistake',accuracy:50,winPctAfter:60}],accuracy:{white:60,black:80},counts:{white:{miss:1,best:1},black:{best:1,mistake:1}}}};}
const accounts=[{source:'any' as const,username:'Me'}];
describe('verified engine performance',()=>{
 it('uses only owned moves and the selected search budget, with unique coverage',()=>{
  const rows=indexLibrary([game('a'),game('b'),game('a')],accounts);
  const m=engineMetrics(rows,[sample('a'),{...sample('b'),quality:300}],100);
  expect(m).toMatchObject({eligible:2,covered:1,conversion:1,recovery:1,total:{moves:2,errors:1,misses:1,cpPairs:2,cpLoss:500,accuracySum:120}});
  expect(m.phases[0]).toMatchObject({key:'Opening',moves:2});
  expect(m.openings[0].examples[0]).toMatchObject({gameId:'a',ply:0,side:'white'});
  expect(m.numbers.map(g=>g.key)).toEqual(['1','2']);
  expect(m.months[0].key).toBe('2026-12');
 });
 it('normalizes Black centipawn loss, excludes book and mate from CP averages',()=>{
  const rows=indexLibrary([game('a',{white:'Other',black:'Me',result:'0-1'})],accounts);
  const r=sample('a');
  expect(engineMetrics(rows,[r],100).total).toMatchObject({moves:2,cpPairs:2,cpLoss:200});
  r.report.moves[1].quality='book';
  r.report.evals[4]={mate:1,bestUci:null,pv:[]};
  expect(engineMetrics(rows,[r],100)).toMatchObject({book:1,total:{moves:1,cpPairs:0,cpLoss:0}});
 });
 it('excludes missing scores and unfinished outcomes rather than treating them as neutral',()=>{
  const r=sample('a');r.report.evals[1]={bestUci:null,pv:[]};
  const m=engineMetrics(indexLibrary([game('a',{result:'*'})],accounts),[r],100);
  expect(m).toMatchObject({ungraded:1,conversion:null,recovery:null,disadvantage:{unknown:1},total:{moves:1}});
  expect(engineMetrics([],[],100).recommendation).toBeUndefined();
 });
});
 describe('move grades and outcome evidence',()=>{
 it('counts only the selected identity and links unique comeback and lost-advantage games',()=>{
  const rows=indexLibrary([game('win'),game('loss',{result:'0-1'}),game('win')],accounts);
  const m=engineMetrics(rows,[sample('win'),sample('loss')],100);
  expect(m.qualityCounts).toMatchObject({miss:2,best:2,blunder:0,mistake:0});
  expect(Object.values(m.qualityCounts).reduce((a,b)=>a+b,0)).toBe(m.total.moves);
  expect(m.comebackGames).toEqual([expect.objectContaining({gameId:'win',ply:2,side:'white',result:'win',fen:moves[2].fenBefore})]);
  expect(m.lostAdvantageGames).toEqual([expect.objectContaining({gameId:'loss',ply:0,side:'white',result:'loss',fen:moves[0].fenBefore})]);
 });
 it('uses the Black perspective for comeback evidence and excludes unknown outcomes',()=>{
  const rows=indexLibrary([game('black',{white:'Other',black:'Me',result:'0-1'}),game('unknown',{result:'*'})],accounts);
  const r=sample('black');r.report.evals[1]={cp:250,bestUci:'e7e5',pv:[]};
  const m=engineMetrics(rows,[r,sample('unknown')],100);
  expect(m.comebackGames).toEqual([expect.objectContaining({gameId:'black',ply:1,side:'black'})]);
  expect(m.lostAdvantageGames).toHaveLength(0);
 });
});

describe('saved draws',()=>{
 it('lists a drawn game from the first observed own-turn disadvantage once, not as a comeback win',()=>{
  const rows=indexLibrary([game('draw',{result:'1/2-1/2'}),game('draw',{result:'1/2-1/2'}),game('unknown',{result:'*'})],accounts);
  const m=engineMetrics(rows,[sample('draw'),sample('unknown')],100);
  expect(m.savedDrawGames).toEqual([expect.objectContaining({gameId:'draw',ply:2,fen:moves[2].fenBefore,side:'white',result:'draw'})]);
  expect(m.comebackGames).toHaveLength(0);
  expect(m.disadvantage.draws).toBe(1);
  expect(m.recovery).toBe(1);
 });
 it('identifies a Black disadvantage from White-normalized engine scores',()=>{
  const rows=indexLibrary([game('draw',{white:'Other',black:'Me',result:'1/2-1/2'})],accounts);
  const r=sample('draw');r.report.evals[1]={cp:250,bestUci:'e7e5',pv:[]};
  expect(engineMetrics(rows,[r],100).savedDrawGames).toEqual([expect.objectContaining({gameId:'draw',side:'black',ply:1,result:'draw'})]);
 });
});

it('excludes owned checkers and unassigned rows from chess report coverage',()=>{
 const rows=indexLibrary([game('a'),game('checkers',{variant:'checkers'}),game('unowned',{white:'Other',black:'Someone'})],accounts);
 expect(engineMetrics(rows,[sample('a'),sample('checkers'),sample('unowned')],100)).toMatchObject({eligible:1,covered:1});
});
