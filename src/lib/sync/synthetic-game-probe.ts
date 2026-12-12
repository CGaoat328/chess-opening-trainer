import {makeGame} from '$lib/personal-history/history';
import {encodeImportedGame} from './imported-games';
import {connectTransport,origin,type CloudConfig} from './supabase';
import {sameValue,type Mutation} from './protocol';
import type {Session} from './auth';
// Only fabricated records. No local library access, no broad cloud reads.
export async function syntheticGameProbe(config:CloudConfig,session:Session,request:typeof fetch=fetch,uuid:()=>string=()=>crypto.randomUUID()){
 const marker=uuid(),game=await makeGame('[Event "Synthetic sync test '+marker+'"]\n[White "Fixture White"]\n[Black "Fixture Black"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 *','pgn');
 const payload=await encodeImportedGame(game),transport=await connectTransport(config,session.accessToken,session.userId,request,'game');
 const headers={apikey:config.publishableKey,Authorization:'Bearer '+session.accessToken};
 const params=new URLSearchParams({select:'owner_id,kind,record_id,revision,deleted,payload',kind:'eq.game',record_id:'eq.'+game.id,limit:'2'});
 async function read(revision:number,deleted:boolean){
  const response=await request(origin(config)+'/rest/v1/chess_sync_records?'+params,{headers,cache:'no-store',redirect:'error'});
  if(!response.ok)throw Error('Synthetic read failed ('+response.status+')');
  const rows=await response.json();
  if(!Array.isArray(rows)||rows.length!==1)throw Error('Unexpected synthetic row count');
  const row=rows[0];if(row.owner_id!==session.userId||row.kind!=='game'||row.record_id!==game.id||row.revision!==revision||row.deleted!==deleted||row.payload!==(deleted?null:payload))throw Error('Synthetic read did not match expected record');
 }
 const create:Mutation={kind:'game',id:game.id,operationId:uuid(),baseRevision:0,value:{deleted:false,payload}};
 const remove:Mutation={kind:'game',id:game.id,operationId:uuid(),baseRevision:1,value:{deleted:true}};
 const matches=(reply:Awaited<ReturnType<typeof transport.apply>>,m:Mutation,revision:number)=>reply.status==='applied'&&reply.snapshot.revision===revision&&sameValue(reply.snapshot.value,m.value);
 let created=false;
 try{
  const a=await transport.apply(create);if(!matches(a,create,1))throw Error('Synthetic creation failed');
  created=true;
  if(!matches(await transport.apply(create),create,1))throw Error('Duplicate operation was not idempotent');
  await read(1,false);
  const stale=await transport.apply({...create,operationId:uuid()});
  if(stale.status!=='conflict'||stale.snapshot?.revision!==1||!sameValue(stale.snapshot.value,create.value))throw Error('Stale write was not rejected');
  if(!matches(await transport.apply(remove),remove,2))throw Error('Synthetic deletion failed');
  await read(2,true);
  const resurrect=await transport.apply({...create,operationId:uuid()});
  if(resurrect.status!=='conflict'||resurrect.snapshot?.revision!==2||!resurrect.snapshot.value.deleted)throw Error('Stale resurrection was not rejected');
  return {id:game.id,revision:2};
 }catch(e){
  // Only attempt deletion of this exact fixture, never an unrelated record.
  if(created)try{await transport.apply(remove);}catch{/* Report fixture ID for cleanup. */}
  throw Error('Synthetic test '+game.id+' incomplete: '+String(e));
 }
}
