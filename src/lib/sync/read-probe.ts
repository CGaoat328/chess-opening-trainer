import {origin,type CloudConfig} from './supabase';
import type {Session} from './auth';
// Deliberately read only one ownership field; no PGNs or record payloads.
export async function checkReadAccess(config:CloudConfig,session:Session,request:typeof fetch=fetch){
 const url=origin(config)+'/rest/v1/chess_sync_records?select=owner_id&limit=1';
 const common={apikey:config.publishableKey};
 const get=(token?:string)=>request(url,{method:'GET',headers:{...common,...(token?{Authorization:'Bearer '+token}:{})},cache:'no-store',redirect:'error'});
 const denied=(r:Response)=>r.status===401||r.status===403;
 const anonymous=await get();
 if(!denied(anonymous))throw Error('Anonymous read was not explicitly denied ('+anonymous.status+')');
 const invalid=await get('invalid-test-token');
 if(!denied(invalid))throw Error('Invalid token was not explicitly denied ('+invalid.status+')');
 const own=await get(session.accessToken);
 if(!own.ok)throw Error('Authenticated read failed ('+own.status+')');
 const rows:unknown=await own.json();
 if(!Array.isArray(rows)||rows.length>1||rows.some(r=>!r||r.owner_id!==session.userId))throw Error('Unexpected or wrong-owner response');
 return {anonymousDenied:true,invalidDenied:true,authenticatedRead:true,visibleSample:rows.length};
}
