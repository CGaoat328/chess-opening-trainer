// SPDX-License-Identifier: GPL-3.0-or-later
import {parseStudy} from '$lib/analysis/study';
import {canLoadSavedAnalysis} from '$lib/local-play/play-policy';
import {tags,splitPgn,type Game} from './history';
export const studyGameLimit=50,studyByteLimit=1_000_000;
const origin='https://lichess.org';
const validId=(s:unknown):s is string=>typeof s==='string'&&/^[A-Za-z0-9]{8}$/.test(s);
export type StudyPack={ids:string[];pgn:string;bytes:number;titles:string[]};
export async function prepareStudy(ids:readonly string[],read:(id:string)=>Promise<Game|undefined>):Promise<StudyPack>{
 const unique=[...new Set(ids)];
 if(!unique.length||unique.length>studyGameLimit)throw Error('Select 1–50 chess games for a study.');
 const parts:string[]=[],titles:string[]=[];
 let bytes=0;
 for(const id of unique){
  const game=await read(id);
  if(!game||game.id!==id||game.variant==='checkers'||!game.pgn.trim())throw Error('A selected record is missing or is not chess. Adjust the selection.');
  if(!canLoadSavedAnalysis(game))throw Error('Finish the unassisted game before preparing its study.');
  const original=game.pgn;
  bytes+=new TextEncoder().encode(original).length+(parts.length?2:0);
  if(bytes>studyByteLimit)throw Error('Study exceeds 1 MB. Select fewer games.');
  const header=tags(original);
  if(splitPgn(original).length!==1||header.Variant&&!['standard','chess','from position'].includes(header.Variant.toLowerCase()))throw Error('Study requires one supported standard chess game per record.');
  try{parseStudy(original);}catch{throw Error('A selected PGN contains unsupported or invalid moves or annotations. Export the original separately.');}
  parts.push(original);titles.push(game.white+' – '+game.black);
 }
 return {ids:unique,pgn:parts.join('\n\n'),bytes,titles};
}
export type StudyReceipt={studyId:string;chapterIds:string[];gameIds:string[];expected:number;state:'created'|'complete'|'partial'|'uncertain'};
type Fetcher=typeof fetch;
async function request(path:string,token:string,fetcher:Fetcher,body?:URLSearchParams,signal?:AbortSignal){
 const response=await fetcher(origin+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,Accept:'application/json'},...(body?{body}:{}),credentials:'omit',redirect:'error',cache:'no-store',signal});
 if(response.status===429)throw Error('Lichess rate limit reached. Wait at least one minute and inspect your studies before retrying.');
 if(!response.ok)throw Error('Lichess returned HTTP '+response.status+'. Check your token and inspect your studies before retrying.');
 return await response.json() as unknown;
}
function object(value:unknown):Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Unexpected Lichess response. Inspect your studies before retrying.');
 return value as Record<string,unknown>;
}
/** Explicit one-shot upload. No retries or credential persistence. Receipt is
 * published immediately after create, including when import outcome is uncertain. */
export async function createPrivateStudy(pack:StudyPack,name:string,account:string,token:string,onReceipt:(receipt:StudyReceipt)=>void,fetcher:Fetcher=fetch,signal?:AbortSignal,beforeCreate?:()=>void){
 name=name.trim();account=account.trim();token=token.trim();
 if(name.length<2||name.length>100||!/^[A-Za-z0-9_-]{1,50}$/.test(account)||!token||token.length>512||/\s/.test(token))throw Error('Enter a study name, expected Lichess username and study:write token.');
 if(!pack.ids.length||pack.ids.length>studyGameLimit||new TextEncoder().encode(pack.pgn).length>studyByteLimit)throw Error('Prepare a bounded study first.');
 const identity=object(await request('/api/account',token,fetcher,undefined,signal));
 if(typeof identity.username!=='string'||identity.username.toLowerCase()!==account.toLowerCase())throw Error('The token belongs to a different account. No study was created.');
 signal?.throwIfAborted();beforeCreate?.();
 const created=object(await request('/api/study',token,fetcher,new URLSearchParams({name,visibility:'private',computer:'owner',explorer:'owner',cloneable:'nobody',shareable:'nobody',chat:'nobody',sticky:'false'}),signal));
 if(!validId(created.id))throw Error('Study creation was not confirmed. Inspect your Lichess studies before retrying.');
 let receipt:StudyReceipt={studyId:created.id,chapterIds:[],gameIds:[...pack.ids],expected:pack.ids.length,state:'created'};
 onReceipt(receipt);
 try{
  const result=object(await request('/api/study/'+receipt.studyId+'/import-pgn',token,fetcher,new URLSearchParams({pgn:pack.pgn,variant:'standard'}),signal));
  if(!Array.isArray(result.chapters)||!result.chapters.every(c=>c&&typeof c==='object'&&validId(c.id)))throw Error('Unexpected chapter response.');
  const chapterIds=[...new Set<string>(result.chapters.map(c=>c.id))];
  receipt={...receipt,chapterIds,state:chapterIds.length===receipt.expected&&!result.error?'complete':'partial'};
  onReceipt(receipt);return receipt;
 }catch{
  receipt={...receipt,state:'uncertain'};onReceipt(receipt);
  throw Error('Study created, but chapter import was not confirmed. Open the study and inspect it before retrying. No automatic retry was made.');
 }
}
