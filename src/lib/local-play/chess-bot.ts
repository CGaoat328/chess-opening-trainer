// SPDX-License-Identifier: GPL-3.0-or-later
import {linePatterns} from '$lib/trainer/line-patterns';
import {Chess,type Square} from 'chess.js';
import type {EvalScore} from '$lib/engine/uci';
export const BOT_RATINGS=[400,600,800,1000,1200,1400,1600,1800,2000,2200,2400,2600,2800] as const;
export const BOT_STYLES=[
 {id:'balanced',label:'Balanced',icon:'⚖',description:'Mixes sound moves and varied choices.'},
 {id:'attacking',label:'Attacking',icon:'⚔',description:'Prefers checks, captures and king pressure.'},
 {id:'tactical',label:'Tactical',icon:'♞',description:'Looks for pins, discovered checks and skewers.'},
 {id:'defensive',label:'Defensive',icon:'⛨',description:'Prefers king safety and fewer immediate threats.'},
 {id:'positional',label:'Positional',icon:'♙',description:'Prefers development and central squares.'},
 {id:'counterattack',label:'Counterattacking',icon:'↪',description:'Prefers active replies to checks and threats.'},
 {id:'endgame',label:'Endgame specialist',icon:'♔',description:'Prefers sound exchanges and pawn advancement in simplified positions.'}
] as const;
export type BotStyle=typeof BOT_STYLES[number]['id'];
export type BotConfig={rating:number;style:BotStyle};
export type Candidate={score:EvalScore;pv:string[];depth?:number};
export function readBotConfig(headers:Record<string,string|undefined>):BotConfig|undefined{
 const rating=Number(headers.BotTarget),style=headers.BotStyle;
 if(!Number.isInteger(rating)||rating<400||rating>2800||!BOT_STYLES.some(s=>s.id===style))return undefined;
 return {rating,style:style as BotStyle};
}
export function legacyRating(difficulty:'easy'|'medium'|'hard'){return {easy:600,medium:1200,hard:1800}[difficulty];}
export function legacyDifficulty(rating:number){return rating<=800?'easy':rating<=1400?'medium':'hard';}
export function botBudget(rating:number){return {multiPv:rating<=1000?12:rating<=1800?8:5,movetimeMs:rating<=1000?350:rating<=1800?500:700};}
function moveValue(score:EvalScore,sign:number){
 if(score.mate!==undefined&&Number.isFinite(score.mate)&&score.mate!==0)return Math.sign(score.mate)*sign*(100000-Math.min(1000,Math.abs(score.mate)));
 return Number.isFinite(score.cp)?sign*score.cp!:null;
}
const central=new Set(['d4','d5','e4','e5','c3','f3','c6','f6']);
function styleValue(fen:string,pv:string[],style:BotStyle){
 if(style==='tactical'){
  const patterns=linePatterns(fen,pv);
  return patterns.some(p=>p==='absolute-pin'||p==='discovered-check'||p==='king-skewer')?2:0;
 }
 const uci=pv[0];
 const c=new Chess(fen),side=c.turn(),inCheck=c.isCheck();
 const m=c.move({from:uci.slice(0,2) as Square,to:uci.slice(2,4) as Square,promotion:uci[4]});
 const check=c.isCheck(),castle=m.san.startsWith('O-O'),capture=!!m.captured;
 const replies=c.moves({verbose:true});
 const threats=replies.filter(r=>r.san.includes('+')||r.san.includes('#')).length;
 const takes=replies.filter(r=>r.captured).length;
 const centralMove=central.has(m.to),develop=(m.piece==='n'||m.piece==='b')&&(m.from[1]===(side==='w'?'1':'8'));
 const pieceCount=c.board().flat().filter(p=>p&&p.type!=='k'&&p.type!=='p').length;
 switch(style){
  case 'attacking':return (check?2:0)+(capture?1.4:0)+(centralMove?.4:0);
  case 'defensive':return (castle?2:0)-Math.min(threats,5)*.7-Math.min(takes,6)*.2;
  case 'positional':return (centralMove?1.2:0)+(develop?1.5:0)+(castle?1:0);
  case 'counterattack':return (inCheck&&capture?2:0)+(check?1.2:0)+(capture?.7:0)-Math.min(threats,5)*.3;
  case 'endgame':return (capture?1:0)+(pieceCount<=6&&m.piece==='p'?1.6:0)+(pieceCount<=6&&m.piece==='k'&&centralMove?1:0);
  default:return 0;
 }
}
// Evaluation budgets and style preferences are heuristic, not calibrated human Elo.
// Never choose a losing forced mate when a non-mating alternative is known.
export function chooseBotMove(fen:string,lines:readonly Candidate[],config:BotConfig,random=Math.random):string|null{
 const c=new Chess(fen),legal=new Set(c.moves({verbose:true}).map(m=>m.lan)),sign=c.turn()==='w'?1:-1;
 const seen=new Set<string>();
 const candidates=lines.flatMap(l=>{const uci=l.pv[0],value=moveValue(l.score,sign);if(!uci||!legal.has(uci)||value===null||seen.has(uci))return [];seen.add(uci);return [{uci,value,pv:l.pv}];}).sort((a,b)=>b.value-a.value||a.uci.localeCompare(b.uci));
 if(!candidates.length)return null;
 const best=candidates[0];if(Math.abs(best.value)>90000)return best.uci;
 const weakness=Math.max(0,Math.min(1,(2800-config.rating)/2400));
 const margin=25+Math.round(650*weakness**1.7),temperature=8+180*weakness**1.5;
 const pool=candidates.filter(m=>m.value>=best.value-margin&&m.value>-90000);
 const weights=pool.map(m=>Math.exp((m.value-best.value)/temperature+(config.style==='balanced'?0:styleValue(fen,m.pv,config.style)*(.4+weakness))));
 let pick=Math.max(0,Math.min(.999999,random()))*weights.reduce((a,b)=>a+b,0);
 for(let i=0;i<pool.length;i++){pick-=weights[i];if(pick<=0)return pool[i].uci;}
 return pool.at(-1)?.uci??best.uci;
}
