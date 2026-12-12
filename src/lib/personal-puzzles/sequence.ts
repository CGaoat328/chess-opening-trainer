import {Chess} from 'chess.js';
import type {Puzzle} from './model';
export type PracticeMode='single'|'continuation';
export type Step={uci:string;san:string;fen:string};
export function solution(p:Pick<Puzzle,'fen'|'best'|'pv'|'color'>,mode:PracticeMode):Step[]{
 const c=new Chess(p.fen);
 if(c.turn()!==(p.color==='white'?'w':'b'))throw Error('Wrong puzzle side');
 const moves=mode==='continuation'&&p.pv[0]===p.best?p.pv.slice(0,5):[p.best],steps:Step[]=[];
 for(const uci of moves){
  if(c.isGameOver()||! /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci))break;
  try{const m=c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});if(m.from+m.to+(m.promotion||'')!==uci)break;steps.push({uci,san:m.san,fen:m.after});}catch{break;}
 }
 if(steps.length%2===0)steps.pop();
 if(!steps.length)throw Error('No legal stored solution');
 return steps;
}
export function advance(steps:Step[],cursor:number,uci:string){
 if(!Number.isInteger(cursor)||cursor<0||cursor>=steps.length||cursor%2!==0)throw Error('Invalid solution cursor');
 if(steps[cursor].uci!==uci)return {correct:false,cursor,solved:false};
 const next=Math.min(cursor+2,steps.length);
 return {correct:true,cursor:next,solved:next===steps.length};
}
