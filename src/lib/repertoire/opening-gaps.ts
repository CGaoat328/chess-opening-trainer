// Exact-sequence preparation gaps from existing saved opening histories.
// No inference that a reply is theoretically strong or that a move is wrong.
import {Chess} from 'chess.js';
import type {OpeningMove} from '$lib/personal-explorer/index';
import {ownTurn,branchNotation,type BranchBook} from './branch-practice';
export type OpeningGap={key:string;path:string[];uci:string;san:string;count:number;gameId:string;ply:number;fen:string};
export function addOpeningGaps(book:BranchBook,gaps:Map<string,OpeningGap>,moves:OpeningMove[],gameId:string){
 if(!book.lineCount)return;
 let node=book.root;const path:string[]=[];
 for(const [i,m] of moves.slice(0,40).entries()){
  // Exact sequence only: do not treat an unprepared own decision as an
  // opponent gap or claim coverage across unrelated transpositions.
  if(m.before!==node.fen)return;
  const edge=node.children.get(m.uci);
  if(!edge){
   if(!ownTurn(node,book.color)){
    const key=JSON.stringify([...path,m.uci]),prior=gaps.get(key);
    if(prior)prior.count++;
    else {try{const c=new Chess(m.before),reply=c.move({from:m.uci.slice(0,2),to:m.uci.slice(2,4),promotion:m.uci[4]});gaps.set(key,{key,path:[...path],uci:m.uci,san:reply.san,count:1,gameId,ply:i+1,fen:reply.after});}catch{/* Ignore unusable cached moves. */}}
   }
   return;
  }
  path.push(m.uci);node=edge.next;
 }
}
export function rankedOpeningGaps(book:BranchBook,gaps:Map<string,OpeningGap>){
 return [...gaps.values()].sort((a,b)=>b.count-a.count||a.ply-b.ply||a.key.localeCompare(b.key)).slice(0,20).map(g=>({...g,context:branchNotation(book,g.path)}));
}
