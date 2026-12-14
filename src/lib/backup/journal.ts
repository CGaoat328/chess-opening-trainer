// SPDX-License-Identifier: GPL-3.0-or-later
// IndexedDB transactions cannot span databases or localStorage. Save a durable
// undo record before publishing any additions, and gate startup on recovery.
import {writable} from 'svelte/store';

// Block same-tab navigation into partially restored data until a reload succeeds.
export const recoveryBlocked=writable(false);
const stores = {
 games:'personal-chess-history', reports:'personal-chess-reports',
 progress:'personal-chess-training', events:'personal-chess-training',
 workspaces:'oct-analysis-workspaces', players:'oct-player-profiles', cards:'oct-position-cards', annotations:'oct-provider-analysis'
} as const;
type Group = keyof typeof stores;
type Row = {id:string};
type Edit = {key:string;before:string|null;after:string};
type Plan = {rows:Partial<Record<Group,Row[]>>; edits:Edit[]};
const journal='oct-restore-v1';
const pending='oct-restore-pending-v1';
export function needsRecovery(){
 try{return localStorage.getItem(pending)!==null;}catch{return false;}
}

async function transaction(name:string,store:string,work:(s:IDBObjectStore)=>void){
 const db=await new Promise<IDBDatabase>((resolve,reject)=>{
  const req=indexedDB.open(name);
  req.onupgradeneeded=()=>{
   if(name===journal)req.result.createObjectStore('undo');
   else req.transaction!.abort();
  };
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
 });
 try{
  await new Promise<void>((resolve,reject)=>{
   const tx=db.transaction(store,'readwrite');
   tx.oncomplete=()=>resolve();
   tx.onabort=()=>reject(tx.error??Error('Storage transaction aborted'));
   try{work(tx.objectStore(store));}catch(error){tx.abort();reject(error);}
  });
 }finally{db.close();}
}

async function clear(){
 await transaction(journal,'undo',s=>s.delete('pending'));
 localStorage.removeItem(pending);
}

async function rollback(){
 if(!needsRecovery())return;
 let plan:Plan|undefined;
 await transaction(journal,'undo',s=>{
  const q=s.get('pending');
  q.onsuccess=()=>{plan=q.result;};
 });
 // The flag can outlive a completed journal deletion.
 if(!plan){localStorage.removeItem(pending);return;}
 for(const {key,before,after} of [...plan.edits].reverse()){
  if(localStorage.getItem(key)!==after)continue;
  if(before===null)localStorage.removeItem(key);
  else localStorage.setItem(key,before);
 }
 for(const group of Object.keys(stores) as Group[]){
  const additions=plan.rows[group]??[];
  if(!additions.length)continue;
  await transaction(stores[group],group,s=>{
   for(const row of additions){
    const q=s.get(row.id);
    q.onsuccess=()=>{
     // Preserve later edits from other tabs. Only reverse exact additions.
     if(JSON.stringify(q.result)===JSON.stringify(row))s.delete(row.id);
    };
   }
  });
 }
 await clear();
}

// The browser releases Web Locks on termination. The fallback only coordinates
// this tab. Never have another tab automatically undo a live fallback restore.
let tail=Promise.resolve();
export function exclusive<T>(fn:()=>Promise<T>):Promise<T>{
 if(navigator.locks)return navigator.locks.request(journal,fn);
 const result=tail.then(fn);
 tail=result.then(()=>{},()=>{});
 return result;
}
export function recoverRestore(){
 return exclusive(async()=>{
  if(needsRecovery()&&!navigator.locks&&!confirm('Close all other trainer tabs before recovering the interrupted restore. Continue?'))
   throw Error('Recovery deferred');
  await rollback();
 });
}

export function coordinated<A extends unknown[],T>(operation:(...args:A)=>Promise<T>){
 return (...args:A)=>exclusive(async()=>{
  if(needsRecovery())throw Error('Restore pending. Reload before changing or exporting the library.');
  return operation(...args);
 });
}

export function watchRestore(notify:(active:boolean)=>void){
 const changed=(e:StorageEvent)=>{
  if(e.key===pending&&e.storageArea===localStorage)notify(needsRecovery());
 };
 window.addEventListener('storage',changed);
 return ()=>window.removeEventListener('storage',changed);
}

export async function publish(plan:Plan){
  if(needsRecovery())throw Error('Reload this app to finish the previous recovery first.');
  localStorage.setItem(pending,'1');
  try{
   await transaction(journal,'undo',s=>s.add(plan,'pending'));
   for(const group of Object.keys(stores) as Group[]){
    const additions=plan.rows[group]??[];
    if(!additions.length)continue;
    await transaction(stores[group],group,s=>{
     for(const row of additions)s.add(row);
    });
   }
   for(const {key,before,after} of plan.edits){
    if(localStorage.getItem(key)!==before)throw Error('Another tab changed this library. Close it and retry.');
    localStorage.setItem(key,after);
   }
   await clear();
  }catch(error){
   try{await rollback();}
   catch{recoveryBlocked.set(true);throw Error('Recovery pending. Free device space without clearing site data, close other tabs and reload.');}
   throw error;
  }
}
