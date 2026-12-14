import {Chess} from 'chess.js';
import {solution,type PracticeMode,type Step} from './sequence';
import type {Puzzle} from './model';
import {validReviewEvent,type ReviewEvent} from './events';
export const puzzleDraftKey='oct.personal-puzzle-draft.v1';
export type PuzzleDraft={version:1;id:string;puzzleId:string;fingerprint:string;mode:PracticeMode;checkAlternatives:boolean;moves:string[];cursor:number;wrong:number;hints:number;hint:number;alternatives:number;solved:boolean;revealed:boolean;pending:ReviewEvent|null};
const count=(x:unknown,max=Number.MAX_SAFE_INTEGER):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0&&x<=max;
export function puzzleFingerprint(p:Puzzle,mode:PracticeMode){return JSON.stringify([p.id,p.fen,p.color,p.quality,solution(p,mode).map(s=>s.uci)]);}
export function decodePuzzleDraft(raw:string|null):PuzzleDraft|null{
 if(raw===null)return null;
 const x:unknown=JSON.parse(raw);if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Invalid paused puzzle.');
 const d=x as Record<string,unknown>;
 if(d.version!==1||typeof d.id!=='string'||!d.id||d.id.length>100||typeof d.puzzleId!=='string'||!d.puzzleId||typeof d.fingerprint!=='string'||!['single','continuation'].includes(String(d.mode))||typeof d.checkAlternatives!=='boolean'||!Array.isArray(d.moves)||![1,3,5].includes(d.moves.length)||!d.moves.every(m=>typeof m==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m))||!count(d.cursor,d.moves.length)||!count(d.wrong)||!count(d.hints)||!count(d.hint,2)||Number(d.hint)>Number(d.hints)||!count(d.alternatives,3)||typeof d.solved!=='boolean'||typeof d.revealed!=='boolean'||d.solved&&d.revealed||(d.solved||d.revealed)!==(d.cursor===d.moves.length)||!d.solved&&!d.revealed&&Number(d.cursor)%2!==0||(d.pending!==null&&!validReviewEvent(d.pending)))throw Error('Invalid paused puzzle. Existing data was not overwritten.');
 return d as PuzzleDraft;
}
export function restorePuzzle(d:PuzzleDraft,p:Puzzle):Step[]{
 if(d.puzzleId!==p.id||d.fingerprint!==puzzleFingerprint(p,d.mode))throw Error('The verified puzzle solution has changed. Start a fresh exercise.');
 const original=solution(p,d.mode);
 if(d.moves.length>original.length||d.mode==='single'&&d.moves.length!==1||(!d.alternatives&&JSON.stringify(d.moves)!==JSON.stringify(original.map(s=>s.uci)))||d.alternatives&&!d.checkAlternatives||d.alternatives>Math.ceil(d.cursor/2))throw Error('Invalid saved solution path.');
 const c=new Chess(p.fen),steps:Step[]=[];
 for(const uci of d.moves){
  if(c.isGameOver())throw Error('Saved solution continues after game end.');
  const m=c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});if(m.from+m.to+(m.promotion||'')!==uci)throw Error('Invalid saved promotion.');
  steps.push({uci,san:m.san,fen:m.after});
 }
 if(d.pending){const e=d.pending;if(!d.solved&&!d.revealed||e.id!==d.id||e.puzzleId!==p.id||e.solved!==d.solved||e.wrong!==d.wrong||e.hints!==d.hints||e.mode!==d.mode||e.decisions!==Math.ceil(steps.length/2)||e.alternatives!==d.alternatives||!d.solved&&e.grade!=='again'||(d.wrong>0||d.hints>0)&&['good','easy'].includes(e.grade))throw Error('Invalid saved review request.');}
 return steps;
}
export function sameReview(a:ReviewEvent,b:ReviewEvent){return a.id===b.id&&a.puzzleId===b.puzzleId&&a.at===b.at&&a.grade===b.grade&&a.solved===b.solved&&a.wrong===b.wrong&&a.hints===b.hints&&a.mode===b.mode&&a.decisions===b.decisions&&a.alternatives===b.alternatives;}
