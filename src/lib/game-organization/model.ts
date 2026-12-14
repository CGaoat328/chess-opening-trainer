import { validateFen } from 'chess.js';
import { number,type Position } from '$lib/local-play/checkers';
import type { Game } from '$lib/personal-history/history';

export const organizationKey='oct.game-organization.v1';
export const maxOrganizationSize=512*1024;
export type Bookmark={
 kind:'chess'|'checkers';
 ply:number;
 fen:string;
 side:'white'|'black';
 branch?:number;
};
export type GameOrganization={
 id:string;
 title?:string;
 favourite:boolean;
 archived:boolean;
 tags:string[];
 collections:string[];
 bookmarks:Bookmark[];
};
export type Collection={id:string;name:string};
export type Organization={version:1;collections:Collection[];games:GameOrganization[]};
export const emptyOrganization=():Organization=>({version:1,collections:[],games:[]});
export const emptyGameOrganization=(id:string):GameOrganization=>({id,favourite:false,archived:false,tags:[],collections:[],bookmarks:[]});

function requireValid(condition:unknown):asserts condition{
 if(!condition)throw Error('Invalid game organization metadata.');
}
const record=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const cleanText=(value:unknown,max:number):value is string=>
 typeof value==='string'&&value.length>0&&value.length<=max&&value.trim()===value&&!/[\x00-\x1f\x7f]/.test(value);
const unique=(items:string[])=>new Set(items).size===items.length;
export const bookmarkKey=(mark:Bookmark)=>JSON.stringify([mark.kind,mark.branch??-1,mark.ply,mark.fen,mark.side]);

// Snapshot the playable squares and side to move, including terminal boards.
export function checkersBookmarkPosition(position:Position){
 return (position.turn===1?'B':'W')+':'+position.board.filter((_,i)=>number(i)>0).map(piece=>piece+2).join('');
}

function validBookmark(value:unknown):value is Bookmark{
 if(!record(value)||typeof value.fen!=='string'||value.fen.length>180||
    !Number.isSafeInteger(value.ply)||Number(value.ply)<0||Number(value.ply)>10000||
    (value.side!=='white'&&value.side!=='black'))return false;
 if(value.kind==='chess')return value.branch===undefined&&validateFen(value.fen).ok;
 if(value.kind!=='checkers'||(value.branch!==undefined&&(!Number.isSafeInteger(value.branch)||Number(value.branch)<-1)))return false;
 return /^[BW]:[0-4]{32}$/.test(value.fen);
}

export function validateOrganization(value:unknown):Organization{
 requireValid(record(value)&&value.version===1&&Array.isArray(value.collections)&&Array.isArray(value.games));
 requireValid(value.collections.length<=256&&value.games.length<=10000);
 const ids=new Set<string>();
 for(const item of value.collections){
  requireValid(record(item)&&cleanText(item.id,100)&&cleanText(item.name,80)&&!ids.has(item.id));
  ids.add(item.id);
 }
 const gameIds=new Set<string>();
 for(const item of value.games){
  requireValid(record(item)&&cleanText(item.id,1024)&&!gameIds.has(item.id)&&typeof item.favourite==='boolean'&&typeof item.archived==='boolean');
  requireValid(item.title===undefined||cleanText(item.title,100));
  gameIds.add(item.id);
  requireValid(Array.isArray(item.tags)&&item.tags.length<=32&&item.tags.every(tag=>cleanText(tag,40))&&unique(item.tags.map(tag=>tag.toLowerCase())));
  requireValid(Array.isArray(item.collections)&&item.collections.every(id=>typeof id==='string'&&ids.has(id))&&unique(item.collections));
  requireValid(Array.isArray(item.bookmarks)&&item.bookmarks.length<=40&&item.bookmarks.every(validBookmark)&&unique(item.bookmarks.map(bookmarkKey)));
 }
 requireValid(JSON.stringify(value).length<=maxOrganizationSize);
 return value as Organization;
}

export function decodeOrganization(raw:string|null){
 if(raw===null)return emptyOrganization();
 if(raw.length>maxOrganizationSize)throw Error('Game organization metadata exceeds the storage limit.');
 return validateOrganization(JSON.parse(raw));
}

export function mergeOrganization(local:Organization,source:Organization,incoming:Game[],eligible:Game[]){
 const existing=new Map(local.games.map(row=>[row.id,row]));
 const originals=new Map(eligible.map(game=>[game.id,game]));
 const sourceGames=new Map(incoming.map(game=>[game.id,game]));
 const knownCollections=new Set(local.collections.map(collection=>collection.id));
 const collections=source.collections.filter(collection=>!knownCollections.has(collection.id));
 let conflicts=0,skipped=0;
 const additions=source.games.filter(row=>{
  const prior=existing.get(row.id);
  if(prior){
   if(JSON.stringify(prior)!==JSON.stringify(row))conflicts++;
   return false;
  }
  const game=originals.get(row.id),original=sourceGames.get(row.id);
  if(!game||!original||game.pgn!==original.pgn||game.pdn!==original.pdn){
   skipped++;
   return false;
  }
  return true;
 });
 const value=validateOrganization({
  version:1,collections:[...local.collections,...collections],games:[...local.games,...additions]
 });
 return {value,collections:collections.length,organizedGames:additions.length,conflicts,skipped};
}
