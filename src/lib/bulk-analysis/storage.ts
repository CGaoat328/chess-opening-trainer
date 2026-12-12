import {coordinated} from '$lib/backup/journal';
import type {SavedReport} from './model';
function open():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const q=indexedDB.open('personal-chess-reports',1);q.onupgradeneeded=()=>{q.result.createObjectStore('reports',{keyPath:'id'});};q.onblocked=()=>reject(Error('Reports upgrade blocked. Close other tabs.'));
 q.onsuccess=()=>{q.result.onversionchange=()=>q.result.close();resolve(q.result);};q.onerror=()=>reject(q.error);});}
export async function reports():Promise<SavedReport[]>{const db=await open();try{return await new Promise((resolve,reject)=>{const req=db.transaction('reports','readonly').objectStore('reports').getAll();req.onsuccess=()=>resolve(req.result as SavedReport[]);req.onerror=()=>reject(req.error);});}finally{db.close();}}
export const saveReport=coordinated(saveReportLocked);
async function saveReportLocked(report:SavedReport):Promise<void>{const db=await open();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('reports','readwrite');tx.objectStore('reports').put(report);tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error||Error('Report save aborted'));tx.onerror=()=>reject(tx.error);});}finally{db.close();}}
