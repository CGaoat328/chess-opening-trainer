import type {Game} from '$lib/personal-history/history';
import {decodeImportedGame,planImportedGame} from './imported-games';
import {stage,listAcknowledged,indexedOutbox,ingest,drain,type Outbox,type Pending} from './outbox';
import type {Snapshot,Mutation} from './protocol';
import type {PilotTransport} from './repertoire-pilot';
export const GAME_BATCH=20;
export type GameStore={
 list(scope:string):Promise<Pending[]>;
 known(scope:string):Promise<Snapshot[]>;
 stage(scope:string,m:Mutation):Promise<boolean>;
 ingest(scope:string,rows:Snapshot[]):Promise<number>;
};
export const gameStore:GameStore={list:scope=>indexedOutbox.list(scope),known:listAcknowledged,stage,ingest};
function validScope(scope:string){if(!scope||scope.length>512)throw Error('Invalid sync scope');}
export async function stageImportedBatch(scope:string,games:Game[],store:GameStore=gameStore,uuid:()=>string=()=>crypto.randomUUID()){
 validScope(scope);
 if(!games.length||games.length>GAME_BATCH||new Set(games.map(g=>g.id)).size!==games.length)throw Error('Select 1–20 distinct imported games');
 const known=new Map((await store.known(scope)).filter(r=>r.kind==='game').map(r=>[r.id,r]));
 const pending=new Set((await store.list(scope)).filter(r=>r.mutation.kind==='game').map(r=>r.mutation.id));
 const result:{id:string;status:'queued'|'pending'|'unchanged'|'conflict'|'deleted'|'error';error?:string}[]=[];
 for(const game of games){
  try{
   if(pending.has(game.id)){result.push({id:game.id,status:'pending'});continue;}
   const plan=await planImportedGame(game,known.get(game.id),uuid());
   if(plan.kind!=='new'){result.push({id:game.id,status:plan.kind});continue;}
   result.push({id:game.id,status:await store.stage(scope,plan.mutation)?'queued':'unchanged'});
  }catch(e){result.push({id:game.id,status:'error',error:String(e)});}
 }
 return result;
}
export async function pullImportedPage(transport:PilotTransport,after:string|null,store:GameStore=gameStore){
 validScope(transport.scope);
 const rows=await transport.pull(after,25);
 if(rows.length>25||new Set(rows.map(r=>r.id)).size!==rows.length||rows.some(r=>r.id===after))throw Error('Invalid game page');
 // Validate entire page before any persistence; keep it in the owner projection.
 for(const row of rows){if(row.kind!=='game'||!row.id||row.id.length>512||!Number.isSafeInteger(row.revision)||row.revision<1)throw Error('Invalid game snapshot');await decodeImportedGame(row.id,row.value);}
 const applied=await store.ingest(transport.scope,rows);
 return {applied,received:rows.length,next:rows.length===25?rows.at(-1)!.id:null};
}
export async function flushImportedBatch(transport:PilotTransport,outbox:Outbox=indexedOutbox){
 validScope(transport.scope);
 return drain(outbox,{scope:transport.scope,apply:async m=>{
  if(m.kind!=='game'||m.baseRevision!==0||m.value.deleted)throw Error('Imported games are insert-only');
  await decodeImportedGame(m.id,m.value);
  const reply=await transport.apply(m);
  if(reply.snapshot){if(reply.snapshot.kind!=='game'||reply.snapshot.id!==m.id)throw Error('Wrong game response');await decodeImportedGame(reply.snapshot.id,reply.snapshot.value);}
  return reply;
 }},GAME_BATCH,'game');
}
