// SPDX-License-Identifier: GPL-3.0-or-later
import type {ProviderAnalysis} from './provider-analysis';
function openDb():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('oct-provider-analysis',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('annotations',{keyPath:'id'});
  req.onblocked=()=>reject(Error('Annotation storage blocked. Close other app tabs.'));
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>db.close();resolve(db);};
 });
}
export async function readProviderAnalysis(id:string):Promise<ProviderAnalysis|undefined>{
 const db=await openDb();
 try{return await new Promise((resolve,reject)=>{
  const req=db.transaction('annotations').objectStore('annotations').get(id);
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });}finally{db.close();}
}
export async function saveProviderAnalysis(row:ProviderAnalysis){
 const db=await openDb();
 try{await new Promise<void>((resolve,reject)=>{
  const tx=db.transaction('annotations','readwrite'),store=tx.objectStore('annotations');
  const req=store.get(row.id);
  req.onsuccess=()=>{
   const old:ProviderAnalysis|undefined=req.result;
   if(!old||old.fingerprint!==row.fingerprint||old.retrievedAt<=row.retrievedAt)store.put(row);
  };
  tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error??Error('Annotation save aborted'));tx.onerror=()=>reject(tx.error);
 });}finally{db.close();}
}
