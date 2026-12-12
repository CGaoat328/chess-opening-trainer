import {Chess} from 'chess.js';
export type Exercise={id:string;name:string;fen:string;color:'white'|'black';goal:'mate-one'|'convert'|'promote';tip:string};
export const exercises:Exercise[]=[
 {id:'queen-mate',name:'Queen mate in one',fen:'7k/5Q2/6K1/8/8/8/8/8 w - - 0 1',color:'white',goal:'mate-one',tip:'Use your king to protect the queen and close the escape squares.'},
 {id:'rook-mate',name:'Rook mate in one',fen:'7k/8/6K1/8/8/8/8/R7 w - - 0 1',color:'white',goal:'mate-one',tip:'The king covers the nearby escape squares; use the rook to check along the edge.'},
 {id:'queen-convert',name:'King and queen vs king',fen:'8/8/4k3/8/3K4/8/8/Q7 w - - 0 1',color:'white',goal:'convert',tip:'Restrict the defending king, bring your own king closer, and avoid stalemate.'},
 {id:'rook-convert',name:'King and rook vs king',fen:'8/8/4k3/8/3K4/8/8/R7 w - - 0 1',color:'white',goal:'convert',tip:'Use the rook to cut off ranks or files, then bring your king forward.'},
 {id:'black-rook',name:'King and rook vs king (Black)',fen:'r7/8/8/3k4/8/4K3/8/8 b - - 0 1',color:'black',goal:'convert',tip:'Build a smaller box around the defending king without leaving your rook capturable.'},
 {id:'pawn-promote',name:'Passed pawn promotion',fen:'8/4P3/4K3/8/8/8/8/k7 w - - 0 1',color:'white',goal:'promote',tip:'Reach the final rank. Promotion is the exercise goal, not proof of a won endgame.'}
];
export type Outcome='ongoing'|'success'|'failed'|'draw';
export function outcome(c:Chess,e:Exercise,attempted:boolean,promoted=false):Outcome{
 if(c.isCheckmate())return c.turn()===(e.color==='white'?'w':'b')?'failed':e.goal==='promote'&&!promoted?'failed':'success';
 if(e.goal==='promote'&&promoted)return 'success';
 if(c.isDraw())return 'draw';
 if(e.goal==='mate-one'&&attempted)return 'failed';
 return 'ongoing';
}
export function matingMoves(fen:string){const c=new Chess(fen);return c.moves({verbose:true}).filter(m=>m.san.endsWith('#')).map(m=>m.from+m.to+(m.promotion||''));}
