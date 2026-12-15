// SPDX-License-Identifier: GPL-3.0-or-later
// Read-only transport foundation. Never calls a mutation RPC or writes a
// local game. No UI caller until hosted RLS and session acceptance pass.
import {origin,type CloudConfig} from './supabase';
import {keyOf,type Snapshot} from './protocol';
import {checkGameSnapshot} from './game-record';
import {reportId,VERSION,type Quality} from '$lib/bulk-analysis/model';
import {decodeReport} from './report-record';
import type {Game} from '$lib/personal-history/history';
type LibraryKind='game'|'report';
const MAX_BYTES=2097152;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function connectLibraryReader(config:CloudConfig,token:string,owner:string,authorized:()=>boolean,request:typeof fetch){
 const url=origin(config);
 if(!uuid.test(owner)||!token||!authorized())throw Error('Current authenticated session required');
 const headers={apikey:config.publishableKey,Authorization:'Bearer '+token};
 async function get(path:string,maxBytes:number){
  if(!authorized())throw Error('Library session expired');
  const response=await request(url+path,{method:'GET',headers,cache:'no-store',redirect:'error'});
  // Bound decoded bytes before JSON parsing, including chunked responses.
  const reader=response.body?.getReader();
  try{
   if(!authorized())throw Error('Library session expired');
   if(!response.ok)throw Error('Private library read failed ('+response.status+')');
   if(!reader)throw Error('Missing library response');
   const decoder=new TextDecoder('utf-8',{fatal:true});
   let bytes=0,text='';
   for(;;){
    const chunk=await reader.read();
    if(!authorized())throw Error('Library session expired');
    if(chunk.done)break;
    bytes+=chunk.value.byteLength;
    if(bytes>maxBytes)throw Error('Library response exceeds size limit');
    text+=decoder.decode(chunk.value,{stream:true});
   }
   return JSON.parse(text+decoder.decode()) as unknown;
  }finally{
   if(reader){
    void reader.cancel().catch(()=>{});
    reader.releaseLock();
   }
  }
 }
 const identity=await get('/auth/v1/user',256*1024);
 if(!identity||typeof identity!=='object'||!('id' in identity)||identity.id!==owner||('is_anonymous' in identity&&identity.is_anonymous===true))throw Error('Wrong or anonymous cloud account');
 const scope=url+'|'+owner;
 return {scope,async pull(kind:LibraryKind,after:string|null,limit=10){
  if(kind!=='game'&&kind!=='report'||!Number.isInteger(limit)||limit<1||limit>10||after!==null&&(!after||after.length>512))throw Error('Invalid library page');
  const params=new URLSearchParams({select:'owner_id,kind,record_id,revision,deleted,payload',owner_id:'eq.'+owner,kind:'eq.'+kind,order:'record_id.asc',limit:String(limit)});
  if(after!==null)params.set('record_id','gt.'+JSON.stringify(after));
  const data=await get('/rest/v1/chess_sync_records?'+params,limit*(2*MAX_BYTES+8192));
  if(!Array.isArray(data)||data.length>limit)throw Error('Invalid library response');
  const seen=new Set<string>();
  const rows:Snapshot[]=[];
  for(const r of data){
   if(!r||r.owner_id!==owner||r.kind!==kind||typeof r.record_id!=='string'||!r.record_id||r.record_id.length>512||seen.has(r.record_id)||r.record_id===after||!Number.isSafeInteger(r.revision)||r.revision<1||typeof r.deleted!=='boolean'||(r.deleted?r.payload!==null:typeof r.payload!=='string'||new TextEncoder().encode(r.payload).length>MAX_BYTES))throw Error('Invalid or wrong-owner library record');
   seen.add(r.record_id);
   const snapshot:Snapshot={kind,id:r.record_id,revision:r.revision,value:r.deleted?{deleted:true}:{deleted:false,payload:r.payload}};
   keyOf(snapshot);
   if(kind==='game')await checkGameSnapshot(snapshot);
   else reportGameId(snapshot);
   rows.push(snapshot);
  }
  if(!authorized())throw Error('Library session expired');
  return {rows,cursor:rows.length===limit?rows[rows.length-1].id:null};
 }};
}
export function reportGameId(snapshot:Snapshot){
 if(snapshot.kind!=='report')throw Error('Wrong report kind');
 const k=JSON.parse(snapshot.id);
 if(!Array.isArray(k)||k.length!==3||typeof k[0]!=='string'||!k[0]||![100,300,800].includes(k[1])||k[2]!==VERSION||reportId(k[0],k[1] as Quality)!==snapshot.id)throw Error('Unsupported report key');
 return k[0] as string;
}
// Never ingest an unverified report payload. Return missing-original IDs to
// the caller so it can obtain originals first and repeat the same page.
export async function verifyLibraryReportPage(rows:Snapshot[],readGame:(id:string)=>Promise<Game|undefined>){
 if(rows.length>10||new Set(rows.map(keyOf)).size!==rows.length)throw Error('Invalid report page');
 const ready:Snapshot[]=[],missingOriginals=new Set<string>();
 for(const row of rows){
  const id=reportGameId(row);
  if(!Number.isSafeInteger(row.revision)||row.revision<1)throw Error('Invalid report revision');
  if(row.value.deleted){ready.push(row);continue;}
  const game=await readGame(id);
  if(!game){missingOriginals.add(id);continue;}
  await decodeReport(row.id,row.value,game);
  ready.push(row);
 }
 return {ready,missingOriginals:[...missingOriginals]};
}
