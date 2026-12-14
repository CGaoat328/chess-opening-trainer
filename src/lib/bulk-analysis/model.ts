import {sha256,type Game} from '$lib/personal-history/history';
import type {PlayedMove,Color} from '$lib/game.svelte';
import type {GameReport} from '$lib/review/analyse';
export const VERSION=1;
export type Quality=100|300|800;
export type SavedReport={id:string;gameId:string;signature:string;quality:Quality;version:number;completedAt:number;report:GameReport;moves:PlayedMove[]};
export async function signature(g:Game):Promise<string>{return sha256(g.pgn);}
export function reportId(gameId:string,quality:Quality){return JSON.stringify([gameId,quality,VERSION]);}
export function validReport(r:SavedReport|undefined,sig:string,quality:Quality){return !!r&&r.version===VERSION&&r.signature===sig&&r.quality===quality&&r.report.evals.length===r.moves.length+1&&r.report.moves.length===r.moves.length;}
export function sideOf(m:PlayedMove):Color{return m.fenBefore.split(' ')[1]==='w'?'white':'black';}
