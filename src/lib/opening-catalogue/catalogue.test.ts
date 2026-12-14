import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {readFileSync} from 'node:fs';
import {buildCatalogue,identify,identifyGameOpening,positionKey,searchCatalogue} from './catalogue';
const fixture='eco\tname\tpgn\nC45\tScotch Game\t1. e4 e5 2. Nf3 Nc6 3. d4\nB22\tSicilian Defense: Alapin Variation\t1. e4 c5 2. c3\nD35\tQueen\'s Gambit Declined\t1. d4 d5 2. c4 e6 3. Nc3 Nf6';
describe('opening catalogue',()=>{
 it('finds name and ECO with British spelling',()=>{const c=buildCatalogue([fixture]);expect(searchCatalogue(c.entries,'sicilian defence B22')).toHaveLength(1);});
 it('identifies transpositions by position rather than move order',()=>{const c=buildCatalogue([fixture]),g=new Chess();g.loadPgn('1. d4 Nf6 2. c4 e6 3. Nc3 d5');expect(identify(c,[g.fen()])[0].eco).toBe('D35');g.move('Nf3');expect(identify(c,[g.history({verbose:true}).at(-1)!.before,g.fen()])[0].eco).toBe('D35');});
 it('counts named continuations, not game popularity',()=>{const c=buildCatalogue([fixture]),g=new Chess();g.move('e4');expect(c.continuations.get(positionKey(g.fen()))?.map(x=>x.san).sort()).toEqual(['c5','e5']);});
 it('parses every vendored opening and builds the position index',()=>{const c=buildCatalogue(Array.from('abcde',letter=>readFileSync('static/opening-catalogue/'+letter+'.tsv','utf8')));expect(c.entries).toHaveLength(3865);expect(c.positions.size).toBeGreaterThan(3000);expect(searchCatalogue(c.entries,'Scotch Game').length).toBeGreaterThan(1);},60000);
});
it('recognizes the deepest known main-line position without altering tags, ignoring custom and invalid games',()=>{
 const catalogue=buildCatalogue([fixture]);
 const pgn='[Event "Study"]\n\n1. e4 e5 2. Nf3 Nc6 3. d4 exd4 *';
 expect(identifyGameOpening(catalogue,pgn)[0].name).toBe('Scotch Game');
 expect(identifyGameOpening(catalogue,'1. e4 c5 2. c3 *')[0].eco).toBe('B22');
 expect(identifyGameOpening(catalogue,'[Variant "Atomic"]\n\n1. e4 e5 *')).toEqual([]);
 expect(identifyGameOpening(catalogue,'[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]\n\n1. e4 *')).toEqual([]);
 expect(identifyGameOpening(catalogue,'1. impossible *')).toEqual([]);
});
