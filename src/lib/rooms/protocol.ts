import {Chess,DEFAULT_POSITION} from 'chess.js';
import {createTree,addMove,selectNode,pathTo,type Tree} from '../analysis/tree';
import {navigationTarget} from '../analysis/navigation';
export type RoomMode='play'|'study';
export type Role='host'|'white'|'black'|'editor'|'spectator';
export type Access={roomId:string;token:string};
export type RoomAction={kind:'move';uci:string}|{kind:'navigate';direction:'start'|'previous'|'next'|'end'|'previous-variation'|'next-variation'}|{kind:'select';node:number}|{kind:'flip'}|{kind:'close'}|{kind:'revoke';role:Exclude<Role,'host'>};
export type Command={id:string;revision:number;action:RoomAction};
export type Snapshot={version:1;roomId:string;mode:RoomMode;revision:number;tree:Tree;orientation:'white'|'black';result:string;closed:boolean;hostActive:boolean};
export type RoomView={role:Role;snapshot:Snapshot;invites?:Partial<Record<Exclude<Role,'host'>,string>>;duplicate?:boolean};
const roles=['white','black','editor','spectator'] as const;
const directions=['start','previous','next','end','previous-variation','next-variation'] as const;
const tokenPattern=/^[a-f0-9-]{36}$/i;
export function validAccess(x:unknown):x is Access{return !!x&&typeof x==='object'&&tokenPattern.test(String((x as Access).roomId))&&tokenPattern.test(String((x as Access).token));}
export function parseCommand(x:unknown):Command{
 if(!x||typeof x!=='object')throw Error('Invalid room command.');
 const c=x as Command,a=c.action;
 if(typeof c.id!=='string'||!tokenPattern.test(c.id)||!Number.isSafeInteger(c.revision)||c.revision<0||!a||typeof a!=='object')throw Error('Invalid room command.');
 let action:RoomAction;
 switch(a.kind){
 case 'move':if(typeof a.uci!=='string'||! /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(a.uci))throw Error('Invalid move command.');action={kind:'move',uci:a.uci};break;
 case 'navigate':if(!directions.includes(a.direction))throw Error('Invalid navigation command.');action={kind:'navigate',direction:a.direction};break;
 case 'select':if(!Number.isSafeInteger(a.node)||a.node<0)throw Error('Invalid selected node.');action={kind:'select',node:a.node};break;
 case 'flip':action={kind:'flip'};break;
 case 'close':action={kind:'close'};break;
 case 'revoke':if(!roles.includes(a.role))throw Error('Invalid seat.');action={kind:'revoke',role:a.role};break;
 default:throw Error('Unknown room command.');
 }
 return {id:c.id,revision:c.revision,action};
}
export function roomPosition(tree:Tree){
 const path=pathTo(tree),c=new Chess(path[0].fen);
 for(const n of path.slice(1))c.move({from:n.uci.slice(0,2),to:n.uci.slice(2,4),promotion:n.uci[4]});
 return c;
}
export function resultOf(c:Chess){return c.isCheckmate()?(c.turn()==='w'?'0-1':'1-0'):c.isDraw()?'1/2-1/2':'*';}
export function canMove(s:Snapshot,role:Role){
 if(s.closed||!s.hostActive)return false;
 if(s.mode==='study')return (role==='host'||role==='editor')&&!roomPosition(s.tree).isCheckmate()&&!roomPosition(s.tree).isStalemate();
 if(s.result!=='*')return false;
 const side=s.tree.nodes[s.tree.current].fen.split(' ')[1]==='w'?'white':'black';
 return role===side;
}
export function canStudy(s:Snapshot,role:Role){return !s.closed&&s.hostActive&&s.mode==='study'&&(role==='host'||role==='editor');}
export class Room {
 readonly id:string;readonly hostToken:string;readonly createdAt:number;
 private invitations:Partial<Record<Exclude<Role,'host'>,string>>;
 private state:Snapshot;private lastHost:number;
 private receipts=new Map<string,{token:string;signature:string}>();
 constructor(mode:RoomMode,now=Date.now(),root=DEFAULT_POSITION){
  if(mode!=='play'&&mode!=='study')throw Error('Invalid room mode.');
  if(mode==='play'&&root!==DEFAULT_POSITION)throw Error('Play starts at the standard position.');
  this.id=crypto.randomUUID();this.hostToken=crypto.randomUUID();this.createdAt=now;this.lastHost=now;
  this.invitations=Object.fromEntries(roles.filter(r=>r==='spectator'||(mode==='play'?r!=='editor':r==='editor')).map(r=>[r,crypto.randomUUID()]));
  this.state={version:1,roomId:this.id,mode,revision:0,tree:createTree(root),orientation:'white',result:'*',closed:false,hostActive:true};
 }
 get expired(){return Date.now()-this.lastHost>2*60*60*1000;}
 get closed(){return this.state.closed;}
 private role(token:string):Role{
  if(token===this.hostToken)return 'host';
  for(const role of roles)if(this.invitations[role]===token&&typeof token==='string'&&token.length)return role;
  throw Error('Room invitation is invalid or revoked.');
 }
 private active(now:number){return now-this.lastHost<=30000;}
 read(token:string,now=Date.now()):RoomView{
  const role=this.role(token);if(role==='host'&&!this.state.closed)this.lastHost=now;
  return {role,snapshot:structuredClone({...this.state,hostActive:this.active(now)}),...(role==='host'?{invites:{...this.invitations}}:{})};
 }
 apply(token:string,input:unknown,now=Date.now()):RoomView{
  const role=this.role(token),command=parseCommand(input),signature=JSON.stringify(command);
  const old=this.receipts.get(command.id);
  if(old){if(old.token!==token||old.signature!==signature)throw Error('Conflicting command identifier.');return {...this.read(token,now),duplicate:true};}
  if(this.state.closed)throw Error('Room is closed.');
  if(role==='host')this.lastHost=now;
  if(!this.active(now))throw Error('Host disconnected. Room is paused.');
  if(command.revision!==this.state.revision)throw Error('Position changed. Refresh before submitting another command.');
  const s={...this.state,hostActive:true},a=command.action;
  switch(a.kind){
   case 'move':{
    if(!canMove(s,role))throw Error('Move not permitted for this role or turn.');
    const c=roomPosition(s.tree);const m=c.move({from:a.uci.slice(0,2),to:a.uci.slice(2,4),promotion:a.uci[4]});
    if(m.from+m.to+(m.promotion||'')!==a.uci)throw Error('Move requires explicit legal promotion.');
    const next=addMove(s.tree,a.uci);if(next.nodes.length>2048||pathTo(next).length>513)throw Error('Room study limit reached.');
    s.tree=next;s.result=s.mode==='play'?resultOf(c):'*';break;
   }
   case 'navigate':{
    if(!canStudy(s,role))throw Error('Navigation is available only to study editors.');
    const keys={start:'Home',previous:'ArrowLeft',next:'ArrowRight',end:'End','previous-variation':'ArrowUp','next-variation':'ArrowDown'};
    const node=navigationTarget(s.tree,keys[a.direction]);if(node===null||node===s.tree.current)throw Error('No position in that direction.');
    s.tree=selectNode(s.tree,node);break;
   }
   case 'select':if(!canStudy(s,role))throw Error('Selection is available only to study editors.');s.tree=selectNode(s.tree,a.node);break;
   case 'flip':if(role!=='host')throw Error('Only the host controls shared display orientation.');s.orientation=s.orientation==='white'?'black':'white';break;
   case 'close':if(role!=='host')throw Error('Only the host can close the room.');s.closed=true;break;
   case 'revoke':if(role!=='host'||!this.invitations[a.role])throw Error('Cannot revoke this role.');this.invitations[a.role]=crypto.randomUUID();break;
  }
  s.revision++;this.state=s;this.receipts.set(command.id,{token,signature});
  if(this.receipts.size>4096)this.receipts.delete(this.receipts.keys().next().value!);
  return this.read(token,now);
 }
}
