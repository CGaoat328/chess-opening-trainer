import {replay,notation,type Position} from './checkers';
import {rankMoves,material,type Difficulty} from './checkers-ai';
export type TurnReview={ply:number;played:string;best:string;bestPath:number[];score:number;bestScore:number;loss:number;side:'black'|'white';forced:boolean};
export function reviewTurn(position:Position,path:number[],ply:number,difficulty:Difficulty):TurnReview{
 const candidates=rankMoves(position,difficulty),played=candidates.find(c=>c.move.path.join(',')===path.join(','));
 if(!played||!candidates.length)throw Error('Cannot review illegal move');
 const best=candidates[0];return {ply,played:notation(played.move),best:notation(best.move),bestPath:best.move.path,score:played.score,bestScore:best.score,loss:Math.max(0,best.score-played.score),side:position.turn===1?'black':'white',forced:candidates.length===1};
}
export async function reviewCheckers(paths:number[][],difficulty:Difficulty,signal:{cancelled:boolean},onProgress:(done:number,total:number)=>void,fen?:string):Promise<TurnReview[]|null>{
 const states=replay(paths,fen),out:TurnReview[]=[];
 for(let i=0;i<paths.length;i++){if(signal.cancelled)return null;out.push(reviewTurn(states[i],paths[i],i,difficulty));onProgress(i+1,paths.length);await new Promise<void>(r=>setTimeout(r,0));}
 return signal.cancelled?null:out;
}
export function evaluationText(n:number){return Math.abs(n)>=100000?(n>0?'Black winning terminal line':'White winning terminal line'):(n/100).toFixed(2)+' (Black perspective)';}
export function staticEvaluation(p:Position){return material(p);}
