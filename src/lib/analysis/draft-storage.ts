import {validateWorkspace,type Workspace} from './workspace';
export const MAX_DRAFTS=20;
function open():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const q=indexedDB.open('oct-analysis-drafts',1);q.onupgradeneeded=()=>q.result.createObjectStore('drafts',{keyPath:'id'});q.onsuccess=()=>{q.result.onversionchange=()=>q.result.close();resolve(q.result);};q.onerror=()=>reject(q.error);q.onblocked=()=>reject(Error('Draft database blocked'));});}
async function tx<T>(mode:IDBTransactionMode,work:(s:IDBObjectStore,set:(v:T)=>void)=>void):Promise<T>{const db=await open();try{return await new Promise<T>((resolve,reject)=>{const t=db.transaction('drafts',mode);let value:T;t.oncomplete=()=>resolve(value);t.onabort=()=>reject(t.error||Error('Draft transaction aborted'));t.onerror=()=>reject(t.error);try{work(t.objectStore('drafts'),v=>value=v);}catch(e){t.abort();reject(e);}});}finally{db.close();}}
// Home needs only a count. Leave full trees and annotations in IndexedDB.
export function countDrafts(){
 return tx<number>('readonly',(store,set)=>{
  const request=store.count();
  request.onsuccess=()=>set(request.result);
 });
}
export async function listDrafts(){return tx<Workspace[]>('readonly',(s,set)=>{const q=s.getAll();q.onsuccess=()=>set((q.result as Workspace[]).sort((a,b)=>b.updatedAt-a.updatedAt));});}
// Each active editing session owns a fresh UUID. Recovery creates another session,
// never silently replaces the source draft or an explicitly saved workspace.
export async function saveDraft(draft:Workspace){validateWorkspace(draft);return tx<void>('readwrite',(s,set)=>{const q=s.get(draft.id);q.onsuccess=()=>{const old=q.result as Workspace|undefined;if(old&&old.updatedAt>draft.updatedAt){s.transaction.abort();return;}if(old){s.put(draft);set(undefined);return;}const n=s.count();n.onsuccess=()=>{if(n.result>=MAX_DRAFTS){s.transaction.abort();return;}s.add(draft);set(undefined);};};});}
export async function deleteDraft(id:string,expectedUpdatedAt:number){return tx<void>('readwrite',(s,set)=>{const q=s.get(id);q.onsuccess=()=>{if(q.result?.updatedAt!==expectedUpdatedAt){s.transaction.abort();return;}s.delete(id);set(undefined);};});}
