/**
 * Hand-off from the trainer to the review viewer: "analyse this game".
 * Set before navigating to /review, consumed there (one-shot).
 */
import { oneShot } from '$lib/oneshot';
import type { Color, PlayedMove } from '$lib/game.svelte';
import type { ViewerGame } from './fetch';

export interface ReviewRequest {
	game: ViewerGame;
	moves: PlayedMove[];
	/** Show the board from this side's perspective (the side the user played). */
	orientation: Color;
 /** Optional selected half-move from the library. */
 ply?: number;
}

const channel = oneShot<ReviewRequest>();

export const setReviewRequest = channel.set;
export const takeReviewRequest = channel.take;

import {writeHandoff,readHandoff,clearHandoff} from '$lib/tab-handoff';
const reviewKey='oct:handoff:review:v1';
export type ReviewTransfer=ReviewRequest&{returnTo?:'train'|'analysis';practiceToken?:string};
export function stageReview(request:ReviewTransfer){return writeHandoff(sessionStorage,reviewKey,request);}
export function readReview(token:string){try{const value=readHandoff<ReviewTransfer>(sessionStorage,reviewKey,token);if(!value||!value.game||typeof value.game.pgn!=='string'||!Array.isArray(value.moves)||!['white','black'].includes(value.orientation))return null;return value;}catch{return null;}}
export function discardReview(token:string){clearHandoff(sessionStorage,reviewKey,token);}
