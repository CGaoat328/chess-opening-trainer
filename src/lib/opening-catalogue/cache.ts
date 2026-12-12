import type {Catalogue} from './catalogue';
// Bump the schema on any change to catalogue structures or position-key semantics.
// Change the dataset revision when replacing the five vendored TSV volumes.
export const CACHE_KEY='schema-1:48a8c0e733facfdc9a3723fe882e51ec28014074';
export function validCatalogue(value:unknown):value is Catalogue{
 if(!value||typeof value!=='object')return false;
 const c=value as Partial<Catalogue>;
 return Array.isArray(c.entries)&&c.entries.length===3865&&c.positions instanceof Map&&c.positions.size>0&&c.continuations instanceof Map&&c.continuations.size>0;
}
function open():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{const req=indexedDB.open('personal-chess-opening-index',1);req.onupgradeneeded=()=>req.result.createObjectStore('index');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Index cache blocked'));});
}
export async function readIndex():Promise<Catalogue|null>{
 let db:IDBDatabase|undefined;
 try{db=await open();const value=await new Promise<unknown>((resolve,reject)=>{const req=db!.transaction('index','readonly').objectStore('index').get(CACHE_KEY);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});return validCatalogue(value)?value:null;}
 catch{return null;}finally{db?.close();}
}
export async function writeIndex(catalogue:Catalogue):Promise<void>{
 if(!validCatalogue(catalogue))return;
 let db:IDBDatabase|undefined;
 try{db=await open();await new Promise<void>((resolve,reject)=>{const tx=db!.transaction('index','readwrite'),store=tx.objectStore('index');store.clear();store.put(catalogue,CACHE_KEY);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
 catch{/* Cache is optional; gameplay does not depend on a successful write. */}finally{db?.close();}
}
