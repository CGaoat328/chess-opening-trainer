// SPDX-License-Identifier: GPL-3.0-or-later
import {canonicalUrl,type Game} from '$lib/personal-history/history';
import {validatedProviderCoverage,maxAnalysisBytes,type ProviderAnalysis} from '$lib/personal-history/provider-analysis';
import {validateTransfers,type TransferEntry} from '$lib/personal-history/lichess-study-ledger';
export function validateAnnotations(raw:unknown):ProviderAnalysis[]{
 if(!Array.isArray(raw)||raw.length>100000)throw Error('Invalid provider annotation list.');
 const rows=raw.map((v:unknown)=>{
  if(!v||typeof v!=='object')throw Error('Invalid annotation record.');
  const r=v as ProviderAnalysis;
  if(typeof r.id!=='string'||!/^https:\/\/lichess\.org\/[a-zA-Z0-9]{8}$/.test(r.id)||canonicalUrl(r.id)!==r.id||r.source!=='lichess'||typeof r.fingerprint!=='string'||!/^[0-9a-f]{64}$/.test(r.fingerprint)||!Number.isSafeInteger(r.retrievedAt)||r.retrievedAt<0||typeof r.pgn!=='string'||new TextEncoder().encode(r.pgn).length>maxAnalysisBytes)throw Error('Invalid provider annotation record.');
  return {id:r.id,source:r.source,fingerprint:r.fingerprint,retrievedAt:r.retrievedAt,pgn:r.pgn};
 });
 if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Duplicate provider annotation IDs.');
 return rows;
}
export async function eligibleAnnotations(incoming:ProviderAnalysis[],games:Game[]){
 const map=new Map(games.map(g=>[g.id,g])),rows:ProviderAnalysis[]=[];
 for(const row of incoming){
  const game=map.get(row.id);if(!game)continue;
  try{if((await validatedProviderCoverage(game,row)).count)rows.push(row);}catch{/* Skip stale, unsupported or mismatched annotations. */}
 }
 return rows;
}
/** Never discard blocking reservations. Matching receipt IDs must cover the same
 * account and original IDs; different states retain the local receipt. */
export function mergeTransfers(current:TransferEntry[],incoming:TransferEntry[]){
 const existing=validateTransfers(current),map=new Map(existing.map(r=>[r.id,r]));
 let added=0,retained=0,conflicts=0;
 for(const r of validateTransfers(incoming)){
  const old=map.get(r.id);
  if(!old){map.set(r.id,r);added++;continue;}
  if(old.account!==r.account||JSON.stringify([...old.gameIds].sort())!==JSON.stringify([...r.gameIds].sort()))throw Error('Conflicting study transfer identity. Keep both backups and reconcile receipts before merging.');
  retained++;if(JSON.stringify(old)!==JSON.stringify(r))conflicts++;
 }
 return {list:validateTransfers([...map.values()]),added,retained,conflicts};
}
