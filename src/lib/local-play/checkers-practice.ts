// Reuse the review engine's legal full-turn comparisons. No new engine,
// persisted exercises, move grades or alteration of original games.
import {legal,type Position} from './checkers';
import {reviewTurn,type TurnReview} from './checkers-review';
import type {Difficulty} from './checkers-ai';
export function reviewSummary(report:TurnReview[],side:'all'|'black'|'white'){
 const rows=report.filter(r=>side==='all'||r.side===side),decisions=rows.filter(r=>!r.forced);
 return {turns:rows.length,forced:rows.length-decisions.length,best:decisions.filter(r=>r.loss===0).length,improvable:decisions.filter(r=>r.loss>0).length,examples:decisions.filter(r=>r.loss>0).sort((a,b)=>b.loss-a.loss||a.ply-b.ply)};
}
export function practiceOptions(position:Position,prefix:number[]){
 const candidates=legal(position).filter(m=>prefix.every((square,i)=>m.path[i]===square));
 return {targets:[...new Set(candidates.flatMap(m=>m.path.length>prefix.length?[m.path[prefix.length]]:[]))],complete:candidates.find(m=>m.path.length===prefix.length)};
}
export function checkPractice(position:Position,path:number[],ply:number,difficulty:Difficulty){
 // Compare both moves within one identical completed root search.
 return reviewTurn(position,path,ply,difficulty);
}
