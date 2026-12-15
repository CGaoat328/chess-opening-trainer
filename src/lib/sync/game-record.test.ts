import {describe,it,expect} from 'vitest';
import {makeGame} from '$lib/personal-history/history';
import {encodeGame,decodeGame,planGameDownload} from './game-record';
import {gameScope} from './game-pilot';
const pgn='[Event "Synthetic test"]\n[White "White"]\n[Black "Black"]\n[Result "1-0"]\n\n1. e4 e5 1-0';
const url='https://www.chess.com/game/live/123456789';
describe('completed imported game sync',()=>{
 it('preserves original bytes and identity without device-specific import timestamps',async()=>{
  const game=await makeGame(pgn,'chess.com',url);
  const payload=await encodeGame(game);
  expect(await encodeGame({...game,importedAt:123})).toBe(payload);
  expect(await decodeGame(game.id,{deleted:false,payload},456)).toEqual({...game,variant:'chess',importedAt:456});
 });
 it('rejects unfinished, local, invalid, wrong-identity and unsupported records',async()=>{
  const game=await makeGame(pgn,'chess.com',url);
  for(const bad of [{...game,result:'*'},{...game,source:'local' as const},{...game,white:'Different'},{...game,id:'wrong'},{...game,variant:'checkers' as const},{...game,pgn:pgn.replace('e4','e5')}])await expect(encodeGame(bad)).rejects.toThrow();
  await expect(encodeGame({...game,pgn:'x'.repeat(2097153)})).rejects.toThrow();
  const payload=await encodeGame(game);
  await expect(decodeGame('other',{deleted:false,payload})).rejects.toThrow();
  await expect(decodeGame(game.id,{deleted:false,payload:JSON.stringify({...JSON.parse(payload),unexpected:true})})).rejects.toThrow();
 });
 it('previews new, identical, conflicting and deleted records without changing originals',async()=>{
  const game=await makeGame(pgn,'chess.com',url),snapshot={kind:'game' as const,id:game.id,revision:1,value:{deleted:false as const,payload:await encodeGame(game)}};
  expect(await planGameDownload(snapshot)).toMatchObject({status:'missing',game:{id:game.id,pgn}});
  expect(await planGameDownload(snapshot,{...game,importedAt:1})).toEqual({status:'identical',id:game.id});
  const other=await makeGame(pgn.replace('e4 e5','d4 d5'),'chess.com',url);
  expect(await planGameDownload(snapshot,other)).toMatchObject({status:'conflict',local:other,remote:{pgn}});
  expect(await planGameDownload({...snapshot,value:{deleted:true}},game)).toEqual({status:'tombstone',id:game.id});
  expect(other.pgn).not.toBe(pgn);
 });
 it('retains validated provider facts in a canonical order',async()=>{
  const game=await makeGame(pgn,'chess.com',url);
  const first=await encodeGame({...game,providerFacts:{whiteBot:true,rated:false}});
  expect(await encodeGame({...game,providerFacts:{rated:false,whiteBot:true}})).toBe(first);
  expect(await decodeGame(game.id,{deleted:false,payload:first})).toMatchObject({providerFacts:{rated:false,whiteBot:true}});
 });
 it('separates game projection storage by authenticated scope and from repertoire',()=>{
  expect(gameScope('owner-a')).not.toBe(gameScope('owner-b'));
  expect(gameScope('owner-a')).not.toBe('owner-a');
  expect(()=>gameScope('')).toThrow();
 });
});
