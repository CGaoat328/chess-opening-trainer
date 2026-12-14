import {describe,it,expect} from 'vitest';
import {indexLibrary} from '$lib/personal-history/library';
import type {Game} from '$lib/personal-history/history';
import {breakdown,comparePeriods,dateRange,openingTrend,opponentRating,ratingSummary} from './model';
const accounts=[{source:'any' as const,username:'Me'}];
const game=(id:string,extra:Partial<Game>={}):Game=>({id,source:'chess.com',white:'Me',black:'Other',pgn:'[WhiteElo "800"]\n[BlackElo "999"]',result:'1-0',date:'2026.12.01',opening:'Scotch',eco:'C45',url:'',importedAt:1,...extra});
const rows=indexLibrary([game('a'),game('b',{date:'2026.11.01',result:'0-1'}),game('c',{date:'2026.12.02',result:'1/2-1/2'}),game('d',{date:'????.??.??',result:'*',pgn:''})],accounts);
describe('advanced personal statistics',()=>{
 it('uses inclusive valid dates and excludes undated records only when filtering by date',()=>{
  expect(dateRange(rows,'','')).toHaveLength(4);
  expect(dateRange(rows,'2026-12-01','2026-12-02').map(r=>r.game.id)).toEqual(['a','c']);
  expect(dateRange(rows,'2026-12-02','2026-12-01')).toEqual([]);
  expect(dateRange(rows,'2026-02-30','')).toEqual([]);
 });
 it('compares score rather than win percentage and retains unknown outcomes',()=>{
  expect(comparePeriods(rows,'2026-12-01','2026-12-31','2026-11-01','2026-11-30')).toMatchObject({delta:75,current:{games:2,wins:1,draws:1},previous:{games:1,losses:1}});
  expect(comparePeriods(rows,'2026-12-01','2026-12-31','2026-10-01','2026-10-31')?.delta).toBeNull();
  expect(breakdown(rows,'opening')[0].counts.unknown).toBe(1);
 });
 it('uses the opponent rating from the opposite colour and preserves missing ratings',()=>{
  const black=indexLibrary([game('e',{white:'Other',black:'Me',result:'0-1'})],accounts)[0];
  expect(opponentRating(black)).toBe(800);expect(opponentRating(rows[0])).toBe(999);
  const bands=breakdown(rows,'opponent-rating');
  expect(bands[0]).toMatchObject({key:'800–999',counts:{games:3}});
  expect(bands[1]).toMatchObject({key:'Unknown rating',counts:{games:1}});
 });
 it('produces chronological opening trends and explicitly observed rating milestones',()=>{
  expect(openingTrend(rows,'Scotch').map(g=>g.key)).toEqual(['2026-11','2026-12']);
  const a={date:'2026-11-01',average:800,min:790,max:810,games:2},b={date:'2026-12-01',average:830,min:800,max:860,games:4};
  expect(ratingSummary([a,b])).toMatchObject({first:a,last:b,peak:b,low:a,change:30,observations:6});
  expect(ratingSummary([])).toBeNull();
 });
});