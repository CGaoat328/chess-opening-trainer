// SPDX-License-Identifier: GPL-3.0-or-later
import {Chess,DEFAULT_POSITION} from 'chess.js';
import {positionKey} from '$lib/opening-catalogue/catalogue';
import {parseLine,type Line,type Color} from '$lib/repertoire/model';
import {canonicalUrl,tags,type Game,type Source} from '$lib/personal-history/history';
export type Account={source:Source|'any';username:string};
export type Outcome='win'|'draw'|'loss'|'unknown';
export type Counts={games:number;wins:number;draws:number;losses:number;unknown:number};
export type OpeningExample={gameId:string;ply:number;fen:string};
export type MoveStats=Counts&{uci:string;san:string;examples:OpeningExample[]};
export type PositionStats=Counts&{moves:Map<string,MoveStats>};
export type Gap=Counts&{key:string;fen:string;played:string;expected:string[];kind:'deviation'|'unprepared';examples:OpeningExample[];path:string[]};
export type Index={positions:Map<string,PositionStats>;gaps:Map<string,Gap>;matched:number;parsed:number;skipped:number;ambiguous:number;otherColor:number};
export type Filters={accounts:Account[];color:Color;speed:string;maxPlies:number};
export function counts():Counts{return {games:0,wins:0,draws:0,losses:0,unknown:0};}
function tally(c:Counts,o:Outcome){c.games++;if(o==='win')c.wins++;else if(o==='draw')c.draws++;else if(o==='loss')c.losses++;else c.unknown++;}
export function completed(c:Counts){return c.wins+c.draws+c.losses;}
export function winRate(c:Counts):number|null{const n=completed(c);return n?c.wins/n:null;}
export function score(c:Counts):number|null{const n=completed(c);return n?(c.wins+c.draws/2)/n:null;}
export function owner(game:Game,accounts:Account[]):Color|'ambiguous'|null{
 const matches=(name:string)=>accounts.some(a=>a.username.trim()!==''&&(a.source==='any'||a.source===game.source)&&a.username.trim().toLowerCase()===name.toLowerCase());
 const w=matches(game.white),b=matches(game.black);return w&&b?'ambiguous':w?'white':b?'black':null;
}
// One analytical population across dashboard, explorer, bulk analysis and puzzles.
// Never mutate stored records. Only deduplicate exact IDs or recognized provider URLs;
// identical moves alone are not evidence of the same game.
export function selectPersonalGames(games:Game[],accounts:Account[]){
 const unique=new Map<string,Game>();
 const audit={libraryRecords:games.length,duplicates:0,checkers:0,unsupported:0,unmatched:0,ambiguous:0};
 for(const game of games){
  const url=game.variant==='checkers'?'':canonicalUrl(game.url)||canonicalUrl(game.id);
  const key=url?'url:'+url:(game.variant==='checkers'?'checkers:':'id:')+game.id;
  const previous=unique.get(key);
  if(previous){
   audit.duplicates++;
   // Prefer the canonical stored ID, then a stable ID order. Reports remain tied
   // to their original IDs and are never reassigned to another record.
   if((game.id===url&&previous.id!==url)||(previous.id!==url&&game.id<previous.id))unique.set(key,game);
  }else unique.set(key,game);
 }
 const eligible:Game[]=[];
 for(const game of unique.values()){
  if(game.variant==='checkers'){audit.checkers++;continue;}
  if(!['standard','chess','normal'].includes((tags(game.pgn).Variant||'Standard').toLowerCase())){audit.unsupported++;continue;}
  const side=owner(game,accounts);
  if(side==='ambiguous'){audit.ambiguous++;continue;}
  if(!side){audit.unmatched++;continue;}
  eligible.push(game);
 }
 return {eligible,audit};
}
export function outcome(game:Game,color:Color):Outcome{
 if(game.result==='1/2-1/2')return 'draw';
 if(game.result!=='1-0'&&game.result!=='0-1')return 'unknown';
 // Local play records 1-0 for the first mover, Black in English checkers.
 const first=game.variant==='checkers'?'black':'white';
 return (game.result==='1-0')===(color===first)?'win':'loss';
}
export function speedOf(game:Game):string{
 const tc=tags(game.pgn).TimeControl||'';
 if(/^\d+\/\d+$/.test(tc))return 'daily';
 const m=/^(\d+)(?:\+(\d+))?$/.exec(tc);if(!m)return 'unknown';
 const estimate=Number(m[1])+40*Number(m[2]||0);
 return estimate<180?'bullet':estimate<600?'blitz':estimate<1800?'rapid':'classical';
}
export function repertoireIndex(lines:Line[],color:Color){
 const index=new Map<string,Map<string,string>>();
 for(const line of lines){if(line.color!==color)continue;try{for(const m of parseLine(line.pgn).steps){if(m.color!==color)continue;const k=positionKey(m.before),moves=index.get(k)||new Map<string,string>();moves.set(m.uci,m.san);index.set(k,moves);}}catch{/* Other valid lines remain usable. */}}
 return index;
}
export function createIndex():Index{return {positions:new Map(),gaps:new Map(),matched:0,parsed:0,skipped:0,ambiguous:0,otherColor:0};}
export const OPENING_CACHE_PLIES=40;
export type OpeningMove={before:string;uci:string;san:string;color:'w'|'b'};
export function parseOpening(g:Game,limit=OPENING_CACHE_PLIES):OpeningMove[]|null{
 try{const chess=new Chess();chess.loadPgn(g.pgn);const variant=(chess.getHeaders().Variant||'Standard').toLowerCase();if(!['standard','chess','normal'].includes(variant))return null;const history=chess.history({verbose:true});if(!history.length||history[0].before!==DEFAULT_POSITION)return null;return history.slice(0,limit).map(m=>({before:m.before,uci:m.from+m.to+(m.promotion||''),san:m.san,color:m.color}));}catch{return null;}
}
export function addGame(index:Index,g:Game,filters:Filters,prepared:Map<string,Map<string,string>>,cached?:OpeningMove[]|null){
 if(g.variant==='checkers')return;
 const side=owner(g,filters.accounts);if(side==='ambiguous'){index.ambiguous++;return;}if(!side)return;
 if(side!==filters.color){index.otherColor++;return;}
 if(filters.speed!=='all'&&speedOf(g)!==filters.speed)return;
 index.matched++;
 try{
  const history=cached===undefined||filters.maxPlies>OPENING_CACHE_PLIES?parseOpening(g,Math.max(OPENING_CACHE_PLIES,filters.maxPlies)):cached;
  if(!history?.length)throw Error('Unsupported or invalid game');
  index.parsed++;const result=outcome(g,side),seen=new Set<string>();let flagged=false;const path:string[]=[];
  for(const [ply,m] of history.slice(0,filters.maxPlies).entries()){
   const key=positionKey(m.before),uci=m.uci;
   if(!seen.has(key)){
    seen.add(key);const pos=index.positions.get(key)||{...counts(),moves:new Map<string,MoveStats>()};tally(pos,result);
    const move=pos.moves.get(uci)||{...counts(),uci,san:m.san,examples:[]};tally(move,result);if(move.examples.length<10)move.examples.push({gameId:g.id,ply,fen:m.before});pos.moves.set(uci,move);index.positions.set(key,pos);
   }
   // Only flag the first gap in a game; a missing reply is not automatically an error.
   if(!flagged&&prepared.size&&((m.color==='w')===(side==='white'))){
    const expected=prepared.get(key);
    if(!expected?.has(uci)){
     const kind=expected?'deviation':'unprepared',id=kind+'|'+key+'|'+uci;
     const gap=index.gaps.get(id)||{...counts(),key:id,fen:m.before,played:m.san,expected:[...(expected?.values()||[])],kind,examples:[],path:[...path]};
     tally(gap,result);if(gap.examples.length<10)gap.examples.push({gameId:g.id,ply,fen:m.before});index.gaps.set(id,gap);flagged=true;
    }
   }
   path.push(m.san);
  }
 }catch{index.skipped++;}
}
export function buildIndex(games:Game[],filters:Filters,lines:Line[]):Index{const i=createIndex(),prepared=repertoireIndex(lines,filters.color),selection=selectPersonalGames(games,filters.accounts);i.ambiguous=selection.audit.ambiguous;for(const g of selection.eligible)addGame(i,g,filters,prepared);return i;}
