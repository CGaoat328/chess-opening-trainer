import type {Mutation,Snapshot} from './protocol';
import type {Transport,ApplyResult} from './outbox';
export type CloudConfig={url:string;publishableKey:string};
export function origin(config:CloudConfig){
 const u=new URL(config.url);
 if(u.protocol!=='https:'||!/^([a-z0-9]+)\.supabase\.co$/.test(u.hostname)||u.port||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Use a hosted Supabase project URL');
 if(!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey))throw Error('Use a publishable key, never a secret or service-role key');
 return u.origin;
}
// The caller supplies a short-lived access token from a real authenticated
// session. No passwords, refresh tokens or bearer credentials are persisted here.
export async function connectTransport(config:CloudConfig,accessToken:string,expectedUserId:string,request:typeof fetch=fetch):Promise<Transport>{
 const url=origin(config);
 if(!accessToken||!expectedUserId)throw Error('Authentication required');
 const headers={apikey:config.publishableKey,Authorization:'Bearer '+accessToken,'Content-Type':'application/json'};
 const user=await request(url+'/auth/v1/user',{headers,cache:'no-store',redirect:'error'});
 if(!user.ok)throw Error('Cloud authentication failed ('+user.status+')');
 const identity:unknown=await user.json();
 if(!identity||typeof identity!=='object'||!('id' in identity)||identity.id!==expectedUserId)throw Error('Authenticated account does not match outbox owner');
 const scope=url+'|'+expectedUserId;
 return {scope,async apply(m:Mutation):Promise<ApplyResult>{
  const response=await request(url+'/rest/v1/rpc/chess_sync_apply',{method:'POST',headers,cache:'no-store',redirect:'error',body:JSON.stringify({p_operation_id:m.operationId,p_kind:m.kind,p_record_id:m.id,p_base_revision:m.baseRevision,p_deleted:m.value.deleted,p_payload:m.value.deleted?null:m.value.payload})});
  if(!response.ok)throw Error('Cloud write failed ('+response.status+')');
  const x=await response.json() as {status?:unknown;revision?:unknown;deleted?:unknown;payload?:unknown};
  if(!x||!Number.isSafeInteger(x.revision)||Number(x.revision)<0)throw Error('Invalid cloud revision');
  if(x.status==='conflict'&&x.revision===0)return {status:'conflict',snapshot:null};
  if(Number(x.revision)<1||(x.deleted!==true&&(x.deleted!==false||typeof x.payload!=='string')))throw Error('Invalid cloud snapshot');
  const snapshot:Snapshot={kind:m.kind,id:m.id,revision:Number(x.revision),value:x.deleted===true?{deleted:true}:{deleted:false,payload:x.payload as string}};
  if(x.status==='applied')return {status:'applied',snapshot};
  if(x.status==='conflict')return {status:'conflict',snapshot};
  throw Error('Unknown cloud response');
 }};
}
