import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {makeGame} from '$lib/personal-history/history';
import {encodeGame} from './game-record';
import {gameScope,queueImportedGame,syncGameProjection,previewGameDownload,applySelectedGameDownloads} from './game-pilot';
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


describe('explicit game download reconciliation',()=>{
 afterEach(()=>vi.unstubAllGlobals());
 function lock(available=true){
  vi.stubGlobal('navigator',{locks:{request:vi.fn(async(_name:string,_options:unknown,callback:(lock:object|null)=>Promise<unknown>)=>callback(available?{}:null))}});
 }
 it('revalidates selected snapshots and hands only validated originals to insert-only storage',async()=>{
  lock();const {game,snapshot}=await fixture();
  db.listAcknowledged.mockResolvedValue([snapshot]);
  const insert=vi.fn(async()=>({added:[game.id],existing:[]}));
  expect(await applySelectedGameDownloads('owner-a',[snapshot],()=>true,insert)).toEqual({added:[game.id],existing:[]});
  expect(insert).toHaveBeenCalledExactlyOnceWith([expect.objectContaining({id:game.id,pgn:game.pgn})]);
  expect(db.listAcknowledged).toHaveBeenCalledWith(gameScope('owner-a'));
 });
 it('refuses stale snapshots, tombstones and unauthorized downloads without writing',async()=>{
  lock();const {snapshot}=await fixture();
  const insert=vi.fn(async()=>({added:[],existing:[]}));
  db.listAcknowledged.mockResolvedValue([{...snapshot,revision:2}]);
  await expect(applySelectedGameDownloads('owner-a',[snapshot],()=>true,insert)).rejects.toThrow('projection changed');
  await expect(applySelectedGameDownloads('owner-a',[snapshot],()=>false,insert)).rejects.toThrow('authorization');
  const tombstone:Snapshot={...snapshot,value:{deleted:true}};
  db.listAcknowledged.mockResolvedValue([tombstone]);
  await expect(applySelectedGameDownloads('owner-a',[tombstone],()=>true,insert)).rejects.toThrow();
  expect(insert).not.toHaveBeenCalled();
 });
 it('rejects pending conflicts, a competing lock, and expired authorization',async()=>{
  lock();const {snapshot}=await fixture();
  db.listAcknowledged.mockResolvedValue([snapshot]);
  db.list.mockResolvedValue([{mutation:{kind:'game',id:snapshot.id}}]);
  const insert=vi.fn(async()=>({added:[],existing:[]}));
  await expect(applySelectedGameDownloads('owner-a',[snapshot],()=>true,insert)).rejects.toThrow('projection changed');
  db.list.mockResolvedValue([]);
  lock(false);
  await expect(applySelectedGameDownloads('owner-a',[snapshot],()=>true,insert)).rejects.toThrow('unavailable');
  lock();const authorized=vi.fn().mockReturnValueOnce(true).mockReturnValueOnce(true).mockReturnValue(false);
  await expect(applySelectedGameDownloads('owner-a',[snapshot],authorized,insert)).rejects.toThrow('expired');
  expect(insert).not.toHaveBeenCalled();
 });
});
