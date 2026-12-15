// SPDX-License-Identifier: GPL-3.0-or-later
// Separate owner-scoped game projection. Only a future authenticated adapter
// may supply the transport. Never attach this to the repertoire-only pilot.
import type {Game} from '$lib/personal-history/history';
import {encodeGame,checkGameSnapshot,planGameDownload} from './game-record';
import {stage,drain,ingest,indexedOutbox,listAcknowledged,type Transport} from './outbox';
import {keyOf,type Snapshot} from './protocol';

export type GameTransport=Transport&{pull(after:string|null,limit:number):Promise<Snapshot[]>};
export function gameScope(ownerScope:string){
 if(!ownerScope||ownerScope.length>480)throw Error('Invalid authenticated owner scope');
 return 'games-v1|'+ownerScope;
}
export async function queueImportedGame(ownerScope:string,game:Game,baseRevision:number){
 const payload=await encodeGame(game);
 return stage(gameScope(ownerScope),{kind:'game',id:game.id,baseRevision,operationId:crypto.randomUUID(),value:{deleted:false,payload}});
}
export async function gameProjection(ownerScope:string){
 const scope=gameScope(ownerScope),remote=await listAcknowledged(scope),pending=await indexedOutbox.list(scope);
 for(const row of remote)await checkGameSnapshot(row);
 if(pending.some(row=>row.mutation.kind!=='game'))throw Error('Unexpected pending game record kind');
 return {remote,pending};
}
export async function syncGameProjection(transport:GameTransport,cursor:string|null=null){
 const scope=gameScope(transport.scope);
 const {pending}=await gameProjection(transport.scope);
 for(const row of pending){
  if(row.mutation.value.deleted)throw Error('Game deletion is not enabled');
  await checkGameSnapshot({...row.mutation,revision:row.mutation.baseRevision+1});
 }
 const guarded:Transport={scope,async apply(mutation){
  if(mutation.kind!=='game'||mutation.value.deleted)throw Error('Unexpected game mutation');
  const result=await transport.apply(mutation);
  if(result.snapshot){
   await checkGameSnapshot(result.snapshot);
   if(keyOf(result.snapshot)!==keyOf(mutation))throw Error('Wrong remote game');
  }
  return result;
 }};
 const result=await drain(indexedOutbox,guarded,20);
 if(result.error)return {...result,pulled:0,more:false,cursor};
 let after=cursor,pulled=0;
 // Small bounded batches. A full scan is not a consistent server snapshot.
 for(let page=0;page<4;page++){
  const rows=await transport.pull(after,10);
  if(rows.length>10||new Set(rows.map(r=>r.id)).size!==rows.length||rows.some(r=>r.id===after))throw Error('Invalid game page');
  for(const row of rows)await checkGameSnapshot(row);
  pulled+=await ingest(scope,rows);
  if(rows.length<10)return {...result,pulled,more:false,cursor:null};
  after=rows.at(-1)!.id;
 }
 return {...result,pulled,more:true,cursor:after};
}
// Preview only: never write, overwrite, relabel, or delete a library record.
export async function previewGameDownload(ownerScope:string,read:(id:string)=>Promise<Game|undefined>){
 const {remote}=await gameProjection(ownerScope);
 return Promise.all(remote.map(async row=>planGameDownload(row,await read(row.id))));
}
