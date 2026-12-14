// SPDX-License-Identifier: GPL-3.0-or-later
import {Chess,type Square} from 'chess.js';
export type DrawClaim='threefold'|'fifty-move';
export type ChessResult='*'|'1-0'|'0-1'|'1/2-1/2';
// chess.js canonical FEN omits an en-passant square unless capture is legal.
export function positionKey(fen:string){return fen.split(' ').slice(0,4).join(' ');}
function priorKeys(chess:Chess){return chess.history({verbose:true}).map(move=>positionKey(move.before));}
function countAt(keys:string[],fen:string){const key=positionKey(fen);return 1+keys.filter(k=>k===key).length;}
function halfmoves(fen:string){return Number(fen.split(' ')[4]);}
export function automaticResult(chess:Chess):ChessResult{
 if(chess.isCheckmate())return chess.turn()==='w'?'0-1':'1-0';
 if(chess.isStalemate()||chess.isInsufficientMaterial()||halfmoves(chess.fen())>=150||countAt(priorKeys(chess),chess.fen())>=5)return '1/2-1/2';
 return '*';
}
// Validate without changing the game or suggesting eligible moves.
export function legalIntendedMove(chess:Chess,intended:string){
 const move=intended.trim().toLowerCase();
 if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move))return undefined;
 return chess.moves({verbose:true}).find(m=>m.lan===move);
}
export function validateClaim(chess:Chess,claim:DrawClaim,intended=''){
 if(automaticResult(chess)!=='*')return false;
 let keys=priorKeys(chess),fen=chess.fen();
 const move=intended.trim().toLowerCase();
 if(move){
  if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move))return false;
  const copy=new Chess(fen);
  try{copy.move({from:move.slice(0,2) as Square,to:move.slice(2,4) as Square,promotion:move[4]});}catch{return false;}
  keys=[...keys,positionKey(fen)];fen=copy.fen();
 }
 return claim==='threefold'?countAt(keys,fen)>=3:halfmoves(fen)>=100;
}
// Only true for proven no-mate cases; other cases may need an arbiter.
export function definitelyCannotMate(chess:Chess,side:'white'|'black'){
 const color=side==='white'?'w':'b';
 return chess.isInsufficientMaterial()||!chess.board().flat().some(p=>p&&p.color===color&&p.type!=='k');
}
