import type {Game} from '$lib/personal-history/history';
import {counts,outcome,type Counts} from '$lib/personal-explorer/index';

export type PlayerProfile={id:string;name:string;createdAt:number;updatedAt:number;archived:boolean};
export type PlayerRefs={whitePlayerId?:string;blackPlayerId?:string};
export function validPlayerId(v:unknown):v is string{return typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(v);}
export function validPlayerRefs(v:PlayerRefs){return (v.whitePlayerId===undefined||validPlayerId(v.whitePlayerId))&&(v.blackPlayerId===undefined||validPlayerId(v.blackPlayerId))&&(!v.whitePlayerId||v.whitePlayerId!==v.blackPlayerId);}
export function validateProfile(raw:unknown):PlayerProfile{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid player profile.');
 const p=raw as Record<string,unknown>,validTime=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
 if(!validPlayerId(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name.length>80||/[\x00-\x1f"\\]/.test(p.name)||!validTime(p.createdAt)||!validTime(p.updatedAt)||p.updatedAt<p.createdAt||typeof p.archived!=='boolean')throw Error('Invalid profile. Use a name of 1–80 characters without quotes or control characters.');
 return {id:p.id,name:p.name.trim(),createdAt:p.createdAt,updatedAt:p.updatedAt,archived:p.archived};
}
export function decodeProfiles(raw:string){
 if(raw.length>512*1024)throw Error('Player file too large.');
 const data=JSON.parse(raw.replace(/^\uFEFF/,''));if(data?.format!=='oct-player-profiles'||data.version!==1||!Array.isArray(data.players)||data.players.length>500)throw Error('Invalid player profiles file.');
 const players:PlayerProfile[]=data.players.map(validateProfile);if(new Set(players.map(p=>p.id)).size!==players.length)throw Error('Duplicate player IDs.');
 return players;
}
export function encodeProfiles(players:PlayerProfile[]){if(players.length>500)throw Error('Maximum 500 player profiles.');return JSON.stringify({format:'oct-player-profiles',version:1,players:players.map(validateProfile)});}
export type MatchRow={game:Game;side:'white'|'black';result:ReturnType<typeof outcome>};
export function headToHead(games:Game[],first:string,second:string,kind:'chess'|'checkers'){
 const totals:Counts=counts(),rows:MatchRow[]=[],seen=new Set<string>();
 if(!validPlayerId(first)||!validPlayerId(second)||first===second)return {totals,rows};
 for(const game of games){
  if(game.source!=='local'||game.mode==='computer'||(game.variant??'chess')!==kind||seen.has(game.id))continue;
  const side=game.whitePlayerId===first&&game.blackPlayerId===second?'white':game.blackPlayerId===first&&game.whitePlayerId===second?'black':null;
  if(!side)continue;seen.add(game.id);
  const result=outcome(game,side);rows.push({game,side,result});totals.games++;
  if(result==='win')totals.wins++;else if(result==='loss')totals.losses++;else if(result==='draw')totals.draws++;else totals.unknown++;
 }
 rows.sort((a,b)=>b.game.date.localeCompare(a.game.date)||b.game.importedAt-a.game.importedAt);
 return {totals,rows};
}

/** Only completed recreational local games may be relinked. Series identities
 * are part of the match contract and cannot be changed by this workflow. */
export function canLinkHistorical(g:Game){
 return g.source==='local'&&g.mode!=='computer'&&!g.series&&!g.tournament&&['1-0','0-1','1/2-1/2'].includes(g.result);
}
export function linkHistorical(current:Game,expected:Game,refs:PlayerRefs):Game{
 if(!canLinkHistorical(current)||current.id!==expected.id)throw Error('Only completed, non-series, non-tournament recreational games can be linked.');
 if(current.importedAt!==expected.importedAt||current.result!==expected.result||current.pgn!==expected.pgn||current.pdn!==expected.pdn||current.white!==expected.white||current.black!==expected.black||current.whitePlayerId!==expected.whitePlayerId||current.blackPlayerId!==expected.blackPlayerId)throw Error('Game changed in another tab. Reopen the record before linking.');
 if(!validPlayerRefs(refs))throw Error('Choose distinct player profiles.');
 const next={...current};
 delete next.whitePlayerId;delete next.blackPlayerId;
 if(refs.whitePlayerId)next.whitePlayerId=refs.whitePlayerId;
 if(refs.blackPlayerId)next.blackPlayerId=refs.blackPlayerId;
 return next;
}
