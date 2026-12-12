import type {Tree,Node} from './tree';
import {pathTo} from './tree';
export function browseLine(tree:Tree):Node[]{
 const line=pathTo(tree);let node=line.at(-1)!;
 while(node.children.length){node=tree.nodes[node.children[0]];line.push(node);}
 return line;
}
export type MoveRow={number:number;white?:Node;black?:Node};
export function moveRows(tree:Tree):MoveRow[]{
 const path=browseLine(tree),rows:MoveRow[]=[];
 for(let i=1;i<path.length;i++){
  const fields=path[i-1].fen.split(' '),number=Number(fields[5]),side=fields[1]==='w'?'white':'black';
  let row=rows.at(-1);if(!row||row.number!==number){row={number};rows.push(row);}row[side]=path[i];
 }
 return rows;
}
export function navigationTarget(tree:Tree,key:string):number|null{
 const n=tree.nodes[tree.current];
 if(key==='Home')return 0;
 if(key==='End')return browseLine(tree).at(-1)!.id;
 if(key==='ArrowLeft')return n.parent;
 if(key==='ArrowRight')return n.children[0]??null;
 if((key==='ArrowUp'||key==='ArrowDown')&&n.parent!==null){const siblings=tree.nodes[n.parent].children,i=siblings.indexOf(n.id);return siblings[i+(key==='ArrowUp'?-1:1)]??null;}
 return null;
}
