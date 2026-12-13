import {Chess} from 'chess.js';
export type Lesson={id:string;name:string;fen:string;instruction:string;hint:string;accepted:string[]};
export const firstGameBasics=[
 {title:'Set up the board',text:'Put a light square in the bottom-right corner. On each back row, place rook, knight, bishop, queen, king, bishop, knight, rook from White’s left to right. Each queen starts on her own colour. Put eight pawns in front of each back row.'},
 {title:'Take turns',text:'White goes first. Move one piece per turn. You can capture an opponent’s piece by moving onto its square. You cannot land on your own piece. Most pieces cannot jump over other pieces; the knight can.'},
 {title:'Win by checkmate',text:'Protect your king and attack the other king. Check means your king is under attack. You must make it safe. Checkmate means there is no legal way out of check: the game ends immediately. Kings are never captured.'},
 {title:'A game can also be a draw',text:'Stalemate means the player to move has no legal move but is not in check. That is a draw, not a win. Other draw rules include repeated positions and too many moves without a capture or pawn move.'}
];
export const coreLessonIds=['pawn','knight','bishop','rook','queen','king','pawn-capture','escape-check','mate'] as const;
export const specialLessonIds=['castle','en-passant','promote'] as const;
export const lessons:Lesson[]=[
 {id:'pawn',name:'Pawn: move forward',fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',instruction:'Pawns move straight forward one square if it is empty. On their first move, they may move two squares if both are empty. White moves toward the top of this board; Black toward the bottom. Move the white pawn in front of the king two squares.',hint:'Select e2, then e4.',accepted:['e2e4']},
 {id:'knight',name:'Knight: jump in an L',fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',instruction:'The knight moves in an L: two squares in one direction, then one sideways. It can jump over other pieces. Move the left white knight two squares forward and one to the right.',hint:'Two squares forward and one to the right.',accepted:['b1c3']},
 {id:'bishop',name:'Bishop: diagonal capture',fen:'7k/8/8/5p2/8/8/2B5/K7 w - - 0 1',instruction:'The bishop moves any distance diagonally along empty squares and stays on the same square colour. Capture the black pawn with your bishop.',hint:'The bishop on c2 can capture on f5.',accepted:['c2f5']},
 {id:'rook',name:'Rook: straight capture',fen:'7k/8/p7/8/8/8/R7/K7 w - - 0 1',instruction:'The rook moves any distance in a straight line, up, down, left or right, along empty squares. Capture the black pawn with your rook.',hint:'Move from a2 to a6.',accepted:['a2a6']},
 {id:'queen',name:'Queen: combine rook and bishop',fen:'7k/8/8/5p2/8/8/2Q5/K7 w - - 0 1',instruction:'The queen combines the rook and bishop: any distance straight or diagonally, without jumping. Capture the black pawn with your queen.',hint:'Move from c2 to f5.',accepted:['c2f5']},
 {id:'king',name:'King: one safe square',fen:'7k/7p/8/8/8/8/8/KN6 w - - 0 1',instruction:'The king moves one square in any direction, but cannot move onto an attacked square. Move your king one square forward.',hint:'Move the king one square forward.',accepted:['a1a2']},
 {id:'pawn-capture',name:'Pawn: diagonal capture',fen:'7k/8/8/3p4/4P3/8/8/K7 w - - 0 1',instruction:'Capture the black pawn on d5 with your white pawn. Unlike checkers, a pawn captures by moving onto the occupied square.',hint:'Move e4 to d5.',accepted:['e4d5']},
 {id:'escape-check',name:'Check: save the king',fen:'4r2k/8/8/8/8/8/8/4K3 w - - 0 1',instruction:'The black rook attacks your king along the file. This is check. Move your king to any safe square. In a game you may also block the attack or capture the attacker when legal.',hint:'Step sideways, away from the rook’s line.',accepted:['e1d1','e1f1','e1d2','e1f2']},
 {id:'mate',name:'Checkmate: finish the game',fen:'7k/5Q2/6K1/8/8/8/8/8 w - - 0 1',instruction:'Checkmate the black king in one move. Checkmate means the king is attacked and has no legal escape.',hint:'The white king protects g7; try Qg7#.',accepted:[]},
 {id:'castle',name:'Castling: protect the king',fen:'4k3/8/8/8/8/8/8/4K2R w K - 0 1',instruction:'Castling moves the king two squares toward a rook, then the rook crosses over. Neither piece may have moved, the path must be empty, and the king cannot start in, cross through or end in check. Try kingside castling.',hint:'Move e1 to g1.',accepted:['e1g1']},
 {id:'en-passant',name:'En passant',fen:'7k/8/8/3pP3/8/8/8/K7 w - d6 0 2',instruction:'Black just moved its pawn two squares from d7 to d5, beside your pawn. On this turn only, you may capture it as if it had moved just one square. Move your pawn diagonally to d6.',hint:'Move e5 to d6.',accepted:['e5d6']},
 {id:'promote',name:'Pawn promotion',fen:'7k/4P3/8/8/8/8/8/K7 w - - 0 1',instruction:'When a pawn reaches the farthest rank, it must become a queen, rook, bishop or knight of its own colour. Move your pawn to the last rank and choose a queen.',hint:'Move e7 to e8, then choose Q.',accepted:['e7e8q']}
];
export function attemptLesson(l:Lesson,uci:string){
 const c=new Chess(l.fen);
 try{if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci))return {correct:false,fen:l.fen};const m=c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});if(m.from+m.to+(m.promotion||'')!==uci)return {correct:false,fen:l.fen};const correct=l.id==='mate'?c.isCheckmate():l.accepted.includes(uci);return {correct,fen:correct?c.fen():l.fen};}catch{return {correct:false,fen:l.fen};}
}
export function lessonHint(l:Lesson){return l.id==='mate'?new Chess(l.fen).moves({verbose:true}).find(m=>m.san.endsWith('#'))?.lan:l.accepted[0];}
