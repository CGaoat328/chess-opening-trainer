import {readGames} from '$lib/personal-history/storage';
import {listLines,KEY as linesKey} from '$lib/repertoire/storage';
import {reports} from '$lib/bulk-analysis/storage';
import {readProgress,readReviewEvents} from '$lib/personal-puzzles/storage';
import {decode,missing,matchingReports,type Backup} from './model';
import {readLog,storageKey,decode as decodeLog} from '$lib/training-dashboard/training-log';
import {readEvents,masteryKey,decodeEvents} from '$lib/repertoire/mastery';
import {KEY as boardKey,normalize,loadPreferences} from '$lib/board/preferences';
import {listWorkspaces} from '$lib/analysis/workspace-storage';
import {coordinated,exclusive,publish} from './journal';
import {ACCOUNT_KEY} from '$lib/personal-history/accounts';
import {mergeTrainingLog} from './training';
export const exportBackup=coordinated(snapshot);
async function snapshot():Promise<Backup>{const [games,engine,progress,reviewEvents,workspaces]=await Promise.all([readGames(),reports(),readProgress(),readReviewEvents(),listWorkspaces()]);return {format:'personal-chess-backup',version:1,createdAt:new Date().toISOString(),games,repertoire:listLines(),reports:engine,progress,accounts:localStorage.getItem('personal-explorer-accounts')||'',reviewEvents,workspaces,...(localStorage.getItem(boardKey)!==null?{boardPreferences:normalize(JSON.parse(localStorage.getItem(boardKey)!))}:{}),...(localStorage.getItem(storageKey)!==null?{trainingLog:readLog(localStorage)}:{}),...(localStorage.getItem(masteryKey)!==null?{drillEvents:readEvents(localStorage)}:{})};}
export async function restoreBackup(b:Backup,onProgress:(message:string)=>void,replaceBoard=false){
 return exclusive(async()=>{
 if(!navigator.locks&&!confirm('This browser cannot lock other tabs. Close every other trainer tab before restoring. Continue?'))throw Error('Restore cancelled.');
 onProgress('Validating restore…');
 b=decode(JSON.stringify(b));
 const current=await snapshot();
 const rows={
  games:missing(b.games,current.games),
  progress:missing(b.progress,current.progress),
  events:missing(b.reviewEvents??[],current.reviewEvents??[]),
  workspaces:missing(b.workspaces??[],current.workspaces??[]),
  reports:await matchingReports(missing(b.reports,current.reports),[...current.games,...missing(b.games,current.games)])
 };
 const edits:{key:string;before:string|null;after:string}[]=[];
 function edit(key:string,after:string){edits.push({key,before:localStorage.getItem(key),after});}
 const lines=listLines(),added=missing(b.repertoire,lines);
 if(added.length)edit(linesKey,JSON.stringify([...lines,...added]));
 const accounts=!!b.accounts&&!localStorage.getItem(ACCOUNT_KEY);
 if(accounts)edit(ACCOUNT_KEY,b.accounts);
 const goalsRestored=!!b.trainingLog&&localStorage.getItem(storageKey)===null;
 const merged=b.trainingLog?mergeTrainingLog(goalsRestored?undefined:readLog(localStorage),b.trainingLog):null;
 if(merged&&(goalsRestored||merged.added))edit(storageKey,JSON.stringify(decodeLog(JSON.stringify(merged.log))));
 const existing=readEvents(localStorage),drills=missing(b.drillEvents??[],existing);
 if(drills.length)edit(masteryKey,JSON.stringify(decodeEvents(JSON.stringify([...existing,...drills]))));
 const boardRestored=!!b.boardPreferences&&(replaceBoard||localStorage.getItem(boardKey)===null);
 if(boardRestored)edit(boardKey,JSON.stringify(normalize(b.boardPreferences)));
 onProgress('Saving validated backup…');
 await publish({rows,edits});
 if(boardRestored)loadPreferences();
 return {games:rows.games.length,repertoire:added.length,reports:rows.reports.length,progress:rows.progress.length,
  accounts,sessions:merged?.added??0,sessionConflicts:merged?.conflicts??0,goalsRestored,drills:drills.length,
  reviewEvents:rows.events.length,boardRestored,workspaces:rows.workspaces.length};
 });
}
