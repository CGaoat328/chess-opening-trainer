import {readGames,saveGames} from '$lib/personal-history/storage';
import {listLines,saveLine} from '$lib/repertoire/storage';
import {reports,saveReport} from '$lib/bulk-analysis/storage';
import {readProgress,saveProgress,readReviewEvents,mergeReviewEvents} from '$lib/personal-puzzles/storage';
import {missing,matchingReports,type Backup} from './model';
import {readLog,storageKey,changeLog} from '$lib/training-dashboard/training-log';
import {readEvents,masteryKey,decodeEvents} from '$lib/repertoire/mastery';
import {KEY as boardKey,normalize,savePreferences} from '$lib/board/preferences';
import {listWorkspaces,mergeWorkspaces} from '$lib/analysis/workspace-storage';
import {mergeTrainingLog} from './training';
export async function exportBackup():Promise<Backup>{const [games,engine,progress,reviewEvents,workspaces]=await Promise.all([readGames(),reports(),readProgress(),readReviewEvents(),listWorkspaces()]);return {format:'personal-chess-backup',version:1,createdAt:new Date().toISOString(),games,repertoire:listLines(),reports:engine,progress,accounts:localStorage.getItem('personal-explorer-accounts')||'',reviewEvents,workspaces,...(localStorage.getItem(boardKey)!==null?{boardPreferences:normalize(JSON.parse(localStorage.getItem(boardKey)!))}:{}),...(localStorage.getItem(storageKey)!==null?{trainingLog:readLog(localStorage)}:{}),...(localStorage.getItem(masteryKey)!==null?{drillEvents:readEvents(localStorage)}:{})};}
export async function restoreBackup(b:Backup,onProgress:(message:string)=>void,replaceBoard=false){
 const current=await exportBackup();
 const games=missing(b.games,current.games),repertoire=missing(b.repertoire,current.repertoire),progress=missing(b.progress,current.progress);
 const engine=await matchingReports(missing(b.reports,current.reports),[...current.games,...games]);
 const result={games:0,repertoire:0,reports:0,progress:0,accounts:false,sessions:0,sessionConflicts:0,goalsRestored:false,drills:0,reviewEvents:0,boardRestored:false,workspaces:0};
 onProgress('Restoring games…');result.games=await saveGames(games);
 onProgress('Restoring repertoire…');for(const line of repertoire){if(listLines().some(l=>l.id===line.id))continue;saveLine(line);result.repertoire++;}
 onProgress('Restoring engine reports…');for(const r of engine){await saveReport(r);result.reports++;}
 onProgress('Restoring training progress…');for(const p of progress){await saveProgress(p);result.progress++;}
 if(!localStorage.getItem('personal-explorer-accounts')&&b.accounts){localStorage.setItem('personal-explorer-accounts',b.accounts);result.accounts=true;}
 if(b.trainingLog){
  const incoming=b.trainingLog;
  const existing=localStorage.getItem(storageKey)!==null;
  const merged=mergeTrainingLog(existing?readLog(localStorage):undefined,incoming);
  if(!existing||merged.added>0)changeLog(localStorage,()=>merged.log);
  result.sessions=merged.added;result.sessionConflicts=merged.conflicts;result.goalsRestored=!existing;
 }
 if(b.drillEvents){const existing=readEvents(localStorage),added=missing(b.drillEvents,existing);if(added.length){const merged=decodeEvents(JSON.stringify([...existing,...added]));localStorage.setItem(masteryKey,JSON.stringify(merged));result.drills=added.length;}}
 if(b.reviewEvents)result.reviewEvents=await mergeReviewEvents(b.reviewEvents);
 if(b.boardPreferences&&(replaceBoard||localStorage.getItem(boardKey)===null)){savePreferences(b.boardPreferences);result.boardRestored=true;}
 if(b.workspaces)result.workspaces=await mergeWorkspaces(b.workspaces);
 return result;
}
