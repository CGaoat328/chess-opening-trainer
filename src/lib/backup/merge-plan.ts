import {missing,matchingReports,type Backup} from './model';
import {encodeProfiles} from '$lib/players/model';
import {encodeCardCollection} from '$lib/board/card-collection';
import {mergeTrainingLog} from './training';

export type MergeCount={incoming:number;add:number;existing:number;ineligible:number};
function count<T extends {id:string}>(incoming:T[],existing:T[],eligible?:T[]):MergeCount{
 const additions=missing(incoming,existing);
 return {incoming:incoming.length,add:(eligible??additions).length,existing:incoming.length-additions.length,ineligible:additions.length-(eligible??additions).length};
}

/** Pure, read-only plan against a particular library snapshot.
 * Existing IDs always win, even if their contents differ. */
export async function planBackupMerge(incoming:Backup,current:Backup,replaceBoard=false){
 const players=missing(incoming.players??[],current.players??[]),cards=missing(incoming.cards??[],current.cards??[]);
 encodeProfiles([...(current.players??[]),...players]);encodeCardCollection([...(current.cards??[]),...cards]);
 const learning=(incoming.learning??[]).filter(id=>!(current.learning??[]).includes(id));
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
 const profileIds=new Set([...(current.players??[]),...players].map(p=>p.id));
 const missingPlayers=new Set([...current.games,...games].flatMap(g=>[g.whitePlayerId,g.blackPlayerId,...(g.tournament?.plan.players??[])]).filter((id):id is string=>!!id&&!profileIds.has(id)));
 const conflicts=(a:{id:string}[],b:{id:string}[])=>{const map=new Map(b.map(r=>[r.id,JSON.stringify(r)]));return a.filter(r=>map.has(r.id)&&map.get(r.id)!==JSON.stringify(r)).length;};
 const summary={
  players:count(incoming.players??[],current.players??[]),cards:count(incoming.cards??[],current.cards??[]),learning:{incoming:incoming.learning?.length??0,add:learning.length,existing:(incoming.learning?.length??0)-learning.length,ineligible:0},
  playerConflicts:conflicts(incoming.players??[],current.players??[]),cardConflicts:conflicts(incoming.cards??[],current.cards??[]),missingPlayers:missingPlayers.size,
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
 return {rows:{games,reports,progress,events,workspaces,players,cards},learning,repertoire,drills,training,summary};
}
export type MergePreview=Awaited<ReturnType<typeof planBackupMerge>>['summary'];
