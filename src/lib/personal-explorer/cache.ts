import type {Game} from '$lib/personal-history/history';
import {signature} from '$lib/bulk-analysis/model';
import {parseOpening,type OpeningMove} from './index';
const VERSION=1;
export type Entry={id:string;version:number;hash:string;moves:OpeningMove[]|null};
export function matches(e:Entry|undefined,hash:string){return !!e&&e.version===VERSION&&e.hash===hash;}
function open():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const q=indexedDB.open('personal-opening-history-cache',1);q.onupgradeneeded=()=>q.result.createObjectStore('games',{keyPath:'id'});q.onsuccess=()=>{q.result.onversionchange=()=>q.result.close();resolve(q.result);};q.onerror=()=>reject(q.error);q.onblocked=()=>reject(Error('Opening cache blocked'));});}
export async function openHistoryCache(){try{return await open();}catch{return null;}}
async function lookup(db:IDBDatabase,ids:string[]):Promise<Map<string,Entry>>{return new Promise((resolve,reject)=>{const tx=db.transaction('games','readonly'),store=tx.objectStore('games'),result=new Map<string,Entry>();for(const id of ids){const q=store.get(id);q.onsuccess=()=>{if(q.result)result.set(id,q.result as Entry);};}tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);});}
async function save(db:IDBDatabase,entries:Entry[]){if(!entries.length)return;await new Promise<void>((resolve,reject)=>{const tx=db.transaction('games','readwrite'),store=tx.objectStore('games');for(const e of entries)store.put(e);tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);});}
export async function openingBatch(db:IDBDatabase|null,games:Game[]){
 let existing=new Map<string,Entry>();try{if(db)existing=await lookup(db,games.map(g=>g.id));}catch{}
 const changed:Entry[]=[],moves=new Map<string,OpeningMove[]|null>();let reused=0,parsed=0;
 for(const game of games){let hash='';try{hash=await signature(game);}catch{}const prior=existing.get(game.id);if(hash&&matches(prior,hash)&&prior){moves.set(game.id,prior.moves);reused++;}else{const next=parseOpening(game);moves.set(game.id,next);parsed++;if(hash)changed.push({id:game.id,version:VERSION,hash,moves:next});}}
 try{if(db)await save(db,changed);}catch{/* Derived cache is optional. */}
 return {moves,reused,parsed};
}
