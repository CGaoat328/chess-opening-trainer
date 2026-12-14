// SPDX-License-Identifier: GPL-3.0-or-later
import {Chess,DEFAULT_POSITION} from 'chess.js';
import {editorFen,parseEditorFen,validateEditorPosition} from '$lib/board/editor';
import {createTree,pathTo,type Tree,type Node} from './tree';
import {toggleMark,type Mark} from './annotations';

export type Study={tree:Tree;comments:Record<string,string>;annotations:Record<string,Mark[]>};
const symbols=['','!','?','!!','??','!?','?!'];
const results=['*','1-0','0-1','1/2-1/2'];
const colors={G:'green',Y:'yellow',R:'red',B:'blue'} as const;

export function validTags(value:unknown):value is Record<string,string>{
 return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length<=128&&
  Object.entries(value).every(([k,v])=>/^[A-Za-z0-9_]+$/.test(k)&&k.length<=80&&typeof v==='string'&&v.length<=4096&&!/[\r\n]/.test(v)&&(k!=='Result'||results.includes(v)));
}

export function createStudyTree(fen:string):Tree{
 const position=parseEditorFen(fen),validation=validateEditorPosition(position);
 if(!validation.valid)throw Error(validation.message);
 return createTree(editorFen(position));
}

export function parseStudy(raw:string):Study{
 if(raw.length>4_000_000)throw Error('PGN too large for one analysis workspace');
 const headers:Record<string,string>=Object.create(null);
 const tags=/\s*\[([A-Za-z0-9_]+)\s+"((?:[^"\\\r\n]|\\.)*)"\s*\]/y;
 let offset=0;
 for(let m=tags.exec(raw);m;m=tags.exec(raw)){
  if(Object.hasOwn(headers,m[1]))throw Error('Repeated PGN tag');
  headers[m[1]]=m[2].replace(/\\(["\\])/g,'$1');
  offset=tags.lastIndex;
 }
 if(!validTags(headers)||headers.SetUp!==undefined&&headers.SetUp!==(headers.FEN?'1':'0'))throw Error('Invalid PGN headers or missing setup');
 const tree=headers.FEN?createStudyTree(headers.FEN):createTree();
 tree.headers=headers;
 const comments:Study['comments']={},annotations:Study['annotations']={};
 const stack:{resume:number;start:number}[]=[];
 let current=0,finished=false,total=0,prefix='';
 function comment(body:string){
  total+=body.length+1;
  if(total>200000)throw Error('Too much comment text');
  if(stack.at(-1)?.start===current){
   prefix=[prefix,body].filter(Boolean).join('\n');
   if(prefix.length>2000)throw Error('Variation introduction too long');
   return;
  }
  const text=body.replace(/\[%(cal|csl)\s+([^\]]+)\]/g,(original,kind,items:string)=>{
   const codes=items.split(',').map(s=>s.trim());
   if(!codes.every(c=>kind==='cal'?/^[GRBY][a-h][1-8][a-h][1-8]$/.test(c)&&c.slice(1,3)!==c.slice(3):/^[GRBY][a-h][1-8]$/.test(c)))return original;
   for(const c of codes){
    const mark:Mark={orig:c.slice(1,3),brush:colors[c[0] as keyof typeof colors],...(c.length===5?{dest:c.slice(3)}:{})};
    const old=annotations[current]??[];
    if(old.length>=128||old.some(m=>m.orig===mark.orig&&m.dest===mark.dest))throw Error('Duplicate or excessive PGN drawings');
    annotations[current]=toggleMark(old,mark);
   }
   return '';
  }).trim();
  if(text)comments[current]=[comments[current],text].filter(Boolean).join('\n');
  if(comments[current]?.length>2000)throw Error('Position comment too long');
 }
 const tokens=/\s+|\{[^}]*\}|;[^\r\n]*|[()]|\d+\.{1,3}|\.\.\.|\$\d+|[^\s{}();$]+/gy;
 tokens.lastIndex=offset;
 let marks=0;
 while(offset<raw.length){
  const m=tokens.exec(raw);
  if(!m)throw Error('Unclosed or unexpected PGN delimiter');
  offset=tokens.lastIndex;
  let word=m[0];
  if(!word.trim())continue;
  if(word.startsWith('{')||word.startsWith(';')){
   comment(word.startsWith('{')?word.slice(1,-1):word.slice(1));continue;
  }
  if(finished)throw Error('Load one game at a time');
  if(/^\d+\.+$/.test(word)||word==='...')continue;
  const node=tree.nodes[current];
  if(word==='('){
   if(node.parent===null||stack.length>=512||stack.at(-1)?.start===current)throw Error('Invalid variation start');
   stack.push({resume:current,start:node.parent});current=node.parent;continue;
  }
  if(word===')'){
   const frame=stack.pop();
   if(!frame||frame.start===current)throw Error('Invalid variation end');
   current=frame.resume;continue;
  }
  if(results.includes(word)){
   if(stack.length||headers.Result&&headers.Result!==word)throw Error('Conflicting PGN result');
   headers.Result=word;finished=true;continue;
  }
  const glyph=word.match(/[!?]+$/)?.[0];
  const nag=word.startsWith('$')?Number(word.slice(1)):glyph?symbols.indexOf(glyph):undefined;
  if(glyph)word=word.slice(0,-glyph.length);
  if(word&&!word.startsWith('$')){
   if(tree.nodes.length>=10000||word.length>32||pathTo(tree,current).length>512)throw Error('Invalid move or workspace limit exceeded');
   const move=new Chess(node.fen).move(word.replace(/^0-0-0/,'O-O-O').replace(/^0-0/,'O-O'),{strict:true});
   const uci=move.from+move.to+(move.promotion??'');
   if(node.children.some(id=>tree.nodes[id].uci===uci))throw Error('Repeated variation move');
   const id=tree.nodes.length;
   node.children.push(id);
   tree.nodes.push({id,parent:current,children:[],uci,san:move.san,fen:move.after,...(prefix?{prefix}:{})});
   current=id;prefix='';
  }
  if(nag!==undefined){
   if(!current||stack.at(-1)?.start===current||nag<0||nag>255)throw Error('Invalid annotation glyph');
   const list=tree.nodes[current].nags??=[];
   if(list.length>=32)throw Error('Too many glyphs');
   list.push(nag);
  }
 }
 for(const group of Object.values(annotations))marks+=group.length;
 if(marks>20000||stack.length||(!current&&!headers.FEN&&!headers.Result))throw Error('Incomplete or oversized PGN');
 return {tree,comments,annotations};
}

export function studyPgn({tree,comments,annotations}:Study){
 const root=tree.nodes[0],tags:Record<string,string>={Event:'Analysis',...tree.headers};
 const result=tags.Result??'*';
 tags.Result=result;
 if(root.fen!==DEFAULT_POSITION){tags.SetUp='1';tags.FEN=root.fen;}
 else{delete tags.FEN;delete tags.SetUp;}
 const lines=Object.entries(tags).map(([k,v])=>'['+k+' "'+v.replace(/["\\]/g,'\\$&')+'"]');
 function brace(s:string){
  if(s.includes('}'))throw Error('Remove closing braces from comments before PGN export.');
  return '{'+s+'}';
 }
 function notes(n:Node){
  const parts=[comments[n.id]||''];
  for(const kind of ['cal','csl']){
   const codes=(annotations[n.id]??[]).filter(m=>!!m.dest===(kind==='cal')).map(m=>m.brush[0].toUpperCase()+m.orig+(m.dest??''));
   if(codes.length)parts.push('[%'+kind+' '+codes.join(',')+']');
  }
  const text=parts.filter(Boolean).join(' ');
  return text?brace(text):'';
 }
 function emit(parent:Node,index=0):string{
  const node=tree.nodes[parent.children[index]];
  if(!node)return '';
  const fields=parent.fen.split(' ');
  const out=[node.prefix?brace(node.prefix):'',fields[5]+(fields[1]==='b'?'...':'.'),node.san,...(node.nags??[]).map(v=>'$'+v),notes(node)];
  if(!index)for(let i=1;i<parent.children.length;i++)out.push('('+emit(parent,i)+')');
  out.push(emit(node));
  return out.filter(Boolean).join(' ');
 }
 return lines.join('\n')+'\n\n'+[notes(root),emit(root),result].filter(Boolean).join(' ');
}

export function historyPosition(tree:Tree){
 const c=new Chess(tree.nodes[0].fen);
 for(const n of pathTo(tree).slice(1))c.move(n.san,{strict:true});
 return c;
}

// Rebuild parent-first IDs after pruning or reordering. Move all node metadata together.
export function editBranch(study:Study,remove:boolean):Study{
 const {tree}=study,chosen=tree.nodes[tree.current];
 if(chosen.parent===null)throw Error('Select a move first');
 const nodes:Node[]=[],comments:Study['comments']={},annotations:Study['annotations']={};
 let current=0;
 function visit(old:number,parent:number|null):number{
  const n=tree.nodes[old],id=nodes.length;
  if(old===(remove?chosen.parent:chosen.id))current=id;
  if(study.comments[old])comments[id]=study.comments[old];
  if(study.annotations[old])annotations[id]=study.annotations[old];
  const copy:Node={...n,id,parent,children:[]};
  nodes.push(copy);
  let children=n.children;
  if(old===chosen.parent){
   children=children.filter(child=>child!==chosen.id);
   if(!remove)children.unshift(chosen.id);
  }
  copy.children=children.map(child=>visit(child,id));
  return id;
 }
 visit(0,null);
 return {tree:{nodes,current,headers:{...tree.headers,Result:'*'}},comments,annotations};
}
