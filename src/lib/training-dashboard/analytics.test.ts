import {describe,it,expect} from 'vitest';
import {analytics} from './analytics';
import {validReviewEvent,type ReviewEvent} from '$lib/personal-puzzles/events';
import type {Game} from '$lib/personal-history/history';
const now=Date.UTC(2026,11,12,12);
const day=86400000;
const e=(id:string,at:number,extra:Partial<ReviewEvent>={}):ReviewEvent=>({id,puzzleId:'p',at,grade:'good',solved:true,wrong:0,hints:0,...extra});
const g=(id:string,extra:Partial<Game>={}):Game=>({id,source:'chess.com',pgn:'[TimeControl "600+0"]\n\n1. e4 *',white:'Me',black:'Other',result:'1-0',date:'2026.12.01',opening:'Scotch',eco:'C45',url:'',importedAt:0,...extra});
describe('advanced training analytics',()=>{
 it('separates clean, assisted and unsolved events without counting future or old attempts',()=>{const a=analytics([],[],[e('a',now),e('b',now-day,{hints:1}),e('c',now-day,{solved:false}),e('d',now-30*day),e('e',now+1),e('f',now-60*day)],[],now);expect(a.periods.map(p=>[p.reviews,p.clean,p.assisted,p.unsolved])).toEqual([[3,1,1,1],[1,1,0,0]]);});
 it('keeps platform, time control and playing side separate',()=>{const a=analytics([g('a'),g('b',{source:'lichess'}),g('c',{white:'Other',black:'Me',result:'0-1'}),g('d',{pgn:'[TimeControl "180+0"]\n\n1. e4 *'}),g('e',{result:'*'})],[{source:'any',username:'me'}],[],[],now);expect(a.openings.length).toBe(4);expect(a.openings[0]).toMatchObject({games:2,wins:1,unknown:1});});
 it('rejects malformed event values',()=>{expect(validReviewEvent(e('a',now))).toBe(true);expect(validReviewEvent(e('b',now,{hints:-1}))).toBe(false);expect(validReviewEvent(e('c',Infinity))).toBe(false);});
});
