// SPDX-License-Identifier: GPL-3.0-or-later
import {publicAccounts,type PublicAccount} from './batch-import';
import type {Account} from './accounts';
import {readCheckpoint,type Checkpoint} from './checkpoints';
export const AUTO_HISTORY_KEY='oct:auto-history-v1';
export const AUTO_ATTEMPT_KEY='oct:auto-history-attempt-v1';
export const day=86400000, retryInterval=3600000;
export function autoHistoryEnabled(){try{return localStorage.getItem(AUTO_HISTORY_KEY)==='1';}catch{return false;}}
export function setAutoHistory(enabled:boolean){localStorage.setItem(AUTO_HISTORY_KEY,enabled?'1':'0');}
export function dueHistory(accounts:readonly Account[],now:number,checkpoint:(source:PublicAccount['source'],username:string)=>Checkpoint=readCheckpoint){
 return publicAccounts(accounts).filter(account=>{
  const last=checkpoint(account.source,account.username).lastCompleted;
  // The first, potentially large scan must always be requested manually.
  return Number.isSafeInteger(last)&&last>0&&last<=now-day;
 });
}
export function attemptDue(raw:string|null,now:number){
 if(raw===null)return true;
 const last=Number(raw);
 return Number.isSafeInteger(last)&&last>=0&&last<=now&&now-last>=retryInterval;
}
export async function automaticHistory(
 eligible:()=>boolean,accounts:()=>readonly Account[],run:(plan:PublicAccount[])=>Promise<void>
){
 // Do not schedule duplicate automatic imports in browsers without Web Locks.
 if(!navigator.locks||!eligible()||!autoHistoryEnabled())return;
 await navigator.locks.request('oct-auto-history',{ifAvailable:true},async lock=>{
  if(!lock||!eligible()||!autoHistoryEnabled())return;
  const now=Date.now(),plan=dueHistory(accounts(),now);
  if(!plan.length||!attemptDue(localStorage.getItem(AUTO_ATTEMPT_KEY),now))return;
  // Persist before starting, so cancelled/failed requests do not immediately repeat.
  localStorage.setItem(AUTO_ATTEMPT_KEY,String(now));
  await run(plan);
 });
}
