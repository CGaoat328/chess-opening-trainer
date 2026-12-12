import {Chess,DEFAULT_POSITION} from 'chess.js';
import {positionKey} from '$lib/opening-catalogue/catalogue';
import {parseLine,type Line,type Color} from '$lib/repertoire/model';
import {repertoireIndex,type Index,type MoveStats} from './index';
export type Reply=MoveStats&{fen:string;path:string[];prepared:string[];lines:string[];positionGames:number};
export function replyCoverage(index:Index,lines:Line[],color:Color){
 const points=new Map<string,{fen:string;path:string[];lines:Set<string>}>();
 const prepared=repertoireIndex(lines,color);
 const mine=color==='white'?'w':'b';
 for(const l of lines){if(l.color!==color)continue;try{
  const parsed=parseLine(l.pgn);if(parsed.start!==DEFAULT_POSITION)continue;
  const positions=[parsed.start,...parsed.steps.map(m=>m.after)];
  for(let i=0;i<Math.min(positions.length,40);i++){
   const fen=positions[i];if(fen.split(' ')[1]===mine)continue;
   const key=positionKey(fen),prior=points.get(key);
   if(prior){prior.lines.add(l.name);if(i<prior.path.length){prior.fen=fen;prior.path=parsed.steps.slice(0,i).map(m=>m.uci);}}else points.set(key,{fen,path:parsed.steps.slice(0,i).map(m=>m.uci),lines:new Set([l.name])});
  }
 }catch{/* Invalid lines do not contribute. */}}
 const replies:Reply[]=[];
 for(const [key,p] of points){const pos=index.positions.get(key);if(!pos)continue;
  for(const m of pos.moves.values()){try{
   const c=new Chess(p.fen);c.move({from:m.uci.slice(0,2),to:m.uci.slice(2,4),promotion:m.uci[4]});
   if(c.isGameOver())continue;
   replies.push({...m,fen:c.fen(),path:[...p.path,m.uci],prepared:[...(prepared.get(positionKey(c.fen()))?.values()||[])].sort(),lines:[...p.lines].sort(),positionGames:pos.games});
  }catch{/* Ignore invalid observed moves. */}}
 }
 return replies.sort((a,b)=>Number(!!a.prepared.length)-Number(!!b.prepared.length)||b.games-a.games||a.san.localeCompare(b.san));
}
