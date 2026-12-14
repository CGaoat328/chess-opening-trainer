import type {Game} from '$lib/personal-history/history';
import type {Quality,SavedReport} from './model';
export type QueueOrder='newest'|'oldest';
export type QueueLimit=5|10|25|50|'all';
// Reports supplied here must already have been verified against the current PGN.
export function planQueue(games:readonly Game[],verified:readonly SavedReport[],quality:Quality,order:QueueOrder,limit:QueueLimit){
 const done=new Set(verified.filter(r=>r.quality===quality).map(r=>r.gameId));
 const pending=[...new Map(games.map(g=>[g.id,g])).values()].filter(g=>!done.has(g.id));
 const date=(g:Game)=>{const d=Date.parse(g.date.replaceAll('.','-'));return Number.isFinite(d)?d:0;};
 pending.sort((a,b)=>(order==='newest'?-1:1)*(date(a)-date(b)||a.importedAt-b.importedAt)||a.id.localeCompare(b.id));
 return {pending:pending.length,already: new Set(games.filter(g=>done.has(g.id)).map(g=>g.id)).size,items:limit==='all'?pending:pending.slice(0,limit)};
}
