// SPDX-License-Identifier: GPL-3.0-or-later
import {legal,play,type Move,type Position} from './checkers';
export type Difficulty='easy'|'medium'|'hard';
const WIN=100000;
export function material(s:Position):number {
 if(s.result==='1-0')return WIN;
 if(s.result==='0-1')return -WIN;
 if(s.result!=='*')return 0;
 return s.board.reduce<number>((score,p,i)=>{if(!p)return score;const row=Math.floor(i/8),col=i%8;const advance=p>0?row:7-row;const center=(row>=2&&row<=5&&col>=2&&col<=5)?5:0;return score+Math.sign(p)*(Math.abs(p)===2?175+center:100+advance*3+center);},0);
}
export function rankMoves(s:Position,difficulty:Difficulty='medium'):{move:Move;score:number}[]{
 const moves=legal(s);if(!moves.length)return [];
 const depth={easy:1,medium:3,hard:5}[difficulty],limit={easy:1000,medium:6000,hard:18000}[difficulty];let nodes=0;
 function search(p:Position,d:number,alpha:number,beta:number):number{
  nodes++;if(d<=0||p.result!=='*'||nodes>=limit)return material(p);
  const options=legal(p);if(!options.length)return p.turn===1?-WIN:WIN;
  let value=p.turn===1?-Infinity:Infinity;
  for(const move of options){const score=search(play(p,move.path),d-1,alpha,beta);if(p.turn===1){value=Math.max(value,score);alpha=Math.max(alpha,value);}else{value=Math.min(value,score);beta=Math.min(beta,value);}if(beta<=alpha||nodes>=limit)break;}
  return value;
 }
 // Iterative deepening: only use a depth after every root option was evaluated.
 let scored=moves.map(move=>({move,score:s.turn*material(play(s,move.path))}));
 for(let d=2;d<=depth;d++){const next:typeof scored=[];for(const move of moves){if(nodes>=limit)break;next.push({move,score:s.turn*search(play(s,move.path),d-1,-Infinity,Infinity)});}if(next.length!==moves.length||nodes>=limit)break;scored=next;}
 return scored.sort((a,b)=>b.score-a.score);
}
export function chooseMove(s:Position,difficulty:Difficulty='medium',random=Math.random):Move|null{
 const scored=rankMoves(s,difficulty);if(!scored.length)return null;const best=scored[0].score;const pool=scored.filter(x=>x.score>=best-(difficulty==='easy'?35:0));return pool[Math.min(pool.length-1,Math.floor(Math.max(0,random())*pool.length))].move;
}
