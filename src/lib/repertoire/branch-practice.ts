import {Chess,DEFAULT_POSITION} from 'chess.js';
import {positionKey} from '$lib/opening-catalogue/catalogue';
import {validateLine,type Line,type Color} from './model';
import type {OpeningMove} from '$lib/personal-explorer/index';
export type BranchNode={fen:string;children:Map<string,BranchEdge>;ends:string[]};
export type BranchEdge={uci:string;san:string;next:BranchNode};
export type BranchBook={root:BranchNode;color:Color;lineCount:number};
export type Frequencies=Map<string,Map<string,number>>;
const node=(fen:string):BranchNode=>({fen,children:new Map(),ends:[]});
export function branchBook(lines:Line[],color:Color,root=DEFAULT_POSITION):BranchBook{
 const book={root:node(root),color,lineCount:0};
 for(const line of lines){
  if(line.color!==color)continue;
  try{
   const parsed=validateLine(line);if(parsed.start!==root||parsed.steps.length>512)continue;
   let current=book.root;
   for(const m of parsed.steps){
    let edge=current.children.get(m.uci);
    if(!edge){edge={uci:m.uci,san:m.san,next:node(m.after)};current.children.set(m.uci,edge);}
    current=edge.next;
   }
   current.ends.push(line.name);book.lineCount++;
  }catch{/* Invalid records do not block other lines. */}
 }
 return book;
}
export function followBranch(book:BranchBook,path:string[]){
 let n=book.root;for(const uci of path){const edge=n.children.get(uci);if(!edge)return null;n=edge.next;}return n;
}
export function ownTurn(n:BranchNode,color:Color){return n.fen.split(' ')[1]===(color==='white'?'w':'b');}
export function addFrequencies(book:BranchBook,frequencies:Frequencies,moves:OpeningMove[]){
 const seen=new Set<string>();
 for(const m of moves){
  if((m.color==='w')===(book.color==='white'))continue;
  const key=positionKey(m.before);if(seen.has(key))continue;seen.add(key);
  const counts=frequencies.get(key);if(counts?.has(m.uci))counts.set(m.uci,counts.get(m.uci)!+1);
 }
}
export function frequencySlots(book:BranchBook):Frequencies{
 const out:Frequencies=new Map(),stack=[book.root];
 while(stack.length){const n=stack.pop()!;if(!ownTurn(n,book.color)&&n.children.size){const key=positionKey(n.fen),counts=out.get(key)||new Map<string,number>();for(const uci of n.children.keys())counts.set(uci,0);out.set(key,counts);}for(const e of n.children.values())stack.push(e.next);}
 return out;
}
export function opponentEdge(n:BranchNode,frequencies:Frequencies,mode:'common'|'varied',random=Math.random):BranchEdge|undefined{
 const counts=frequencies.get(positionKey(n.fen));
 const options=[...n.children.values()].sort((a,b)=>(counts?.get(b.uci)||0)-(counts?.get(a.uci)||0)||a.uci.localeCompare(b.uci));
 if(mode==='common'||!options.length)return options[0];
 // Uniformly vary among prepared choices, including those not yet observed.
 return options[Math.min(options.length-1,Math.max(0,Math.floor(random()*options.length)))];
}
export function advanceBranch(book:BranchBook,path:string[],frequencies:Frequencies,mode:'common'|'varied',random=Math.random){
 const next=[...path],start=followBranch(book,next);if(!start)throw Error('Position is outside the prepared move sequence.');let n:BranchNode=start;
 while(!ownTurn(n,book.color)&&n.children.size){
  const edge:BranchEdge=opponentEdge(n,frequencies,mode,random)!;next.push(edge.uci);n=edge.next;
 }
 return next;
}
export function branchAttempt(book:BranchBook,path:string[],uci:string,frequencies:Frequencies,mode:'common'|'varied',random=Math.random){
 const n=followBranch(book,path);if(!n||!ownTurn(n,book.color)||!n.children.has(uci))return null;
 return advanceBranch(book,[...path,uci],frequencies,mode,random);
}
export function branchNotation(book:BranchBook,path:string[]){
 const c=new Chess(book.root.fen);for(const uci of path)c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});return c.history({verbose:true}).map((m,i)=>{const fields=m.before.split(' ');return (m.color==='w'?fields[5]+'. ':i===0?fields[5]+'… ':'')+m.san;}).join(' ');
}
export function branchBack(book:BranchBook,path:string[],floor:number){
 for(let i=path.length-1;i>=floor;i--){const n=followBranch(book,path.slice(0,i));if(n&&ownTurn(n,book.color))return path.slice(0,i);}
 return path;
}
