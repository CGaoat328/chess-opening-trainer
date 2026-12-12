import {validTags} from './study';
import {Chess} from 'chess.js';
import {validMarks,type Mark} from './annotations';
import type {Tree} from './tree';
export type Workspace={id:string;name:string;notes:string;createdAt:number;updatedAt:number;orientation:'white'|'black';tree:Tree;comments?:Record<string,string>;annotations?:Record<string,Mark[]>};
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const time=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0&&x<=8640000000000000;
const integer=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
export function validateWorkspace(x:unknown):Workspace{
 if(!record(x)||typeof x.id!=='string'||!x.id||x.id.length>100||typeof x.name!=='string'||!x.name.trim()||x.name.length>160||typeof x.notes!=='string'||x.notes.length>20000||!time(x.createdAt)||!time(x.updatedAt)||x.updatedAt<x.createdAt||(x.orientation!=='white'&&x.orientation!=='black')||!record(x.tree))throw Error('Invalid analysis workspace');
 const t=x.tree;
 if(t.headers!==undefined&&!validTags(t.headers))throw Error('Invalid study headers');
 if(!Array.isArray(t.nodes)||!t.nodes.length||t.nodes.length>10000||!integer(t.current)||t.current>=t.nodes.length)throw Error('Invalid workspace tree size or selection');
 const nodes=t.nodes,depths:number[]=[],expected:number[][]=nodes.map(()=>[]),seen=new Set<string>();
 for(let i=0;i<nodes.length;i++){
  const n=nodes[i];
  if(!record(n)||n.id!==i||typeof n.fen!=='string'||typeof n.san!=='string'||typeof n.uci!=='string'||!Array.isArray(n.children)||!n.children.every(integer))throw Error('Invalid variation node');
  if(n.nags!==undefined&&(!i||!Array.isArray(n.nags)||n.nags.length>32||!n.nags.every(v=>integer(v)&&v<=255)))throw Error('Invalid annotation glyphs');
  if(n.prefix!==undefined&&(!i||typeof n.prefix!=='string'||n.prefix.length>2000))throw Error('Invalid variation introduction');
  if(i===0){if(n.parent!==null||n.san!==''||n.uci!==''||new Chess(n.fen).fen()!==n.fen)throw Error('Invalid workspace root');depths.push(0);continue;}
  if(!integer(n.parent)||n.parent>=i||! /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(n.uci))throw Error('Invalid variation parent or move');
  const key=n.parent+'|'+n.uci;if(seen.has(key))throw Error('Duplicate sibling move');seen.add(key);
  const depth=depths[n.parent]+1;if(depth>512)throw Error('Workspace exceeds 512-ply branch limit');depths.push(depth);
  const c=new Chess(nodes[n.parent].fen),m=c.move({from:n.uci.slice(0,2),to:n.uci.slice(2,4),promotion:n.uci[4]});
  if(m.after!==n.fen||m.san!==n.san||m.from+m.to+(m.promotion||'')!==n.uci)throw Error('Workspace move does not match position');
  expected[n.parent].push(i);
 }
 for(let i=0;i<nodes.length;i++)if(JSON.stringify(nodes[i].children)!==JSON.stringify(expected[i]))throw Error('Invalid variation child links');
 if(x.annotations!==undefined){if(!record(x.annotations)||Object.keys(x.annotations).length>nodes.length)throw Error('Invalid workspace annotations');let total=0;for(const [key,marks] of Object.entries(x.annotations)){if(!/^(0|[1-9]\d*)$/.test(key)||Number(key)>=nodes.length||!validMarks(marks))throw Error('Invalid position annotations');total+=marks.length;if(total>20000)throw Error('Too many workspace annotations');}}
 if(x.comments!==undefined){
  if(!record(x.comments))throw Error('Invalid workspace comments');
  let total=0;
  for(const [id,text] of Object.entries(x.comments)){
   if(!/^(0|[1-9]\d*)$/.test(id)||Number(id)>=nodes.length||typeof text!=='string'||text.length>2000)throw Error('Invalid position comment');
   total+=text.length;
   if(total>200000)throw Error('Position comments exceed 200,000 characters');
  }
 }
 return x as unknown as Workspace;
}
export function decodeWorkspaces(raw:string):Workspace[]{
 const x:unknown=JSON.parse(raw);if(!Array.isArray(x))throw Error('Invalid workspace collection');
 const rows=x.map(validateWorkspace);if(new Set(rows.map(w=>w.id)).size!==rows.length)throw Error('Duplicate workspace IDs');return rows;
}
