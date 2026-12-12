// SPDX-License-Identifier: GPL-3.0-or-later
export type Piece=0|1|2|-1|-2;
export type Side=1|-1;
export type Position={board:Piece[];turn:Side;result:string};
export type Move={path:number[];captures:number[]};
const dark=Array.from({length:64},(_,i)=>i).filter(i=>(Math.floor(i/8)+i%8)%2===1);
export const number=(i:number)=>dark.indexOf(i)+1;
const at=(r:number,c:number)=>r>=0&&r<8&&c>=0&&c<8?r*8+c:-1;
const directions=(p:Piece)=>Math.abs(p)===2?[-1,1]:[p>0?1:-1];
const crown=(p:Piece,i:number):Piece=>Math.abs(p)===1&&(p>0?i>=56:i<8)?(p*2) as Piece:p;
export function initial():Position{return {board:Array.from({length:64},(_,i)=>!dark.includes(i)?0:i<24?1:i>=40?-1:0),turn:1,result:'*'};}
function jumps(board:Piece[],i:number,p:Piece,path:number[],captures:number[]):Move[]{const out:Move[]=[];const r=Math.floor(i/8),c=i%8;for(const dr of directions(p))for(const dc of [-1,1]){const mid=at(r+dr,c+dc),to=at(r+2*dr,c+2*dc);if(mid<0||to<0||board[mid]*p>=0||board[to]!==0)continue;const b=board.slice();b[i]=0;b[mid]=0;b[to]=p;const next=[...path,to],taken=[...captures,mid];const further=crown(p,to)!==p?[]:jumps(b,to,p,next,taken);out.push(...(further.length?further:[{path:next,captures:taken}]));}return out;}
export function legal(s:Position):Move[]{if(s.result!=='*')return [];const captures:Move[]=[],quiet:Move[]=[];for(const i of dark){const p=s.board[i];if(p*s.turn<=0)continue;captures.push(...jumps(s.board,i,p,[i],[]));for(const dr of directions(p))for(const dc of [-1,1]){const to=at(Math.floor(i/8)+dr,i%8+dc);if(to>=0&&s.board[to]===0)quiet.push({path:[i,to],captures:[]});}}return captures.length?captures:quiet;}
export function play(s:Position,path:number[]):Position{const m=legal(s).find(m=>m.path.join(',')===path.join(','));if(!m)throw Error('Illegal checkers move');const b=s.board.slice(),from=path[0],to=path[path.length-1],p=b[from];b[from]=0;for(const i of m.captures)b[i]=0;b[to]=crown(p,to);const next:Position={board:b,turn:(-s.turn) as Side,result:'*'};if(!legal(next).length)next.result=s.turn===1?'1-0':'0-1';return next;}
export function notation(m:Move):string{return m.path.map(number).join(m.captures.length?'x':'-');}
export function replay(paths:number[][]):Position[]{const states=[initial()];for(const path of paths)states.push(play(states[states.length-1],path));return states;}