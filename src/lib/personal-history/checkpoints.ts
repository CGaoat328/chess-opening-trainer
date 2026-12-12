export type Platform='chess.com'|'lichess';
export type Checkpoint={archives:string[];lastCompleted:number};
export const EMPTY:Checkpoint={archives:[],lastCompleted:0};
export function checkpointKey(platform:Platform,user:string){return 'chess-import-v1:'+platform+':'+user.trim().toLowerCase();}
export function readCheckpoint(platform:Platform,user:string):Checkpoint{try{const raw=JSON.parse(localStorage.getItem(checkpointKey(platform,user))||'null');if(raw&&Array.isArray(raw.archives)&&raw.archives.every((v:unknown)=>typeof v==='string')&&Number.isFinite(raw.lastCompleted)&&raw.lastCompleted>=0)return raw;}catch{}return {...EMPTY,archives:[]};}
export function writeCheckpoint(platform:Platform,user:string,value:Checkpoint){localStorage.setItem(checkpointKey(platform,user),JSON.stringify(value));}
export function archivePlan(urls:string[],done:string[],full:boolean){const sorted=[...new Set(urls)].sort();const recent=new Set(sorted.slice(-2)),previous=new Set(done);return sorted.filter(u=>full||recent.has(u)||!previous.has(u));}
export function lichessSince(lastCompleted:number,full:boolean){return full||!lastCompleted?null:Math.max(1356998400070,lastCompleted-7*86400000);}
