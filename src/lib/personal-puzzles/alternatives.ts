import {Chess} from 'chess.js';
import type {EvalResult} from '$lib/engine/engine';
import type {EvalScore} from '$lib/engine/uci';
import {solution,type Step} from './sequence';
export type Verdict={kind:'accepted';steps:Step[];message:string}|{kind:'inferior'|'uncertain';message:string};
const uncertain=(message:string):Verdict=>({kind:'uncertain',message});
const sign=(color:'white'|'black')=>color==='white'?1:-1;
function cp(s:EvalScore,color:'white'|'black'){return typeof s.cp==='number'&&Number.isFinite(s.cp)?s.cp*sign(color):undefined;}
function mate(s:EvalScore,color:'white'|'black'){return typeof s.mate==='number'&&Number.isInteger(s.mate)&&s.mate!==0?s.mate*sign(color):undefined;}
export function judgeAlternative(fen:string,color:'white'|'black',uci:string,remaining:number,result:EvalResult):Verdict{
 if(!Number.isInteger(remaining)||remaining<1||remaining>3)throw Error('Invalid remaining decisions');
 const c=new Chess(fen);if(c.turn()!==(color==='white'?'w':'b'))return uncertain('Wrong side to move.');
 try{if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci))return uncertain('Invalid move.');const m=c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});if(m.from+m.to+(m.promotion||'')!==uci)return uncertain('Invalid move.');}catch{return uncertain('Illegal move.');}
 if(c.isCheckmate())return {kind:'accepted',steps:solution({fen,color,best:uci,pv:[uci]},'single'),message:'Checkmate — this is a valid alternative.'};
 const best=result.lines[0],candidate=result.lines.find(l=>l.pv[0]===uci);
 if(!best||!candidate||best.pv[0]!==result.bestUci||!Number.isInteger(best.depth)||best.depth!<8||candidate.depth!==best.depth)return uncertain('The engine did not produce a comparable line for this move. No mistake counted.');
 const bMate=mate(best.score,color),aMate=mate(candidate.score,color),bCp=cp(best.score,color),aCp=cp(candidate.score,color);
 let accepted=false,inferior=false;
 if(bMate!==undefined||aMate!==undefined){
  if(bMate!==undefined&&bMate>0){accepted=aMate!==undefined&&aMate>0&&aMate<=bMate;inferior=aMate===undefined&&aCp!==undefined||aMate!==undefined&&aMate<0;}
  else if(bMate===undefined&&bCp!==undefined&&aMate!==undefined&&aMate<0)inferior=true;
 }else if(bCp!==undefined&&aCp!==undefined){const gap=bCp-aCp;accepted=gap>=0&&gap<=20;inferior=gap>=80;}
 if(!accepted)return inferior?{kind:'inferior',message:'The current engine search found a substantially stronger move. Try again.'}:uncertain('The engine result is not decisive enough to grade this alternative. No mistake counted.');
 let steps:Step[];
 try{steps=solution({fen,color,best:uci,pv:candidate.pv.slice(0,remaining*2-1)},remaining===1?'single':'continuation');}catch{return uncertain('No legal continuation was available. No mistake counted.');}
 if(steps.length!==remaining*2-1&&!new Chess(steps.at(-1)!.fen).isGameOver())return uncertain('The alternative has no complete stored continuation for this exercise. No mistake counted.');
 return {kind:'accepted',steps,message:'Accepted by the current engine search — a comparable alternative.'};
}
