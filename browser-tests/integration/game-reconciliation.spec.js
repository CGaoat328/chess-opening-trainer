import {test,expect} from '@playwright/test';

// Vite serves the actual TypeScript modules in this test-only development
// environment. No production route, debug global, credentials or network
// transport is added. Each browser gets its own fresh IndexedDB origin.
test('confirmed game downloads use the real IndexedDB projection and preserve existing originals',async({page})=>{
 await page.goto('/');
 const result=await page.evaluate(async()=>{
  const {makeGame}=await import('/src/lib/personal-history/history.ts');
  const {insertMissingImportedGames,readGame}=await import('/src/lib/personal-history/storage.ts');
  const {gameScope,applySelectedGameDownloads}=await import('/src/lib/sync/game-pilot.ts');
  const {encodeGame}=await import('/src/lib/sync/game-record.ts');
  const {ingest}=await import('/src/lib/sync/outbox.ts');
  if(!navigator.locks)return {unsupported:true};
  const pgn='[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n1. e4 e5 1-0';
  const first=await makeGame(pgn,'chess.com','https://www.chess.com/game/live/123456789');
  const second=await makeGame(pgn.replace('e4 e5','d4 d5'),'chess.com','https://www.chess.com/game/live/123456789');
  const snapshot={kind:'game',id:first.id,revision:1,value:{deleted:false,payload:await encodeGame(first)}};
  await ingest(gameScope('synthetic-owner-a'),[snapshot]);
  let denied=false;
  try{await applySelectedGameDownloads('synthetic-owner-b',[snapshot],()=>true,insertMissingImportedGames);}catch{denied=true;}
  const before=await readGame(first.id);
  const firstApply=await applySelectedGameDownloads('synthetic-owner-a',[snapshot],()=>true,insertMissingImportedGames);
  const replay=await applySelectedGameDownloads('synthetic-owner-a',[snapshot],()=>true,insertMissingImportedGames);
  const changed={...snapshot,revision:2,value:{deleted:false,payload:await encodeGame(second)}};
  await ingest(gameScope('synthetic-owner-a'),[changed]);
  let staleRejected=false;
  try{await applySelectedGameDownloads('synthetic-owner-a',[snapshot],()=>true,insertMissingImportedGames);}catch{staleRejected=true;}
  const conflict=await applySelectedGameDownloads('synthetic-owner-a',[changed],()=>true,insertMissingImportedGames);
  return {denied,before:!!before,firstApply,replay,staleRejected,conflict,originalPreserved:(await readGame(first.id))?.pgn===pgn,id:first.id};
 });
 test.skip(result.unsupported===true,'Coordinated downloads require Web Locks.');
 expect(result.denied).toBe(true);
 expect(result.before).toBe(false);
 expect(result.firstApply).toEqual({added:[result.id],existing:[]});
 expect(result.replay).toEqual({added:[],existing:[result.id]});
 expect(result.staleRejected).toBe(true);
 expect(result.conflict).toEqual({added:[],existing:[result.id]});
 expect(result.originalPreserved).toBe(true);
 await page.reload();
 expect(await page.evaluate(async id=>{
  const {readGame}=await import('/src/lib/personal-history/storage.ts');
  return (await readGame(id))?.pgn.includes('1. e4 e5');
 },result.id)).toBe(true);
});

test('aborted insert-only batch commits no partial games and can be retried',async({page})=>{
 await page.goto('/');
 const result=await page.evaluate(async()=>{
  const {makeGame}=await import('/src/lib/personal-history/history.ts');
  const {encodeGame,decodeGame}=await import('/src/lib/sync/game-record.ts');
  const {insertMissingImportedGames,readGame}=await import('/src/lib/personal-history/storage.ts');
  const pgn='[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n1. e4 e5 1-0';
  const games=[];
  for(const original of [pgn,pgn.replace('e4 e5','d4 d5')]){
   const game=await makeGame(original,'pgn');
   games.push(await decodeGame(game.id,{deleted:false,payload:await encodeGame(game)}));
  }
  const add=IDBObjectStore.prototype.add;
  let count=0,rejected=false;
  IDBObjectStore.prototype.add=function(...args){
   const request=add.apply(this,args);
   if(this.name==='games'&&++count===2)this.transaction.abort();
   return request;
  };
  try{await insertMissingImportedGames(games);}catch{rejected=true;}finally{IDBObjectStore.prototype.add=add;}
  const absent=(await Promise.all(games.map(g=>readGame(g.id)))).every(g=>!g);
  const retry=await insertMissingImportedGames(games);
  return {count,rejected,absent,added:retry.added.length,existing:retry.existing.length};
 });
 expect(result).toEqual({count:2,rejected:true,absent:true,added:2,existing:0});
});

test('two tabs cannot silently overwrite divergent local moves; exact retries are safe',async({page,context})=>{
 await page.goto('/');
 const original=await page.evaluate(async()=>{
  const {saveLocal}=await import('/src/lib/personal-history/storage.ts');
  const {localSaveSnapshot}=await import('/src/lib/personal-history/local-save-guard.ts');
  const game={id:'local:concurrent-fixture',source:'local',variant:'chess',mode:'local',pgn:'1. e4 *',white:'White',black:'Black',result:'*',date:'2026-12-15',opening:'',eco:'',url:'',importedAt:1};
  await saveLocal(game,null);
  return {id:game.id,expected:localSaveSnapshot(game)};
 });
 const other=await context.newPage();
 try{
  await other.goto('/');
  const loaded=await other.evaluate(async id=>{
   const {readGame}=await import('/src/lib/personal-history/storage.ts');
   const {localSaveSnapshot}=await import('/src/lib/personal-history/local-save-guard.ts');
   const game=await readGame(id);
   return {game,expected:localSaveSnapshot(game)};
  },original.id);
  expect(loaded.expected).toBe(original.expected);
  const next={...loaded.game,pgn:'1. e4 e5 *',importedAt:2};
  await page.evaluate(async({next,expected})=>{
   const {saveLocal}=await import('/src/lib/personal-history/storage.ts');
   await saveLocal(next,expected);
   await saveLocal(next,expected);
  },{next,expected:original.expected});
  const rejected=await other.evaluate(async({game,expected})=>{
   const {saveLocal}=await import('/src/lib/personal-history/storage.ts');
   try{await saveLocal({...game,pgn:'1. e4 c5 *',importedAt:2},expected);return false;}
   catch(error){return error.name==='LocalSaveConflict';}
  },loaded);
  expect(rejected).toBe(true);
  await other.reload();
  const preserved=await other.evaluate(async id=>{
   const {readGame}=await import('/src/lib/personal-history/storage.ts');
   return readGame(id);
  },original.id);
  expect(preserved).toEqual(next);
 }finally{await other.close();}
});
