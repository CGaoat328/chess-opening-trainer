import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {importChessCom,importLichess,importPgn} from './importers';
import {checkpointKey,readCheckpoint,writeCheckpoint} from './checkpoints';
import type {Game} from './history';

const user='Player',epoch=Date.UTC(2025,1,1);
const signal=new AbortController().signal;
const games=Array.from({length:205},(_,i)=>({
 id:String(i).padStart(8,'0'),createdAt:epoch+i,
 pgn:'[White "A"]\n[Black "B'+i+'"]\n\n1. e4 e5 *'
}));
const file=games.map(g=>g.pgn).join('\n\n');
const stream=(rows:unknown[])=>new Response(rows.map(row=>JSON.stringify(row)).join('\n'));
const store=new Map<string,string>();
beforeEach(()=>{
 store.clear();
 vi.stubGlobal('localStorage',{getItem:(k:string)=>store.get(k),setItem:(k:string,v:string)=>store.set(k,v),removeItem:(k:string)=>store.delete(k)});
});
afterEach(()=>{vi.unstubAllGlobals();});

it('resumes only the matching file after committed batches and clears progress on completion',async()=>{
 const persisted:Game[]=[];
 const sink=async(batch:Game[])=>{persisted.push(...batch);};
 await expect(importPgn(file,'pgn',async batch=>{
  if(persisted.length)throw Error('Quota');
  await sink(batch);
 },signal)).rejects.toThrow('Quota');
 expect(persisted).toHaveLength(100);
 const other=vi.fn(async (_:Game[])=>{});
 await importPgn(file+'\n','pgn',other,signal);
 expect(other).toHaveBeenCalledTimes(3);
 await importPgn(file,'pgn',sink,signal);
 expect(persisted.map(g=>g.pgn)).toEqual(games.map(g=>g.pgn));
 expect(store.size).toBe(0);
});

it('retries a cancelled month, skips complete old months and revisits the two latest',async()=>{
 const archives=[1,2,3,4].map(n=>'https://api.chess.com/pub/player/player/games/2025/0'+n);
 const requests:string[]=[];
 vi.stubGlobal('fetch',async(url:string)=>{
  requests.push(url);
  return Response.json(url.endsWith('archives')?{archives}:{games});
 });
 const cancel=new AbortController();
 let batches=0;
 await expect(importChessCom(user,async batch=>{
  expect(batch.length).toBeLessThanOrEqual(100);
  if(++batches===4)cancel.abort();
 },cancel.signal)).rejects.toThrow();
 expect(readCheckpoint('chess.com',user).archives).toEqual(archives.slice(0,1));
 requests.length=0;
 await importChessCom(user,async()=>{},signal,false);
 expect(requests.slice(1)).toEqual(archives.slice(1));
 requests.length=0;
 await importChessCom(user,async()=>{},signal,false);
 expect(requests.slice(1)).toEqual(archives.slice(2));
});

it('keeps an old archive retryable after missing records on a full rescan',async()=>{
 const archives=[1,2,3].map(n=>'https://api.chess.com/pub/player/player/games/2025/0'+n);
 writeCheckpoint('chess.com',user,{archives,lastCompleted:epoch});
 vi.stubGlobal('fetch',async(url:string)=>Response.json(url.endsWith('archives')?{archives}:{games:url===archives[0]?[{}]:games}));
 await expect(importChessCom(user,async()=>{},signal,true)).rejects.toThrow('missing PGN');
 expect(readCheckpoint('chess.com',user).archives).toEqual(archives.slice(1));
});

it('replays the timestamp boundary after failure and only completes after correspondence',async()=>{
 const urls:URL[]=[];
 vi.stubGlobal('fetch',async(raw:string)=>{
  const url=new URL(raw);
  urls.push(url);
  if(url.searchParams.has('perfType'))return stream([]);
  return stream(games.filter(g=>g.createdAt>=Number(url.searchParams.get('since'))));
 });
 const saved=new Set<string>();
 async function sink(batch:Game[]){for(const g of batch)saved.add(g.id);}
 await expect(importLichess(user,async batch=>{
  if(saved.size)throw Error('Transaction aborted');
  await sink(batch);
 },signal,false)).rejects.toThrow('Transaction aborted');
 expect(readCheckpoint('lichess',user)).toMatchObject({lastCompleted:0,resumeSince:epoch+98});
 await importLichess(user,sink,signal,false);
 expect(urls[1].searchParams.get('sort')).toBe('dateAsc');
 expect(urls[1].searchParams.get('since')).toBe(String(epoch+98));
 expect(urls[2].searchParams.get('perfType')).toBe('correspondence');
 expect(saved.size).toBe(205);
 const done=readCheckpoint('lichess',user);
 expect(done.resumeSince).toBeUndefined();
 await importLichess(user,sink,signal,false);
 expect(urls[3].searchParams.get('since')).toBe(String(done.lastCompleted-604800000));
});

it('does not move a cursor past missing or unordered records',async()=>{
 for(const rows of [[{},...games],[...games].reverse()]){
  vi.stubGlobal('fetch',async()=>stream(rows));
  const cancel=new AbortController();
  await expect(importLichess(user,async()=>cancel.abort(),cancel.signal,true)).rejects.toThrow();
  expect(readCheckpoint('lichess',user)).toEqual({archives:[],lastCompleted:0});
 }
});

it('retains a retry boundary if the correspondence scan fails',async()=>{
 writeCheckpoint('lichess',user,{lastCompleted:epoch,archives:[]});
 vi.stubGlobal('fetch',async(url:string)=>url.includes('correspondence')?new Response('',{status:400}):stream(games));
 await expect(importLichess(user,async()=>{},signal,false)).rejects.toThrow('400');
 expect(readCheckpoint('lichess',user)).toMatchObject({lastCompleted:epoch,resumeSince:epoch+203});
 store.set(checkpointKey('lichess',user),JSON.stringify({lastCompleted:0,archives:[],resumeSince:Date.now()+60000}));
 expect(readCheckpoint('lichess',user).resumeSince).toBeUndefined();
});
