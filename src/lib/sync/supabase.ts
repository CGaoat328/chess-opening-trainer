import type {Mutation,Snapshot} from './protocol';
import type {ApplyResult} from './outbox';
import type {PilotTransport} from './repertoire-pilot';
export type CloudConfig={url:string;publishableKey:string};
export function origin(config:CloudConfig){
 const u=new URL(config.url);
 if(u.protocol!=='https:'||!/^([a-z0-9]+)\.supabase\.co$/.test(u.hostname)||u.port||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Use a hosted Supabase project URL');
 if(!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey))throw Error('Use a publishable key, never a secret or service-role key');
 return u.origin;
}
// The caller supplies a short-lived access token from a real authenticated
// session. No passwords, refresh tokens or bearer credentials are persisted here.
export async function connectTransport(config:CloudConfig,accessToken:string,expectedUserId:string,request:typeof fetch=fetch):Promise<PilotTransport & {inspect(id:string):Promise<Snapshot|null>}>{
 const url=origin(config);
 if(!accessToken||!expectedUserId)throw Error('Authentication required');
 const headers={apikey:config.publishableKey,Authorization:'Bearer '+accessToken,'Content-Type':'application/json'};
 const user=await request(url+'/auth/v1/user',{headers,cache:'no-store',redirect:'error'});
 if(!user.ok)throw Error('Cloud authentication failed ('+user.status+')');
 const identity:unknown=await user.json();
 if(!identity||typeof identity!=='object'||!('id' in identity)||identity.id!==expectedUserId)throw Error('Authenticated account does not match outbox owner');
 const scope=url+'|'+expectedUserId;
 function decodeRow(r:Record<string,unknown>):Snapshot{
  if(!r||r.owner_id!==expectedUserId||r.kind!=='repertoire'||typeof r.record_id!=='string'||!r.record_id||r.record_id.length>100||(r.deleted===true&&r.payload!==null)||!Number.isSafeInteger(r.revision)||Number(r.revision)<1||(r.deleted!==true&&(r.deleted!==false||typeof r.payload!=='string')))throw Error('Invalid or wrong-owner cloud record');
  return {kind:'repertoire',id:r.record_id,revision:Number(r.revision),value:r.deleted===true?{deleted:true}:{deleted:false,payload:r.payload as string}};
 }
 return {scope,async inspect(id){
  if(typeof id!=='string'||!id||id.length>100)throw Error('Invalid record ID');
  const params=new URLSearchParams({select:'owner_id,kind,record_id,revision,deleted,payload',owner_id:'eq.'+expectedUserId,kind:'eq.repertoire',record_id:'eq.'+JSON.stringify(id),limit:'2'});
  const response=await request(url+'/rest/v1/chess_sync_records?'+params,{headers,cache:'no-store',redirect:'error'});
  if(!response.ok)throw Error('Cloud inspection failed ('+response.status+')');
  const rows:unknown=await response.json();
  if(!Array.isArray(rows)||rows.length>1)throw Error('Invalid cloud inspection');
  if(!rows.length)return null;
  const row=decodeRow(rows[0]);if(row.id!==id)throw Error('Wrong inspected record');
  return row;
 },async pull(after,limit){
  if(!Number.isInteger(limit)||limit<1||limit>25)throw Error('Invalid download limit');
  const params=new URLSearchParams({select:'owner_id,kind,record_id,revision,deleted,payload',owner_id:'eq.'+expectedUserId,kind:'eq.repertoire',order:'record_id.asc',limit:String(limit)});
  if(after!==null)params.set('record_id','gt.'+JSON.stringify(after));
  const response=await request(url+'/rest/v1/chess_sync_records?'+params,{headers,cache:'no-store',redirect:'error'});
  if(!response.ok)throw Error('Cloud read failed ('+response.status+')');
  const rows:unknown=await response.json();
  if(!Array.isArray(rows)||rows.length>limit)throw Error('Invalid cloud download');
  if(new Set(rows.map(r=>r?.record_id)).size!==rows.length||rows.some(r=>r?.record_id===after))throw Error('Invalid cloud page');
  return rows.map(decodeRow);
 },async apply(m:Mutation):Promise<ApplyResult>{
  const response=await request(url+'/rest/v1/rpc/chess_sync_apply',{method:'POST',headers,cache:'no-store',redirect:'error',body:JSON.stringify({p_operation_id:m.operationId,p_kind:m.kind,p_record_id:m.id,p_base_revision:m.baseRevision,p_deleted:m.value.deleted,p_payload:m.value.deleted?null:m.value.payload})});
  if(!response.ok){
   const failure=await response.json().catch(()=>null);
   if(failure?.code==='PGR01')throw Error('Pilot storage limit reached. Keep the queued line and contact the operator.');
   if(failure?.code==='22023')throw Error('Invalid or expired operation. Compare the local line with a fresh cloud snapshot before resubmitting.');
   throw Error('Cloud write failed ('+response.status+')');
  }
  const x=await response.json() as {status?:unknown;revision?:unknown;deleted?:unknown;payload?:unknown};
  if(!x||!Number.isSafeInteger(x.revision)||Number(x.revision)<0)throw Error('Invalid cloud revision');
  if(x.status==='conflict'&&x.revision===0)return {status:'conflict',snapshot:null};
  if(Number(x.revision)<1||(x.deleted===true&&x.payload!==null)||(x.deleted!==true&&(x.deleted!==false||typeof x.payload!=='string')))throw Error('Invalid cloud snapshot');
  const snapshot:Snapshot={kind:m.kind,id:m.id,revision:Number(x.revision),value:x.deleted===true?{deleted:true}:{deleted:false,payload:x.payload as string}};
  if(x.status==='applied')return {status:'applied',snapshot};
  if(x.status==='conflict')return {status:'conflict',snapshot};
  throw Error('Unknown cloud response');
 }};
}
