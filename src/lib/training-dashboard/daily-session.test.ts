import {describe,it,expect} from 'vitest';
import {dailySession,sessionCandidates,DURATIONS} from './daily-session';
import type {Puzzle} from '$lib/personal-puzzles/model';
import type {Progress} from '$lib/personal-puzzles/schedule';
import type {Line} from '$lib/repertoire/model';
import {fingerprint} from '$lib/repertoire/mastery';
const now=Date.UTC(2026,11,12);
const fen='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const puzzle=(id:string,extra:Partial<Puzzle>={}):Puzzle=>({id,gameId:'game/'+id,ply:0,fen,color:'white',played:'e4',best:'d2d4',bestSan:'d4',pv:['d2d4'],refutation:[],theme:'fork',reason:'',loss:20,quality:100,occurrences:1,...extra});
const line:Line={id:'line/a',name:'Scotch',color:'white',pgn:'1. e4 e5 2. Nf3 Nc6 3. d4 *',notes:'',createdAt:0,updatedAt:0};
const progress=(id:string,due:number):Progress=>({id,due,interval:1,streak:0,reviews:1,solved:0,wrong:1,hints:0,lastReviewed:now-86400000});
describe('daily session recommendations',()=>{
 it('uses due and recurring evidence, excludes future reviews and preserves exact exercise links',()=>{
  const p=[puzzle('fresh'),puzzle('repeat',{occurrences:4}),puzzle('due'),puzzle('future')];
  const candidates=sessionCandidates(p,new Map([['due',progress('due',now-1)],['future',progress('future',now+1)]]),[],[],now);
  expect(candidates.map(x=>x.id)).toEqual(['puzzle:due','puzzle:repeat','puzzle:fresh']);
  expect(candidates[0].path).toBe('/personal-puzzles?puzzle=due');
  expect(candidates[0].evidence).toBe('/analysis?game=game%2Fdue&ply=0');
 });
 it('balances categories without exceeding any duration and never duplicates exercises',()=>{
  const c=sessionCandidates([puzzle('a'),puzzle('a'),puzzle('b'),puzzle('end',{fen:'8/8/8/8/8/8/4k3/6K1 w - - 0 50',ply:80})],new Map(),[line],[],now);
  for(const d of DURATIONS){const s=dailySession(c,d,'balanced');expect(s.used).toBeLessThanOrEqual(d);expect(s.used+s.remaining).toBe(d);expect(new Set(s.tasks.map(t=>t.id)).size).toBe(s.tasks.length);}
  expect(dailySession(c,15,'balanced').tasks.map(t=>t.category)).toContain('openings');
  expect(dailySession(c,15,'balanced').tasks.map(t=>t.category)).toContain('endgames');
  expect(dailySession(c,15,'openings').tasks.map(t=>t.id)).toEqual(['line:line/a']);
 });
 it('skips not-due drills and labels curated fallback without inventing personal data',()=>{
  const c=sessionCandidates([],new Map(),[line],[{id:'e',lineId:line.id,fingerprint:fingerprint(line),completedAt:now,wrong:0,hints:0,backtracks:0}],now);
  expect(c).toEqual([]);expect(dailySession(c,5,'tactics').tasks).toEqual([]);
  expect(dailySession(c,5,'endgames').tasks).toMatchObject([{personal:false,path:'/endgames'}]);
 });
});
