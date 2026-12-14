// SPDX-License-Identifier: GPL-3.0-or-later
import type {Game} from '$lib/personal-history/history';
import {analysisCoverage,validatedProviderCoverage,type AnalysisCoverage,type ProviderAnalysis} from '$lib/personal-history/provider-analysis';
import {bestReports,verifiedReports} from '$lib/bulk-analysis/verified';
import type {SavedReport,Quality} from '$lib/bulk-analysis/model';
export const statuses={local:'Verified local report',external:'Complete PGN evaluations',partial:'Partial PGN evaluations',pending:'No saved evaluations',unavailable:'Unable to verify'} as const;
export type CoverageStatus=keyof typeof statuses;
export type CoverageRow={id:string;status:CoverageStatus;quality?:Quality;positions:number;total:number;invalidSidecar:boolean;invalidReport:boolean};
type Sources={readGames:(ids:string[])=>Promise<(Game|undefined)[]>;readReports:(ids:string[],quality:Quality)=>Promise<SavedReport[]>;readProvider:(ids:string[])=>Promise<ProviderAnalysis[]>};
export async function assessCoverage(game:Game,local:SavedReport|undefined,provider:ProviderAnalysis|undefined,hasReport=false):Promise<CoverageRow>{
 let coverage:AnalysisCoverage|undefined,unreadable=false,invalidSidecar=false;
 // Unannotated originals need no costly PGN tree construction to establish that
 // they contain no evaluation tags. This is not a claim of legal replay.
 if(/\[%eval\s/.test(game.pgn)){
  try{coverage=analysisCoverage(game.pgn);}catch{unreadable=true;}
 }
 if(provider){
  try{
   const external=await validatedProviderCoverage(game,provider);
   // Use the better individual source; do not synthesize mixed-engine scores.
   if(!coverage||external.count>coverage.count)coverage=external;
  }catch{invalidSidecar=true;}
 }
 const positions=coverage?.count??0,total=coverage?.evaluations.length??0;
 const invalidReport=hasReport&&!local;
 const status:CoverageStatus=local?'local':positions&&positions===total?'external':positions?'partial':unreadable||invalidSidecar||invalidReport?'unavailable':'pending';
 return {id:game.id,status,quality:local?.quality,positions,total,invalidSidecar,invalidReport};
}
/** Exact selected population; bounded reads; never run Stockfish or fetch provider data. */
export async function scanCoverage(ids:string[],sources:Sources,cancelled=()=>false,progress:((done:number,total:number)=>void)=()=>{}){
 const unique=[...new Set(ids)],out:CoverageRow[]=[];
 for(let i=0;i<unique.length;i+=16){
  if(cancelled())throw Error('Coverage scan cancelled.');
  const batch=unique.slice(i,i+16);
  const [games,a,b,c,providers]=await Promise.all([sources.readGames(batch),sources.readReports(batch,100),sources.readReports(batch,300),sources.readReports(batch,800),sources.readProvider(batch)]);
  if(cancelled())throw Error('Coverage scan cancelled.');
  const stored=[...a,...b,...c],reported=new Set(stored.map(r=>r.gameId)),map=new Map(providers.map(r=>[r.id,r]));
  const valid=bestReports(await verifiedReports(games.filter((g):g is Game=>!!g),stored,cancelled));
  for(const [index,id] of batch.entries()){
   if(cancelled())throw Error('Coverage scan cancelled.');
   const g=games[index];
   if(!g||g.id!==id||g.variant==='checkers'){out.push({id,status:'unavailable',positions:0,total:0,invalidSidecar:false,invalidReport:reported.has(id)});continue;}
   out.push(await assessCoverage(g,valid.get(id),map.get(id),reported.has(id)));
  }
  progress(out.length,unique.length);
  // Let the browser render progress and respond to cancellation on large libraries.
  await new Promise<void>(resolve=>setTimeout(resolve,0));
 }
 return out;
}
export function summarizeCoverage(rows:CoverageRow[]){
 const counts:Record<CoverageStatus,number>={local:0,external:0,partial:0,pending:0,unavailable:0};
 let annotations=0,invalidSidecars=0,invalidReports=0;
 for(const row of rows){counts[row.status]++;if(row.positions)annotations++;if(row.invalidSidecar)invalidSidecars++;if(row.invalidReport)invalidReports++;}
 return {counts,annotations,invalidSidecars,invalidReports,total:rows.length};
}
