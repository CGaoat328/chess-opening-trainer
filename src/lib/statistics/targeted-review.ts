// SPDX-License-Identifier: GPL-3.0-or-later
import {Chess} from 'chess.js';
import {sha256,type Game} from '$lib/personal-history/history';
import {bookmarkKey,emptyGameOrganization,validateOrganization,type Bookmark,type Organization} from '$lib/game-organization/model';
import {parseStudy} from '$lib/analysis/study';
import type {Quality} from '$lib/bulk-analysis/model';
import type {ErrorExample} from './engine-metrics';
export type ReviewItem={gameId:string;fingerprint:string;mark:Bookmark;san:string;after:string;grade:string;loss:number;pgn:string};
export type ReviewPack={id:string;name:string;items:ReviewItem[];pgn:string;quality:Quality};
const quote=(s:string)=>s.replace(/[\x00-\x1f\x7f]/g,' ').replace(/\\/g,'\\\\').replace(/"/g,'\\"');
export async function prepareReview(label:string,quality:Quality,examples:ErrorExample[],read:(id:string)=>Promise<Game|undefined>):Promise<ReviewPack>{
 if(!examples.length||examples.length>5)throw Error('Choose a group with one to five verified study examples.');
 const seen=new Set<string>(),items:ReviewItem[]=[];
 for(const e of examples){
  const key=JSON.stringify([e.gameId,e.ply,e.side]);if(seen.has(key))continue;seen.add(key);
  const g=await read(e.gameId);
  if(!g||g.id!==e.gameId||g.variant==='checkers'||!['miss','mistake','blunder'].includes(e.quality)||!Number.isFinite(e.loss)||e.loss<0||e.loss>100||!Number.isInteger(e.ply)||e.ply<0)throw Error('A study example is invalid or no longer available.');
  const chess=new Chess();chess.loadPgn(g.pgn);const move=chess.history({verbose:true})[e.ply];
  if(!move||move.before!==e.before||move.after!==e.after||move.san!==e.san||move.color!==(e.side==='white'?'w':'b'))throw Error('Saved study example no longer matches the original move.');
  const mark:Bookmark={kind:'chess',ply:e.ply,fen:e.before,side:e.side};
  const headers=[['Event','Review · '+label.slice(0,60)],['White',g.white],['Black',g.black],['Result','*'],['SetUp','1'],['FEN',move.before]];
  // A chapter starts immediately before the actual mistake, not a claimed best answer.
  const text=headers.map(([k,v])=>'['+k+' "'+quote(v)+'"]').join('\n')+'\n\n{Review this position. Recorded move follows; not a best-move solution. Saved local report: '+quality+' ms; '+e.quality+'.}\n'+move.before.split(' ')[5]+(move.color==='w'?'. ':'... ')+move.san+' {Recorded '+e.quality+'; estimated win-model loss '+e.loss.toFixed(1)+' points.} *';
  parseStudy(text);
  items.push({gameId:g.id,fingerprint:await sha256(g.pgn),mark,san:move.san,after:move.after,grade:e.quality,loss:e.loss,pgn:text});
 }
 const digest=await sha256(JSON.stringify([label,quality,items.map(i=>[i.gameId,i.fingerprint,bookmarkKey(i.mark)]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))]));
 const safe=label.replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,40)||'Mistakes';
 return {id:'review-'+digest,name:'Review · '+safe+' · '+quality+' ms · '+digest.slice(0,8),items,pgn:items.map(i=>i.pgn).join('\n\n'),quality};
}
/** Save into existing organization metadata; never write the game or report. */
export async function applyReview(data:Organization,pack:ReviewPack,read:(id:string)=>Promise<Game|undefined>){
 for(const item of pack.items){
  const g=await read(item.gameId);
  if(!g||g.id!==item.gameId||await sha256(g.pgn)!==item.fingerprint)throw Error('A review game has changed. Prepare the collection again.');
 }
 if(!data.collections.some(c=>c.id===pack.id))data.collections.push({id:pack.id,name:pack.name});
 const map=new Map(data.games.map(r=>[r.id,r]));
 for(const item of pack.items){
  const row=map.get(item.gameId)??emptyGameOrganization(item.gameId);
  if(!row.collections.includes(pack.id))row.collections.push(pack.id);
  if(!row.bookmarks.some(mark=>bookmarkKey(mark)===bookmarkKey(item.mark)))row.bookmarks.push(item.mark);
  map.set(item.gameId,row);
 }
 data.games=[...map.values()];validateOrganization(data);
}
