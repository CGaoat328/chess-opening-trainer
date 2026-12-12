// SPDX-License-Identifier: GPL-3.0-or-later
import {Chess,DEFAULT_POSITION} from 'chess.js';
import type {PlayedMove} from '$lib/game.svelte';
export type Node={id:number;parent:number|null;fen:string;san:string;uci:string;nags?:number[];prefix?:string;children:number[]};
export type Tree={headers?:Record<string,string>;nodes:Node[];current:number};
export function createTree(fen=DEFAULT_POSITION):Tree{const c=new Chess(fen);return {nodes:[{id:0,parent:null,fen:c.fen(),san:'',uci:'',children:[]}],current:0};}
export function selectNode(t:Tree,id:number):Tree{if(!t.nodes[id])throw Error('Unknown analysis position');return {...t,current:id};}
export function addMove(t:Tree,uci:string):Tree{
 const parent=t.nodes[t.current],c=new Chess(parent.fen);
 const m=c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});
 const key=m.from+m.to+(m.promotion||'');
 const existing=parent.children.find(i=>t.nodes[i].uci===key);
 if(existing!==undefined)return selectNode(t,existing);
 const id=t.nodes.length,nodes=t.nodes.slice();
 nodes[parent.id]={...parent,children:[...parent.children,id]};
 nodes.push({id,parent:parent.id,fen:m.after,san:m.san,uci:key,children:[]});
 return {...t,nodes,current:id};
}
export function pathTo(t:Tree,id=t.current):Node[]{const path:Node[]=[];let n:Node|undefined=t.nodes[id];while(n){path.push(n);n=n.parent===null?undefined:t.nodes[n.parent];}return path.reverse();}
export function playedMoves(t:Tree):PlayedMove[]{const path=pathTo(t);return path.slice(1).map((n,i)=>({san:n.san,uci:n.uci,fenBefore:path[i].fen,fenAfter:n.fen}));}
export function fromPgn(pgn:string):Tree{const c=new Chess();c.loadPgn(pgn);const moves=c.history({verbose:true});let t=createTree(moves[0]?.before||c.fen());for(const m of moves)t=addMove(t,m.from+m.to+(m.promotion||''));return selectNode(t,0);}
export function label(n:Node,parent:Node):string{const [,turn,,,,number]=parent.fen.split(' ');return number+(turn==='w'?'. ':'… ')+n.san;}
export function pvSan(fen:string,pv:string[]):string[]{const c=new Chess(fen),result:string[]=[];for(const uci of pv){try{const m=c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});result.push(m.san);}catch{break;}}return result;}
