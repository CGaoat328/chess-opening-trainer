import {describe,it,expect} from 'vitest';
import {makeGame} from '$lib/personal-history/history';
import {encodeImportedGame,decodeImportedGame,planImportedGame,planDownload} from './imported-games';
import type {Snapshot} from './protocol';
const pgn='[White "Synthetic"]\n[Black "Other"]\n[Result "*"]\n\n1. e4 e5 *';
const url='https://www.chess.com/game/live/12345';
async function fixture(){const g=await makeGame(pgn,'chess.com',url);const remote:Snapshot={kind:'game',id:g.id,revision:1,value:{deleted:false,payload:await encodeImportedGame(g)}};return {g,remote};}
describe('imported game sync planning',()=>{
 it('preserves original PGN and canonical ID',async()=>{const {g,remote}=await fixture();expect(await decodeImportedGame(g.id,remote.value)).toEqual(g);expect(await planDownload(remote,undefined)).toEqual({kind:'copy',game:g});});
 it('plans only new immutable records at revision zero',async()=>{const {g}=await fixture();const p=await planImportedGame(g,undefined,'test-operation');expect(p).toMatchObject({kind:'new',mutation:{kind:'game',id:g.id,baseRevision:0}});});
 it('deduplicates independent imports with different timestamps',async()=>{const {g,remote}=await fixture();expect(await planImportedGame({...g,importedAt:g.importedAt+1},remote,'op')).toEqual({kind:'unchanged',id:g.id});});
 it('preserves conflicts and never resurrects tombstones',async()=>{const {g,remote}=await fixture();expect((await planImportedGame({...g,pgn:pgn.replace('e5','c5')},remote,'op')).kind).toBe('conflict');expect((await planImportedGame(g,{...remote,value:{deleted:true}},'op')).kind).toBe('deleted');expect((await planDownload({...remote,value:{deleted:true}},g)).kind).toBe('deleted');});
 it('rejects wrong IDs, local games, checkers and invalid URLs',async()=>{const {g,remote}=await fixture();await expect(decodeImportedGame('wrong',remote.value)).rejects.toThrow();await expect(encodeImportedGame({...g,source:'local'})).rejects.toThrow();await expect(encodeImportedGame({...g,variant:'checkers'})).rejects.toThrow();await expect(encodeImportedGame({...g,url:'https://example.com/game/12345'})).rejects.toThrow();});
 it('preserves plain PGN identity and rejects changed bytes under its hash ID',async()=>{const g=await makeGame(pgn,'pgn');expect(await decodeImportedGame(g.id,{deleted:false,payload:await encodeImportedGame(g)})).toEqual(g);await expect(encodeImportedGame({...g,pgn:pgn.replace('e5','c5')})).rejects.toThrow('identity mismatch');});
});