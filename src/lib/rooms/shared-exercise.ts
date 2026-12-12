import {Chess} from 'chess.js';
import {solution} from '../personal-puzzles/sequence';
import type {Puzzle} from '../personal-puzzles/model';

export const SHARED_EXERCISE_MAX_BYTES=2048;
export type SharedExercise={version:1;fen:string;expected:string;prompt:string;orientation:'white'|'black'};

export function validateSharedExercise(input:unknown):SharedExercise{
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid shared exercise.');
 const e=input as Record<string,unknown>;
 if(Object.keys(e).some(k=>!['version','fen','expected','prompt','orientation'].includes(k))||
 e.version!==1||typeof e.fen!=='string'||e.fen.length>128||
 typeof e.expected!=='string'||! /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(e.expected)||
 typeof e.prompt!=='string'||!e.prompt.trim()||e.prompt.length>200||
 (e.orientation!=='white'&&e.orientation!=='black'))throw Error('Invalid shared exercise.');
 const c=new Chess(e.fen),fen=c.fen(),orientation=c.turn()==='w'?'white':'black';
 if(e.orientation!==orientation||c.isGameOver())throw Error('Exercise must start at a playable position with the moving side facing the board.');
 const m=c.move({from:e.expected.slice(0,2),to:e.expected.slice(2,4),promotion:e.expected[4]});
 if(m.from+m.to+(m.promotion??'')!==e.expected)throw Error('Exercise must specify a legal move including promotion.');
 return {version:1,fen,expected:e.expected,prompt:e.prompt.trim(),orientation};
}

/** Intentionally excludes game identity, original move, analysis scores,
 * complete engine PV and all review/scheduling information. */
export function sharePersonalExercise(p:Pick<Puzzle,'fen'|'best'|'pv'|'color'>):SharedExercise{
 const first=solution(p,'single')[0];
 return validateSharedExercise({version:1,fen:p.fen,expected:first.uci,prompt:'Find the recorded recommended move',orientation:p.color});
}

export function readSharedExercise(text:string):SharedExercise{
 if(new TextEncoder().encode(text).length>SHARED_EXERCISE_MAX_BYTES)throw Error('Shared exercise exceeds the transfer limit.');
 return validateSharedExercise(JSON.parse(text));
}
