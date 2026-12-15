import {keyOf,sameValue,type Mutation,type Snapshot} from './protocol';
export type ApplyResult={status:'applied';snapshot:Snapshot}|{status:'conflict';snapshot:Snapshot|null};
export type Transport={scope:string;apply(mutation:Mutation):Promise<ApplyResult>};
export type Pending={scope:string;key:string;mutation:Mutation;queuedAt:number;conflict?:{remote:Snapshot|null}};
export type Acknowledged={scope:string;key:string;snapshot:Snapshot};
export interface Outbox{
 enqueue(scope:string,mutation:Mutation):Promise<void>;
 list(scope:string):Promise<Pending[]>;
 acknowledge(scope:string,mutation:Mutation,snapshot:Snapshot):Promise<void>;
 recordConflict?(scope:string,mutation:Mutation,remote:Snapshot|null):Promise<void>;
}
function validate(scope:string,m:Mutation){
 if(!scope||scope.length>512)throw Error('Invalid sync scope');
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(m.operationId))throw Error('Operation ID must be a UUID');
 if(!Number.isSafeInteger(m.baseRevision)||m.baseRevision<0||m.baseRevision>=Number.MAX_SAFE_INTEGER)throw Error('Invalid base revision');
 if(m.value.deleted!==true&&(m.value.deleted!==false||typeof m.value.payload!=='string'||new TextEncoder().encode(m.value.payload).length>2097152))throw Error('Invalid or oversized sync value');
 return keyOf(m);
}
function open():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{
 const req=indexedDB.open('oct-sync-outbox',2);
 req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('pending')){const s=db.createObjectStore('pending',{keyPath:['scope','key']});s.createIndex('scope','scope');}if(!db.objectStoreNames.contains('acknowledged'))db.createObjectStore('acknowledged',{keyPath:['scope','key']});};
 req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Sync database upgrade blocked'));
 req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>db.close();resolve(db);};
});}
async function tx<T>(mode:IDBTransactionMode,work:(s:IDBObjectStore,set:(v:T)=>void,a:IDBObjectStore)=>void):Promise<T>{
 const db=await open();
 try{return await new Promise<T>((resolve,reject)=>{
  const t=db.transaction(['pending','acknowledged'],mode);let value:T;
  t.oncomplete=()=>resolve(value);t.onabort=()=>reject(t.error||Error('Outbox transaction aborted'));t.onerror=()=>reject(t.error);
  try{work(t.objectStore('pending'),v=>value=v,t.objectStore('acknowledged'));}catch(e){t.abort();reject(e);}
 });}finally{db.close();}
}
export const indexedOutbox:Outbox={
 async enqueue(scope,mutation){
  const key=validate(scope,mutation);
  // add (not put) prevents replacing an unacknowledged mutation for this record.
  await tx<void>('readwrite',(s,set)=>{s.add({scope,key,mutation,queuedAt:Date.now()});set(undefined);});
 },
 async list(scope){return tx<Pending[]>('readonly',(s,set)=>{const q=s.index('scope').getAll(scope);q.onsuccess=()=>set((q.result as Pending[]).sort((a,b)=>a.queuedAt-b.queuedAt||a.key.localeCompare(b.key)));});},
 async acknowledge(scope,m,snapshot){const key=validate(scope,m);if(keyOf(snapshot)!==key||snapshot.revision!==m.baseRevision+1||!sameValue(m.value,snapshot.value))throw Error('Invalid acknowledgement');await tx<void>('readwrite',(s,set,a)=>{const q=s.get([scope,key]);q.onsuccess=()=>{if((q.result as Pending|undefined)?.mutation.operationId===m.operationId){a.put({scope,key,snapshot});s.delete([scope,key]);}set(undefined);};});},
 async recordConflict(scope,m,remote){const key=validate(scope,m);if(remote&&(keyOf(remote)!==key||!Number.isSafeInteger(remote.revision)||remote.revision<1))throw Error('Invalid conflict snapshot');await tx<void>('readwrite',(s,set)=>{const q=s.get([scope,key]);q.onsuccess=()=>{const row=q.result as Pending|undefined;if(row?.mutation.operationId===m.operationId)s.put({...row,conflict:{remote}});set(undefined);};});}
};
export async function acknowledged(scope:string,m:Mutation):Promise<Snapshot|undefined>{
 const key=validate(scope,m);return tx<Snapshot|undefined>('readonly',(_s,set,a)=>{const q=a.get([scope,key]);q.onsuccess=()=>set((q.result as Acknowledged|undefined)?.snapshot);});
}
// Rebase only the exact persisted conflict with a fresh operation ID.
// Remote selection is intentionally not implemented: an adapter must durably
// apply the chosen remote record before clearing the pending local mutation.
export async function rebaseLocal(scope:string,m:Mutation,remote:Snapshot,newOperationId:string){
 const key=validate(scope,m),next={...m,baseRevision:remote.revision,operationId:newOperationId};
 validate(scope,next);
 if(keyOf(remote)!==key||remote.revision<=m.baseRevision||newOperationId===m.operationId)throw Error('Invalid conflict resolution');
 return tx<Mutation|undefined>('readwrite',(s,set)=>{const q=s.get([scope,key]);q.onsuccess=()=>{const row=q.result as Pending|undefined;const saved=row?.conflict?.remote;if(row?.mutation.operationId!==m.operationId||!saved||saved.revision!==remote.revision||!sameValue(saved.value,remote.value)){set(undefined);return;}s.put({scope,key,mutation:next,queuedAt:Date.now()});set(next);};});
}
export type DrainResult={applied:number;conflicts:{pending:Pending;remote:Snapshot|null}[];error:string|null};
export async function drain(outbox:Outbox,transport:Transport,limit=20):Promise<DrainResult>{
 if(!Number.isInteger(limit)||limit<1||limit>100)throw Error('Invalid batch size');
 const result:DrainResult={applied:0,conflicts:[],error:null};
 for(const pending of (await outbox.list(transport.scope)).filter(row=>!row.conflict).slice(0,limit)){
  if(pending.scope!==transport.scope)throw Error('Outbox scope mismatch');
  try{
   const m=pending.mutation;validate(pending.scope,m);
   const reply=await transport.apply(m);
   if(reply.snapshot&&keyOf(reply.snapshot)!==keyOf(m))throw Error('Wrong remote record');
   if(reply.status==='conflict'){await outbox.recordConflict?.(transport.scope,m,reply.snapshot);result.conflicts.push({pending,remote:reply.snapshot});continue;}
   if(reply.snapshot.revision!==m.baseRevision+1)throw Error('Unexpected acknowledgement revision');
   if(!sameValue(m.value,reply.snapshot.value))throw Error('Acknowledgement content mismatch');
   await outbox.acknowledge(transport.scope,m,reply.snapshot);result.applied++;
  }catch(e){result.error=String(e);break;}
 }
 return result;
}

export async function listAcknowledged(scope:string):Promise<Snapshot[]>{
 if(!scope||scope.length>512)throw Error('Invalid sync scope');
 return tx<Snapshot[]>('readonly',(_s,set,a)=>{const q=a.getAll(IDBKeyRange.bound([scope,''],[scope,'\uffff']));q.onsuccess=()=>set((q.result as Acknowledged[]).map(r=>r.snapshot));});
}
// Queue against the last acknowledged revision, atomically with pending check.
export async function stage(scope:string,m:Mutation){
 const key=validate(scope,m);
 return tx<boolean>('readwrite',(s,set,a)=>{const q=a.get([scope,key]);q.onsuccess=()=>{
  const old=(q.result as Acknowledged|undefined)?.snapshot;
  if((old?.revision??0)!==m.baseRevision){s.transaction.abort();return;}
  const pending=s.get([scope,key]);pending.onsuccess=()=>{
   if(pending.result){s.transaction.abort();return;}
   if(old&&sameValue(old.value,m.value)){set(false);return;}
   s.add({scope,key,mutation:m,queuedAt:Date.now()});set(true);
  };
 };});
}
// Pulls populate only the isolated acknowledgement/projection store. Pending
// mutations are never overwritten, and delayed snapshots cannot regress it.
export async function ingest(scope:string,rows:Snapshot[]){
 if(!scope||scope.length>512)throw Error('Invalid sync scope');
 for(const row of rows){keyOf(row);if(!Number.isSafeInteger(row.revision)||row.revision<1||!row.value||(row.value.deleted!==true&&(row.value.deleted!==false||typeof row.value.payload!=='string')))throw Error('Invalid remote snapshot');}
 return tx<number>('readwrite',(s,set,a)=>{let count=0;set(count);for(const snapshot of rows){const key=keyOf(snapshot),q=s.get([scope,key]);q.onsuccess=()=>{
  if(q.result)return;const old=a.get([scope,key]);old.onsuccess=()=>{
   const prior=(old.result as Acknowledged|undefined)?.snapshot;
   if(prior&&prior.revision===snapshot.revision&&!sameValue(prior.value,snapshot.value)){s.transaction.abort();return;}
   if(prior&&prior.revision>=snapshot.revision)return;
   a.put({scope,key,snapshot});set(++count);
  };
 };}});
}
// Remote-wins only changes the scoped projection, not the unscoped repertoire.
// Both selection and queue removal are committed atomically.
export async function chooseRemote(scope:string,m:Mutation,remote:Snapshot){
 const key=validate(scope,m);
 if(keyOf(remote)!==key||!Number.isSafeInteger(remote.revision)||remote.revision<=m.baseRevision)throw Error('Invalid remote resolution');
 return tx<boolean>('readwrite',(s,set,a)=>{const q=s.get([scope,key]);q.onsuccess=()=>{
  const row=q.result as Pending|undefined,prior=row?.conflict?.remote;
  if(row?.mutation.operationId!==m.operationId||!prior||prior.revision!==remote.revision||!sameValue(prior.value,remote.value)){set(false);return;}
  a.put({scope,key,snapshot:remote});s.delete([scope,key]);set(true);
 };});
}


// A fresh read is not an operation receipt. Never acknowledge or reissue an
// uncertain write based solely on an inspection. Record a newer snapshot for
// explicit human conflict resolution, without removing the queued mutation.
export async function inspectPending(scope:string,m:Mutation,remote:Snapshot){
 const key=validate(scope,m);
 if(keyOf(remote)!==key||!Number.isSafeInteger(remote.revision)||remote.revision<=m.baseRevision)throw Error('Inspection requires a newer cloud revision');
 return tx<boolean>('readwrite',(s,set,a)=>{
  const q=s.get([scope,key]);
  q.onsuccess=()=>{
   const row=q.result as Pending|undefined;
   if(row?.mutation.operationId!==m.operationId){set(false);return;}
   const prior=row.conflict?.remote;
   if(prior&&(prior.revision>remote.revision||prior.revision===remote.revision&&!sameValue(prior.value,remote.value))){s.transaction.abort();return;}
   const ack=a.get([scope,key]);
   ack.onsuccess=()=>{
    const known=(ack.result as Acknowledged|undefined)?.snapshot;
    if(known&&(known.revision>remote.revision||known.revision===remote.revision&&!sameValue(known.value,remote.value))){s.transaction.abort();return;}
    s.put({...row,conflict:{remote}});set(true);
   };
  };
 });
}


// Bounded primary-key scan over a single owner/kind namespace. The opaque
// cursor is the stored composite-key suffix, not a remote server cursor.
export async function acknowledgedPage(scope:string,after:string|null,limit=10){
 if(!scope||scope.length>512||!Number.isInteger(limit)||limit<1||limit>25||after!==null&&(!after||after.length>2048||after>='\uffff'))throw Error('Invalid projection page');
 return tx<{rows:Snapshot[];cursor:string|null}>('readonly',(_s,set,a)=>{
  const q=a.getAll(IDBKeyRange.bound([scope,after??''],[scope,'\uffff'],after!==null,false),limit+1);
  q.onsuccess=()=>{
   const rows=q.result as Acknowledged[],page=rows.slice(0,limit);
   set({rows:page.map(r=>r.snapshot),cursor:rows.length>limit?page[page.length-1].key:null});
  };
 });
}
export async function projectionSelection(scope:string,keys:string[]){
 if(!scope||scope.length>512||keys.length>25||new Set(keys).size!==keys.length||keys.some(k=>!k||k.length>2048))throw Error('Invalid projection selection');
 return tx<{key:string;snapshot?:Snapshot;pending:boolean}[]>('readonly',(s,set,a)=>{
  const rows=keys.map(key=>({key,pending:false} as {key:string;snapshot?:Snapshot;pending:boolean}));
  set(rows);
  for(const row of rows){
   const q=a.get([scope,row.key]),p=s.getKey([scope,row.key]);
   q.onsuccess=()=>{row.snapshot=(q.result as Acknowledged|undefined)?.snapshot;};
   p.onsuccess=()=>{row.pending=p.result!==undefined;};
  }
 });
}
