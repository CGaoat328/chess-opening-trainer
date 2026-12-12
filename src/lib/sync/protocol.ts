// Provider-independent sync planning. No network, credentials or live database access.
export type Kind='game'|'repertoire'|'report'|'review-event'|'training-session'|'goals'|'account'|'drill-event';
export type Key={kind:Kind;id:string};
export type Value={deleted:true}|{deleted:false;payload:string};
export type Snapshot=Key&{revision:number;value:Value};
export type Mutation=Key&{operationId:string;baseRevision:number;value:Value};
export type Plan={status:'upload';mutation:Mutation}|{status:'unchanged';remote:Snapshot}|{status:'conflict';local:Mutation;remote:Snapshot};
const kinds:Kind[]=['game','repertoire','report','review-event','training-session','goals','account','drill-event'];
function validKey(k:Key){return kinds.includes(k.kind)&&typeof k.id==='string'&&k.id.length>0&&k.id.length<=512;}
function validRevision(n:number){return Number.isSafeInteger(n)&&n>=0;}
function validValue(v:Value){return !!v&&(v.deleted===true||v.deleted===false&&typeof v.payload==='string');}
export function keyOf(k:Key){if(!validKey(k))throw Error('Invalid record key');return JSON.stringify([k.kind,k.id]);}
export function sameValue(a:Value,b:Value){return a.deleted===true?b.deleted===true:b.deleted===false&&a.payload===b.payload;}
export function planMutation(local:Mutation,remote:Snapshot|undefined):Plan{
 if(!validKey(local)||!validRevision(local.baseRevision)||typeof local.operationId!=='string'||!local.operationId||!validValue(local.value))throw Error('Invalid local mutation');
 if(!remote){
  if(local.baseRevision!==0)throw Error('Previously synchronized record missing; server must retain tombstones');
  return {status:'upload',mutation:local};
 }
 if(keyOf(local)!==keyOf(remote)||!validRevision(remote.revision)||remote.revision===0||!validValue(remote.value))throw Error('Invalid remote snapshot');
 if(remote.revision<local.baseRevision)throw Error('Remote revision regressed');
 if(sameValue(local.value,remote.value))return {status:'unchanged',remote};
 if(remote.revision===local.baseRevision)return {status:'upload',mutation:local};
 return {status:'conflict',local,remote};
}
// A user must choose a side after examining both versions. Rebase a local choice
// onto the remote revision, then the server must compare-and-swap that revision.
export function keepLocal(conflict:Extract<Plan,{status:'conflict'}>,newOperationId:string):Mutation{
 if(!newOperationId||newOperationId===conflict.local.operationId)throw Error('Conflict resolution requires a new operation ID');
 return {...conflict.local,baseRevision:conflict.remote.revision,operationId:newOperationId};
}
