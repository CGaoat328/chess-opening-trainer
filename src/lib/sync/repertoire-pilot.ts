import {validateLine,type Line} from '$lib/repertoire/model';
import {keyOf,sameValue,type Mutation,type Snapshot,type Value} from './protocol';
import {stage,listAcknowledged,ingest,indexedOutbox,drain,rebaseLocal,chooseRemote,inspectPending,type Transport,type Pending} from './outbox';
export type PilotTransport=Transport&{pull(after:string|null,limit:number):Promise<Snapshot[]>};
export function encodeLine(line:Line):string{
 if(!line||typeof line.id!=='string'||!line.id||line.id.length>100||typeof line.name!=='string'||line.name.length>160||typeof line.notes!=='string'||line.notes.length>20000||typeof line.pgn!=='string'||line.pgn.length>100000||!Number.isSafeInteger(line.createdAt)||line.createdAt<0||!Number.isSafeInteger(line.updatedAt)||line.updatedAt<line.createdAt)throw Error('Invalid repertoire record');
 validateLine(line);
 return JSON.stringify({id:line.id,name:line.name,color:line.color,pgn:line.pgn,notes:line.notes,createdAt:line.createdAt,updatedAt:line.updatedAt});
}
export function decodeLine(id:string,value:Value):Line|null{
 if(value.deleted)return null;
 const line=JSON.parse(value.payload) as Line;encodeLine(line);if(line.id!==id)throw Error('Remote repertoire ID mismatch');return line;
}
function check(row:Snapshot){if(row.kind!=='repertoire')throw Error('Unexpected sync record kind');keyOf(row);if(!Number.isSafeInteger(row.revision)||row.revision<1)throw Error('Invalid revision');decodeLine(row.id,row.value);return row;}
export async function queueLine(scope:string,line:Line,baseRevision:number){return stage(scope,{kind:'repertoire',id:line.id,operationId:crypto.randomUUID(),baseRevision,value:{deleted:false,payload:encodeLine(line)}});}
export async function queueDeletion(scope:string,id:string,baseRevision:number){if(baseRevision<1)throw Error('Cannot delete a record that has never synced');return stage(scope,{kind:'repertoire',id,operationId:crypto.randomUUID(),baseRevision,value:{deleted:true}});}
export async function pilotState(scope:string){return {remote:(await listAcknowledged(scope)).filter(r=>r.kind==='repertoire').map(check),pending:(await indexedOutbox.list(scope)).filter(r=>r.mutation.kind==='repertoire')};}
export async function syncPilot(transport:PilotTransport,cursor:string|null=null){
 // Dedicated scope for this pilot; refuse to drain unrelated records.
 if((await indexedOutbox.list(transport.scope)).some(r=>r.mutation.kind!=='repertoire'))throw Error('Unexpected pending data in pilot scope');
 const result=await drain(indexedOutbox,transport);
 if(result.error)return {...result,pulled:0,more:false,cursor};
 let after:string|null=cursor,pulled=0,more=false;
 for(let page=0;page<10;page++){
  const rows=await transport.pull(after,25);
  if(rows.length>25||new Set(rows.map(r=>r.id)).size!==rows.length||rows.some(r=>r.id===after))throw Error('Invalid download page');
  rows.forEach(check);pulled+=await ingest(transport.scope,rows);
  if(rows.length<25)return {...result,pulled,more:false,cursor:null};
  after=rows.at(-1)!.id;
  more=true;
 }
 return {...result,pulled,more,cursor:after};
}
export async function resolvePilot(scope:string,pending:Pending,choice:'local'|'remote'){
 const remote=pending.conflict?.remote;
 if(pending.scope!==scope||pending.mutation.kind!=='repertoire'||!remote)throw Error('Conflict requires inspection');
 check(remote);
 if(choice==='local')return !!await rebaseLocal(scope,pending.mutation,remote,crypto.randomUUID());
 return chooseRemote(scope,pending.mutation,remote);
}
// Deliberate import into the existing unscoped library creates an independent copy.
// It never overwrites existing records or applies remote deletions there.
export function copyToLibrary(row:Snapshot):Line{
 check(row);const line=decodeLine(row.id,row.value);if(!line)throw Error('Deleted record cannot be copied');const now=Date.now();return {...line,id:crypto.randomUUID(),createdAt:now,updatedAt:now};
}


export async function inspectQueuedLine(transport:PilotTransport & {inspect(id:string):Promise<Snapshot|null>},pending:Pending){
 if(pending.scope!==transport.scope||pending.mutation.kind!=='repertoire')throw Error('Pending scope mismatch');
 const remote=await transport.inspect(pending.mutation.id);
 if(!remote)throw Error('Cloud record is missing. Keep the original operation and contact the operator before resubmitting.');
 check(remote);
 if(keyOf(remote)!==keyOf(pending.mutation))throw Error('Wrong inspected record');
 if(remote.revision<=pending.mutation.baseRevision)throw Error('Cloud revision did not advance. Original operation retained; inspect service receipts before reissuing.');
 const recorded=await inspectPending(transport.scope,pending.mutation,remote);
 if(!recorded)return 'Queue changed. Refresh and inspect again.';
 return sameValue(remote.value,pending.mutation.value)?
  'Cloud content matches the queued value at a newer revision. Compare versions and explicitly keep the cloud version if desired; no write receipt was inferred.':
  'Cloud content differs at a newer revision. Compare versions before choosing. Original operation retained.';
}
