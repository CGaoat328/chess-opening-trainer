import {Chess,DEFAULT_POSITION} from 'chess.js';
import {parseEditorFen,editorFen,validateEditorPosition} from '$lib/board/editor';
export function playableStart(raw:string){
 if(raw.length>256)throw Error('Starting FEN is too long.');
 const position=parseEditorFen(raw),valid=validateEditorPosition(position);
 if(!valid.valid)throw Error(valid.message);
 const chess=new Chess(editorFen(position));
 if(chess.isGameOver())throw Error('Choose a position where play can continue.');
 return chess;
}
export function gameRoot(chess:Chess){return chess.history({verbose:true})[0]?.before??chess.fen();}
export function isCustomRoot(chess:Chess){return gameRoot(chess)!==DEFAULT_POSITION;}
