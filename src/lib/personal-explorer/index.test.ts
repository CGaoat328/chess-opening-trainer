import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {buildIndex,owner,speedOf,score,winRate,completed,type Filters} from './index';
import {positionKey} from '$lib/opening-catalogue/catalogue';
import type {Game} from '$lib/personal-history/history';
import type {Line} from '$lib/repertoire/model';
const game=(id:string,pgn:string,extra:Partial<Game>={}):Game=>({id,pgn,source:'chess.com',white:'Me',black:'Other',result:'1-0',date:'2026.01.01',opening:'',eco:'',url:'',importedAt:0,...extra});
const filters:Filters={accounts:[{source:'chess.com',username:'me'},{source:'lichess',username:'alt'}],color:'white',speed:'all',maxPlies:20};
const line:Line={id:'rep',name:'Scotch',color:'white',pgn:'1. e4 e5 2. Nf3 Nc6 3. d4 *',notes:'',createdAt:0,updatedAt:0};
describe('personal opening explorer',()=>{
 it('matches platform-specific accounts and excludes games between owned accounts',()=>{expect(owner(game('1','*',{source:'lichess',white:'Me'}),filters.accounts)).toBeNull();expect(owner(game('2','*',{source:'lichess',white:'Alt'}),filters.accounts)).toBe('white');expect(owner(game('3','*',{black:'ME'}),filters.accounts)).toBe('ambiguous');});
 it('counts transpositions and results from the selected side',()=>{const games=[game('1','1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 *'),game('2','1. d4 Nf6 2. c4 e6 3. Nc3 d5 4. Bg5 *',{result:'0-1'})];const index=buildIndex(games,filters,[]),c=new Chess();c.loadPgn('1. d4 d5 2. c4 e6 3. Nc3 Nf6');const row=index.positions.get(positionKey(c.fen()))!;expect(row.games).toBe(2);expect(row.moves.get('c1g5')?.games).toBe(2);expect(score(row)).toBe(.5);});
 it('records only the first deviation or uncovered position per game',()=>{const i=buildIndex([game('1','1. e4 e5 2. Bc4 Nc6 3. Nf3 *'),game('2','1. e4 c5 2. c3 d5 *')],filters,[line]);expect([...i.gaps.values()].map(g=>[g.kind,g.played,g.expected])).toEqual([['deviation','Bc4',['Nf3']],['unprepared','c3',[]]]);});
 it('counts repeated positions once and keeps unfinished outcomes separate',()=>{const i=buildIndex([game('1','1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 *',{result:'*'})],filters,[]);const row=i.positions.get(positionKey(new Chess().fen()))!;expect(row.games).toBe(1);expect(row.unknown).toBe(1);expect(score(row)).toBeNull();});
 it('handles speed filters and invalid games without stopping the scan',()=>{const a=game('1','[TimeControl "300+3"]\n\n1. e4 *');expect(speedOf(a)).toBe('blitz');const i=buildIndex([a,game('2','invalid moves')],filters,[]);expect(i.parsed).toBe(1);expect(i.skipped).toBe(1);});
});
it('uses completed outcomes for both rates and distinguishes wins from points',()=>{
 const counts={games:6,wins:1,draws:2,losses:1,unknown:2};
 expect(completed(counts)).toBe(4);
 expect(winRate(counts)).toBe(.25);
 expect(score(counts)).toBe(.5);
 const pending={games:2,wins:0,draws:0,losses:0,unknown:2};
 expect(winRate(pending)).toBeNull();
 expect(score(pending)).toBeNull();
});

it('keeps exact evidence for a gap at a later occurrence of the same board',()=>{
 const prepared={...line,pgn:'1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 *'};
 const observed=game('repeated','1. Nf3 Nf6 2. Ng1 Ng8 3. d4 *');
 const i=buildIndex([observed],filters,[prepared]);
 const root=new Chess().fen(),position=i.positions.get(positionKey(root))!;
 expect(position.games).toBe(1);
 expect(position.moves.get('g1f3')?.examples).toEqual([{gameId:observed.id,ply:0,fen:root}]);
 const [gap]=i.gaps.values();
 expect(gap.examples).toEqual([{gameId:observed.id,ply:4,fen:root.replace('0 1','4 3')}]);
 expect(gap.played).toBe('d4');
});
