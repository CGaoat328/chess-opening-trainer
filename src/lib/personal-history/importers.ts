// SPDX-License-Identifier: GPL-3.0-or-later
import {makeGame,sha256,splitPgn,type Game,type Source} from './history';
import {readCheckpoint,writeCheckpoint,archivePlan,earliestLichess,lichessSince} from './checkpoints';
type Sink=(games:Game[],progress:string)=>Promise<void>;
async function request(url:string,signal:AbortSignal,headers?:Record<string,string>):Promise<Response>{
 for(let i=0;i<3;i++){const response=await fetch(url,{signal,headers,credentials:'omit'});if(response.ok)return response;if((response.status===429||response.status>=500)&&i<2){const raw=response.headers.get('Retry-After');const seconds=raw===null?NaN:Number(raw);await new Promise<void>((resolve,reject)=>{const abort=()=>{clearTimeout(timer);reject(new DOMException('Cancelled','AbortError'));};const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve();},Number.isFinite(seconds)?Math.max(1000,seconds*1000):60000);signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();});continue;}throw Error('Import request failed: HTTP '+response.status);}throw Error('Import request exhausted');
}

const batchSize=100;

export async function importPgn(text:string,source:Source,sink:Sink,signal:AbortSignal){
 signal.throwIfAborted();
 const chunks=splitPgn(text);
 // A byte-identical file can skip previously committed batches. No file data is persisted here.
 const key=chunks.length>batchSize?'chess-pgn-v1:'+source+':'+await sha256(text):null;
 let start=0;
 if(key){
  try{
   const saved=Number(localStorage.getItem(key));
   if(Number.isSafeInteger(saved)&&saved>0&&saved<chunks.length&&saved%batchSize===0)start=saved;
  }catch{/* Storage unavailable. Duplicate-safe replay still works. */}
 }
 for(let i=start;i<chunks.length;i+=batchSize){
  signal.throwIfAborted();
  const batch=await Promise.all(chunks.slice(i,i+batchSize).map(pgn=>makeGame(pgn,source)));
  signal.throwIfAborted();
  const end=i+batch.length;
  await sink(batch,(start?'Resuming · ':'')+end+' / '+chunks.length+' PGN records');
  if(key){
   try{
    if(end===chunks.length)localStorage.removeItem(key);
    else localStorage.setItem(key,String(end));
   }catch{/* A retry may repeat records, but cannot overwrite them. */}
  }
 }
}

export async function importChessCom(username:string,sink:Sink,signal:AbortSignal,full=true){
 const checkpoint=readCheckpoint('chess.com',username);
 const base='https://api.chess.com/pub/player/'+encodeURIComponent(username.toLowerCase())+'/games/archives';
 const data=await(await request(base,signal)).json() as {archives:string[]};
 const plan=archivePlan(data.archives,checkpoint.archives,full);
 // A new full scan invalidates old completion flags, including for a month now missing PGNs.
 checkpoint.archives=checkpoint.archives.filter(url=>!plan.includes(url));
 writeCheckpoint('chess.com',username,checkpoint);
 let missing=0;
 for(const [i,url] of plan.entries()){
  signal.throwIfAborted();
  const priorMissing=missing;
  if(!/^https:\/\/api\.chess\.com\/pub\/player\/[^/]+\/games\/\d{4}\/\d{2}$/.test(url))throw Error('Unexpected archive URL');
  const month=await(await request(url,signal)).json() as {games:{pgn?:string;url?:string}[]};
  if(!Array.isArray(month.games))throw Error('Invalid Chess.com archive');
  for(let j=0;j<month.games.length;j+=batchSize){
   signal.throwIfAborted();
   const games:Game[]=[];
   for(const g of month.games.slice(j,j+batchSize)){
    if(g.pgn?.trim())games.push(await makeGame(g.pgn,'chess.com',g.url));
    else missing++;
   }
   signal.throwIfAborted();
   if(games.length)await sink(games,'Archive '+(i+1)+' / '+plan.length);
  }
  if(missing===priorMissing){
   checkpoint.archives.push(url);
   writeCheckpoint('chess.com',username,checkpoint);
  }
 }
 signal.throwIfAborted();
 if(missing)throw Error(missing+' records missing PGN; saved games retained.');
 checkpoint.lastCompleted=Date.now();
 writeCheckpoint('chess.com',username,checkpoint);
}

async function streamLichess(username:string,sink:Sink,signal:AbortSignal,extra:string,commit?:(since:number)=>void){
 const url='https://lichess.org/api/games/user/'+encodeURIComponent(username)+'?pgnInJson=true&opening=true&clocks=true&evals=true&ongoing=false&finished=true&sort=dateAsc'+extra;
 const response=await request(url,signal,{Accept:'application/x-ndjson'});
 if(!response.body)throw Error('Streaming unsupported');
 const reader=response.body.pipeThrough(new TextDecoderStream()).getReader();
 let buffer='',batch:Game[]=[],count=0,missing=0,last=0,ordered=true;
 async function flush(){
  if(!batch.length)return;
  signal.throwIfAborted();
  await sink(batch,count+' games received');
  batch=[];
  // Include a boundary overlap for games created in the same millisecond.
  if(ordered&&!missing&&last>earliestLichess)commit?.(last-1);
 }
 async function line(raw:string){
  signal.throwIfAborted();
  if(!raw.trim())return;
  const g=JSON.parse(raw) as {id?:string;pgn?:string;createdAt?:number};
  if(!g.pgn?.trim()){missing++;return;}
  const timestamp=g.createdAt;
  if(typeof timestamp!=='number'||!Number.isSafeInteger(timestamp)||timestamp<last||timestamp>Date.now())ordered=false;
  else last=timestamp;
  batch.push(await makeGame(g.pgn,'lichess',g.id?'https://lichess.org/'+g.id:''));
  count++;
  if(batch.length>=batchSize)await flush();
 }
 try{
  while(true){
   signal.throwIfAborted();
   const {done,value}=await reader.read();
   if(done)break;
   buffer+=value;
   const lines=buffer.split('\n');
   buffer=lines.pop()||'';
   for(const raw of lines)await line(raw);
  }
  await line(buffer);
  await flush();
  if(missing)throw Error(missing+' records missing PGN; saved games retained.');
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}

export async function importLichess(username:string,sink:Sink,signal:AbortSignal,full=true){
 signal.throwIfAborted();
 const checkpoint=readCheckpoint('lichess',username),started=Date.now();
 if(full){
  delete checkpoint.resumeSince;
  checkpoint.lastCompleted=0;
  writeCheckpoint('lichess',username,checkpoint);
 }
 const since=checkpoint.resumeSince??lichessSince(checkpoint.lastCompleted,full);
 await streamLichess(username,sink,signal,since===null?'':'&since='+since,cursor=>{
  checkpoint.resumeSince=cursor;
  writeCheckpoint('lichess',username,checkpoint);
 });
 signal.throwIfAborted();
 if(since!==null)await streamLichess(username,sink,signal,'&perfType=correspondence');
 signal.throwIfAborted();
 writeCheckpoint('lichess',username,{archives:[],lastCompleted:started});
}
