import type {Game} from '$lib/personal-history/history';
import {seriesStatus} from '$lib/players/series';
import {tournamentStatus} from '$lib/players/tournament';
import {missing,matchingReports,type Backup} from './model';
import {encodeProfiles} from '$lib/players/model';
import {encodeCardCollection} from '$lib/board/card-collection';
import {emptyOrganization,mergeOrganization} from '$lib/game-organization/model';
import {mergeOpponentLists} from '$lib/personal-history/population';
import {eligibleAnnotations,mergeTransfers} from './supplemental';
import {mergeTrainingLog} from './training';

export type MergeCount={incoming:number;add:number;existing:number;ineligible:number};
function count<T extends {id:string}>(incoming:T[],existing:T[],eligible?:T[]):MergeCount{
 const additions=missing(incoming,existing);
 return {incoming:incoming.length,add:(eligible??additions).length,existing:incoming.length-additions.length,ineligible:additions.length-(eligible??additions).length};
}

// Backups are JSON. Ignore object key order and omitted optional fields, but
// keep array order (moves, rosters) and original PGN/PDN text significant.
// Compare only collisions, without retaining another serialized library.
function contents(record:unknown){
 return JSON.stringify(record,(_,value)=>value&&typeof value==='object'&&!Array.isArray(value)
  ?Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]])):value);
}
function conflicts<T extends {id:string}>(incoming:T[],current:T[]){
 if(!incoming.length||!current.length)return 0;
 const local=new Map(current.map(record=>[record.id,record]));
 let different=0;
 for(const record of incoming){
  const prior=local.get(record.id);
  if(prior&&contents(prior)!==contents(record))different++;
 }
 return different;
}

// Restore bypasses the interactive per-game write guards. Validate the final
// merged state, independent of backup order. A pre-existing conflict in an
// untouched competition must not block recovery of unrelated records.
function validateCompetitions(additions:Game[],existing:Game[]){
 const series=new Map<string,Game[]>(),tournaments=new Map<string,Game[]>();
 for(const game of additions){
  if(game.series)series.set(game.series.id,[]);
  if(game.tournament)tournaments.set(game.tournament.plan.id,[]);
 }
 if(!series.size&&!tournaments.size)return;
 for(const rows of [existing,additions])for(const game of rows){
  if(game.series)series.get(game.series.id)?.push(game);
  if(game.tournament)tournaments.get(game.tournament.plan.id)?.push(game);
 }
 for(const [id,games] of series){
  const status=seriesStatus(games,id);
  if(!status||status.invalid)throw Error('Match series conflict. Check for duplicate, incomplete or missing rounds. No records were changed.');
 }
 for(const games of tournaments.values()){
  if(tournamentStatus(games[0].tournament!.plan,games).conflict)
   throw Error('Tournament conflict. Check for duplicate pairings or changed rosters. No records were changed.');
 }
}

/** Pure, read-only plan against a particular library snapshot.
 * Existing IDs always win, even if their contents differ. */
export async function planBackupMerge(incoming:Backup,current:Backup,replaceBoard=false){
 const players=missing(incoming.players??[],current.players??[]),cards=missing(incoming.cards??[],current.cards??[]);
 encodeProfiles([...(current.players??[]),...players]);encodeCardCollection([...(current.cards??[]),...cards]);
 const learning=(incoming.learning??[]).filter(id=>!(current.learning??[]).includes(id));
 const games=missing(incoming.games,current.games);
 validateCompetitions(games,current.games);
 const organization=incoming.organization?mergeOrganization(
  current.organization??emptyOrganization(),incoming.organization,incoming.games,[...current.games,...games]
 ):null;
 const opponents=mergeOpponentLists(current.opponents??[],incoming.opponents??[]);
 const studyTransfers=mergeTransfers(current.studyTransfers??[],incoming.studyTransfers??[]);
 const annotations=await eligibleAnnotations(missing(incoming.annotations??[],current.annotations??[]),[...current.games,...games]);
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
 const summary={
  players:count(incoming.players??[],current.players??[]),cards:count(incoming.cards??[],current.cards??[]),learning:{incoming:incoming.learning?.length??0,add:learning.length,existing:(incoming.learning?.length??0)-learning.length,ineligible:0},
  organizationCollections:organization?.collections??0,organizedGames:organization?.organizedGames??0,organizationConflicts:organization?.conflicts??0,organizationSkipped:organization?.skipped??0,
  opponents:{incoming:incoming.opponents?.length??0,add:opponents.added,existing:opponents.retained,ineligible:0},opponentConflicts:opponents.conflicts,
  studyTransfers:{incoming:incoming.studyTransfers?.length??0,add:studyTransfers.added,existing:studyTransfers.retained,ineligible:0},transferConflicts:studyTransfers.conflicts,
  annotations:count(incoming.annotations??[],current.annotations??[],annotations),annotationConflicts:conflicts(incoming.annotations??[],current.annotations??[]),
  gameConflicts:conflicts(incoming.games,current.games),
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
 return {rows:{games,reports,progress,events,workspaces,players,cards,annotations},learning,repertoire,drills,training,organization,opponents,studyTransfers,summary};
}
export type MergePreview=Awaited<ReturnType<typeof planBackupMerge>>['summary'];
