// SPDX-License-Identifier: GPL-3.0-or-later
export type PlayRules='standard'|'casual'|'tournament';
export function resolvePlayRules(value:unknown, paired=false):PlayRules {
 return paired?'tournament':value==='casual'||value==='tournament'?value:'standard';
}
export function playPermissions(rules:PlayRules, finished:boolean) {
 return {opening:finished,cards:finished||rules==='casual',undo:!finished&&rules==='casual',drawing:!finished&&rules==='casual',legalDots:rules!=='tournament',distance:rules==='casual',analysis:finished||rules==='casual'};
}
export function canLoadSavedAnalysis(game:{source:string;result:string;pgn:string;tournament?:unknown}){
 if(game.source!=='local'||game.result!=='*')return true;
 const header=game.pgn.match(/^\[PlayRules "(standard|casual|tournament)"\]\s*$/m)?.[1];
 return playPermissions(resolvePlayRules(header,!!game.tournament),false).analysis;
}
