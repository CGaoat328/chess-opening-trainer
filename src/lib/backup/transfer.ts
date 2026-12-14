import {readGames} from '$lib/personal-history/storage';
import {listLines,KEY as linesKey} from '$lib/repertoire/storage';
import {reports} from '$lib/bulk-analysis/storage';
import {readProgress,readReviewEvents} from '$lib/personal-puzzles/storage';
import {decode,type Backup} from './model';
import {readLog,storageKey,decode as decodeLog} from '$lib/training-dashboard/training-log';
import {readEvents,masteryKey,decodeEvents} from '$lib/repertoire/mastery';
import {KEY as boardKey,normalize,loadPreferences} from '$lib/board/preferences';
import {listWorkspaces} from '$lib/analysis/workspace-storage';
import {coordinated,exclusive,publish} from './journal';
import {ACCOUNT_KEY} from '$lib/personal-history/accounts';
import {planBackupMerge} from './merge-plan';
import {listProfiles} from '$lib/players/storage';
import {listCards} from '$lib/board/card-storage';
import {decodeLearning,learningKey} from '$lib/lessons/learning';
import {readOpponents,opponentKey} from '$lib/personal-history/population';
import {readTransfers,transferKey} from '$lib/personal-history/lichess-study-ledger';
import {listProviderAnalyses} from '$lib/personal-history/provider-analysis-storage';
import {organizationKey,decodeOrganization} from '$lib/game-organization/model';
export const exportBackup=coordinated(snapshot);
async function snapshot():Promise<Backup>{const [games,engine,progress,reviewEvents,workspaces,players,cards,annotations]=await Promise.all([readGames(),reports(),readProgress(),readReviewEvents(),listWorkspaces(),listProfiles(),listCards(),listProviderAnalyses()]);const metadata=localStorage.getItem(organizationKey),opponents=readOpponents(),studyTransfers=readTransfers(localStorage);return {...(metadata!==null?{organization:decodeOrganization(metadata)}:{}),format:'personal-chess-backup',version:2,createdAt:new Date().toISOString(),games,repertoire:listLines(),reports:engine,progress,accounts:localStorage.getItem('personal-explorer-accounts')||'',reviewEvents,workspaces,players,cards,...(annotations.length?{annotations}:{}),...(opponents.length?{opponents}:{}),...(studyTransfers.length?{studyTransfers}:{}),learning:decodeLearning(localStorage.getItem(learningKey)),...(localStorage.getItem(boardKey)!==null?{boardPreferences:normalize(JSON.parse(localStorage.getItem(boardKey)!))}:{}),...(localStorage.getItem(storageKey)!==null?{trainingLog:readLog(localStorage)}:{}),...(localStorage.getItem(masteryKey)!==null?{drillEvents:readEvents(localStorage)}:{})};}
export const previewBackup=coordinated(async (b:Backup,replaceBoard:boolean=false)=>{
 const plan=await planBackupMerge(decode(JSON.stringify(b)),await snapshot(),replaceBoard);
 return plan.summary;
});
export async function restoreBackup(b:Backup,onProgress:(message:string)=>void,replaceBoard=false){
 return exclusive(async()=>{
 if(!navigator.locks&&!confirm('This browser cannot lock other tabs. Close every other trainer tab before restoring. Continue?'))throw Error('Restore cancelled.');
 onProgress('Validating restore…');
 b=decode(JSON.stringify(b));
 const before=new Map([linesKey,ACCOUNT_KEY,storageKey,masteryKey,boardKey,learningKey,organizationKey,opponentKey,transferKey].map(key=>[key,localStorage.getItem(key)] as const));
 const current=await snapshot();
 const plan=await planBackupMerge(b,current,replaceBoard),rows=plan.rows;
 const edits:{key:string;before:string|null;after:string}[]=[];
 function edit(key:string,after:string){const prior=before.get(key)??null;if(localStorage.getItem(key)!==prior)throw Error('Another tab changed this library. Close it and retry.');edits.push({key,before:prior,after});}
 const lines=current.repertoire,added=plan.repertoire;
 if(added.length)edit(linesKey,JSON.stringify([...lines,...added]));
 const accounts=plan.summary.accounts;
 if(accounts)edit(ACCOUNT_KEY,b.accounts);
 const goalsRestored=plan.summary.goalsRestored;
 const merged=plan.training;
 if(merged&&(goalsRestored||merged.added))edit(storageKey,JSON.stringify(decodeLog(JSON.stringify(merged.log))));
 const existing=current.drillEvents??[],drills=plan.drills;
 if(drills.length)edit(masteryKey,JSON.stringify(decodeEvents(JSON.stringify([...existing,...drills]))));
 if(plan.learning.length)edit(learningKey,JSON.stringify([...(current.learning??[]),...plan.learning]));
 const boardRestored=plan.summary.boardRestored;
 if(boardRestored&&b.boardPreferences)edit(boardKey,JSON.stringify(normalize(b.boardPreferences)));
 if(plan.organization&&(plan.summary.organizationCollections||plan.summary.organizedGames))
  edit(organizationKey,JSON.stringify(plan.organization.value));
 if(plan.opponents.added)edit(opponentKey,JSON.stringify(plan.opponents.list));
 if(plan.studyTransfers.added)edit(transferKey,JSON.stringify(plan.studyTransfers.list));
 onProgress('Saving validated backup…');
 await publish({rows,edits});
 if(boardRestored)loadPreferences();
 return {opponents:plan.opponents.added,studyTransfers:plan.studyTransfers.added,annotations:rows.annotations.length,organizedGames:plan.summary.organizedGames,organizationCollections:plan.summary.organizationCollections,games:rows.games.length,gameConflicts:plan.summary.gameConflicts,repertoire:added.length,reports:rows.reports.length,progress:rows.progress.length,
  accounts,sessions:merged?.added??0,sessionConflicts:merged?.conflicts??0,goalsRestored,drills:drills.length,
  reviewEvents:rows.events.length,boardRestored,workspaces:rows.workspaces.length,players:rows.players.length,cards:rows.cards.length,learning:plan.learning.length,playerConflicts:plan.summary.playerConflicts,cardConflicts:plan.summary.cardConflicts,missingPlayers:plan.summary.missingPlayers};
 });
}
