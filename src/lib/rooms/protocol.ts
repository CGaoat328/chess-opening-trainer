import {randomId} from './id';
import {validateExerciseCursor,type ExerciseCursor} from './queue-recovery';
import {emptyGroupHistory,recordGroupRound,summarizeGroup,type GroupSummary} from './group-results';
import {createClock,validateClock,tickClock,startClock,pauseClock,completeClockMove,type ChessClock,type ClockSettings} from './chess-clock';
import {validateSharedExercise,type SharedExercise} from './shared-exercise';
import {validateWorkspace} from '../analysis/workspace';
import {validateGameCheckpoint,replayChess,replayCheckers,type GameCheckpoint} from './game-checkpoint';
import {Chess} from 'chess.js';
import {createTree,addMove,selectNode,pathTo,type Tree} from '../analysis/tree';
import {navigationTarget} from '../analysis/navigation';
import {validMarks,type Mark} from '../analysis/annotations';
import {editBranch,parseStudy} from '../analysis/study';
import {initial,play,replay,drawClaims,type Position} from '../local-play/checkers';
export type RoomMode='play'|'study'|'bot'|'checkers';
export type ChessSeat='white'|'black';
export type ChessEnding={kind:'resignation';by:ChessSeat}|{kind:'agreement'}|{kind:'timeout';by:ChessSeat;draw:boolean};
export type CheckersState={position:Position;paths:number[][];drawOffer?:'white'|'black';drawReason?:string};
export type RoomSettings={seed?:string;humanColor?:'white'|'black';difficulty?:'easy'|'medium'|'hard';studyPath?:string[];studyOrientation?:'white'|'black';gameCheckpoint?:GameCheckpoint;clock?:ClockSettings};
export type EngineLine={cp?:number;mate?:number;pv:string[]};
export type Role='host'|'white'|'black'|'editor'|'spectator'|'guest'|'presenter';
export type DisplayLayout='board'|'notation'|'analysis'|'compare';
export type Presentation={layout:DisplayLayout;marks:boolean;compare?:[number,number]};
export type SeatRole=Exclude<Role,'host'|'guest'>;
export type GuestInvite={id:string;token:string;name:string};
export type Challenge={id:string;status:'collecting'|'revealed';prompt:string;submitted:number;participants:number;external?:true;hintAvailable?:true;hintFrom?:string;expected?:string;answers?:{name:string;san:string;correct?:boolean}[]};
export type Proposal={id:string;guest:string;base:number;fen:string;generation:number;moves:string[];san:string[];note:string};
export type Access={roomId:string;token:string};
export type RoomAction={kind:'move';uci:string}|{kind:'navigate';direction:'start'|'previous'|'next'|'end'|'previous-variation'|'next-variation'}|{kind:'select';node:number}|{kind:'engine';enabled:boolean}|{kind:'evaluation';lines:EngineLine[]}|{kind:'display';layout:DisplayLayout;marks:boolean;compare?:[number,number]}|{kind:'edit-branch';remove:boolean}|{kind:'play-engine-line';index:number}|{kind:'bot-reset'}|{kind:'flip'}|{kind:'close'}|{kind:'revoke';role:SeatRole}|{kind:'clock-start'}|{kind:'clock-pause'}|{kind:'clock-adjudicate';draw:boolean}|{kind:'chess-resign'}|{kind:'chess-offer'}|{kind:'chess-accept'}|{kind:'chess-decline'}|{kind:'checker-move';path:number[]}|{kind:'checker-offer'}|{kind:'checker-accept'}|{kind:'checker-decline'}|{kind:'checker-claim';claim:'quiet'|'repetition';move?:string}|{kind:'annotate';node:number;marks:Mark[]}|{kind:'note';node:number;text:string}|{kind:'propose';base:number;fen:string;generation:number;moves:string[];note:string}|{kind:'proposal-decision';id:string;accept:boolean}|{kind:'add-guest'}|{kind:'revoke-guest';id:string}|{kind:'challenge-start';prompt:string;expected?:string}|{kind:'challenge-exercise';exercise:SharedExercise;cursor?:ExerciseCursor}|{kind:'guess';uci:string}|{kind:'challenge-hint'}|{kind:'challenge-reveal'}|{kind:'challenge-end'}|{kind:'group-results-reset'};
export type Command={id:string;revision:number;action:RoomAction};
export type Snapshot={version:1;roomId:string;mode:RoomMode;revision:number;treeGeneration:number;gameEpoch:number;presentation:Presentation;tree:Tree;orientation:'white'|'black';result:string;clock?:ChessClock;chessDrawOffer?:ChessSeat;chessEnding?:ChessEnding;closed:boolean;hostActive:boolean;humanColor?:'white'|'black';difficulty?:'easy'|'medium'|'hard';engineEnabled?:boolean;evaluation?:EngineLine[];challenge?:Challenge;comments?:Record<string,string>;annotations?:Record<string,Mark[]>;checkers?:CheckersState};
export type RoomView={role:Role;snapshot:Snapshot;invites?:Partial<Record<SeatRole,string>>;guests?:GuestInvite[];ownGuess?:string;groupSummary?:GroupSummary;exerciseCursor?:ExerciseCursor;proposals?:Proposal[];duplicate?:boolean};
const roles=['white','black','editor','spectator','presenter'] as const;
const directions=['start','previous','next','end','previous-variation','next-variation'] as const;
const tokenPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
export function validAccess(x:unknown):x is Access{return !!x&&typeof x==='object'&&typeof (x as Access).roomId==='string'&&typeof (x as Access).token==='string'&&tokenPattern.test((x as Access).roomId)&&tokenPattern.test((x as Access).token);}
export function parseCommand(x:unknown):Command{
 if(!x||typeof x!=='object')throw Error('Invalid room command.');
 const c=x as Command,a=c.action;
 if(typeof c.id!=='string'||!tokenPattern.test(c.id)||!Number.isSafeInteger(c.revision)||c.revision<0||!a||typeof a!=='object')throw Error('Invalid room command.');
 let action:RoomAction;
 switch(a.kind){
 case 'move':if(typeof a.uci!=='string'||! /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(a.uci))throw Error('Invalid move command.');action={kind:'move',uci:a.uci};break;
 case 'navigate':if(!directions.includes(a.direction))throw Error('Invalid navigation command.');action={kind:'navigate',direction:a.direction};break;
 case 'select':if(!Number.isSafeInteger(a.node)||a.node<0)throw Error('Invalid selected node.');action={kind:'select',node:a.node};break;
 case 'engine':if(typeof a.enabled!=='boolean')throw Error('Invalid engine command.');action={kind:'engine',enabled:a.enabled};break;
 case 'evaluation':if(!Array.isArray(a.lines)||a.lines.length<1||a.lines.length>3)throw Error('Invalid engine lines.');action={kind:'evaluation',lines:a.lines.map(l=>{if(!l||typeof l!=='object'||(l.cp===undefined)===(l.mate===undefined)||l.cp!==undefined&&(!Number.isSafeInteger(l.cp)||Math.abs(l.cp)>100000)||l.mate!==undefined&&(!Number.isSafeInteger(l.mate)||Math.abs(l.mate)>1000)||!Array.isArray(l.pv)||!l.pv.length||l.pv.length>20||!l.pv.every(m=>typeof m==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)))throw Error('Invalid engine line.');return {...(l.cp!==undefined?{cp:l.cp}:{mate:l.mate}),pv:[...l.pv]};})};break;
 case 'checker-move':if(!Array.isArray(a.path)||a.path.length<2||a.path.length>13||!a.path.every(i=>Number.isInteger(i)&&i>=0&&i<64))throw Error('Invalid checkers path.');action={kind:'checker-move',path:[...a.path]};break;
 case 'clock-start':action={kind:'clock-start'};break;
 case 'clock-pause':action={kind:'clock-pause'};break;
 case 'clock-adjudicate':if(typeof a.draw!=='boolean')throw Error('Invalid flag ruling.');action={kind:'clock-adjudicate',draw:a.draw};break;
 case 'chess-resign':action={kind:'chess-resign'};break;
 case 'chess-offer':action={kind:'chess-offer'};break;
 case 'chess-accept':action={kind:'chess-accept'};break;
 case 'chess-decline':action={kind:'chess-decline'};break;
 case 'checker-offer':action={kind:'checker-offer'};break;
 case 'checker-accept':action={kind:'checker-accept'};break;
 case 'checker-decline':action={kind:'checker-decline'};break;
 case 'checker-claim':if(!['quiet','repetition'].includes(a.claim)||a.move!==undefined&&(typeof a.move!=='string'||a.move.length>64))throw Error('Invalid draw claim.');action={kind:'checker-claim',claim:a.claim,...(a.move?{move:a.move}:{})};break;
 case 'annotate':if(!Number.isSafeInteger(a.node)||a.node<0||!validMarks(a.marks))throw Error('Invalid board marks.');action={kind:'annotate',node:a.node,marks:a.marks.map(m=>({...m}))};break;
 case 'note':if(!Number.isSafeInteger(a.node)||a.node<0||typeof a.text!=='string'||a.text.length>2000)throw Error('Invalid position note.');action={kind:'note',node:a.node,text:a.text};break;
 case 'propose':if(!Number.isSafeInteger(a.base)||a.base<0||!Number.isSafeInteger(a.generation)||a.generation<0||typeof a.fen!=='string'||a.fen.length>128||!Array.isArray(a.moves)||a.moves.length<1||a.moves.length>40||!a.moves.every(m=>typeof m==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m))||typeof a.note!=='string'||a.note.length>1000)throw Error('Invalid variation proposal.');action={kind:'propose',base:a.base,fen:a.fen,generation:a.generation,moves:[...a.moves],note:a.note};break;
 case 'proposal-decision':if(typeof a.id!=='string'||!tokenPattern.test(a.id)||typeof a.accept!=='boolean')throw Error('Invalid proposal decision.');action={kind:'proposal-decision',id:a.id,accept:a.accept};break;
 case 'add-guest':action={kind:'add-guest'};break;
 case 'revoke-guest':if(typeof a.id!=='string'||!tokenPattern.test(a.id))throw Error('Invalid guest identifier.');action={kind:'revoke-guest',id:a.id};break;
 case 'challenge-start':if(typeof a.prompt!=='string'||!a.prompt.trim()||a.prompt.length>200||a.expected!==undefined&&(typeof a.expected!=='string'||! /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(a.expected)))throw Error('Invalid challenge.');action={kind:'challenge-start',prompt:a.prompt.trim(),...(a.expected?{expected:a.expected}:{})};break;
 case 'challenge-exercise':action={kind:'challenge-exercise',exercise:validateSharedExercise(a.exercise),...(a.cursor===undefined?{}:{cursor:validateExerciseCursor(a.cursor)})};break;
 case 'guess':if(typeof a.uci!=='string'||! /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(a.uci))throw Error('Invalid guess.');action={kind:'guess',uci:a.uci};break;
 case 'challenge-hint':action={kind:'challenge-hint'};break;
 case 'challenge-reveal':action={kind:'challenge-reveal'};break;
 case 'challenge-end':action={kind:'challenge-end'};break;
 case 'group-results-reset':action={kind:'group-results-reset'};break;
 case 'display':if(!['board','notation','analysis','compare'].includes(a.layout)||typeof a.marks!=='boolean'||a.layout==='compare'&&(!Array.isArray(a.compare)||a.compare.length!==2||a.compare[0]===a.compare[1]||!a.compare.every(n=>Number.isSafeInteger(n)&&n>=0)))throw Error('Invalid display settings.');action={kind:'display',layout:a.layout,marks:a.marks,...(a.layout==='compare'?{compare:[a.compare![0],a.compare![1]] as [number,number]}:{})};break;
 case 'edit-branch':if(typeof a.remove!=='boolean')throw Error('Invalid branch edit.');action={kind:'edit-branch',remove:a.remove};break;
 case 'play-engine-line':if(!Number.isInteger(a.index)||a.index<0||a.index>2)throw Error('Invalid engine line.');action={kind:'play-engine-line',index:a.index};break;
 case 'bot-reset':action={kind:'bot-reset'};break;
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
 if(s.closed||!s.hostActive||s.challenge||s.mode==='checkers')return false;
 if(s.mode==='study')return (role==='host'||role==='editor'||role==='presenter')&&!roomPosition(s.tree).isCheckmate()&&!roomPosition(s.tree).isStalemate();
 if(s.result!=='*')return false;
 const side=s.tree.nodes[s.tree.current].fen.split(' ')[1]==='w'?'white':'black';
 return s.mode==='bot'?(side===s.humanColor?role===side:role==='host'):role===side&&(!s.clock||s.clock.running===side&&!s.clock.flagged);
}
export function canChessEnd(s:Snapshot,role:Role):role is ChessSeat{return s.mode==='play'&&!s.closed&&s.hostActive&&s.result==='*'&&!s.clock?.flagged&&(role==='white'||role==='black');}
export function canCheckers(s:Snapshot,role:Role){return s.mode==='checkers'&&!!s.checkers&&!s.closed&&s.hostActive&&s.result==='*'&&role===(s.checkers.position.turn===1?'black':'white');}
export function canStudy(s:Snapshot,role:Role){return !s.closed&&s.hostActive&&!s.challenge&&s.mode==='study'&&(role==='host'||role==='editor'||role==='presenter');}
export function canPresent(s:Snapshot,role:Role){return !s.closed&&s.hostActive&&!s.challenge?.external&&(role==='host'||role==='presenter');}
// Private server authority data. Never send this record in a room response,
 // put it in an application backup, or accept it from a room client.
 export type GameAuthority={version:1;hostToken:string;createdAt:number;lastHost:number;snapshot:Snapshot;invitations:Partial<Record<SeatRole,string>>;receipts:[string,{token:string;signature:string}][]};
 export class Room {
 readonly id:string;readonly hostToken:string;readonly createdAt:number;
 private invitations:Partial<Record<SeatRole,string>>;
 private guests:GuestInvite[]=[];private nextGuest=1;private groupHistory=emptyGroupHistory();
 private proposals:{owner:string;value:Proposal}[]=[];
 private expected:string|undefined;private challengeExercise:SharedExercise|undefined;private exerciseCursor:ExerciseCursor|undefined;private guesses=new Map<string,{name:string;uci:string;san:string;afterHint:boolean}>();
 private state:Snapshot;private lastHost:number;private seedTree:Tree;private awaitingHost=false;
 private receipts=new Map<string,{token:string;signature:string}>();
 constructor(mode:RoomMode,now=Date.now(),settings:RoomSettings={}){
  if(mode!=='play'&&mode!=='study'&&mode!=='bot'&&mode!=='checkers')throw Error('Invalid room mode.');
  if(settings.seed!==undefined&&(typeof settings.seed!=='string'||settings.seed.length>10000))throw Error('Opening seed is too large.');
  if((mode==='play'||mode==='checkers')&&settings.seed?.trim())throw Error('Two-player games start at the standard position.');
  if(settings.studyPath!==undefined||settings.studyOrientation!==undefined){
   if(mode!=='study')throw Error('Study recovery requires a study room.');
   if(settings.studyPath!==undefined&&(!Array.isArray(settings.studyPath)||settings.studyPath.length>512||!settings.studyPath.every(m=>typeof m==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m))))throw Error('Invalid study recovery path.');
   if(settings.studyOrientation!==undefined&&settings.studyOrientation!=='white'&&settings.studyOrientation!=='black')throw Error('Invalid study recovery orientation.');
  }
  const checkpoint=settings.gameCheckpoint===undefined?undefined:validateGameCheckpoint(settings.gameCheckpoint);
  if(settings.clock!==undefined&&(mode!=='play'||checkpoint))throw Error('A timed game requires a fresh two-player chess room.');
  const clock=settings.clock===undefined?undefined:createClock(settings.clock,now);
  if(checkpoint&&(mode!==checkpoint.mode||settings.seed?.trim()))throw Error('Checkpoint activity does not match the new room.');
  const humanColor=settings.humanColor??'white',difficulty=settings.difficulty??'medium';
  if(!['white','black'].includes(humanColor)||!['easy','medium','hard'].includes(difficulty))throw Error('Invalid bot settings.');
  const seed=settings.seed?.trim(),c=new Chess();
  const annotated=mode==='study'&&seed&&seed.split(/\s+/)[0].split('/').length!==8?parseStudy(seed):null;
  if(seed&&!annotated){if(seed.split(/\s+/)[0].split('/').length===8)c.load(seed);else c.loadPgn(seed);}
  const history=c.history({verbose:true});if(history.length>512)throw Error('Opening seed exceeds move limit.');let tree=createTree(history[0]?.before||c.fen());for(const m of history)tree=addMove(tree,m.from+m.to+(m.promotion||''));
  if(annotated){if(annotated.tree.nodes.length>2048||Object.values(annotated.annotations).reduce((n,m)=>n+m.length,0)>2000||Object.values(annotated.comments).reduce((n,t)=>n+t.length,0)>50000)throw Error('Study exceeds room limit.');tree=annotated.tree;delete tree.headers;while(tree.nodes[tree.current].children.length)tree=selectNode(tree,tree.nodes[tree.current].children[0]);}
  if(settings.studyPath!==undefined){
   let current=0;
   for(const uci of settings.studyPath){
    const next=tree.nodes[current].children.find(id=>tree.nodes[id].uci===uci);
    if(next===undefined)throw Error('Saved study position is not in the imported tree.');
    current=next;
   }
   tree=selectNode(tree,current);
  }
  if(checkpoint?.mode==='play')tree=replayChess(checkpoint.moves);
  this.seedTree=structuredClone(tree);
  if(mode==='bot'&&c.isGameOver())throw Error('Choose a playable bot starting position.');
  this.id=randomId();this.hostToken=randomId();this.createdAt=now;this.lastHost=now;
  this.invitations=Object.fromEntries(roles.filter(r=>r==='spectator'||r==='presenter'||(mode==='play'||mode==='checkers'?r!=='editor':mode==='bot'?r===humanColor:r==='editor')).map(r=>[r,randomId()]));
  this.state={version:1,roomId:this.id,mode,revision:0,treeGeneration:0,gameEpoch:0,presentation:{layout:'board',marks:true},tree,orientation:checkpoint?.orientation??settings.studyOrientation??'white',result:'*',closed:false,hostActive:true,...(clock?{clock}:{}),...(mode==='bot'?{humanColor,difficulty}:{}),...(mode==='study'?{engineEnabled:false,comments:annotated?.comments||{},annotations:annotated?.annotations||{}}:{}),...(mode==='checkers'?{checkers:checkpoint?.mode==='checkers'?{position:replayCheckers(checkpoint.paths),paths:checkpoint.paths}:{position:initial(),paths:[]}}:{})};
 }
 // Export only two-player authority in this first persistence format.
 exportGameAuthority():GameAuthority{
  if(this.state.mode!=='play'&&this.state.mode!=='checkers')throw Error('Unsupported durable room activity.');
  return structuredClone({version:1,hostToken:this.hostToken,createdAt:this.createdAt,lastHost:this.lastHost,snapshot:this.state,invitations:this.invitations,receipts:[...this.receipts]});
 }
 static restoreGameAuthority(input:GameAuthority):Room{
  const a=structuredClone(input),s=a?.snapshot;
  const time=(v:number)=>Number.isSafeInteger(v)&&v>=0;
  if(a?.version!==1||!s||s.version!==1||!validAccess({roomId:s.roomId,token:a.hostToken})||
   !time(a.createdAt)||!time(a.lastHost)||a.lastHost<a.createdAt||!time(s.revision)||
   s.treeGeneration!==0||s.gameEpoch!==0||typeof s.closed!=='boolean'||!['white','black'].includes(s.orientation)||
   !['*','1-0','0-1','1/2-1/2'].includes(s.result)||(s.mode!=='play'&&s.mode!=='checkers'))throw Error('Invalid game authority.');
  if(!s.presentation||!['board','notation'].includes(s.presentation.layout)||typeof s.presentation.marks!=='boolean'||s.presentation.compare!==undefined)throw Error('Invalid authority presentation.');
  if(s.challenge||s.evaluation||s.engineEnabled||s.comments||s.annotations)throw Error('Unexpected study data in game authority.');
  const seats=['white','black','spectator','presenter'];
  if(!a.invitations||Object.keys(a.invitations).length!==seats.length||!seats.every(seat=>tokenPattern.test(a.invitations[seat as SeatRole]??''))||
   new Set([a.hostToken,...Object.values(a.invitations)]).size!==5)throw Error('Invalid authority invitations.');
  validateWorkspace({id:s.roomId,name:'Room authority',notes:'',createdAt:a.createdAt,updatedAt:a.lastHost,orientation:s.orientation,tree:s.tree});
  if(s.tree.nodes[0].fen!==new Chess().fen()||s.tree.nodes.length>513||s.tree.current!==s.tree.nodes.length-1||s.tree.nodes.some(n=>n.children.length>1))throw Error('Invalid authority game tree.');
  if(s.mode==='play'){
   const position=roomPosition(s.tree),natural=resultOf(position),ending=s.chessEnding,turn=position.turn()==='w'?'white':'black';
   if(s.clock!==undefined){s.clock=validateClock(s.clock,turn);if((s.closed||s.result!=='*')&&s.clock.running)throw Error('Ended clock must be stopped.');}
   if(s.checkers)throw Error('Invalid authority chess state.');
   if(ending!==undefined){
    if(!ending||natural!=='*'||(ending.kind==='agreement'?s.result!=='1/2-1/2':ending.kind==='resignation'?(!['white','black'].includes(ending.by)||s.result!==(ending.by==='white'?'0-1':'1-0')):ending.kind==='timeout'?(!s.clock?.flagged||ending.by!==s.clock.flagged||typeof ending.draw!=='boolean'||s.result!==(ending.draw?'1/2-1/2':ending.by==='white'?'0-1':'1-0')):true))throw Error('Invalid authority chess ending.');
   }else if(natural!==s.result)throw Error('Invalid authority chess result.');
   if(s.clock?.flagged&&s.result!=='*'&&ending?.kind!=='timeout')throw Error('Flagged clock requires a timeout ruling.');
   if(s.chessDrawOffer!==undefined&&(!['white','black'].includes(s.chessDrawOffer)||s.result!=='*'))throw Error('Invalid authority chess draw offer.');
  }else{
   if(s.clock!==undefined||s.chessEnding!==undefined||s.chessDrawOffer!==undefined)throw Error('Unexpected chess data in checkers authority.');
   const c=s.checkers;
   if(!c||s.tree.nodes.length!==1||!Array.isArray(c.paths)||c.paths.length>2048)throw Error('Invalid authority checkers state.');
   const states=replay(c.paths),last=states.at(-1)!;
   if(JSON.stringify(last.board)!==JSON.stringify(c.position.board)||last.turn!==c.position.turn||c.position.result!==s.result)throw Error('Invalid authority checkers position.');
   if(c.drawOffer!==undefined&&(!['white','black'].includes(c.drawOffer)||s.result!=='*'))throw Error('Invalid authority draw offer.');
   if(c.drawReason){
    const claims=drawClaims(states);
    const valid=c.drawReason==='Draw agreed'||c.drawReason==='40 moves each without progress'&&claims.quiet||claims.repeat.some(m=>c.drawReason==='Third occurrence with intended move '+m);
    if(!valid||last.result!=='*'||s.result!=='1/2-1/2')throw Error('Invalid authority draw reason.');
   }else if(last.result!==s.result)throw Error('Invalid authority checkers result.');
  }
  if(!Array.isArray(a.receipts)||a.receipts.length>4096||a.receipts.length>s.revision)throw Error('Invalid authority receipts.');
  const ids=new Set<string>();
  for(const item of a.receipts){
   if(!Array.isArray(item)||item.length!==2)throw Error('Invalid authority receipt.');
   const [id,r]=item;
   if(typeof id!=='string'||!tokenPattern.test(id)||ids.has(id)||!r||typeof r.token!=='string'||!tokenPattern.test(r.token)||typeof r.signature!=='string'||r.signature.length>16384)throw Error('Invalid authority receipt.');
   const command=parseCommand(JSON.parse(r.signature));
   if(command.id!==id||command.revision>=s.revision||JSON.stringify(command)!==r.signature)throw Error('Invalid authority receipt command.');
   ids.add(id);
  }
  if(s.clock?.running){s.clock=pauseClock(s.clock);s.revision++;}
  const room=new Room(s.mode,a.createdAt);
  // The constructor is used to initialize all other private fields; replace
  // only the validated authority fields with a defensive copy.
  Object.assign(room,{id:s.roomId,hostToken:a.hostToken,lastHost:a.lastHost,state:s,invitations:a.invitations,receipts:new Map(a.receipts),awaitingHost:true});
  return room;
 }
 get expired(){return Date.now()-this.lastHost>2*60*60*1000;}
 get revision(){return this.state.revision;}
 get timed(){return !!this.state.clock;}
 get closed(){return this.state.closed;}
 get durableGame(){return this.state.mode==='play'||this.state.mode==='checkers';}
 private role(token:string):Role{
  if(token===this.hostToken)return 'host';
  for(const role of roles)if(this.invitations[role]===token&&typeof token==='string'&&token.length)return role;
  if(this.guests.some(g=>g.token===token))return 'guest';
  throw Error('Room invitation is invalid or revoked.');
 }
 private active(now:number){return !this.awaitingHost&&now-this.lastHost<=30000;}
 private settleClock(now:number){
  const c=this.state.clock;if(!c?.running)return;
  const next=tickClock(c,now,this.lastHost+30000);
  if(next!==c)this.state={...this.state,clock:next,revision:this.state.revision+(next.running!==c.running?1:0)};
 }
 read(token:string,now=Date.now()):RoomView{
  const role=this.role(token);this.settleClock(now);if(role==='host'&&!this.state.closed){this.lastHost=now;this.awaitingHost=false;}
  const snapshot=structuredClone({...this.state,hostActive:this.active(now)});
  if(snapshot.challenge){snapshot.tree=createTree(this.challengeExercise?.fen??snapshot.tree.nodes[snapshot.tree.current].fen);if(this.challengeExercise)snapshot.orientation=this.challengeExercise.orientation;delete snapshot.evaluation;delete snapshot.comments;delete snapshot.annotations;snapshot.presentation={layout:'board',marks:false};snapshot.engineEnabled=false;}
  const ownGuess=role==='guest'?this.guesses.get(token)?.san:undefined;
  return {role,snapshot,...(role==='host'?{invites:{...this.invitations},guests:structuredClone(this.guests),...(this.exerciseCursor?{exerciseCursor:{...this.exerciseCursor}}:{}),...(this.groupHistory.rounds.length?{groupSummary:summarizeGroup(this.groupHistory)}:{})}:{}),...(ownGuess?{ownGuess}:{}),...(!snapshot.challenge&&(role==='host'||role==='guest')?{proposals:structuredClone(this.proposals.filter(p=>role==='host'||p.owner===token).map(p=>p.value))}:{})};
 }
 apply(token:string,input:unknown,now=Date.now()):RoomView{
  const role=this.role(token),command=parseCommand(input),signature=JSON.stringify(command);
  const old=this.receipts.get(command.id);
  if(old){if(old.token!==token||old.signature!==signature)throw Error('Conflicting command identifier.');return {...this.read(token,now),duplicate:true};}
  this.settleClock(now);
  if(this.state.closed)throw Error('Room is closed.');
  if(role==='host'){this.lastHost=now;this.awaitingHost=false;}
  if(!this.active(now))throw Error('Host disconnected. Room is paused.');
  if(command.revision!==this.state.revision)throw Error('Position changed. Refresh before submitting another command.');
  const s={...this.state,hostActive:true},a=command.action;
  switch(a.kind){
   case 'move':{
    if(!canMove(s,role))throw Error('Move not permitted for this role or turn.');
    const c=roomPosition(s.tree);const m=c.move({from:a.uci.slice(0,2),to:a.uci.slice(2,4),promotion:a.uci[4]});
    if(m.from+m.to+(m.promotion||'')!==a.uci)throw Error('Move requires explicit legal promotion.');
    const next=addMove(s.tree,a.uci);if(next.nodes.length>2048||pathTo(next).length>513)throw Error('Room study limit reached.');
    s.tree=next;s.result=s.mode!=='study'?resultOf(c):'*';if(s.clock)s.clock=completeClockMove(s.clock,role as ChessSeat,now);if(s.mode==='play'&&(s.result!=='*'||s.chessDrawOffer&&s.chessDrawOffer!==role))delete s.chessDrawOffer;delete s.evaluation;break;
   }
   case 'clock-start':
    if(role!=='host'||s.mode!=='play'||!s.clock||s.result!=='*')throw Error('Only the host may start an unfinished game clock.');
    s.clock=startClock(s.clock,roomPosition(s.tree).turn()==='w'?'white':'black',now);break;
   case 'clock-pause':
    if(role!=='host'||!s.clock?.running)throw Error('Only the host may pause a running clock.');
    s.clock=pauseClock(s.clock);break;
   case 'clock-adjudicate':
    if(role!=='host'||s.mode!=='play'||!s.clock?.flagged||s.result!=='*')throw Error('Only the host may rule on a flag fall.');
    s.chessEnding={kind:'timeout',by:s.clock.flagged,draw:a.draw};s.result=a.draw?'1/2-1/2':s.clock.flagged==='white'?'0-1':'1-0';delete s.chessDrawOffer;break;
   case 'chess-resign':
    if(!canChessEnd(s,role))throw Error('Only an active chess player can resign.');
    s.result=role==='white'?'0-1':'1-0';s.chessEnding={kind:'resignation',by:role};delete s.chessDrawOffer;break;
   case 'chess-offer':
    if(!canChessEnd(s,role)||s.chessDrawOffer||s.tree.nodes.length<2)throw Error('Draw offer unavailable.');
    s.chessDrawOffer=role;break;
   case 'chess-accept':
    if(!canChessEnd(s,role)||!s.chessDrawOffer||s.chessDrawOffer===role)throw Error('Only the receiving player can accept the draw.');
    s.result='1/2-1/2';s.chessEnding={kind:'agreement'};delete s.chessDrawOffer;break;
   case 'chess-decline':
    if(!canChessEnd(s,role)||!s.chessDrawOffer||s.chessDrawOffer===role)throw Error('Only the receiving player can decline the draw.');
    delete s.chessDrawOffer;break;
   case 'navigate':{
    if(!canStudy(s,role))throw Error('Navigation is available only to study editors.');
    const keys={start:'Home',previous:'ArrowLeft',next:'ArrowRight',end:'End','previous-variation':'ArrowUp','next-variation':'ArrowDown'};
    const node=navigationTarget(s.tree,keys[a.direction]);if(node===null||node===s.tree.current)throw Error('No position in that direction.');
    s.tree=selectNode(s.tree,node);delete s.evaluation;break;
   }
   case 'select':if(!canStudy(s,role))throw Error('Selection is available only to study editors.');s.tree=selectNode(s.tree,a.node);delete s.evaluation;break;
   case 'engine':if(!canStudy(s,role))throw Error('Engine is available only in study.');s.engineEnabled=a.enabled;delete s.evaluation;break;
   case 'evaluation':if(role!=='host'||s.mode!=='study'||!s.engineEnabled||s.challenge)throw Error('Only the host can publish requested study evaluation.');for(const line of a.lines){const c=roomPosition(s.tree);for(const uci of line.pv){const m=c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});if(m.from+m.to+(m.promotion||'')!==uci)throw Error('Illegal engine continuation.');}}s.evaluation=a.lines;break;
   case 'checker-move':{if(!canCheckers(s,role)||!s.checkers)throw Error('Checkers move not permitted for this role or turn.');if(s.checkers.paths.length>=2048)throw Error('Checkers room turn limit reached.');const position=play(s.checkers.position,a.path);s.checkers={position,paths:[...s.checkers.paths,a.path]};s.result=position.result;break;}
   case 'checker-offer':if(!canCheckers(s,role)||!s.checkers||s.checkers.drawOffer||!s.checkers.paths.length)throw Error('Draw offer not available.');s.checkers={...s.checkers,drawOffer:role as 'white'|'black'};break;
   case 'checker-accept':case 'checker-decline':{const c=s.checkers;if(s.mode!=='checkers'||!c?.drawOffer||s.result!=='*'||role!==(c.drawOffer==='white'?'black':'white'))throw Error('Only the other seat may respond to the draw offer.');const {drawOffer,...rest}=c;s.checkers=a.kind==='checker-accept'?{...rest,position:{...c.position,result:'1/2-1/2'},drawReason:'Draw agreed'}:rest;if(a.kind==='checker-accept')s.result='1/2-1/2';break;}
   case 'checker-claim':{if(!canCheckers(s,role)||!s.checkers)throw Error('Draw claim unavailable.');const claims=drawClaims(replay(s.checkers.paths));if(a.claim==='quiet'?!claims.quiet:!a.move||!claims.repeat.includes(a.move))throw Error('Draw claim is not valid.');const {drawOffer,...rest}=s.checkers;s.checkers={...rest,position:{...rest.position,result:'1/2-1/2'},drawReason:a.claim==='quiet'?'40 moves each without progress':'Third occurrence with intended move '+a.move};s.result='1/2-1/2';break;}
   case 'annotate':{if(!canStudy(s,role)||a.node!==s.tree.current)throw Error('Annotation position changed.');const annotations:Record<string,Mark[]>={...s.annotations,[a.node]:a.marks};if(Object.values(annotations).reduce((n,marks)=>n+marks.length,0)>2000)throw Error('Room annotation limit reached.');s.annotations=annotations;break;}
   case 'note':{if(!canStudy(s,role)||a.node!==s.tree.current)throw Error('Note position changed.');const comments:Record<string,string>={...s.comments,[a.node]:a.text};if(Object.values(comments).reduce((n,t)=>n+t.length,0)>50000)throw Error('Room note limit reached.');s.comments=comments;break;}
   case 'propose':{
    if(role!=='guest'||s.mode!=='study'||s.challenge||this.proposals.length>=32||this.proposals.filter(p=>p.owner===token).length>=4)throw Error('Proposal unavailable or pending limit reached.');
    if(a.generation!==s.treeGeneration||a.base!==s.tree.current||s.tree.nodes[a.base]?.fen!==a.fen)throw Error('Public position changed. Return to the current board before proposing.');
    let t=s.tree;const san:string[]=[];for(const uci of a.moves){t=addMove(t,uci);const n=t.nodes[t.current];if(n.uci!==uci)throw Error('Invalid proposal promotion.');san.push(n.san);if(t.nodes.length>2048||pathTo(t).length>513)throw Error('Variation exceeds room limit.');}
    this.proposals.push({owner:token,value:{id:randomId(),guest:this.guests.find(g=>g.token===token)!.name,base:a.base,fen:a.fen,generation:a.generation,moves:a.moves,san,note:a.note}});break;
   }
   case 'proposal-decision':{
    if(role!=='host'||!canStudy(s,role))throw Error('Only the host can decide proposals.');const p=this.proposals.find(p=>p.value.id===a.id);if(!p)throw Error('Proposal unavailable.');
    if(a.accept){const v=p.value;if(s.treeGeneration!==v.generation||s.tree.current!==v.base||s.tree.nodes[v.base]?.fen!==v.fen)throw Error('Return to the proposal starting position before accepting.');let t=s.tree;for(const uci of v.moves){t=addMove(t,uci);if(t.nodes.length>2048||pathTo(t).length>513)throw Error('Variation exceeds room limit.');}s.tree=t;delete s.evaluation;}
    this.proposals=this.proposals.filter(x=>x!==p);break;
   }
   case 'add-guest':if(role!=='host'||s.mode!=='study'||s.challenge||this.guests.length>=8)throw Error('Guest cannot be added now (maximum eight).');this.guests.push({id:randomId(),token:randomId(),name:'Guest '+this.nextGuest++});break;
   case 'revoke-guest':if(role!=='host'||s.challenge||!this.guests.some(g=>g.id===a.id))throw Error('Guest cannot be revoked during a challenge.');this.proposals=this.proposals.filter(p=>p.owner!==this.guests.find(g=>g.id===a.id)?.token);this.guests=this.guests.filter(g=>g.id!==a.id);break;
   case 'challenge-start':{
    if(role!=='host'||s.mode!=='study'||s.challenge||!this.guests.length)throw Error('Only the host can start a challenge with invited guests.');const c=roomPosition(s.tree);if(!c.moves().length)throw Error('No legal guesses in this position.');
    if(a.expected){const m=c.move({from:a.expected.slice(0,2),to:a.expected.slice(2,4),promotion:a.expected[4]});if(m.from+m.to+(m.promotion||'')!==a.expected)throw Error('Expected move must be legal.');}
    this.challengeExercise=undefined;this.exerciseCursor=undefined;this.expected=a.expected;this.guesses=new Map();s.challenge={id:randomId(),status:'collecting',prompt:a.prompt,submitted:0,participants:this.guests.length,...(this.expected?{hintAvailable:true as const}:{})};s.engineEnabled=false;delete s.evaluation;break;
   }
   case 'challenge-exercise':{
    if(role!=='host'||s.mode!=='study'||!this.guests.length||(s.challenge&&!(s.challenge.external&&s.challenge.status==='revealed')))throw Error('Only the host can start an exercise after the current challenge is revealed or ended.');
    this.challengeExercise=a.exercise;this.exerciseCursor=a.cursor;this.expected=a.exercise.expected;this.guesses=new Map();
    s.challenge={id:randomId(),status:'collecting',prompt:a.exercise.prompt,submitted:0,participants:this.guests.length,external:true,hintAvailable:true};
    // The original study, annotations and orientation stay intact.
    s.engineEnabled=false;delete s.evaluation;break;
   }
   case 'guess':{
    if(role!=='guest'||s.challenge?.status!=='collecting'||this.guesses.has(token))throw Error('Guess not available or already submitted.');const g=this.guests.find(g=>g.token===token)!;const c=this.challengeExercise?new Chess(this.challengeExercise.fen):roomPosition(s.tree),m=c.move({from:a.uci.slice(0,2),to:a.uci.slice(2,4),promotion:a.uci[4]});if(m.from+m.to+(m.promotion||'')!==a.uci)throw Error('Guess must specify a legal move.');this.guesses.set(token,{name:g.name,uci:a.uci,san:m.san,afterHint:!!s.challenge.hintFrom});s.challenge={...s.challenge,submitted:this.guesses.size};break;
   }
   case 'challenge-hint':{
    if(role!=='host'||s.challenge?.status!=='collecting'||!this.expected||s.challenge.hintFrom||s.challenge.submitted>=s.challenge.participants)throw Error('Group hint unavailable. Only the host can give one hint before all guesses are submitted.');
    s.challenge={...s.challenge,hintFrom:this.expected.slice(0,2)};delete s.challenge.hintAvailable;break;
   }
   case 'challenge-reveal':{
    if(role!=='host'||s.challenge?.status!=='collecting')throw Error('Only the host can reveal guesses.');const c=this.challengeExercise?new Chess(this.challengeExercise.fen):roomPosition(s.tree),expected=this.expected?c.move({from:this.expected.slice(0,2),to:this.expected.slice(2,4),promotion:this.expected[4]}).san:undefined;
    s.challenge={...s.challenge,status:'revealed',...(expected?{expected}:{}),answers:[...this.guesses.values()].map(g=>({name:g.name,san:g.san,...(this.expected?{correct:g.uci===this.expected}:{})}))};
    delete s.challenge.hintAvailable;
    this.groupHistory=recordGroupRound(this.groupHistory,{id:s.challenge.id,scored:!!this.expected,hinted:!!s.challenge.hintFrom,participants:this.guests.map(g=>g.name),answers:[...this.guesses.values()].map(g=>({name:g.name,afterHint:g.afterHint,...(this.expected?{correct:g.uci===this.expected}:{})}))});break;
   }
   case 'group-results-reset':if(role!=='host'||s.mode!=='study'||s.challenge)throw Error('Only the host can reset group results between challenges.');this.groupHistory=emptyGroupHistory();break;
   case 'challenge-end':if(role!=='host'||!s.challenge)throw Error('Only the host can end a challenge.');delete s.challenge;this.challengeExercise=undefined;this.exerciseCursor=undefined;this.expected=undefined;this.guesses.clear();break;
   case 'display':if(s.challenge?.external||!canPresent(s,role))throw Error('Only the presenter controls the shared display.');if((a.layout==='analysis'||a.layout==='compare')&&(s.mode!=='study'||s.challenge))throw Error('Study presentation only.');if(a.layout==='compare'&&(!a.compare||a.compare.some(id=>!s.tree.nodes[id])))throw Error('Choose two existing study positions.');s.presentation={layout:a.layout,marks:a.marks,...(a.compare?{compare:a.compare}:{})};break;
   case 'play-engine-line':{if(!canStudy(s,role)||!s.engineEnabled)throw Error('Study evaluation is unavailable.');const line=s.evaluation?.[a.index];if(!line)throw Error('Engine line changed.');let t=s.tree;for(const uci of line.pv){t=addMove(t,uci);if(t.nodes.length>2048||pathTo(t).length>513)throw Error('Room study limit reached.');}s.tree=t;delete s.evaluation;break;}
   case 'edit-branch':{if(role!=='host'||!canStudy(s,role)||this.proposals.length)throw Error('Host branch editing requires no pending proposals.');const edited=editBranch({tree:s.tree,comments:s.comments||{},annotations:s.annotations||{}},a.remove);s.tree=edited.tree;s.comments=edited.comments;s.annotations=edited.annotations;s.treeGeneration++;s.presentation={layout:'board',marks:s.presentation.marks};delete s.evaluation;break;}
   case 'bot-reset':if(s.mode!=='bot'||role!=='host'&&role!==s.humanColor)throw Error('Only the host or human seat can restart this bot test.');s.tree=structuredClone(this.seedTree);s.result='*';s.gameEpoch++;s.treeGeneration++;delete s.evaluation;break;
   case 'flip':if(s.challenge?.external||!canPresent(s,role))throw Error('Only the host or presenter controls shared display orientation.');s.orientation=s.orientation==='white'?'black':'white';break;
   case 'close':if(role!=='host')throw Error('Only the host can close the room.');s.closed=true;break;
   case 'revoke':if(role!=='host'||!this.invitations[a.role])throw Error('Cannot revoke this role.');this.invitations[a.role]=randomId();break;
  }
  if(s.clock&&(s.closed||s.result!=='*'))s.clock=pauseClock(s.clock);
  s.revision++;this.state=s;this.receipts.set(command.id,{token,signature});
  if(this.receipts.size>4096)this.receipts.delete(this.receipts.keys().next().value!);
  return this.read(token,now);
 }
}
