import type {Game} from '$lib/personal-history/history';
import {counts,outcome,type Counts} from '$lib/personal-explorer/index';

export type ContactAccount={source:'chess.com'|'lichess';username:string};
export const avatarPieces=['pawn','knight','bishop','rook','queen','king'] as const;
export type PlayerAvatar={piece:typeof avatarPieces[number];color:'white'|'black'};
export type PlayerProfile={id:string;name:string;createdAt:number;updatedAt:number;archived:boolean;aliases?:string[];accounts?:ContactAccount[];avatar?:PlayerAvatar};
const normalized=(s:string)=>s.trim().toLowerCase();
export function contactAccountKey(a:ContactAccount){return a.source+':'+normalized(a.username);}
export function parseContactAccounts(text:string):ContactAccount[]{
 return text.split(/\r?\n/).filter(s=>s.trim()).map(line=>{
  const match=/^\s*(chess\.com|lichess)\s*:\s*([a-z0-9_-]{1,50})\s*$/i.exec(line);
  if(!match)throw Error('Use one chess.com:username or lichess:username per line.');
  return {source:match[1].toLowerCase() as ContactAccount['source'],username:match[2]};
 });
}
export function nameMatches(profiles:PlayerProfile[],name:string){
 const wanted=normalized(name);
 if(!wanted)return [];
 return profiles.filter(p=>!p.archived&&[p.name,...(p.aliases??[]),...(p.accounts??[]).map(a=>a.username)].some(a=>normalized(a)===wanted));
}
export function validateContactOwnership(profiles:PlayerProfile[]){
 const claimed=new Map<string,string>();
 for(const p of profiles)for(const a of p.accounts??[]){
  const k=contactAccountKey(a),owner=claimed.get(k);
  if(owner&&owner!==p.id)throw Error('Online account '+k+' is already linked to another contact. Remove that link before assigning it here.');
  claimed.set(k,p.id);
 }
}

export type PlayerRefs={whitePlayerId?:string;blackPlayerId?:string};
export function validPlayerId(v:unknown):v is string{return typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(v);}
export function validPlayerRefs(v:PlayerRefs){return (v.whitePlayerId===undefined||validPlayerId(v.whitePlayerId))&&(v.blackPlayerId===undefined||validPlayerId(v.blackPlayerId))&&(!v.whitePlayerId||v.whitePlayerId!==v.blackPlayerId);}
export function validateProfile(raw:unknown):PlayerProfile{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid player profile.');
 const p=raw as Record<string,unknown>,validTime=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
 if(!validPlayerId(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name.length>80||/[\x00-\x1f"\\]/.test(p.name)||!validTime(p.createdAt)||!validTime(p.updatedAt)||p.updatedAt<p.createdAt||typeof p.archived!=='boolean')throw Error('Invalid profile. Use a name of 1–80 characters without quotes or control characters.');
 const aliases:string[]=[];
 if(p.aliases!==undefined){
  if(!Array.isArray(p.aliases)||p.aliases.length>30)throw Error('Maximum 30 aliases per contact.');
  for(const a of p.aliases){if(typeof a!=='string'||!a.trim()||a.length>80||/[\x00-\x1f"\\]/.test(a))throw Error('Invalid contact alias.');if(normalized(a)!==normalized(p.name)&&!aliases.some(x=>normalized(x)===normalized(a)))aliases.push(a.trim());}
 }
 const accounts:ContactAccount[]=[];
 if(p.accounts!==undefined){
  if(!Array.isArray(p.accounts)||p.accounts.length>30)throw Error('Maximum 30 online accounts per contact.');
  for(const a of p.accounts){if(!a||typeof a!=='object'||!['chess.com','lichess'].includes(a.source)||typeof a.username!=='string'||!/^[a-z0-9_-]{1,50}$/i.test(a.username))throw Error('Invalid contact account.');const account:ContactAccount={source:a.source,username:a.username};if(!accounts.some(x=>contactAccountKey(x)===contactAccountKey(account)))accounts.push(account);}
 }
 let avatar:PlayerAvatar|undefined;
 if(p.avatar!==undefined){
  const a=p.avatar as Partial<PlayerAvatar>|null;
  if(!a||typeof a!=='object'||!avatarPieces.includes(a.piece as PlayerAvatar['piece'])||(a.color!=='white'&&a.color!=='black'))throw Error('Invalid player avatar.');
  avatar={piece:a.piece as PlayerAvatar['piece'],color:a.color};
 }
 return {id:p.id,name:p.name.trim(),createdAt:p.createdAt,updatedAt:p.updatedAt,archived:p.archived,...(aliases.length?{aliases}:{}),...(accounts.length?{accounts}:{}),...(avatar?{avatar}:{})};
}
export function decodeProfiles(raw:string){
 if(raw.length>512*1024)throw Error('Player file too large.');
 const data=JSON.parse(raw.replace(/^\uFEFF/,''));if(data?.format!=='oct-player-profiles'||data.version!==1||!Array.isArray(data.players)||data.players.length>500)throw Error('Invalid player profiles file.');
 const players:PlayerProfile[]=data.players.map(validateProfile);if(new Set(players.map(p=>p.id)).size!==players.length)throw Error('Duplicate player IDs.');
 validateContactOwnership(players);return players;
}
export function encodeProfiles(players:PlayerProfile[]){if(players.length>500)throw Error('Maximum 500 player profiles.');const rows=players.map(validateProfile);validateContactOwnership(rows);const raw=JSON.stringify({format:'oct-player-profiles',version:1,players:rows});if(raw.length>512*1024)throw Error('Player file too large.');return raw;}
export type MatchRow={game:Game;side:'white'|'black';result:ReturnType<typeof outcome>};
export function headToHead(games:Game[],first:string,second:string,kind:'chess'|'checkers',profiles:PlayerProfile[]=[]){
 const totals:Counts=counts(),rows:MatchRow[]=[],seen=new Set<string>();
 if(!validPlayerId(first)||!validPlayerId(second)||first===second)return {totals,rows};
 const online=new Map<string,string>();
 validateContactOwnership(profiles);
 for(const p of profiles)for(const a of p.accounts??[])online.set(contactAccountKey(a),p.id);
 for(const game of games){
  if(game.mode==='computer'||(game.variant??'chess')!==kind||seen.has(game.id))continue;
  let w=game.whitePlayerId,b=game.blackPlayerId;
  if(kind==='chess'&&(game.source==='chess.com'||game.source==='lichess')){
   if(game.providerFacts?.whiteBot||game.providerFacts?.blackBot)continue;
   w=online.get(game.source+':'+normalized(game.white));b=online.get(game.source+':'+normalized(game.black));
  }else if(game.source!=='local')continue;
  const side=w===first&&b===second?'white':b===first&&w===second?'black':null;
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
