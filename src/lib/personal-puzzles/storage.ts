import {coordinated} from '$lib/backup/journal';
import {review,type Progress} from './schedule';
import {validReviewEvent,type ReviewEvent} from './events';
function open():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const req=indexedDB.open('personal-chess-training',2);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('progress'))req.result.createObjectStore('progress',{keyPath:'id'});if(!req.result.objectStoreNames.contains('events'))req.result.createObjectStore('events',{keyPath:'id'});};req.onsuccess=()=>{req.result.onversionchange=()=>req.result.close();resolve(req.result);};req.onblocked=()=>reject(Error('Training database upgrade blocked: close other tabs.'));req.onerror=()=>reject(req.error);});}
export async function readProgress():Promise<Progress[]>{const db=await open();try{return await new Promise((resolve,reject)=>{const req=db.transaction('progress','readonly').objectStore('progress').getAll();req.onsuccess=()=>resolve(req.result as Progress[]);req.onerror=()=>reject(req.error);});}finally{db.close();}}
export const saveProgress=coordinated(saveProgressLocked);
async function saveProgressLocked(p:Progress):Promise<void>{const db=await open();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('progress','readwrite');tx.objectStore('progress').put(p);tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error||Error('Progress save aborted'));tx.onerror=()=>reject(tx.error);});}finally{db.close();}}

export async function readReviewEvents():Promise<ReviewEvent[]>{const db=await open();try{return await new Promise((resolve,reject)=>{const q=db.transaction('events','readonly').objectStore('events').getAll();q.onsuccess=()=>resolve(q.result as ReviewEvent[]);q.onerror=()=>reject(q.error);});}finally{db.close();}}
export const recordReview=coordinated(recordReviewLocked);
async function recordReviewLocked(event:ReviewEvent):Promise<Progress>{
 if(!validReviewEvent(event))throw Error('Invalid review event');
 const db=await open();try{return await new Promise<Progress>((resolve,reject)=>{
  const tx=db.transaction(['progress','events'],'readwrite'),p=tx.objectStore('progress'),events=tx.objectStore('events');let result:Progress;
  const q=p.get(event.puzzleId);q.onsuccess=()=>{result=review(event.puzzleId,q.result as Progress|undefined,event.grade,event,event.at);events.add(event);p.put(result);};
  tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(tx.error||Error('Review save aborted'));tx.onerror=()=>reject(tx.error);
 });}finally{db.close();}
}
// Historical event imports do not replay the scheduler: aggregate progress in
// legacy backups is already counted and cannot safely be reconstructed.
export const mergeReviewEvents=coordinated(mergeReviewEventsLocked);
async function mergeReviewEventsLocked(incoming:ReviewEvent[]):Promise<number>{
 if(!incoming.every(validReviewEvent)||new Set(incoming.map(e=>e.id)).size!==incoming.length)throw Error('Invalid review history');
 if(!incoming.length)return 0;
 const db=await open();try{return await new Promise<number>((resolve,reject)=>{
  const tx=db.transaction('events','readwrite'),s=tx.objectStore('events');let added=0;
  for(const e of incoming){const q=s.getKey(e.id);q.onsuccess=()=>{if(q.result===undefined){s.add(e);added++;}};}
  tx.oncomplete=()=>resolve(added);tx.onabort=()=>reject(tx.error||Error('Review history merge aborted'));tx.onerror=()=>reject(tx.error);
 });}finally{db.close();}
}
