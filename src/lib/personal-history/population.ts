// SPDX-License-Identifier: GPL-3.0-or-later
import {tags,type Game} from './history';
import {owner,outcome,counts,completed,score,type Account,type Counts} from '$lib/personal-explorer/index';
import type {PlayerProfile} from '$lib/players/model';
export const opponentKey='oct:opponents:v1';
export type Opponent={source:'chess.com'|'lichess'|'pgn';username:string;kind:'friend'|'bot'};
export type Population='personal'|'rated'|'human'|'all';
export const populations={personal:'Personal (exclude friends, bots and casual)',rated:'Explicitly rated only',human:'Include social and casual',all:'All identified games'} as const;
export type Category='bot'|'friend'|'local'|'casual'|'rated'|'unknown';
const key=(o:Opponent)=>o.source+':'+o.username.toLowerCase();
export function validateOpponents(value:unknown):Opponent[]{
 if(!Array.isArray(value)||value.length>2000)throw Error('Invalid opponent list (maximum 2000).');
 const list=value.map((v:unknown)=>{
  if(!v||typeof v!=='object')throw Error('Invalid opponent.');
  const o=v as Opponent;
  if(!['chess.com','lichess','pgn'].includes(o.source)||!['friend','bot'].includes(o.kind)||typeof o.username!=='string'||!o.username.trim()||o.username.length>100||/[\x00-\x1f\x7f]/.test(o.username)||o.source!=='pgn'&&!/^[a-z0-9_-]{1,50}$/i.test(o.username))throw Error('Use a valid platform username or imported player name.');
  return {source:o.source,username:o.username.trim(),kind:o.kind};
 });
 if(new Set(list.map(key)).size!==list.length)throw Error('Duplicate opponent entries.');
 return list;
}
export function readOpponents(store:Pick<Storage,'getItem'>=localStorage){
 const raw=store.getItem(opponentKey);
 if(raw&&raw.length>500000)throw Error('Opponent list too large.');
 return validateOpponents(JSON.parse(raw??'[]'));
}
export function saveOpponentList(list:Opponent[],store:Pick<Storage,'setItem'>=localStorage){
 store.setItem(opponentKey,JSON.stringify(validateOpponents(list)));
}
/** Keep the receiving device's explicit choices on conflicts. Never silently change a classification. */
export function mergeOpponentLists(current:Opponent[],incoming:Opponent[]){
 const existing=validateOpponents(current),next=validateOpponents(incoming);
 const rows=new Map(existing.map(o=>[key(o),o]));
 let added=0,retained=0,conflicts=0;
 for(const o of next){
  const old=rows.get(key(o));
  if(old){retained++;if(old.kind!==o.kind)conflicts++;}
  else{rows.set(key(o),o);added++;}
 }
 return {list:validateOpponents([...rows.values()]),added,retained,conflicts};
}
export function decodeOpponentFile(text:string){
 if(text.length>500000)throw Error('Opponent file exceeds size limit.');
 return validateOpponents(JSON.parse(text.replace(/^\uFEFF/,'')));
}
export function changeOpponent(current:Opponent[],entry:Opponent,remove=false){
 const [valid]=validateOpponents([entry]),list=current.filter(o=>key(o)!==key(valid));
 if(!remove)list.push(valid);
 return validateOpponents(list);
}
export function opponentName(g:Game,accounts:Account[]){
 const side=owner(g,accounts);
 return side==='white'?g.black:side==='black'?g.white:'';
}
export function classifyGame(g:Game,accounts:Account[],opponents:Opponent[]):Category{
 const side=owner(g,accounts),name=opponentName(g,accounts).toLowerCase(),h=tags(g.pgn),event=h.Event??'';
 const marked=opponents.find(o=>o.source===g.source&&o.username.toLowerCase()===name)?.kind;
 const title=side==='white'?h.BlackTitle:side==='black'?h.WhiteTitle:'';
 if(g.mode==='computer'||(side==='white'&&g.providerFacts?.blackBot===true)||(side==='black'&&g.providerFacts?.whiteBot===true)||marked==='bot'||title?.toUpperCase()==='BOT'||/\b(?:vs\.?\s+(?:computer|bot)|computer game|bot game)\b/i.test(event))return 'bot';
 if(g.source==='local')return 'local';
 if(marked==='friend')return 'friend';
 if(g.providerFacts?.rated===false)return 'casual';
 if(g.providerFacts?.rated===true)return 'rated';
 if(h.Rated?.toLowerCase()==='false'||/^(?:casual|unrated)\b/i.test(event))return 'casual';
 if(h.Rated?.toLowerCase()==='true'||/^rated\b/i.test(event))return 'rated';
 return 'unknown';
}
export function populationIncludes(category:Category,population:Population){
 if(population==='all')return true;
 if(category==='bot')return false;
 if(population==='human')return true;
 if(population==='rated')return category==='rated';
 return category==='rated'||category==='unknown';
}
export function scopedGames(games:Game[],accounts:Account[],opponents:Opponent[],population:Population='personal'){
 return games.filter(g=>populationIncludes(classifyGame(g,accounts,opponents),population));
}
function tally(c:Counts,g:Game,side:'white'|'black'){
 c.games++;const r=outcome(g,side);
 if(r==='win')c.wins++;else if(r==='loss')c.losses++;else if(r==='draw')c.draws++;else c.unknown++;
}
/** One game per ID; stable linked profile IDs, never infer players by names. */
export function communityLeaderboard(games:Game[],profiles:PlayerProfile[],variant:'chess'|'checkers'){
 const people=new Map(profiles.map(p=>[p.id,{profile:p,totals:counts()}])),seen=new Set<string>();
 for(const g of games){
  if(g.source!=='local'||g.mode==='computer'||(g.variant??'chess')!==variant||seen.has(g.id)||!g.whitePlayerId||!g.blackPlayerId||g.whitePlayerId===g.blackPlayerId)continue;
  const white=people.get(g.whitePlayerId),black=people.get(g.blackPlayerId);
  if(!white||!black)continue;
  seen.add(g.id);tally(white.totals,g,'white');tally(black.totals,g,'black');
 }
 return [...people.values()].filter(r=>r.totals.games).sort((a,b)=>(score(b.totals)??-1)-(score(a.totals)??-1)||completed(b.totals)-completed(a.totals)||a.profile.name.localeCompare(b.profile.name)||a.profile.id.localeCompare(b.profile.id));
}
export function friendResults(games:Game[],accounts:Account[],opponents:Opponent[]){
 const groups=new Map<string,{opponent:Opponent;totals:Counts}>(),seen=new Set<string>();
 for(const o of opponents)if(o.kind==='friend')groups.set(key(o),{opponent:o,totals:counts()});
 for(const g of games){
  const side=owner(g,accounts);
  if(side!=='white'&&side!=='black'||g.variant==='checkers'||seen.has(g.id)||classifyGame(g,accounts,opponents)!=='friend')continue;
  const group=groups.get(g.source+':'+opponentName(g,accounts).toLowerCase());
  if(group){seen.add(g.id);tally(group.totals,g,side);}
 }
 return [...groups.values()];
}
