import {coordinated} from '$lib/backup/journal';
// SPDX-License-Identifier: GPL-3.0-or-later
import type {Game} from './history';
import {checkLocalSave} from './local-save-guard';
import {enrichProviderFacts} from './provider-facts';
import {assertTournamentSave} from '$lib/players/tournament';
import {assertSeriesSave} from '$lib/players/series';
import {linkHistorical,type PlayerRefs} from '$lib/players/model';
import {listProfiles} from '$lib/players/storage';
function openDb():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{let blocked=false;const req=indexedDB.open('personal-chess-history',2);req.onupgradeneeded=()=>{const store=req.result.objectStoreNames.contains('games')?req.transaction!.objectStore('games'):req.result.createObjectStore('games',{keyPath:'id'});if(!store.indexNames.contains('source'))store.createIndex('source','source');};req.onsuccess=()=>{const db=req.result;if(blocked){db.close();return;}db.onversionchange=()=>db.close();resolve(db);};req.onblocked=()=>{blocked=true;reject(Error('Game database upgrade blocked: close other app tabs.'));};req.onerror=()=>reject(req.error);});}
export const saveGames=coordinated(saveGamesLocked);
async function saveGamesLocked(games:Game[]):Promise<number>{if(!games.length)return 0;const db=await openDb();try{return await new Promise<number>((resolve,reject)=>{const tx=db.transaction('games','readwrite'),store=tx.objectStore('games');let added=0;for(const game of new Map(games.map(g=>[g.id,g])).values()){if(game.providerFacts){const req=store.get(game.id);req.onsuccess=()=>{const existing:Game|undefined=req.result;if(!existing){store.add(game);added++;}else{const enriched=enrichProviderFacts(existing,game);if(enriched!==existing)store.put(enriched);}};}else{const req=store.getKey(game.id);req.onsuccess=()=>{if(req.result===undefined){store.add(game);added++;}};}}tx.oncomplete=()=>resolve(added);tx.onabort=()=>reject(tx.error||Error('Save aborted'));tx.onerror=()=>reject(tx.error);});}finally{db.close();}}
export async function readGames():Promise<Game[]>{const db=await openDb();try{return await new Promise<Game[]>((resolve,reject)=>{const req=db.transaction('games','readonly').objectStore('games').getAll();req.onsuccess=()=>resolve((req.result as Game[]).sort((a,b)=>b.date.replaceAll('.','-').localeCompare(a.date.replaceAll('.','-'))||b.importedAt-a.importedAt));req.onerror=()=>reject(req.error);});}finally{db.close();}}
// Retry only idempotent local-game operations. A transient WebKit server
// disconnect can happen before or after commit. Reopen under the same lock.
export function transientGameConnectionError(error:unknown){
 return error instanceof DOMException&&(error.name==='UnknownError'||error.name==='InvalidStateError'&&/database connection is closing/i.test(error.message));
}
const reconnectDelays=[250,500,1000,2000];
async function reconnect<T>(operation:()=>Promise<T>,mode:'read'|'save'){
 for(let attempt=0;;attempt++){
  try{return await operation();}
  catch(error){
   if(!transientGameConnectionError(error))throw error;
   // WebKit may need longer than one retry to restart its database process.
   // Keep the shorter write budget for unspecified UnknownError failures.
   const disconnected=error instanceof DOMException&&(
    error.name==='InvalidStateError'||/connection to indexed database server lost/i.test(error.message)
   );
   const delays=mode==='read'||disconnected?reconnectDelays:[250];
   if(attempt>=delays.length)throw error;
   await new Promise(resolve=>setTimeout(resolve,delays[attempt]));
  }
 }
}
export const saveLocal=coordinated((game:Game,expected?:string|null)=>reconnect(()=>saveLocalLocked(game,expected),'save'));
async function saveLocalLocked(game:Game,expected?:string|null):Promise<void>{
 if(game.source!=='local'||!game.id.startsWith('local:'))throw Error('Not a local game');
 const db=await openDb();
 try{
  await new Promise<void>((resolve,reject)=>{
   const tx=db.transaction('games','readwrite',{durability:'strict'});
   const store=tx.objectStore('games');
   let reason:unknown;
   // Request errors bubble before tx.error is populated. Keep the lock until
   // rollback finishes and preserve the actual error for retry classification.
   tx.onerror=event=>{reason??=(event.target as IDBRequest).error;};
   tx.onabort=()=>reject(reason??tx.error??Error('Save aborted'));
   tx.oncomplete=()=>resolve();
   const grouped=game.series||game.tournament;
   const request=grouped?store.index('source').getAll('local'):store.get(game.id);
   request.onsuccess=()=>{
    try{
     const existing:Game[]=grouped?request.result:request.result?[request.result]:[];
     if(expected!==undefined&&checkLocalSave(game,existing.find(row=>row.id===game.id),expected))return;
     assertSeriesSave(game,existing);
     assertTournamentSave(game,existing);
     store.put(game);
    }catch(e){reason=e;tx.abort();}
   };
  });
 }finally{db.close();}
}
export async function readGame(id:string):Promise<Game|undefined>{const db=await openDb();try{return await new Promise((resolve,reject)=>{const req=db.transaction('games','readonly').objectStore('games').get(id);req.onsuccess=()=>resolve(req.result as Game|undefined);req.onerror=()=>reject(req.error);});}finally{db.close();}}
export function readLocalGames(){return reconnect(readLocalOnce,'read');}
async function readLocalOnce():Promise<Game[]>{
 const db=await openDb();
 try{return await new Promise<Game[]>((resolve,reject)=>{
  const tx=db.transaction('games','readonly');
  let rows:Game[]=[];
  const req=tx.objectStore('games').index('source').getAll('local');
  req.onsuccess=()=>{rows=(req.result as Game[]).sort((a,b)=>b.importedAt-a.importedAt);};
  req.onerror=()=>reject(req.error);
  tx.onabort=()=>reject(tx.error??Error('Saved-game read aborted.'));
  tx.onerror=()=>reject(tx.error??Error('Saved-game read failed.'));
  tx.oncomplete=()=>resolve(rows);
 });}finally{db.close();}
}

// Browse a consistent snapshot in bounded chunks. Never persist these projections.
// Keep only searchable headers. Replay and export read originals by primary key.
export async function readLibraryIndex():Promise<Game[]>{
 const db=await openDb();
 try{
  return await new Promise<Game[]>((resolve,reject)=>{
   const tx=db.transaction('games'),store=tx.objectStore('games'),rows:Game[]=[];
   tx.onabort=()=>reject(tx.error??Error('Library scan interrupted'));
   tx.oncomplete=()=>resolve(rows.sort((a,b)=>b.date.replaceAll('.','-').localeCompare(a.date.replaceAll('.','-'))||b.importedAt-a.importedAt));
   function next(after?:string){
    const request=store.getAll(after===undefined?undefined:IDBKeyRange.lowerBound(after,true),256);
    request.onsuccess=()=>{
     const batch:Game[]=request.result;
     for(const game of batch){
      const {pdn,paths,pgn,...metadata}=game;
      const headers=(game.variant==='checkers'?(pdn??pgn):pgn).match(/^\s*\[(?:Event|Site|TimeControl|WhiteElo|BlackElo|WhiteTitle|BlackTitle|Rated|Variant|SetUp|FEN|PlayRules)\s+"[^\n]*\]\s*$/gm);
      rows.push({...metadata,pgn:headers?.join('\n')??''});
     }
     if(batch.length===256)next(batch[255].id);
    };
   }
   next();
  });
 }finally{db.close();}
}

export const exportRecords=coordinated(async(ids:string[],variant:'chess'|'checkers')=>{
 const db=await openDb();
 try{
  const parts:BlobPart[]=[];
  for(let i=0;i<ids.length;i+=128){
   const store=db.transaction('games').objectStore('games');
   const records=await Promise.all(ids.slice(i,i+128).map(id=>new Promise<string>((resolve,reject)=>{
    const request=store.get(id);
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
     const game:Game|undefined=request.result;
     const text=variant==='chess'?game?.pgn:game?.pdn;
     if(text===undefined)reject(Error('Game unavailable. Reload and retry export.'));
     else resolve(text);
    };
   })));
   if(i)parts.push('\n\n');
   parts.push(new Blob([records.join('\n\n')]));
  }
  return new Blob(parts,{type:'text/plain'});
 }finally{db.close();}
});

export const assignHistoricalPlayers=coordinated(async(expected:Game,refs:PlayerRefs)=>{
 const profiles=await listProfiles();
 for(const id of [refs.whitePlayerId,refs.blackPlayerId])if(id&&!profiles.some(p=>p.id===id))throw Error('Player profile not found. Refresh the player list.');
 const db=await openDb();
 try{return await new Promise<Game>((resolve,reject)=>{
  const tx=db.transaction('games','readwrite'),store=tx.objectStore('games');
  let result:Game,reason:unknown;
  const q=store.get(expected.id);
  q.onsuccess=()=>{try{if(!q.result)throw Error('Game no longer exists.');result=linkHistorical(q.result,expected,refs);store.put(result);}catch(e){reason=e;tx.abort();}};
  tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(reason??tx.error??Error('Player assignment aborted'));tx.onerror=()=>reject(reason??tx.error);
 });}finally{db.close();}
});


// Insert-only synchronization handoff. Do not use saveGames here: it may
// enrich an existing provider record. A concurrent import wins without mutation.
export const insertMissingImportedGames=coordinated(async(games:Game[])=>{
 if(games.length>20||new Set(games.map(g=>g.id)).size!==games.length||games.some(g=>!g.id||!['chess.com','lichess','pgn'].includes(g.source)||g.variant!=='chess'||!['1-0','0-1','1/2-1/2'].includes(g.result)))throw Error('Invalid imported game batch');
 if(!games.length)return {added:[] as string[],existing:[] as string[]};
 const db=await openDb();
 try{return await new Promise<{added:string[];existing:string[]}>((resolve,reject)=>{
  const tx=db.transaction('games','readwrite'),store=tx.objectStore('games'),added:string[]=[],existing:string[]=[];
  for(const game of games){
   const q=store.getKey(game.id);
   q.onsuccess=()=>{if(q.result===undefined){store.add(game);added.push(game.id);}else existing.push(game.id);};
  }
  tx.oncomplete=()=>resolve({added,existing});
  tx.onabort=()=>reject(tx.error??Error('Import reconciliation aborted'));
  tx.onerror=()=>reject(tx.error??Error('Import reconciliation failed'));
 });}finally{db.close();}
});
