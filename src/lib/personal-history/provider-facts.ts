// SPDX-License-Identifier: GPL-3.0-or-later
import {Chess} from 'chess.js';
import {canonicalUrl,type Game,type ProviderFacts} from './history';
function object(v:unknown):Record<string,unknown>{return v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};}
export function validProviderFacts(value:unknown,game:Pick<Game,'id'|'url'|'source'|'variant'>):value is ProviderFacts{
 const v=object(value),keys=Object.keys(v);
 return game.variant!=='checkers'&&['chess.com','lichess'].includes(game.source)&&!!game.url&&game.id===game.url&&canonicalUrl(game.url)===game.url&&
 (game.source==='lichess'?game.url.startsWith('https://lichess.org/'):game.url.startsWith('https://www.chess.com/'))&&
 keys.length>0&&keys.every(k=>['rated','whiteBot','blackBot'].includes(k))&&
 (v.rated===undefined||typeof v.rated==='boolean')&&(v.whiteBot===undefined||v.whiteBot===true)&&(v.blackBot===undefined||v.blackBot===true);
}
export function attachProviderFacts(game:Game,source:'chess.com'|'lichess',raw:unknown):Game{
 const data=object(raw),facts:ProviderFacts={};
 if(game.source!==source)return game;
 if(typeof data.rated==='boolean')facts.rated=data.rated;
 const players=object(data.players);
 for(const side of ['white','black'] as const){
  const player=object(source==='lichess'?players[side]:data[side]),user=object(player.user);
  const username=source==='lichess'?user.name??user.id:player.username;
  const title=source==='lichess'?user.title:player.title;
  const namedBot=typeof username==='string'&&username.toLowerCase()===game[side].toLowerCase()&&title==='BOT';
  const ai=source==='lichess'&&typeof player.aiLevel==='number'&&Number.isInteger(player.aiLevel)&&player.aiLevel>=1&&player.aiLevel<=8;
  if(namedBot||ai)facts[side==='white'?'whiteBot':'blackBot']=true;
 }
 return validProviderFacts(facts,game)?{...game,providerFacts:facts}:game;
}
function sequence(pgn:string){
 const chess=new Chess();chess.loadPgn(pgn);
 const moves=chess.history({verbose:true});
 return JSON.stringify([moves[0]?.before??chess.fen(),moves.map(m=>m.from+m.to+(m.promotion??''))]);
}
/** Fill missing provider facts only. Original PGN, IDs and all local metadata stay intact. */
export function enrichProviderFacts(existing:Game,incoming:Game):Game{
 const facts=incoming.providerFacts;
 if(!facts||!validProviderFacts(facts,incoming)||existing.id!==incoming.id||existing.source!==incoming.source||existing.url!==incoming.url||existing.variant==='checkers'||existing.white.toLowerCase()!==incoming.white.toLowerCase()||existing.black.toLowerCase()!==incoming.black.toLowerCase()||existing.result!==incoming.result)return existing;
 const old=existing.providerFacts??{},merged={...facts,...old};
 if(Object.keys(merged).every(k=>merged[k as keyof ProviderFacts]===old[k as keyof ProviderFacts]))return existing;
 if(existing.pgn!==incoming.pgn){try{if(sequence(existing.pgn)!==sequence(incoming.pgn))return existing;}catch{return existing;}}
 return {...existing,providerFacts:merged};
}
