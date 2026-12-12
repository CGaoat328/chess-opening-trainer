import {canonicalUrl,makeGame,type Game} from '$lib/personal-history/history';
import type {Snapshot,Value,Mutation} from './protocol';
const fields=['id','source','pgn','white','black','result','date','opening','eco','url'] as const;
const maxBytes=2097152;
// Imported records only: mutable local games and checkers need a separate policy.
export async function encodeImportedGame(g:Game):Promise<string>{
 if(!g||typeof g!=='object'||g.variant==='checkers'||!['chess.com','lichess','pgn'].includes(g.source)||fields.some(k=>typeof g[k]!=='string')||!g.id||g.id.length>512||!g.pgn.trim()||!['1-0','0-1','1/2-1/2','*'].includes(g.result)||!Number.isSafeInteger(g.importedAt)||g.importedAt<0)throw Error('Invalid imported chess record');
 if(g.variant!==undefined&&g.variant!=='chess')throw Error('Unsupported game variant');
 if(g.url&&canonicalUrl(g.url)!==g.url)throw Error('Invalid canonical game URL');
 const normalized=await makeGame(g.pgn,g.source,g.url);
 if(normalized.id!==g.id||normalized.source!==g.source||normalized.url!==g.url)throw Error('Imported game identity mismatch');
 const payload=JSON.stringify({id:g.id,source:g.source,pgn:g.pgn,white:g.white,black:g.black,result:g.result,date:g.date,opening:g.opening,eco:g.eco,url:g.url,importedAt:g.importedAt});
 if(new TextEncoder().encode(payload).length>maxBytes)throw Error('Game exceeds cloud record limit');
 return payload;
}
export async function decodeImportedGame(id:string,value:Value):Promise<Game|null>{
 if(value.deleted)return null;
 if(typeof value.payload!=='string'||new TextEncoder().encode(value.payload).length>maxBytes)throw Error('Invalid game payload');
 const g=JSON.parse(value.payload) as Game;
 if(g?.id!==id)throw Error('Cloud game ID mismatch');
 return JSON.parse(await encodeImportedGame(g)) as Game;
}
export type ImportPlan={kind:'new';mutation:Mutation}|{kind:'unchanged'|'conflict'|'deleted';id:string};
// Imported games are immutable in this first adapter. A differing PGN or metadata
// is not silently rebased onto a previously observed cloud revision.
export async function planImportedGame(game:Game,remote:Snapshot|undefined,operationId:string):Promise<ImportPlan>{
 const payload=await encodeImportedGame(game);
 if(!remote)return {kind:'new',mutation:{kind:'game',id:game.id,operationId,baseRevision:0,value:{deleted:false,payload}}};
 if(remote.kind!=='game'||remote.id!==game.id||!Number.isSafeInteger(remote.revision)||remote.revision<1)throw Error('Invalid game snapshot');
 const saved=await decodeImportedGame(remote.id,remote.value);
 if(!saved)return {kind:'deleted',id:game.id};
 // Independent import times alone do not create a conflict.
 return {kind:fields.every(k=>game[k]===saved[k])?'unchanged':'conflict',id:game.id};
}
export async function planDownload(row:Snapshot,local:Game|undefined){
 if(row.kind!=='game'||!Number.isSafeInteger(row.revision)||row.revision<1)throw Error('Invalid game snapshot');
 const game=await decodeImportedGame(row.id,row.value);
 if(!game)return {kind:'deleted' as const};
 if(!local)return {kind:'copy' as const,game};
 const plan=await planImportedGame(local,row,'');
 return {kind:plan.kind==='unchanged'?'unchanged' as const:'conflict' as const};
}
