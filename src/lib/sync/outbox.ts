import {keyOf,type Mutation,type Snapshot,type Value} from './protocol';
export type ApplyResult={status:'applied';snapshot:Snapshot}|{status:'conflict';snapshot:Snapshot|null};
export type Transport={scope:string;apply(mutation:Mutation):Promise<ApplyResult>};
export type Pending={scope:string;key:string;mutation:Mutation;queuedAt:number};
export interface Outbox{
 enqueue(scope:string,mutation:Mutation):Promise<void>;
 list(scope:string):Promise<Pending[]>;
 acknowledge(scope:string,mutation:Mutation):Promise<void>;
}
function validate(scope:string,m:Mutation){
 if(!scope||scope.length>512)throw Error('Invalid sync scope');
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(m.operationId))throw Error('Operation ID must be a UUID');
 if(!Number.isSafeInteger(m.baseRevision)||m.baseRevision<0||m.baseRevision>=Number.MAX_SAFE_INTEGER)throw Error('Invalid base revision');
 if(m.value.deleted!==true&&(m.value.deleted!==false||typeof m.value.payload!=='string'||new TextEncoder().encode(m.value.payload).length>2097152))throw Error('Invalid or oversized sync value');
 return keyOf(m);
}
function open():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{
 const req=indexedDB.open('oct-sync-outbox',1);
 req.onupgradeneeded=()=>{const s=req.result.createObjectStore('pending',{keyPath:['scope','key']});s.createIndex('scope','scope');};
 req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Sync database upgrade blocked'));
 req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>db.close();resolve(db);};
});}
async function tx<T>(mode:IDBTransactionMode,work:(s:IDBObjectStore,set:(v:T)=>void)=>void):Promise<T>{
 const db=await open();
 try{return await new Promise<T>((resolve,reject)=>{
  const t=db.transaction('pending',mode);let value:T;
  t.oncomplete=()=>resolve(value);t.onabort=()=>reject(t.error||Error('Outbox transaction aborted'));t.onerror=()=>reject(t.error);
  try{work(t.objectStore('pending'),v=>value=v);}catch(e){t.abort();reject(e);}
 });}finally{db.close();}
}
export const indexedOutbox:Outbox={
 async enqueue(scope,mutation){
  const key=validate(scope,mutation);
  // add (not put) prevents replacing an unacknowledged mutation for this record.
  await tx<void>('readwrite',(s,set)=>{s.add({scope,key,mutation,queuedAt:Date.now()});set(undefined);});
 },
 async list(scope){return tx<Pending[]>('readonly',(s,set)=>{const q=s.index('scope').getAll(scope);q.onsuccess=()=>set((q.result as Pending[]).sort((a,b)=>a.queuedAt-b.queuedAt||a.key.localeCompare(b.key)));});},
 async acknowledge(scope,m){const key=validate(scope,m);await tx<void>('readwrite',(s,set)=>{const q=s.get([scope,key]);q.onsuccess=()=>{if((q.result as Pending|undefined)?.mutation.operationId===m.operationId)s.delete([scope,key]);set(undefined);};});}
};
export type DrainResult={applied:number;conflicts:{pending:Pending;remote:Snapshot|null}[];error:string|null};
export async function drain(outbox:Outbox,transport:Transport,limit=20):Promise<DrainResult>{
 if(!Number.isInteger(limit)||limit<1||limit>100)throw Error('Invalid batch size');
 const result:DrainResult={applied:0,conflicts:[],error:null};
 for(const pending of (await outbox.list(transport.scope)).slice(0,limit)){
  if(pending.scope!==transport.scope)throw Error('Outbox scope mismatch');
  try{
   const m=pending.mutation;validate(pending.scope,m);
   const reply=await transport.apply(m);
   if(reply.snapshot&&keyOf(reply.snapshot)!==keyOf(m))throw Error('Wrong remote record');
   if(reply.status==='conflict'){result.conflicts.push({pending,remote:reply.snapshot});continue;}
   if(reply.snapshot.revision!==m.baseRevision+1)throw Error('Unexpected acknowledgement revision');
   const same=(a:Value,b:Value)=>a.deleted===true?b.deleted===true:b.deleted===false&&a.payload===b.payload;
   if(!same(m.value,reply.snapshot.value))throw Error('Acknowledgement content mismatch');
   await outbox.acknowledge(transport.scope,m);result.applied++;
  }catch(e){result.error=String(e);break;}
 }
 return result;
}
