import type {Game} from './history';
import {tags} from './history';
import {owner,outcome,speedOf,type Account} from '$lib/personal-explorer/index';
export type LibraryRow={game:Game;side:'white'|'black'|'ambiguous'|null;result:string;speed:string;date:string;search:string};
export const playModes={all:'All modes',local:'Local two-player',computer:'Against computer',record:'Physical recording',unknown:'Mode unknown'} as const;
export function playMode(game:Game){
 return game.source==='local'&&game.mode?game.mode:'unknown';
}
export type Filters={mode:keyof typeof playModes;from:string;to:string;query:string;kind:string;source:string;side:string;result:string;speed:string;year:string;sort:'newest'|'oldest'|'imported'|'opening'};
export const defaults:Filters={mode:'all',from:'',to:'',query:'',kind:'all',source:'all',side:'all',result:'all',speed:'all',year:'all',sort:'newest'};
export function validDate(raw:string){const d=raw.replaceAll('.','-');if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return '';const time=Date.parse(d+'T00:00:00Z');return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===d?d:'';}
/** Human-readable identity from existing record metadata, not a guessed opening. */
export function gameTitle(game:Game,customTitle?:string){
 if(customTitle)return customTitle;
 const event=tags(game.variant==='checkers'?(game.pdn??game.pgn):game.pgn).Event?.trim();
 if(game.variant==='checkers')return game.startFen?'Custom checkers position':event&&event!=='?'?event:'English checkers game';
 const opening=game.opening.trim();
 if(opening)return opening;
 if(event&&event!=='?')return event;
 return game.eco?'Chess game · '+game.eco:game.white+' – '+game.black;
}
export function gameResultLabel(game:Game,owned:string){
 if(owned==='win')return 'Win';
 if(owned==='loss')return 'Loss';
 if(game.result==='1/2-1/2')return 'Draw';
 if(game.result==='*')return 'Unfinished / unknown';
 if(game.result==='1-0')return game.variant==='checkers'?'Black wins':'White wins';
 if(game.result==='0-1')return game.variant==='checkers'?'White wins':'Black wins';
 return 'Unknown result';
}
export function indexLibrary(games:Game[],accounts:Account[]):LibraryRow[]{return games.map(game=>{const side=owner(game,accounts),known=side==='white'||side==='black';const h=game.variant==='checkers'?{}:tags(game.pgn);return {game,side,result:known?outcome(game,side):'unassigned',speed:game.variant==='checkers'?'unknown':speedOf(game),date:validDate(game.date),search:[game.white,game.black,game.opening,game.eco,game.source,gameTitle(game),h.Event,h.Site,game.url].filter(Boolean).join(' ').toLowerCase()};});}
export function filterLibrary(rows:LibraryRow[],f:Filters){
 const words=f.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const matches=rows.filter(r=>
  (f.mode==='all'||playMode(r.game)===f.mode)&&
  (!f.from||r.date>=f.from)&&(!f.to||!!r.date&&r.date<=f.to)&&
  (f.kind==='all'||(r.game.variant||'chess')===f.kind)&&(f.source==='all'||r.game.source===f.source)&&(f.side==='all'||(f.side==='unassigned'?!r.side||r.side==='ambiguous':r.side===f.side))&&(f.result==='all'||r.result===f.result)&&(f.speed==='all'||r.speed===f.speed)&&(f.year==='all'||(f.year==='undated'?!r.date:r.date.slice(0,4)===f.year))&&words.every(w=>r.search.includes(w)));
 return matches.sort((a,b)=>{
  if(f.sort==='imported')return b.game.importedAt-a.game.importedAt||a.game.id.localeCompare(b.game.id);
  if(f.sort==='opening')return (a.game.opening||a.game.eco||'\uffff').localeCompare(b.game.opening||b.game.eco||'\uffff')||a.game.id.localeCompare(b.game.id);
  if(!a.date!==!b.date)return a.date?-1:1;
  return (f.sort==='oldest'?a.date.localeCompare(b.date):b.date.localeCompare(a.date))||a.game.id.localeCompare(b.game.id);
 });
}
export function libraryYears(rows:LibraryRow[]){return [...new Set(rows.map(r=>r.date.slice(0,4)).filter(Boolean))].sort().reverse();}
export type Group='none'|'source'|'year'|'opening';
export function groupLabel(r:LibraryRow,group:Group){return group==='source'?r.game.source:group==='year'?r.date.slice(0,4)||'Undated':group==='opening'?r.game.opening||r.game.eco||'Opening not tagged':'';}
export function groupedOrder(rows:LibraryRow[],group:Group){if(group==='none')return rows;const buckets=new Map<string,LibraryRow[]>();for(const r of rows){const k=groupLabel(r,group),list=buckets.get(k)||[];list.push(r);buckets.set(k,list);}return [...buckets.values()].flat();}
