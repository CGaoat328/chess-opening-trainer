import {describe,it,expect} from 'vitest';
import {gameTitle,gameResultLabel,indexLibrary,filterLibrary,libraryYears,groupedOrder,groupLabel,validDate,defaults} from './library';
import type {Game} from './history';
const g=(id:string,extra:Partial<Game>={}):Game=>({id,source:'chess.com',pgn:'[TimeControl "600+5"]\n[Event "Rated game"]',white:'Me',black:'Other',result:'1-0',date:'2026.01.02',opening:'Scotch',eco:'C45',url:'',importedAt:1,...extra});
const rows=indexLibrary([g('a'),g('b',{white:'Other',black:'Me',result:'1-0',date:'2025.12.31',opening:'Caro-Kann',source:'lichess'}),g('c',{white:'Me',black:'Second',date:'2026.02.30'}),g('d',{source:'local',variant:'checkers',white:'Friend',black:'Guest',date:'',opening:'',eco:'',pgn:''})],[{source:'any',username:'Me'},{source:'any',username:'Second'}]);
describe('library filters',()=>{
 it('combines side, result, platform, search and speed using saved identities',()=>{expect(filterLibrary(rows,{...defaults,side:'black',result:'loss',source:'lichess',speed:'rapid',query:'other caro'}).map(r=>r.game.id)).toEqual(['b']);});
 it('does not assign results to ambiguous or unmatched identities',()=>{expect(filterLibrary(rows,{...defaults,result:'unassigned'}).map(r=>r.game.id)).toEqual(['c','d']);expect(filterLibrary(rows,{...defaults,kind:'checkers',speed:'unknown'}).map(r=>r.game.id)).toEqual(['d']);});
 it('sorts known dates first and keeps unknown dates visible',()=>{expect(filterLibrary(rows,defaults).map(r=>r.game.id)).toEqual(['a','b','c','d']);expect(filterLibrary(rows,{...defaults,sort:'oldest'}).map(r=>r.game.id)).toEqual(['b','a','c','d']);expect(libraryYears(rows)).toEqual(['2026','2025']);expect(validDate('2024.02.29')).toBe('2024-02-29');expect(validDate('2026.02.30')).toBe('');});
 it('groups repeated labels contiguously without duplicating records',()=>{const ordered=groupedOrder([rows[0],rows[1],rows[2],rows[3]],'source');expect(ordered.map(r=>r.game.id)).toEqual(['a','c','b','d']);expect(ordered.map(r=>groupLabel(r,'source'))).toEqual(['chess.com','chess.com','lichess','local']);});
});

it('credits the first mover for 1-0 in both local and imported checkers',()=>{
 for(const source of ['local','pdn'] as const){
  const games=['1-0','0-1','1/2-1/2','*'].map(result=>g(result,{variant:'checkers',source,result}));
  const results=(username:string)=>indexLibrary(games,[{source:'any',username}]).map(row=>row.result);
  expect(results('Me')).toEqual(['loss','win','draw','unknown']);
  expect(results('Other')).toEqual(['win','loss','draw','unknown']);
 }
});

it('filters inclusive dates and only classifies explicit local modes',()=>{
 const indexed=indexLibrary([
  g('a',{source:'local',mode:'computer'}),
  g('b',{source:'local',mode:'local'}),
  g('c',{source:'local',mode:'record'}),
  g('d',{source:'pgn',black:'Stockfish',date:''}),
  g('e',{source:'local',date:'2025.12.31'})
 ],[]);
 const ids=(scope:Partial<typeof defaults>)=>filterLibrary(indexed,{...defaults,...scope}).map(r=>r.game.id);
 expect(ids({mode:'computer'})).toEqual(['a']);
 expect(ids({mode:'local'})).toEqual(['b']);
 expect(ids({mode:'record'})).toEqual(['c']);
 expect(ids({mode:'unknown'}).sort()).toEqual(['d','e']);
 expect(ids({from:'2026-01-02',to:'2026-01-02'}).sort()).toEqual(['a','b','c']);
 expect(ids({to:'2025-12-31'})).toEqual(['e']);
 expect(ids({mode:'computer',from:'2026-01-03'})).toEqual([]);
});

it('identifies imported studies and custom checkers without guessing missing opening tags',()=>{
 const study=g('study',{source:'pgn',opening:'',eco:'',pgn:'[Event "Annotated Scotch study"]'});
 const custom=g('custom',{source:'pdn',variant:'checkers',pgn:'',opening:'',eco:'',startFen:'W:BK1:WK32',result:'1-0'});
 const ordinary=g('ordinary',{source:'pgn',opening:'',eco:'',pgn:''});
 expect(gameTitle(study)).toBe('Annotated Scotch study');
 expect(gameTitle(study,'My game')).toBe('My game');
 expect(gameTitle(custom)).toBe('Custom checkers position');
 expect(gameTitle(ordinary)).toBe('Me – Other');
 expect(gameResultLabel(custom,'unassigned')).toBe('Black wins');
 expect(gameResultLabel(study,'loss')).toBe('Loss');
 expect(filterLibrary(indexLibrary([study,custom,ordinary],[]),{...defaults,query:'annotated scotch'}).map(r=>r.game.id)).toEqual(['study']);
});
