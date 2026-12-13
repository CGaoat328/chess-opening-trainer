import {coordinated} from '$lib/backup/journal';
import {reportId,type Quality,type SavedReport} from './model';
function open():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const q=indexedDB.open('personal-chess-reports',1);q.onupgradeneeded=()=>{q.result.createObjectStore('reports',{keyPath:'id'});};q.onblocked=()=>reject(Error('Reports upgrade blocked. Close other tabs.'));
 q.onsuccess=()=>{q.result.onversionchange=()=>q.result.close();resolve(q.result);};q.onerror=()=>reject(q.error);});}
export async function reports():Promise<SavedReport[]>{const db=await open();try{return await new Promise((resolve,reject)=>{const req=db.transaction('reports','readonly').objectStore('reports').getAll();req.onsuccess=()=>resolve(req.result as SavedReport[]);req.onerror=()=>reject(req.error);});}finally{db.close();}}
export const saveReport=coordinated(saveReportLocked);
async function saveReportLocked(report:SavedReport):Promise<void>{const db=await open();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('reports','readwrite');tx.objectStore('reports').put(report);tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error||Error('Report save aborted'));tx.onerror=()=>reject(tx.error);});}finally{db.close();}}

/** Fetch only a bounded set of report primary keys; preserve the v1 database. */
export async function readReportsForGames(ids:string[],quality:Quality):Promise<SavedReport[]>{
 const keys=[...new Set(ids)].map(id=>reportId(id,quality));
 if(keys.length>128)throw Error('Report read batch exceeds 128 games.');
 if(!keys.length)return [];
 const db=await open();
 try{return await new Promise<SavedReport[]>((resolve,reject)=>{
  const tx=db.transaction('reports','readonly'),store=tx.objectStore('reports'),rows:SavedReport[]=[];
  tx.oncomplete=()=>resolve(rows);
  tx.onabort=()=>reject(tx.error??Error('Report read interrupted'));
  for(const key of keys){const q=store.get(key);q.onsuccess=()=>{if(q.result)rows.push(q.result as SavedReport);};}
 });}finally{db.close();}
}
