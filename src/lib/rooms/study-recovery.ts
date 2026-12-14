import {validateWorkspace,type Workspace} from '../analysis/workspace';
import {studyPgn,parseStudy} from '../analysis/study';
import {pathTo} from '../analysis/tree';
import type {RoomSettings} from './protocol';

export type StudyRecovery={name:string;seed:string;studyPath:string[];studyOrientation:'white'|'black'};

/** Prepare an explicitly selected local workspace for a NEW shared study.
 * No workspace ID, private workspace-level notes, headers or room tokens are sent.
 * Position comments and drawings are intentionally part of the shared study.
 */
export function prepareStudyRecovery(input:Workspace):StudyRecovery{
 const w=validateWorkspace(input);
 if(w.tree.nodes.length>2048)throw Error('This workspace exceeds the shared room tree limit.');
 const seed=studyPgn({tree:{nodes:w.tree.nodes,current:w.tree.current},comments:w.comments??{},annotations:w.annotations??{}});
 const studyPath=pathTo(w.tree).slice(1).map(n=>n.uci);
 const settings:RoomSettings={seed,studyPath,studyOrientation:w.orientation};
 if(seed.length>10000||new TextEncoder().encode(JSON.stringify(settings)).length>12000)throw Error('This workspace is too large for shared-room recovery. Open it in local analysis instead.');
 // PGN can normalize comments and represent drawing directives. Verify that the
 // complete legal tree, branch ordering, glyphs, introductions and annotations
 // survive the export; refuse a lossy transfer rather than silently dropping data.
 const parsed=parseStudy(seed);
 function equivalent(a:number,b:number):boolean{
  const left=w.tree.nodes[a],right=parsed.tree.nodes[b];
  if(left.fen!==right.fen||left.uci!==right.uci||left.san!==right.san||
   JSON.stringify(left.nags??[])!==JSON.stringify(right.nags??[])||
   (left.prefix??'')!==(right.prefix??'')||
   (w.comments?.[a]??'')!==(parsed.comments[b]??'')||
   left.children.length!==right.children.length)return false;
  const marks=(v:typeof w.annotations, id:number)=>(v?.[id]??[]).map(m=>[m.orig,m.dest??'',m.brush].join(':')).sort();
  if(JSON.stringify(marks(w.annotations,a))!==JSON.stringify(marks(parsed.annotations,b)))return false;
  return left.children.every((id,i)=>equivalent(id,right.children[i]));
 }
 if(!equivalent(0,0))throw Error('This workspace cannot be shared without changing its annotations. Keep the original in local analysis.');
 return {name:w.name,seed,studyPath,studyOrientation:w.orientation};
}
