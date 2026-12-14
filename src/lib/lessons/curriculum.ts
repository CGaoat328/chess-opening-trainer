import {Chess,DEFAULT_POSITION} from 'chess.js';
import {parseLine,type Line} from '$lib/repertoire/model';
import {fingerprint,mastery,type DrillEvent} from '$lib/repertoire/mastery';
import {selectPersonalGames,owner,outcome,counts,type Account,type Counts} from '$lib/personal-explorer/index';
import type {Game} from '$lib/personal-history/history';
export const starters=[
 {id:'scotch',name:'Scotch Game — first decisions',color:'white',pgn:'1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 *',notes:'Open the centre and develop. This is one sample continuation, not a complete repertoire.'},
 {id:'alapin',name:'Sicilian — Alapin setup',color:'white',pgn:'1. e4 c5 2. c3 d5 3. exd5 Qxd5 4. d4 *',notes:'Prepare a central pawn advance; learn the responses to other Black moves separately.'},
 {id:'french',name:'French — Advance example',color:'white',pgn:'1. e4 e6 2. d4 d5 3. e5 c5 4. c3 *',notes:'Support the centre. Other French systems are equally available to study.'},
 {id:'caro-white',name:'Caro-Kann — Advance example',color:'white',pgn:'1. e4 c6 2. d4 d5 3. e5 Bf5 4. Nf3 *',notes:'Develop while maintaining the centre. One sample line only.'},
 {id:'scandi',name:'Scandinavian — capture and develop',color:'white',pgn:'1. e4 d5 2. exd5 Qxd5 3. Nc3 *',notes:'Develop a knight with tempo against the queen.'},
 {id:'caro-black',name:'Caro-Kann — classical setup',color:'black',pgn:'1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Bf5 *',notes:'Develop the light-square bishop outside the pawn chain.'},
 {id:'qgd',name:'Queen’s Gambit Declined — setup',color:'black',pgn:'1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 *',notes:'Maintain the centre, develop and prepare castling.'}
] as const;
export function starterLine(id:string,now=Date.now()):Line{
 const s=starters.find(x=>x.id===id);if(!s)throw Error('Unknown starter line.');
 return {id:'oct-starter-'+s.id+'-v1',name:s.name,color:s.color,pgn:s.pgn,notes:s.notes,createdAt:now,updatedAt:now};
}
export function existingStarter(lines:Line[],id:string){
 const s=starterLine(id);
 return lines.find(l=>{if(l.id===s.id)return true;try{return fingerprint(l)===fingerprint(s);}catch{return false;}});
}
export function curriculum(lines:Line[],events:DrillEvent[],games:Game[],accounts:Account[],now=Date.now()){
 const prepared=lines.flatMap(line=>{try{return [{line,stats:mastery(line,events,now)}];}catch{return [];}}).sort((a,b)=>Number(a.stats.due>now)-Number(b.stats.due>now)||Number(a.stats.attempts===0)-Number(b.stats.attempts===0)||a.stats.due-b.stats.due||a.line.name.localeCompare(b.line.name));
 const observed=new Map<string,{name:string;side:'white'|'black';counts:Counts}>();
 const {eligible}=selectPersonalGames(games,accounts);
 for(const g of eligible){
  const side=owner(g,accounts);if(side!=='white'&&side!=='black')continue;
  const name=g.opening||g.eco||'Unclassified',key=JSON.stringify([side,name]),row=observed.get(key)??{name,side,counts:counts()};
  const c=row.counts,r=outcome(g,side);c.games++;if(r==='win')c.wins++;else if(r==='loss')c.losses++;else if(r==='draw')c.draws++;else c.unknown++;
  observed.set(key,row);
 }
 return {prepared,due:prepared.filter(r=>r.stats.due<=now).length,observed:[...observed.values()].sort((a,b)=>b.counts.games-a.counts.games||a.name.localeCompare(b.name)),games:eligible.length};
}
