import {Chess} from 'chess.js';
import type {Puzzle} from './model';
const names:Record<string,string>={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
const points:Record<string,number>={p:1,n:3,b:3,r:5,q:9,k:0};
export type LessonStep={san:string;fen:string;fact:string;uci:string};
export function lessonLine(fen:string,ucis:string[],limit=6):LessonStep[]{
 const c=new Chess(fen),out:LessonStep[]=[];
 for(const uci of ucis.slice(0,limit)){try{
  if(c.isGameOver()||! /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci))break;
  const m=c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});if(m.from+m.to+(m.promotion||'')!==uci)break;
  const facts=[(m.color==='w'?'White':'Black')+' moves the '+names[m.piece]+' from '+m.from+' to '+m.to];
  if(m.captured)facts.push('captures a '+names[m.captured]);if(m.promotion)facts.push('promotes to '+names[m.promotion]);if(c.isCheckmate())facts.push('checkmate');else if(c.isCheck())facts.push('check');else if(c.isStalemate())facts.push('stalemate');
  out.push({san:m.san,fen:c.fen(),fact:facts.join('; ')+'.',uci});
 }catch{break;}}
 return out;
}
function material(fen:string,color:'white'|'black'){const mine=color==='white'?'w':'b';return new Chess(fen).board().flat().reduce((n,p)=>p?n+(p.color===mine?1:-1)*points[p.type]:n,0);}
export function lesson(p:Puzzle){
 const best=lessonLine(p.fen,p.pv[0]===p.best?p.pv:[p.best]);
 const original=p.playedUci?lessonLine(p.fen,[p.playedUci,...p.refutation],7):[];
 const delta=(line:LessonStep[])=>line.length?material(line.at(-1)!.fen,p.color)-material(p.fen,p.color):null;
 return {best,original,bestMaterial:delta(best),originalMaterial:delta(original)};
}
