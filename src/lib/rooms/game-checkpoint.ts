import {Chess} from 'chess.js';
import {initial,play} from '../local-play/checkers';
import {pathTo,createTree,addMove} from '../analysis/tree';
import type {Snapshot} from './protocol';

type Common={version:1;orientation:'white'|'black'};
export type GameCheckpoint=Common&({mode:'play';moves:string[]}|{mode:'checkers';paths:number[][]});
const limit=12000;
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);

export function replayChess(moves:string[]){
 const c=new Chess();let tree=createTree();
 for(const uci of moves){
  if(c.isGameOver())throw Error('Checkpoint contains moves after the game ended.');
  const m=c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});
  if(m.from+m.to+(m.promotion??'')!==uci)throw Error('Checkpoint requires explicit legal promotion.');
  tree=addMove(tree,uci);
 }
 if(c.isGameOver())throw Error('Only unfinished games can be recovered.');
 return tree;
}

export function replayCheckers(paths:number[][]){
 let position=initial();
 for(const path of paths)position=play(position,path);
 if(position.result!=='*')throw Error('Only unfinished games can be recovered.');
 return position;
}

// The file is a deliberately narrow, versioned transfer format, not an
// authoritative server snapshot. Reconstruct every position from legal moves.
export function validateGameCheckpoint(input:unknown):GameCheckpoint{
 if(!record(input)||input.version!==1||(input.orientation!=='white'&&input.orientation!=='black'))throw Error('Invalid game checkpoint.');
 const common:Common={version:1,orientation:input.orientation};
 let result:GameCheckpoint;
 if(input.mode==='play'){
  if(!Array.isArray(input.moves)||input.moves.length>512||!input.moves.every(m=>typeof m==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)))throw Error('Invalid chess checkpoint moves.');
  result={...common,mode:'play',moves:[...input.moves]};
 }else if(input.mode==='checkers'){
  if(!Array.isArray(input.paths)||input.paths.length>2048||!input.paths.every(p=>Array.isArray(p)&&p.length>=2&&p.length<=13&&p.every(i=>Number.isInteger(i)&&i>=0&&i<64)))throw Error('Invalid checkers checkpoint paths.');
  result={...common,mode:'checkers',paths:input.paths.map(p=>[...p])};
 }else throw Error('Unsupported checkpoint activity.');
 // Reject unexpected fields, including tokens, rather than retaining them.
 const keys=Object.keys(result);
 if(Object.keys(input).some(k=>!keys.includes(k)))throw Error('Unexpected checkpoint fields.');
 if(new TextEncoder().encode(JSON.stringify(result)).length>limit)throw Error('Checkpoint exceeds the room transfer limit.');
 if(result.mode==='play')replayChess(result.moves);else replayCheckers(result.paths);
 return result;
}

export function readGameCheckpoint(text:string){
 if(new TextEncoder().encode(text).length>limit)throw Error('Checkpoint file exceeds the room transfer limit.');
 return validateGameCheckpoint(JSON.parse(text));
}

export function makeGameCheckpoint(s:Snapshot):GameCheckpoint{
 if(s.result!=='*')throw Error('Completed games belong in My Games.');
 const common:Common={version:1,orientation:s.orientation};
 if(s.mode==='play'){
  if(s.tree.nodes[0].fen!==new Chess().fen())throw Error('Only standard-start games can be recovered.');
  return validateGameCheckpoint({...common,mode:'play',moves:pathTo(s.tree).slice(1).map(n=>n.uci)});
 }
 if(s.mode==='checkers'&&s.checkers)return validateGameCheckpoint({...common,mode:'checkers',paths:s.checkers.paths});
 throw Error('Only unfinished two-player chess or checkers games can be recovered.');
}
