import type {Game} from '$lib/personal-history/history';
import {signature,validReport,reportId,type SavedReport} from './model';
import {pgnToMoves} from '$lib/pgn';
import type {PlayedMove} from '$lib/game.svelte';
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
// The original's signature alone does not bind a separately stored report's moves.
// Replay once per game (not once per search budget), then compare every ply.
export function reportMatchesMoves(r:SavedReport,moves:PlayedMove[]):boolean{
 return r.moves.length===moves.length&&moves.every((m,i)=>{
  const stored=r.moves[i],grade=r.report.moves[i];
  return stored?.uci===m.uci&&stored.san===m.san&&stored.fenBefore===m.fenBefore&&stored.fenAfter===m.fenAfter&&grade?.ply===i&&grade.san===m.san;
 });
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
   const game=byId.get(id)!;
   const hash=await cachedSignature(game);
   const candidates=rs.filter(r=>{try{return validReport(r,hash,r.quality);}catch{return false;}});
   if(!candidates.length)return [];
   let moves:PlayedMove[];
   try{moves=pgnToMoves(game.pgn);}catch{return [];}
   return candidates.filter(r=>{try{return reportMatchesMoves(r,moves);}catch{return false;}});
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
