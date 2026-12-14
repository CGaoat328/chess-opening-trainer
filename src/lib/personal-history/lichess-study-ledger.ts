// SPDX-License-Identifier: GPL-3.0-or-later
import {coordinated} from '$lib/backup/journal';
import {createPrivateStudy,type StudyPack,type StudyReceipt} from './lichess-study';
export const transferKey='oct:lichess-study-transfers:v1';
const lockName='oct-lichess-study-transfer-v1';
const maxEntries=1000;
const validRemoteId=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9]{8}$/.test(v);
export type TransferEntry={id:string;account:string;name:string;createdAt:number;gameIds:string[];studyId?:string;chapterIds:string[];state:'reserved'|StudyReceipt['state']};
type Store=Pick<Storage,'getItem'|'setItem'>;
function validEntry(v:unknown):v is TransferEntry{
 if(!v||typeof v!=='object')return false;
 const e=v as TransferEntry;
 return typeof e.id==='string'&&/^[a-f0-9-]{36}$/.test(e.id)&&typeof e.account==='string'&&/^[a-z0-9_-]{1,50}$/.test(e.account)&&typeof e.name==='string'&&e.name.length>=2&&e.name.length<=100&&Number.isFinite(e.createdAt)&&Array.isArray(e.gameIds)&&e.gameIds.length>0&&e.gameIds.length<=50&&e.gameIds.every(x=>typeof x==='string'&&x.length>0&&x.length<=512)&&new Set(e.gameIds).size===e.gameIds.length&&Array.isArray(e.chapterIds)&&e.chapterIds.length<=64&&e.chapterIds.every(validRemoteId)&&new Set(e.chapterIds).size===e.chapterIds.length&&['reserved','created','complete','partial','uncertain'].includes(e.state)&&(e.state==='reserved'?e.studyId===undefined&&!e.chapterIds.length:validRemoteId(e.studyId))&&(e.state!=='complete'||e.chapterIds.length===e.gameIds.length);
}
export function validateTransfers(rows:unknown):TransferEntry[]{
 if(!Array.isArray(rows)||rows.length>maxEntries||!rows.every(validEntry)||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Transfer ledger could not be validated. Direct uploads are disabled; keep it for recovery.');
 // Copy only receipt fields, never arbitrary imported credentials or payloads.
 return rows.map(r=>({id:r.id,account:r.account,name:r.name,createdAt:r.createdAt,gameIds:[...r.gameIds],...(r.studyId?{studyId:r.studyId}:{}),chapterIds:[...r.chapterIds],state:r.state}));
}
export function readTransfers(store:Store):TransferEntry[]{
 const raw=store.getItem(transferKey);
 if(raw===null)return [];
 if(raw.length>30_000_000)throw Error('Transfer ledger is too large. Export its history before further transfers.');
 return validateTransfers(JSON.parse(raw));
}
function put(store:Store,rows:TransferEntry[]){
 if(rows.length>maxEntries||!rows.every(validEntry))throw Error('Transfer ledger is full or invalid. Direct upload stopped.');
 store.setItem(transferKey,JSON.stringify(rows));
}
export function overlappingTransfers(rows:TransferEntry[],account:string,ids:readonly string[]){
 const wanted=new Set(ids);
 return rows.filter(r=>r.account===account.trim().toLowerCase()&&r.gameIds.some(id=>wanted.has(id)));
}
/** Call under an exclusive origin lock. Reserve before the first remote write,
 * after verifying identity. Never clear a reservation after an unknown outcome. */
export async function trackPrivateStudy(store:Store,pack:StudyPack,name:string,account:string,token:string,onReceipt:(r:StudyReceipt)=>void,fetcher:typeof fetch=fetch,signal?:AbortSignal){
 account=account.trim().toLowerCase();name=name.trim();
 const rows=readTransfers(store);
 if(overlappingTransfers(rows,account,pack.ids).length)throw Error('Some selected games already have a transfer or unresolved attempt for this Lichess account. Inspect transfer history and prepare different games.');
 if(rows.length>=maxEntries)throw Error('Transfer ledger is full. Download its history; use manual PGN export.');
 const entry:TransferEntry={id:crypto.randomUUID(),account,name,createdAt:Date.now(),gameIds:[...pack.ids],chapterIds:[],state:'reserved'};
 return createPrivateStudy(pack,name,account,token,receipt=>{
  // Publish link even if a subsequent local write fails. Reservation persists.
  onReceipt(receipt);
  const next={...entry,studyId:receipt.studyId,chapterIds:receipt.chapterIds,state:receipt.state};
  const current=readTransfers(store);
  if(!current.some(r=>r.id===entry.id))throw Error('Transfer reservation missing. Inspect the remote study.');
  put(store,current.map(r=>r.id===entry.id?next:r));
 },fetcher,signal,()=>{
  const current=readTransfers(store);
  if(overlappingTransfers(current,account,pack.ids).length)throw Error('Selected games already have a transfer attempt.');
  put(store,[...current,entry]);
 });
}
export async function uploadTrackedStudy(pack:StudyPack,name:string,account:string,token:string,onReceipt:(r:StudyReceipt)=>void,signal?:AbortSignal){
 // Without an origin-wide lock, duplicate-safe writes cannot be guaranteed.
 if(!navigator.locks||!globalThis.crypto?.randomUUID)throw Error('Direct transfer needs a secure browser with Web Locks. Download the PGN instead.');
 return navigator.locks.request(lockName,{ifAvailable:true},async lock=>{
  if(!lock)throw Error('Another tab is transferring a study. Inspect transfer history first.');
  return coordinated(async()=>trackPrivateStudy(localStorage,pack,name,account,token,onReceipt,fetch,signal))();
 });
}
