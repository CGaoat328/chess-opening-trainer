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
export function replay(paths:number[][],fen?:string):Position[]{const states=[startPosition(fen)];for(const path of paths)states.push(play(states[states.length-1],path));return states;}
export function startPosition(fen?:string):Position{
 if(fen===undefined)return initial();
 const parts=fen.replace(/\.$/,'').split(':');
 if(parts.length!==3||!['B','W'].includes(parts[0])||!/^([BW])$/.test(parts[1][0]??'')||
    !/^([BW])$/.test(parts[2][0]??'')||parts[1][0]===parts[2][0])throw Error('Invalid checkers FEN');
 const board:Piece[]=Array(64).fill(0);
 for(const part of parts.slice(1)){
  const side=part[0]==='B'?1:-1;
  let count=0;
  for(const token of part.slice(1).split(',')){
   const m=/^(K?)([1-9]\d?)(?:-([1-9]\d?))?$/.exec(token);
   if(!m)throw Error('Invalid checkers piece');
   const first=Number(m[2]),last=Number(m[3]??m[2]);
   if(last<first||last>32)throw Error('Invalid checkers range');
   for(let n=first;n<=last;n++){
    const square=dark[n-1];
    if(board[square]||++count>12||(!m[1]&&crown(side,square)!==side))throw Error('Invalid checkers placement');
    board[square]=(side*(m[1]?2:1)) as Piece;
   }
  }
 }
 const state:Position={board,turn:parts[0]==='B'?1:-1,result:'*'};
 if(!legal(state).length)throw Error('Checkers FEN has no legal moves');
 return state;
}

// WCDF 1.32.1–2: claims are prospective for repetition and retrospective
// for 40 moves by each side without a man advancing or any capture.
export function drawClaims(states:Position[]){
 const current=states.at(-1)!;
 if(current.result!=='*')return {quiet:false,repeat:[] as string[]};
 const key=(s:Position)=>s.turn+':'+s.board.join(',');
 const occurrences=new Map<string,number>();
 let quiet=0;
 for(const [i,s] of states.entries()){
  const k=key(s);
  occurrences.set(k,(occurrences.get(k)??0)+1);
  if(!i)continue;
  const before=states[i-1].board;
  const progress=before.some((piece,j)=>piece!==0&&piece!==s.board[j]&&
   (Math.abs(piece)===1||piece*states[i-1].turn<0));
  quiet=progress?0:quiet+1;
 }
 const repeat=legal(current).filter(m=>(occurrences.get(key(play(current,m.path)))??0)>=2).map(notation);
 return {quiet:quiet>=80,repeat};
}

/** Compose the existing English-checkers PDN FEN subset. An editor may
 * temporarily hold an invalid arrangement; only playable roots are exported. */
export function positionFen(s:Position):string{
 if(s.board.length!==64||s.turn!==1&&s.turn!==-1||s.result!=='*'||s.board.some((p,i)=>![0,1,2,-1,-2].includes(p)||p!==0&&!number(i)))throw Error('Invalid checkers board');
 const list=(side:Side)=>dark.flatMap(i=>s.board[i]*side>0?[(Math.abs(s.board[i])===2?'K':'')+number(i)]:[]).join(',');
 const fen=(s.turn===1?'B':'W')+':B'+list(1)+':W'+list(-1);
 startPosition(fen);
 return fen;
}
export function playableCheckersStart(raw:string):string{
 if(raw.length>256)throw Error('Checkers FEN is too long');
 return positionFen(startPosition(raw.trim()));
}
export function checkersMovetext(paths:number[][],fen?:string){
 const states=replay(paths,fen),offset=states[0].turn===-1?1:0;
 return paths.map((path,i)=>{
  const move=legal(states[i]).find(m=>m.path.join(',')===path.join(','))!;
  const ply=i+offset,lead=ply%2===0?Math.floor(ply/2+1)+'. ':i===0?'1... ':'';
  return lead+notation(move);
 }).join(' ');
}
