// SPDX-License-Identifier: GPL-3.0-or-later
import {parseStudy} from '$lib/analysis/study';
import {canonicalUrl,sha256,type Game} from './history';
export type Evaluation={kind:'cp'|'mate';value:number};
export type AnalysisCoverage={root:string;moves:string[];evaluations:(Evaluation|null)[];count:number};
export type ProviderAnalysis={id:string;fingerprint:string;source:'lichess';retrievedAt:number;pgn:string};
export const maxAnalysisBytes=1_000_000;
function parseEvaluation(comment:string):Evaluation|null{
 const matches=[...comment.matchAll(/\[%eval\s+([^\]]+)\]/g)];
 if(matches.length!==1)return null;
 // White perspective, optionally with depth. Do not infer depth or engine version.
 const value=matches[0][1].trim().split(',')[0].trim();
 if(/^#-?[0-9]{1,3}$/.test(value))return {kind:'mate',value:Number(value.slice(1))};
 if(!/^-?\d{1,3}(?:\.\d{1,3})?$/.test(value))return null;
 return {kind:'cp',value:Math.round(Number(value)*100)};
}
export function analysisCoverage(pgn:string):AnalysisCoverage{
 const {tree,comments}=parseStudy(pgn);
 const moves:string[]=[],evaluations:(Evaluation|null)[]=[parseEvaluation(comments[0]??'')];
 let node=tree.nodes[0];
 while(node.children.length){
  node=tree.nodes[node.children[0]];
  moves.push(node.uci);evaluations.push(parseEvaluation(comments[node.id]??''));
 }
 return {root:tree.nodes[0].fen,moves,evaluations,count:evaluations.filter(e=>e!==null).length};
}
export function evaluationLabel(e:Evaluation|null|undefined){
 if(!e)return '—';
 if(e.kind==='mate')return (e.value<0?'−':'')+'M'+Math.abs(e.value);
 return (e.value>0?'+':'')+(e.value/100).toFixed(2);
}
export function lichessGameId(game:Game){
 if(game.source!=='lichess'||game.variant==='checkers')return null;
 const url=canonicalUrl(game.url);
 return /^https:\/\/lichess\.org\/[A-Za-z0-9]{8}$/.test(url)&&game.id===url?url.slice(-8):null;
}
export async function verifyProviderPgn(game:Game,pgn:string){
 const id=lichessGameId(game);
 if(!id)throw Error('Only original Lichess game records can be refreshed.');
 if(new TextEncoder().encode(pgn).length>maxAnalysisBytes)throw Error('Annotated PGN exceeds 1 MB.');
 const original=parseStudy(game.pgn),remote=parseStudy(pgn);
 const tags=remote.tree.headers??{};
 if(canonicalUrl(tags.Site??'')!==game.id||
  tags.White?.toLowerCase()!==game.white.toLowerCase()||
  tags.Black?.toLowerCase()!==game.black.toLowerCase()||
  tags.Result!==game.result||
  tags.Variant&&!['standard','chess','from position'].includes(tags.Variant.toLowerCase()))
  throw Error('Returned game identity, players, result or variant does not match.');
 if(original.tree.headers?.Variant&&!['standard','chess','from position'].includes(original.tree.headers.Variant.toLowerCase()))throw Error('Unsupported original variant.');
 const before=analysisCoverage(game.pgn),after=analysisCoverage(pgn);
 if(before.root!==after.root||before.moves.length!==after.moves.length||before.moves.some((m,i)=>m!==after.moves[i]))
  throw Error('Returned game moves or starting position do not match the original.');
 return after;
}
export async function fetchProviderAnalysis(game:Game,signal:AbortSignal,fetcher:typeof fetch=fetch):Promise<ProviderAnalysis>{
 const id=lichessGameId(game);
 if(!id)throw Error('Only original Lichess game records can be refreshed.');
 const response=await fetcher('https://lichess.org/game/export/'+id+'?evals=true&clocks=true&opening=true&literate=true',{headers:{Accept:'application/x-chess-pgn'},credentials:'omit',redirect:'error',cache:'no-store',signal});
 if(response.status===429)throw Error('Lichess rate limit. Wait at least one minute before trying again.');
 if(!response.ok)throw Error('Lichess returned HTTP '+response.status+'. Original game unchanged.');
 if(!response.body)throw Error('Empty Lichess response.');
 const reader=response.body.getReader(),decoder=new TextDecoder();
 let pgn='',bytes=0;
 try{while(true){signal.throwIfAborted();const chunk=await reader.read();if(chunk.done)break;bytes+=chunk.value.byteLength;if(bytes>maxAnalysisBytes){await reader.cancel();throw Error('Annotated PGN exceeds 1 MB.');}pgn+=decoder.decode(chunk.value,{stream:true});}pgn+=decoder.decode();}
 finally{reader.releaseLock();}
 const coverage=await verifyProviderPgn(game,pgn);
 if(!coverage.count)throw Error('No computer evaluations available on Lichess for this game. Existing annotations retained.');
 signal.throwIfAborted();
 return {id:game.id,fingerprint:await sha256(game.pgn),source:'lichess',retrievedAt:Date.now(),pgn};
}
export async function validatedProviderCoverage(game:Game,row:ProviderAnalysis){
 if(row.id!==game.id||row.source!=='lichess'||!Number.isFinite(row.retrievedAt)||row.fingerprint!==await sha256(game.pgn))throw Error('Saved provider analysis does not match the original record.');
 return verifyProviderPgn(game,row.pgn);
}
