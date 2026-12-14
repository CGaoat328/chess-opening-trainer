// SPDX-License-Identifier: GPL-3.0-or-later
export type Platform='chess.com'|'lichess';
export type Checkpoint={archives:string[];lastCompleted:number;resumeSince?:number};
export const EMPTY:Checkpoint={archives:[],lastCompleted:0};
export const earliestLichess=1356998400070;

export function checkpointKey(platform:Platform,user:string){
 return 'chess-import-v1:'+platform+':'+user.trim().toLowerCase();
}

export function readCheckpoint(platform:Platform,user:string):Checkpoint{
 try{
  const raw=JSON.parse(localStorage.getItem(checkpointKey(platform,user))||'null');
  if(raw&&Array.isArray(raw.archives)&&raw.archives.every((v:unknown)=>typeof v==='string')
   &&Number.isSafeInteger(raw.lastCompleted)&&raw.lastCompleted>=0&&raw.lastCompleted<=Date.now()){
   const value:Checkpoint={archives:raw.archives,lastCompleted:raw.lastCompleted};
   const cursor=raw.resumeSince;
   if(platform==='lichess'&&Number.isSafeInteger(cursor)&&cursor>=earliestLichess&&cursor<=Date.now()){
    value.resumeSince=cursor;
   }
   return value;
  }
 }catch{/* Missing or unreadable state can be rebuilt from the public history. */}
 return {...EMPTY,archives:[]};
}

export function writeCheckpoint(platform:Platform,user:string,value:Checkpoint){
 localStorage.setItem(checkpointKey(platform,user),JSON.stringify(value));
}

export function archivePlan(urls:string[],done:string[],full:boolean){
 const sorted=[...new Set(urls)].sort();
 const recent=new Set(sorted.slice(-2)),previous=new Set(done);
 return sorted.filter(u=>full||recent.has(u)||!previous.has(u));
}

export function lichessSince(lastCompleted:number,full:boolean){
 return full||!lastCompleted?null:Math.max(earliestLichess,lastCompleted-7*86400000);
}
