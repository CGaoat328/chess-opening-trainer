import type {Game} from '$lib/personal-history/history';
import {signature,validReport,reportId,type SavedReport} from './model';
// Cache only exact PGN strings, not timestamps or game IDs alone. Bounded memory,
// no persisted trust of previous hashes, and failed digests are never retained.
const LIMIT=256;
const cache=new Map<string,{pgn:string;hash:Promise<string>}>();
export function cachedSignature(g:Game):Promise<string>{
 const old=cache.get(g.id);
 if(old?.pgn===g.pgn){cache.delete(g.id);cache.set(g.id,old);return old.hash;}
 const hash=signature(g),entry={pgn:g.pgn,hash};cache.set(g.id,entry);
 if(cache.size>LIMIT)cache.delete(cache.keys().next().value!);
 void hash.catch(()=>{if(cache.get(g.id)===entry)cache.delete(g.id);});
 return hash;
}
export async function verifiedReports(games:Game[],stored:SavedReport[],cancelled=()=>false){
 const byId=new Map(games.filter(g=>g.variant!=='checkers').map(g=>[g.id,g]));
 const groups=new Map<string,SavedReport[]>();
 for(const r of stored){
  if(!byId.has(r.gameId)||![100,300,800].includes(r.quality)||r.id!==reportId(r.gameId,r.quality))continue;
  const list=groups.get(r.gameId)||[];list.push(r);groups.set(r.gameId,list);
 }
 const entries=[...groups],valid:SavedReport[]=[];
 for(let i=0;i<entries.length;i+=16){
  if(cancelled())return valid;
  const batch=await Promise.all(entries.slice(i,i+16).map(async([id,rs])=>{
   const hash=await cachedSignature(byId.get(id)!);
   return rs.filter(r=>{try{return validReport(r,hash,r.quality);}catch{return false;}});
  }));
  for(const rs of batch)for(const r of rs)valid.push(r);
 }
 return valid;
}
export function bestReports(stored:SavedReport[]){
 const best=new Map<string,SavedReport>();
 for(const r of stored){const old=best.get(r.gameId);if(!old||r.quality>old.quality)best.set(r.gameId,r);}
 return best;
}
