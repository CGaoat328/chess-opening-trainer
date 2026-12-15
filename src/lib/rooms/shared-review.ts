import {Chess} from 'chess.js';
import {canLoadSavedAnalysis} from '../local-play/play-policy';
import {createTree,addMove,selectNode} from '../analysis/tree';
import {parseStudy} from '../analysis/study';
import {prepareStudyRecovery,type StudyRecovery} from './study-recovery';
import type {Game} from '../personal-history/history';
import type {Workspace} from '../analysis/workspace';

export const SHARED_REVIEW_MAX_BYTES=13000;
export type SharedReview={version:1;kind:'oct-shared-review';study:StudyRecovery};

export function makeSharedReview(workspace:Workspace):SharedReview{
 const study=prepareStudyRecovery({...workspace,name:'Shared game review'});
 return {version:1,kind:'oct-shared-review',study};
}

// Main-line review from an original saved game: deliberately no player names,
// account IDs, site links, clocks, comments, or other PGN metadata.
export function shareHistoricalGame(game:Game,ply:number,orientation:'white'|'black'):SharedReview{
 if(game.variant==='checkers')throw Error('Shared game review currently supports chess only.');
 if(!canLoadSavedAnalysis(game))throw Error('Finish the unassisted game before sharing its review.');
 const c=new Chess();c.loadPgn(game.pgn);
 const moves=c.history({verbose:true});
 if(!Number.isSafeInteger(ply)||ply<0||ply>moves.length||moves.length>512)throw Error('Invalid review selection or game length.');
 let tree=createTree(moves[0]?.before??c.fen());
 for(const m of moves)tree=addMove(tree,m.from+m.to+(m.promotion??''));
 tree=selectNode(tree,ply);
 return makeSharedReview({id:'transfer',name:'Shared game review',notes:'',createdAt:0,updatedAt:0,orientation,tree});
}

export function readSharedReview(raw:string):StudyRecovery{
 if(new TextEncoder().encode(raw).length>SHARED_REVIEW_MAX_BYTES)throw Error('Shared review exceeds the transfer limit.');
 const x=JSON.parse(raw);
 if(!x||x.version!==1||x.kind!=='oct-shared-review'||Object.keys(x).some(k=>!['version','kind','study'].includes(k)))throw Error('Invalid shared review.');
 const s=x.study;
 if(!s||Object.keys(s).some(k=>!['name','seed','studyPath','studyOrientation'].includes(k))||s.name!=='Shared game review'||typeof s.seed!=='string'||s.seed.length>10000||
 !Array.isArray(s.studyPath)||s.studyPath.length>512||!s.studyPath.every((m:unknown)=>typeof m==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m))||
 !['white','black'].includes(s.studyOrientation))throw Error('Invalid review data.');
 const parsed=parseStudy(s.seed);
 let current=0;
 for(const uci of s.studyPath){
  const next=parsed.tree.nodes[current].children.find(i=>parsed.tree.nodes[i].uci===uci);
  if(next===undefined)throw Error('Review selection is not in the game.');
  current=next;
 }
 const tree=selectNode(parsed.tree,current);
 // Regenerate through the existing loss-checked recovery pipeline. This strips
 // any supplied source headers before the user creates a room.
 return prepareStudyRecovery({id:'transfer',name:'Shared game review',notes:'',createdAt:0,updatedAt:0,orientation:s.studyOrientation,...parsed,tree});
}
