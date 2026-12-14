import {describe,it,expect} from 'vitest';
import {progressTrends,changePoints} from './trends';
import type {ReviewEvent} from '$lib/personal-puzzles/events';
import type {DrillEvent} from '$lib/repertoire/mastery';
import type {Game} from '$lib/personal-history/history';
import {parsePgn} from '$lib/pgn';
import {reportId,VERSION,type SavedReport} from '$lib/bulk-analysis/model';
const now=Date.UTC(2026,11,12,12),day=86400000;
const review=(id:string,at:number,extra:Partial<ReviewEvent>={}):ReviewEvent=>({id,puzzleId:'p',at,grade:'good',solved:true,wrong:0,hints:0,mode:'single',decisions:1,...extra});
const drill=(id:string,completedAt:number,extra:Partial<DrillEvent>={}):DrillEvent=>({id,lineId:'l',fingerprint:'v1',completedAt,wrong:0,hints:0,backtracks:0,...extra});
const g=(id:string,date:string,extra:Partial<Game>={}):Game=>({id,date,source:'chess.com',white:'Me',black:'Other',result:'1-0',pgn:'[TimeControl "600+0"]\n\n1. e4 e5 2. Nf3 *',opening:'Scotch',eco:'C45',url:'',importedAt:0,...extra});
function report(id:string,quality:100|300=100):SavedReport{const moves=parsePgn('1. e4 e5 2. Nf3 *').moves;return {id:reportId(id,quality),gameId:id,signature:'a',quality,version:VERSION,completedAt:0,moves,report:{evals:[{cp:0,bestUci:'d2d4',pv:[]},{cp:-400,bestUci:'e7e5',pv:[]},{cp:0,bestUci:'g1f3',pv:[]},{cp:0,bestUci:null,pv:[]}],moves:[{ply:0,san:'e4',quality:'blunder',accuracy:20,winPctAfter:20},{ply:1,san:'e5',quality:'blunder',accuracy:20,winPctAfter:50},{ply:2,san:'Nf3',quality:'book',accuracy:100,winPctAfter:50}],accuracy:{white:60,black:20},counts:{white:{blunder:1,book:1},black:{blunder:1}}}};}
describe('training progress trends',()=>{
 it('compares first attempts on matched tasks and separates changed modes and line versions',()=>{
  const a=review('a',now-30*day,{hints:1}),b=review('b',now-day),c=review('c',now,{hints:1});
  const r=progressTrends([],[],new Map(),[a,a,b,c,review('d',now,{puzzleId:'new'}),review('e',now-30*day,{puzzleId:'new',mode:'continuation'})],[drill('a',now-31*day),drill('b',now,{fingerprint:'v2'})],now);
  expect(r.puzzlePair).toEqual({matched:1,priorClean:0,recentClean:1,improved:1,regressed:0,unchanged:0});
  expect(r.drillPair.matched).toBe(0);expect(r.activeDays).toBe(2);expect(r.days.reduce((n,d)=>n+d.reviews,0)).toBe(3);
 });
 it('handles UTC date boundaries, future events and conflicting duplicate IDs',()=>{
  const start=Date.UTC(2026,10,13);const r=progressTrends([],[],new Map(),[review('a',start-1),review('b',start),review('c',now+1),review('d',now),review('d',now,{hints:1})],[],now);
  expect(r.recentStart).toBe('2026-11-13');expect(r.puzzlePair.matched).toBe(1);expect(r.activeDays).toBe(1);expect(r.days[0].reviews).toBe(1);
 });
 it('stratifies opening outcomes and error rates by comparable account, speed, side and search budget',()=>{
  const games=[g('a','2026.11.01'),g('b','2026.12.01'),g('c','2026.12.02',{source:'lichess'}),g('d','2026.12.02'),g('bad','2026.02.31')];
  const r=progressTrends(games,[{source:'any',username:'me'}],new Map([['a',report('a')],['b',report('b')],['d',report('d',300)]]),[],[],now);
  expect(r.excludedDates).toBe(1);expect(r.openings[0]).toMatchObject({prior:{games:1,verified:1},recent:{games:2,verified:2}});
  expect(r.errors.find(e=>e.quality===100)).toMatchObject({phase:'Opening',prior:{games:1,graded:1,errors:1},recent:{games:1,graded:1,errors:1}});
  expect(r.errors.find(e=>e.quality===300)?.prior.graded).toBe(0);expect(changePoints(1,1,0,1)).toBeNull();expect(changePoints(4,10,2,10)).toBeCloseTo(-20);
 });
});
