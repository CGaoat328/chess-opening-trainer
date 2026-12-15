// SPDX-License-Identifier: GPL-3.0-or-later
// Explicit report staging and read-only download planning. Never run through
// the repertoire or game transport. No hosted report transport is enabled.
import type {Game} from '$lib/personal-history/history';
import {reportId,VERSION,type SavedReport,type Quality} from '$lib/bulk-analysis/model';
import {encodeReport,planReportDownload} from './report-record';
import {stage,listAcknowledged,indexedOutbox} from './outbox';
import type {Snapshot} from './protocol';
export function reportScope(ownerScope:string){
 if(!ownerScope||ownerScope.length>480)throw Error('Invalid authenticated owner scope');
 return 'reports-v1|'+ownerScope;
}
function originalId(snapshot:Snapshot){
 if(snapshot.kind!=='report')throw Error('Unexpected report kind');
 const key=JSON.parse(snapshot.id);
 if(!Array.isArray(key)||key.length!==3||typeof key[0]!=='string'||!key[0]||![100,300,800].includes(key[1])||key[2]!==VERSION||reportId(key[0],key[1] as Quality)!==snapshot.id)throw Error('Unsupported report key');
 return key[0] as string;
}
export async function queueReport(ownerScope:string,report:SavedReport,original:Game,baseRevision:number){
 if(!Number.isSafeInteger(baseRevision)||baseRevision<0)throw Error('Invalid base revision');
 const payload=await encodeReport(report,original);
 return stage(reportScope(ownerScope),{kind:'report',id:report.id,baseRevision,operationId:crypto.randomUUID(),value:{deleted:false,payload}});
}
export async function previewReportPage(ownerScope:string,after:string|null,
 readGame:(id:string)=>Promise<Game|undefined>,readReport:(id:string)=>Promise<SavedReport|undefined>){
 const scope=reportScope(ownerScope);
 const remote=await listAcknowledged(scope);
 const pending=await indexedOutbox.list(scope);
 const blocked=new Set(pending.map(row=>row.mutation.id));
 if(pending.some(row=>row.mutation.kind!=='report'))throw Error('Unexpected report mutation kind');
 // Bound validation work; a paginated IndexedDB cursor is still needed for
 // very large projection stores. This scan does not imply a consistent server snapshot.
 const page=remote.filter(row=>after===null||row.id>after).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).slice(0,10);
 const plans=[];
 for(const row of page){
  const id=originalId(row);
  if(blocked.has(row.id)){plans.push({status:'pending' as const,id:row.id});continue;}
  if(row.value.deleted){plans.push(await planReportDownload(row,undefined));continue;}
  plans.push(await planReportDownload(row,await readGame(id),await readReport(row.id)));
 }
 return {plans,cursor:page.length===10?page[9].id:null};
}
