/**
 * Hand-off from the review viewer to the trainer: "practice this position".
 * Set before navigating to /train, read there (and cleared on leaving practice).
 */
import { oneShot } from '$lib/oneshot';
import type { PlayedMove } from '$lib/game.svelte';

export interface PracticeRequest {
	fen: string;
	/** Human context, e.g. "vnz0r - Rsihag, move 21". ASCII only — it ends up in PGN tags. */
	label: string;
	/** Moves that led to `fen`, so the trainer can show/browse them (view-only). */
	moves?: PlayedMove[];
}

const channel = oneShot<PracticeRequest>();

export const setPractice = channel.set;
export const getPractice = channel.peek;
export const clearPractice = channel.clear;

import { Chess } from 'chess.js';
import {writeHandoff,readHandoff,clearHandoff} from '$lib/tab-handoff';
const practiceKey='oct:handoff:practice:v1';
export type PracticeTransfer=PracticeRequest&{returnTo?:'analysis'|'review';reviewToken?:string};
export function validatePracticeTransfer(request:PracticeTransfer):PracticeTransfer{
 if(typeof request.fen!=='string'||typeof request.label!=='string'||request.label.length>1000)throw Error('Invalid practice request.');
 const target=new Chess(request.fen).fen(),moves=request.moves??[];
 if(!Array.isArray(moves)||moves.length>512)throw Error('Practice history is too long.');
 const chess=new Chess(moves[0]?.fenBefore??target);
 for(const m of moves){
  if(chess.fen()!==m.fenBefore)throw Error('Practice history is discontinuous.');
  const played=chess.move({from:m.uci.slice(0,2),to:m.uci.slice(2,4),promotion:m.uci[4]});
  if(played.san!==m.san||played.after!==m.fenAfter)throw Error('Practice history differs from the recorded move.');
 }
 if(chess.fen()!==target)throw Error('Practice history does not reach the requested position.');
 return request;
}
export function stagePractice(request:PracticeTransfer){return writeHandoff(sessionStorage,practiceKey,validatePracticeTransfer(request));}
export function readPractice(token:string){try{const value=readHandoff<PracticeTransfer>(sessionStorage,practiceKey,token);return value?validatePracticeTransfer(value):null;}catch{return null;}}
export function discardPractice(token:string){clearHandoff(sessionStorage,practiceKey,token);}
