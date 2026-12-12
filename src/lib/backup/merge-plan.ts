import {missing,matchingReports,type Backup} from './model';
import {mergeTrainingLog} from './training';

export type MergeCount={incoming:number;add:number;existing:number;ineligible:number};
function count<T extends {id:string}>(incoming:T[],existing:T[],eligible?:T[]):MergeCount{
 const additions=missing(incoming,existing);
 return {incoming:incoming.length,add:(eligible??additions).length,existing:incoming.length-additions.length,ineligible:additions.length-(eligible??additions).length};
}

/** Pure, read-only plan against a particular library snapshot.
 * Existing IDs always win, even if their contents differ. */
export async function planBackupMerge(incoming:Backup,current:Backup,replaceBoard=false){
 const games=missing(incoming.games,current.games);
 const reports=await matchingReports(missing(incoming.reports,current.reports),[...current.games,...games]);
 const repertoire=missing(incoming.repertoire,current.repertoire);
 const progress=missing(incoming.progress,current.progress);
 const events=missing(incoming.reviewEvents??[],current.reviewEvents??[]);
 const workspaces=missing(incoming.workspaces??[],current.workspaces??[]);
 const drills=missing(incoming.drillEvents??[],current.drillEvents??[]);
 const training=incoming.trainingLog?mergeTrainingLog(current.trainingLog,incoming.trainingLog):null;
 const goalsRestored=!!incoming.trainingLog&&!current.trainingLog;
 const boardRestored=!!incoming.boardPreferences&&(replaceBoard||!current.boardPreferences);
 const accounts=!!incoming.accounts&&!current.accounts;
 const sessions=incoming.trainingLog?.sessions??[];
 const summary={
  games:count(incoming.games,current.games,games),
  repertoire:count(incoming.repertoire,current.repertoire,repertoire),
  reports:count(incoming.reports,current.reports,reports),
  progress:count(incoming.progress,current.progress,progress),
  events:count(incoming.reviewEvents??[],current.reviewEvents??[],events),
  workspaces:count(incoming.workspaces??[],current.workspaces??[],workspaces),
  drills:count(incoming.drillEvents??[],current.drillEvents??[],drills),
  sessions:{incoming:sessions.length,add:training?.added??0,existing:sessions.length-(training?.added??0),ineligible:0},
  sessionConflicts:training?.conflicts??0,goalsRestored,boardRestored,accounts
 };
 return {rows:{games,reports,progress,events,workspaces},repertoire,drills,training,summary};
}
export type MergePreview=Awaited<ReturnType<typeof planBackupMerge>>['summary'];
