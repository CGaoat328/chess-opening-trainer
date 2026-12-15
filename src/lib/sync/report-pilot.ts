// SPDX-License-Identifier: GPL-3.0-or-later
// Explicit report staging and read-only download planning. Never run through
// the repertoire or game transport. No hosted report transport is enabled.
import type {Game} from '$lib/personal-history/history';
import {reportId,VERSION,type SavedReport,type Quality} from '$lib/bulk-analysis/model';
import {encodeReport,decodeReport,planReportDownload} from './report-record';
import {stage,acknowledgedPage,projectionSelection} from './outbox';
import {keyOf,sameValue,type Snapshot} from './protocol';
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
 const page=await acknowledgedPage(scope,after,10);
 const selection=await projectionSelection(scope,page.rows.map(keyOf));
 const plans=[];
 for(const entry of selection){
  const row=entry.snapshot;
  if(!row)continue;
  const id=originalId(row);
  if(entry.pending){plans.push({status:'pending' as const,id:row.id});continue;}
  if(row.value.deleted){plans.push(await planReportDownload(row,undefined));continue;}
  plans.push(await planReportDownload(row,await readGame(id),await readReport(row.id)));
 }
 return {plans,cursor:page.cursor};
}

// An authenticated UI must provide explicit selection and a current session
// guard. The insert adapter revalidates originals under the restore lock.
export async function applySelectedReportDownloads(
 ownerScope:string,selected:readonly Snapshot[],authorized:()=>boolean,
 readGame:(id:string)=>Promise<Game|undefined>,
 insert:(items:SavedReport[],authorized:()=>boolean)=>Promise<{added:string[];existing:string[]}>
){
 const scope=reportScope(ownerScope);
 if(!authorized()||!navigator.locks)throw Error('Coordinated authorized report download required');
 if(!selected.length||selected.length>10||new Set(selected.map(keyOf)).size!==selected.length)throw Error('Select 1–10 distinct reports');
 return navigator.locks.request('oct-report-download:'+scope,{ifAvailable:true},async lock=>{
  if(!lock||!authorized())throw Error('Report download unavailable');
  const current=await projectionSelection(scope,selected.map(keyOf));
  const reports:SavedReport[]=[];
  for(const [i,expected] of selected.entries()){
   const entry=current[i],row=entry?.snapshot;
   if(!row||entry.pending||keyOf(row)!==keyOf(expected)||row.revision!==expected.revision||!sameValue(row.value,expected.value)||row.value.deleted)throw Error('Report projection changed. Review downloads again.');
   const game=await readGame(originalId(row));
   if(!game)throw Error('Matching original game required');
   const item=await decodeReport(row.id,row.value,game);
   if(!item)throw Error('Deleted report cannot be downloaded');
   reports.push(item);
  }
  if(!authorized())throw Error('Report download authorization expired');
  return insert(reports,authorized);
 });
}
