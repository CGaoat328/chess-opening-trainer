import {Chess} from 'chess.js';
export type Lesson={id:string;name:string;fen:string;instruction:string;hint:string;accepted:string[]};
export const lessons:Lesson[]=[
 {id:'pawn',name:'Pawn: move forward',fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',instruction:'Move the pawn on e2 forward two squares to e4. Pawns move straight ahead but capture diagonally.',hint:'Select e2, then e4.',accepted:['e2e4']},
 {id:'knight',name:'Knight: jump in an L',fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',instruction:'Move the knight on b1 to c3. A knight can jump over other pieces.',hint:'Two squares forward and one to the right.',accepted:['b1c3']},
 {id:'bishop',name:'Bishop: diagonal capture',fen:'7k/8/8/5p2/8/8/2B5/K7 w - - 0 1',instruction:'Capture the black pawn with your bishop. Bishops travel along diagonals.',hint:'The bishop on c2 can capture on f5.',accepted:['c2f5']},
 {id:'rook',name:'Rook: straight capture',fen:'7k/8/p7/8/8/8/R7/K7 w - - 0 1',instruction:'Capture the black pawn with your rook. Rooks move along ranks and files.',hint:'Move from a2 to a6.',accepted:['a2a6']},
 {id:'queen',name:'Queen: combine rook and bishop',fen:'7k/8/8/5p2/8/8/2Q5/K7 w - - 0 1',instruction:'Capture the black pawn with the queen. She moves straight or diagonally.',hint:'Move from c2 to f5.',accepted:['c2f5']},
 {id:'king',name:'King: one safe square',fen:'7k/7p/8/8/8/8/8/KN6 w - - 0 1',instruction:'Move your king from a1 to a2. The king moves one square and may not enter check.',hint:'Move the king one square forward.',accepted:['a1a2']},
 {id:'pawn-capture',name:'Pawn: diagonal capture',fen:'7k/8/8/3p4/4P3/8/8/K7 w - - 0 1',instruction:'Capture the black pawn on d5 with your white pawn. Unlike checkers, a pawn captures by moving onto the occupied square.',hint:'Move e4 to d5.',accepted:['e4d5']},
 {id:'castle',name:'Castling: protect the king',fen:'4k3/8/8/8/8/8/8/4K2R w K - 0 1',instruction:'Castle kingside by moving the king two squares toward the rook. The rook moves automatically.',hint:'Move e1 to g1.',accepted:['e1g1']},
 {id:'en-passant',name:'En passant',fen:'7k/8/8/3pP3/8/8/8/K7 w - d6 0 2',instruction:'Black just played d7–d5. Capture that pawn en passant immediately, as if it had stopped on d6.',hint:'Move e5 to d6.',accepted:['e5d6']},
 {id:'promote',name:'Pawn promotion',fen:'7k/4P3/8/8/8/8/8/K7 w - - 0 1',instruction:'Move the pawn to the last rank and choose a queen. A pawn can promote to queen, rook, bishop or knight.',hint:'Move e7 to e8, then choose Q.',accepted:['e7e8q']},
 {id:'mate',name:'Checkmate: finish the game',fen:'7k/5Q2/6K1/8/8/8/8/8 w - - 0 1',instruction:'Checkmate the black king in one move. Checkmate means the king is attacked and has no legal escape.',hint:'The white king protects g7; try Qg7#.',accepted:[]}
];
export function attemptLesson(l:Lesson,uci:string){
 const c=new Chess(l.fen);
 try{if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci))return {correct:false,fen:l.fen};const m=c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});if(m.from+m.to+(m.promotion||'')!==uci)return {correct:false,fen:l.fen};const correct=l.id==='mate'?c.isCheckmate():l.accepted.includes(uci);return {correct,fen:correct?c.fen():l.fen};}catch{return {correct:false,fen:l.fen};}
}
export function lessonHint(l:Lesson){return l.id==='mate'?new Chess(l.fen).moves({verbose:true}).find(m=>m.san.endsWith('#'))?.lan:l.accepted[0];}
