import {beforeEach,describe,expect,it,vi} from 'vitest';
import {makeGame} from '$lib/personal-history/history';
import {encodeGame} from './game-record';
import {gameScope,queueImportedGame,syncGameProjection,previewGameDownload} from './game-pilot';
import type {Snapshot} from './protocol';
const db=vi.hoisted(()=>({stage:vi.fn(),drain:vi.fn(),ingest:vi.fn(),listAcknowledged:vi.fn(),list:vi.fn()}));
vi.mock('./outbox',()=>({...db,indexedOutbox:{list:db.list}}));
const pgn='[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n1. e4 e5 1-0';
async function fixture(){
 const game=await makeGame(pgn,'pgn');
 const snapshot:Snapshot={kind:'game',id:game.id,revision:1,value:{deleted:false,payload:await encodeGame(game)}};
 return {game,snapshot};
}
beforeEach(()=>{
 vi.resetAllMocks();
 db.listAcknowledged.mockResolvedValue([]);db.list.mockResolvedValue([]);
 db.stage.mockResolvedValue(true);db.ingest.mockImplementation(async(_scope:string,rows:Snapshot[])=>rows.length);
 db.drain.mockResolvedValue({applied:0,conflicts:[],error:null});
});
describe('isolated game projection',()=>{
 it('stages explicitly selected records in the separate owner scope',async()=>{
  const {game}=await fixture();
  await expect(queueImportedGame('owner-a',game,0)).resolves.toBe(true);
  expect(db.stage).toHaveBeenCalledWith(gameScope('owner-a'),expect.objectContaining({kind:'game',id:game.id,baseRevision:0}));
  await expect(queueImportedGame('owner-a',{...game,result:'*'},0)).rejects.toThrow();
  expect(db.stage).toHaveBeenCalledTimes(1);
 });
 it('validates downloaded records before ingest and never mixes repertoire scope',async()=>{
  const {snapshot}=await fixture();
  const transport={scope:'owner-a',apply:vi.fn(),pull:vi.fn().mockResolvedValue([snapshot])};
  await expect(syncGameProjection(transport)).resolves.toMatchObject({pulled:1,more:false,cursor:null});
  expect(db.ingest).toHaveBeenCalledWith(gameScope('owner-a'),[snapshot]);
  db.ingest.mockClear();
  transport.pull.mockResolvedValue([{...snapshot,kind:'repertoire'}]);
  await expect(syncGameProjection(transport)).rejects.toThrow('Invalid game snapshot');
  expect(db.ingest).not.toHaveBeenCalled();
 });
 it('previews remote games against the library without invoking writes',async()=>{
  const {game,snapshot}=await fixture();
  db.listAcknowledged.mockResolvedValue([snapshot]);
  const read=vi.fn().mockResolvedValue(game);
  expect(await previewGameDownload('owner-a',read)).toEqual([{status:'identical',id:game.id}]);
  expect(read).toHaveBeenCalledExactlyOnceWith(game.id);
  expect(db.stage).not.toHaveBeenCalled();expect(db.ingest).not.toHaveBeenCalled();
 });
});
