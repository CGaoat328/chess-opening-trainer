<script lang="ts">
 import MoveNavIcon from '$lib/board/MoveNavIcon.svelte';
 import OrganizationActions from '$lib/game-organization/OrganizationActions.svelte';
 import {blocksNavigation} from '$lib/browse';
 import DistanceControls from '$lib/board/DistanceControls.svelte';
 let distance=$state(false);
 import {onMount,onDestroy} from 'svelte';
 import {base} from '$lib/base';
 import {makeSharedReview} from '$lib/rooms/shared-review';
 import {goto,snapshot,afterNavigate} from '$app/navigation';
 import {createStudyTree,parseStudy,studyPgn,historyPosition,editBranch,type Study} from '$lib/analysis/study';
 import {browseLine} from '$lib/analysis/navigation';
 import type {Key} from 'chessground/types';
 import type {DrawShape} from 'chessground/draw';
 import {legalDestinations} from '$lib/board/interaction';
 import {preferences} from '$lib/board/preferences';
 import Board from '$lib/board/Board.svelte';
 import PositionCard from '$lib/board/PositionCard.svelte';
 import type {CardSource} from '$lib/board/position-card';
 let cardSource=$state<CardSource|null>(null);
 import QuickBoardSettings from '$lib/board/QuickBoardSettings.svelte';
 import '$lib/board/workspace-fit.css';
 import EvalBar from '$lib/board/EvalBar.svelte';
 import {engine,type EvalResult} from '$lib/engine/engine';
 import {formatEval} from '$lib/trainer/classify';
 import {terminalEval} from '$lib/terminal';
 import {movesToPgn} from '$lib/pgn';
 import {setPractice} from '$lib/practice';
 import {setReviewRequest} from '$lib/review/handoff';
 import {canLoadSavedAnalysis} from '$lib/local-play/play-policy';
 import {makeGame} from '$lib/personal-history/history';
 import {saveGames,readGame} from '$lib/personal-history/storage';
 import {createTree,addMove,selectNode,pathTo,playedMoves,fromPgn,pvSan,type Tree} from '$lib/analysis/tree';
 import {listWorkspaces,saveWorkspace,removeWorkspace} from '$lib/analysis/workspace-storage';
 import {listDrafts,saveDraft,deleteDraft,MAX_DRAFTS} from '$lib/analysis/draft-storage';
 import {validateWorkspace,type Workspace} from '$lib/analysis/workspace';
 import LineBrowser from '$lib/analysis/LineBrowser.svelte';
 import {navigationTarget} from '$lib/analysis/navigation';
 import {normalizeMarks,toggleMark,type Mark} from '$lib/analysis/annotations';
 import VariationNode from '$lib/analysis/VariationNode.svelte';
 import {listLines,saveLine} from '$lib/repertoire/storage';
 import {recommendations,type Line,type Color} from '$lib/repertoire/model';
 import PublicStats from '$lib/opening-catalogue/PublicStats.svelte';
 import {loadCatalogue} from '$lib/opening-catalogue/load';
 import {identify,positionKey,type Catalogue} from '$lib/opening-catalogue/catalogue';

 let tree=$state<Tree>(createTree()),orientation=$state<'white'|'black'>('white'),input=$state(''),notice=$state('');
 let showEvalRail=$state(true);
 let enabled=$state(false),arrows=$state(true),multiPv=$state(3),moveTime=$state(600),pending=$state(false),result=$state<EvalResult|null>(null),evalError=$state('');
 let promotion=$state<{from:Key;to:Key}|null>(null),boardRevision=$state(0),loaded=$state(false);
 let current=$derived(tree.nodes[tree.current]),fen=$derived(current.fen),path=$derived(pathTo(tree)),position=$derived(historyPosition(tree));
 let moveLabel=$derived.by(()=>{if(path.length<2)return 'Start';const [,side,,,,number]=path[path.length-2].fen.split(' ');return number+(side==='w'?'. ':'… ')+current.san;});
 let turn=$derived<'white'|'black'>(position.turn()==='w'?'white':'black');
 let dests=$derived(legalDestinations(position));
 let lastMove=$derived<[Key,Key]|undefined>(current.uci?[current.uci.slice(0,2) as Key,current.uci.slice(2,4) as Key]:undefined);
 let shapes=$derived<DrawShape[]>(arrows&&result?.bestUci?[{orig:result.bestUci.slice(0,2) as Key,dest:result.bestUci.slice(2,4) as Key,brush:'blue'}]:[]);
 let lines=$derived(result?.lines.map(l=>({...l,san:pvSan(fen,l.pv)}))||[]);
 let score=$derived(terminalEval(fen)||result);
 let catalogue=$state.raw<Catalogue|null>(null),catalogueError=$state('');
 let named=$derived(catalogue?identify(catalogue,path.map(n=>n.fen)):[]);
 let continuations=$derived(catalogue?.continuations.get(positionKey(fen))||[]);
 function prepareOpenings(id:string|null=null){const token=loadGeneration;catalogueError='';loadCatalogue().then(c=>{catalogue=c;if(id&&alive&&token===loadGeneration){const e=c.entries.find(e=>e.id===id);if(!e){notice='Opening not found.';return;}const t=fromPgn(e.pgn);tree=selectNode(t,t.nodes.length-1);notice=e.name+' loaded. Use the move tree to follow the opening from the start.';}}).catch(e=>catalogueError=String(e));}
 let repertoire=$state<Line[]>([]),repColor=$state<Color>('white'),repName=$state(''),repNotes=$state('');
 let prepared=$derived(recommendations(repertoire,repColor,fen));
 function refreshRepertoire(){try{repertoire=listLines();}catch(e){notice=String(e);}}
 async function saveRepertoire(){try{const name=repName.trim()||named[0]?.name||'My opening line';const now=Date.now();await saveLine({id:crypto.randomUUID(),name,color:repColor,pgn:pgn(),notes:repNotes.trim(),createdAt:now,updatedAt:now});refreshRepertoire();repName='';repNotes='';notice='Saved to your '+repColor+' repertoire.';}catch(e){notice=String(e);}}
 let comments=$state<Record<string,string>>({});
 function comment(text:string){
  loadGeneration++;
  if(text)comments[tree.current]=text;
  else delete comments[tree.current];
 }
 let tapping=$state(false),firstSquare=$state('');
 const panels=['Moves','Engine','Explorer','Notes','Library','All tools'] as const;
 type Panel=typeof panels[number];
 let panel=$state<Panel>('Moves');
 function showPanel(p:Panel){return panel===p||panel==='All tools';}
 function switchPanel(p:Panel){panel=p;if(p!=='Notes'&&p!=='All tools'){tapping=false;firstSquare='';}}
 function tapSquare(square:string){
  if(!firstSquare){firstSquare=square;return;}
  const mark:Mark={orig:firstSquare,brush:markColor,...(square===firstSquare?{}:{dest:square})};
  setMarks(tree.current,toggleMark(annotations[tree.current]??[],mark));
  firstSquare='';tapping=false;
 }
 let annotations=$state<Record<string,Mark[]>>({}),markFrom=$state(''),markTo=$state(''),markColor=$state<Mark['brush']>('green');
 let userShapes=$derived<DrawShape[]>((annotations[String(tree.current)]??[]).map(m=>({orig:m.orig as Key,...(m.dest?{dest:m.dest as Key}:{}),brush:m.brush})));
 function setMarks(id:number,marks:Mark[]){loadGeneration++;const next={...annotations};if(marks.length)next[String(id)]=marks;else delete next[String(id)];annotations=next;}
 function editMark(){try{const m:Mark={orig:markFrom.trim().toLowerCase(),brush:markColor,...(markTo.trim()?{dest:markTo.trim().toLowerCase()}: {})};setMarks(tree.current,toggleMark(annotations[String(tree.current)]??[],m));markFrom='';markTo='';notice='Annotation updated.';}catch(e){notice=String(e);}}
 let workspaces=$state.raw<Workspace[]>([]),workspaceName=$state(''),workspaceNotes=$state(''),activeWorkspace=$state.raw<Workspace|null>(null),workspaceBusy=$state(false),workspaceMessage=$state('');
 let draftEnabled=$state(true),drafts=$state.raw<Workspace[]>([]),draftMessage=$state(''),draftId=$state(''),draftReady=$state(false),draftBusy=$state(false);
 let draftCreated=0,draftStamp=0,lastQueued='',draftQueue:Promise<void>=Promise.resolve(),alive=true,loadGeneration=0;
 function newDraftSession(){draftId=crypto.randomUUID();draftCreated=Date.now();draftStamp=0;lastQueued='';}
 function exportSharedReview(){try{const now=Date.now(),review=makeSharedReview({id:'transfer',createdAt:now,updatedAt:now,...draftData()});const url=URL.createObjectURL(new Blob([JSON.stringify(review)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='oct-analysis-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);workspaceMessage='Shared review exported. Position notes and drawings are included; workspace notes and source headers are excluded.';}catch(e){workspaceMessage=String(e);}}
 function draftData(){return {name:workspaceName.trim()||'Untitled analysis',notes:workspaceNotes,orientation,tree:$state.snapshot(tree),comments:$state.snapshot(comments),annotations:$state.snapshot(annotations)};}
 function meaningful(){return tree.nodes.length>1||tree.nodes[0].fen!==createTree().nodes[0].fen||Object.keys(comments).length>0||Object.keys(annotations).length>0||!!workspaceName.trim()||!!workspaceNotes.trim()||orientation==='black';}
 async function refreshDrafts(){try{const rows=await listDrafts();if(alive)drafts=rows;}catch(e){if(alive)draftMessage=String(e);}}
 function queueDraft(data:ReturnType<typeof draftData>,id:string){if(!id)return;const signature=JSON.stringify(data);if(signature===lastQueued&&id===draftId)return;lastQueued=signature;const updatedAt=Math.max(Date.now(),draftCreated,draftStamp+1);draftStamp=updatedAt;const w:Workspace={...data,id,createdAt:draftCreated,updatedAt};if(alive)draftMessage='Saving recovery draft…';draftQueue=draftQueue.catch(()=>{}).then(async()=>{await saveDraft(w);if(alive&&id===draftId)draftMessage='Recovery draft saved.';if(alive)await refreshDrafts();}).catch(e=>{if(id===draftId)lastQueued='';if(alive)draftMessage='Recovery save failed: '+String(e)+' — check storage or remove an old draft (limit '+MAX_DRAFTS+').';});}
 function checkpoint(){if(draftReady&&draftEnabled&&meaningful())queueDraft(draftData(),draftId);}
 let returnGame=$state('');
 let sourceGame=$state(''),sourceLine=$state.raw<number[]>([]);
 let sourcePly=$derived(sourceLine.indexOf(tree.current));
 let traversingHistory=false;
 afterNavigate(navigation=>{traversingHistory=navigation.type==='popstate';});
 function captureHistory(){
  const workspace=draftData();
  const active=activeWorkspace?{
   id:activeWorkspace.id,createdAt:activeWorkspace.createdAt,updatedAt:activeWorkspace.updatedAt
  }:null;
  const view={workspace,name:workspaceName,panel,returnGame,active,sourceGame,sourceLine};
  // Large studies already use the IndexedDB recovery workspace.
  return JSON.stringify(view).length<=65536?view:null;
 }
 snapshot({
  id:'analysis-history-v1',
  capture:captureHistory,
  restore(view:ReturnType<typeof captureHistory>){
   if(!view||!traversingHistory)return;
   const {workspace}=view;
   try{
    const now=Date.now();
    validateWorkspace({id:'history',createdAt:now,updatedAt:now,...workspace});
    loadGeneration++;
    tree=structuredClone(workspace.tree);
    comments=structuredClone(workspace.comments);
    annotations=structuredClone(workspace.annotations);
    orientation=workspace.orientation;
    workspaceName=view.name;
    workspaceNotes=workspace.notes;
    panel=view.panel;
    returnGame=view.returnGame;
    sourceGame=view.sourceGame??'';
    sourceLine=view.sourceLine??[];
    activeWorkspace=view.active?{...workspace,...view.active}:null;
    boardRevision++;
   }catch{notice='This history entry could not be restored. Check Analysis recovery for a saved draft.';}
  }
 });
 function beforeReplacement(){returnGame='';sourceGame='';sourceLine=[];tapping=false;firstSquare="";checkpoint();loadGeneration++;newDraftSession();}
 function recoverDraft(w:Workspace){if(workspaceBusy||draftBusy)return;try{validateWorkspace(w);if(meaningful()&&!confirm('Replace current board with a copy of this recovery draft?'))return;beforeReplacement();tree=structuredClone(w.tree);comments=structuredClone(w.comments??{});annotations=structuredClone(w.annotations??{});orientation=w.orientation;workspaceName=w.name;workspaceNotes=w.notes;activeWorkspace=null;promotion=null;boardRevision++;draftMessage='Recovered draft as a new editing session; original draft retained.';}catch(e){draftMessage=String(e);}}
 async function removeDraft(w:Workspace){if(draftBusy||w.id===draftId||!confirm('Delete this recovery draft? Named workspaces are unchanged.'))return;draftBusy=true;try{await deleteDraft(w.id,w.updatedAt);await refreshDrafts();draftMessage='Recovery draft deleted.';}catch(e){draftMessage=String(e);}finally{draftBusy=false;}}
 $effect(()=>{if(!draftReady||!draftEnabled||!meaningful())return;const id=draftId,data=draftData();const timer=setTimeout(()=>queueDraft(data,id),400);return()=>clearTimeout(timer);});
 onDestroy(()=>{checkpoint();alive=false;loadGeneration++;});
 async function refreshWorkspaces(){try{workspaces=await listWorkspaces();}catch(e){workspaceMessage=String(e);}}
 async function storeWorkspace(update:boolean){if(workspaceBusy)return;workspaceBusy=true;try{
  const old=update?activeWorkspace:null;if(update&&!old)throw Error('Open a saved workspace first.');
  const now=Math.max(Date.now(),(old?.updatedAt??0)+1);
  const w:Workspace={id:old?.id||crypto.randomUUID(),name:workspaceName.trim(),notes:workspaceNotes,createdAt:old?.createdAt??now,updatedAt:now,orientation,tree:$state.snapshot(tree),comments:$state.snapshot(comments),annotations:$state.snapshot(annotations)};
  await saveWorkspace(w,old?.updatedAt??null);activeWorkspace=w;await refreshWorkspaces();workspaceMessage='Workspace saved.';
 }catch(e){workspaceMessage=String(e)+' — if another tab edited this workspace, reload it or save a new copy.';}finally{workspaceBusy=false;}}
 function openWorkspace(w:Workspace){if(workspaceBusy)return;try{validateWorkspace(w);if(meaningful()&&!confirm('Replace the current analysis board with this saved workspace? Unsaved changes will be lost.'))return;beforeReplacement();tree=structuredClone(w.tree);comments=structuredClone(w.comments??{});annotations=structuredClone(w.annotations??{});orientation=w.orientation;activeWorkspace=w;workspaceName=w.name;workspaceNotes=w.notes;promotion=null;boardRevision++;workspaceMessage='Workspace loaded.';}catch(e){workspaceMessage=String(e);}}
 async function deleteWorkspace(w:Workspace){if(workspaceBusy||!confirm('Delete this saved workspace?'))return;workspaceBusy=true;try{await removeWorkspace(w.id,w.updatedAt);if(activeWorkspace?.id===w.id)activeWorkspace=null;await refreshWorkspaces();workspaceMessage='Workspace deleted. Current board remains open.';}catch(e){workspaceMessage=String(e);}finally{workspaceBusy=false;}}
 let generation=0;
 onMount(()=>{newDraftSession();draftReady=true;void refreshDrafts();loaded=true;void refreshWorkspaces();refreshRepertoire();const params=new URLSearchParams(location.search);const id=params.get('game');const prep=params.get('prep');const fragment=new URLSearchParams(location.hash.slice(1));
 if(!id&&!prep&&location.hash==='#recovery')switchPanel('Library');
 const start=fragment.get('fen');
 prepareOpenings(id||prep||start?null:params.get('opening'));
 if(!id&&!prep&&start){
  try{
   if(start.length>128)throw Error('Invalid position');
   const moves=fragment.get('moves')?.split(' ').filter(Boolean)??[];
   if(moves.length>512||moves.some(m=>! /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)))throw Error('Invalid line');
   let loadedTree=createTree(fragment.get('root')??start);
   for(const move of moves)loadedTree=addMove(loadedTree,move);
   if(loadedTree.nodes[loadedTree.current].fen!==createTree(start).nodes[0].fen)throw Error('Line differs from position');
   tree=loadedTree;
   orientation=fragment.get('side')==='black'?'black':'white';
   notice='Exploring a copy of the position. Return to the original tab to continue.';
  }catch{notice='Could not load the requested position.';}
 }
 if(!id&&prep){try{const moves=prep.trim().split(/\s+/);if(moves.length>40||!moves.every(m=>/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)))throw Error('Invalid preparation path');let t=createTree();for(const m of moves)t=addMove(t,m);tree=t;orientation=params.get('side')==='black'?'black':'white';repColor=orientation;notice='Observed opponent reply loaded. Explore a response, then save a prepared repertoire line.';}catch(e){notice=String(e);}}if(id){const token=loadGeneration;readGame(id).then(g=>{if(!alive||token!==loadGeneration)return;if(!g||g.variant==='checkers'){notice='Saved chess game not found on this device.';return;}if(!canLoadSavedAnalysis(g)){notice='Finish the unassisted game before opening its analysis.';return;}let study:Study;
 try{study=parseStudy(g.pgn);}
 catch{study={tree:fromPgn(g.pgn),comments:{},annotations:{}};notice='Loaded only the main line. The saved PGN uses unsupported annotations.';}
 comments=study.comments;annotations=study.annotations;
 const t=study.tree,main=browseLine(t);
 sourceGame=id;
 sourceLine=main.map(node=>node.id);
 const key=params.get('position'),ply=params.get('ply'),expectedFen=params.get('fen');
 const candidate=ply!==null
  ?(/^\d+$/.test(ply)?main[Number(ply)]:undefined)
  :key?main.find(n=>positionKey(n.fen)===key):undefined;
 const match=candidate&&(!key||positionKey(candidate.fen)===key)&&(expectedFen===null||candidate.fen===expectedFen)?candidate:undefined;
 const unavailable=!match&&(key!==null||ply!==null||expectedFen!==null);
 tree=match?selectNode(t,match.id):unavailable?selectNode(t,0):t;
 const side=params.get('side');if(side==='white'||side==='black'){orientation=side;repColor=side;}if(match&&params.get('origin')==='library'){
   returnGame=base+'/my-games#'+new URLSearchParams({game:id,ply:String(main.indexOf(match)),side:orientation});
  }
  if(unavailable)notice=('Requested position not found in this game. Loaded from the start. '+notice).trim();
  else if(!notice)notice='Saved game loaded. Exploring variations does not modify the original.';}).catch(e=>notice=String(e));}});
 $effect(()=>{
  const token=++generation,boardFen=fen,count=multiPv,duration=moveTime,on=enabled;
  const history={start:path[0].fen,moves:path.slice(1).map(n=>n.uci)};
  result=null;evalError='';pending=false;
  if(!on||!loaded||terminalEval(boardFen))return;
  pending=true;
  const controller=new AbortController();
  const timer=setTimeout(async()=>{
   try{const r=await engine.evaluate(boardFen,{movetimeMs:duration,multiPv:count,signal:controller.signal,history});if(token===generation){result=r;pending=false;}}
   catch(e){if(token===generation){evalError=String(e);pending=false;}}
  },220);
  return ()=>{controller.abort();clearTimeout(timer);generation++;};
 });
 function select(id:number){tapping=false;firstSquare="";loadGeneration++;promotion=null;tree=selectNode(tree,id);notice='';}
 function playUci(uci:string){loadGeneration++;try{
  const next=addMove(tree,uci);
  if(next.nodes.length>10000||pathTo(next).length>513)throw Error('Workspace move limit reached');
  if(next.nodes.length>tree.nodes.length&&next.headers&&browseLine(tree).at(-1)?.id===tree.current)next.headers={...next.headers,Result:'*'};
  tree=next;promotion=null;notice='';}catch(e){notice=String(e);promotion=null;boardRevision++;}}
 function onMove(from:Key,to:Key){
  const candidates=position.moves({verbose:true}).filter(m=>m.from===from&&m.to===to);
  if(!candidates.length){boardRevision++;return;}
  if(candidates.some(m=>m.promotion)){promotion={from,to};boardRevision++;return;}
  playUci(from+to);
 }
 function back(){if(current.parent!==null)select(current.parent);}
 function next(){if(current.children.length)select(current.children[0]);}
 function end(){let n=current;while(n.children.length)n=tree.nodes[n.children[0]];select(n.id);}
 function keys(e:KeyboardEvent){if(cardSource||blocksNavigation(e)||promotion||tapping)return;const id=navigationTarget(tree,e.key);if(id!==null){e.preventDefault();select(id);}}
 function reset(){beforeReplacement();comments={};annotations={};activeWorkspace=null;workspaceName='';workspaceNotes='';tree=createTree();promotion=null;notice='';boardRevision++;}
 function load(){try{const raw=input.trim();if(!raw)throw Error('Paste a PGN or FEN first.');const study:Study=!raw.includes('\n')&&/^[prnbqkPRNBQK1-8]+(?:\/[prnbqkPRNBQK1-8]+){7}\s/.test(raw)?{tree:createStudyTree(raw),comments:{},annotations:{}}:parseStudy(raw);
 beforeReplacement();tree=study.tree;comments=study.comments;annotations=study.annotations;activeWorkspace=null;workspaceName='';workspaceNotes='';promotion=null;notice='Position loaded. Browse the move tree to explore variations.';boardRevision++;}catch(e){notice='Could not load position or game: '+String(e);}}
 function pgn(){return movesToPgn(playedMoves(tree),{Event:'Analysis line',Result:'*'},tree.nodes[0].fen);}
 async function copy(text:string){
  try{await navigator.clipboard.writeText(text);notice='Copied to clipboard.';}
  catch{input=text;notice='Clipboard unavailable. Copy the text from the PGN or FEN field.';}
 }
 async function paste(){
  try{input=await navigator.clipboard.readText();notice='Check the pasted text, then load it.';}
  catch{notice='Paste into the PGN or FEN field manually.';}
 }
 function download(text:string,name:string){
  const url=URL.createObjectURL(new Blob([text],{type:'application/x-chess-pgn'}));
  const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function annotated(file:boolean){
  try{
   const text=studyPgn({tree,comments,annotations});
   if(file)download(text,'analysis-study.pgn');else void copy(text);
  }catch(e){notice=String(e);}
 }
 function branch(remove:boolean){
  if(current.parent===null||promotion)return;
  if(remove&&!confirm('Delete '+current.san+' and its continuations from this board?'))return;
  checkpoint();
  const edited=editBranch({tree,comments,annotations},remove);
  loadGeneration++;sourceLine=[];tree=edited.tree;comments=edited.comments;annotations=edited.annotations;
  tapping=false;firstSquare='';boardRevision++;
 }
 async function save(){if(!path.length||path.length===1){notice='Play at least one move before saving the current line.';return;}try{const count=await saveGames([await makeGame(pgn(),'pgn')]);notice=count?'Current line saved to My Games.':'This line is already in My Games.';}catch(e){notice=String(e);}}
 function train(){setPractice({fen,label:'Analysis position',moves:playedMoves(tree)});void goto(base+'/train');}
 function review(){const moves=playedMoves(tree);if(!moves.length)return;setReviewRequest({game:{white:{name:'White'},black:{name:'Black'},result:'*',speed:'analysis',pgn:pgn()},moves,orientation});void goto(base+'/review');}
</script>
<svelte:window onkeydown={keys} onpagehide={checkpoint}/>
<svelte:head><title>Analysis Board | Chess Opening Trainer</title></svelte:head>
<section class="wrap adaptive-board-workspace" class:distance class:with-rail={enabled&&showEvalRail}>

 <div class="layout adaptive-columns">
  <section class="board-panel adaptive-board-column">
   <div class="adaptive-board-group">
   <div class="position-heading"><strong title={named[0]?.name??'Analysis position'}>{named[0]?.name??'Analysis position'}</strong>{#if named[0]}<span>{named[0].eco}</span>{/if}<span class="position-turn">{position.isCheckmate()?'Checkmate':position.isStalemate()?'Stalemate':position.isThreefoldRepetition()?'Threefold repetition':(turn==='white'?'White':'Black')+' to move'+(position.isCheck()?' · Check':'')}</span></div>
   <div class="board-row">
    {#if enabled&&showEvalRail}<div class="eval-rail"><EvalBar {score} flipped={orientation==='black'}/></div>{/if}
    {#key boardRevision+':'+tree.current}<div class="board"><Board {fen} turnColor={turn} {orientation} {dests} movableColor={promotion?undefined:turn} {lastMove} check={position.isCheck()} {shapes} {userShapes} onShapesChange={marks=>setMarks(tree.current,normalizeMarks(marks))} allowDrawing onUserMove={onMove}>
    {#snippet overlay()}{#if tapping&&$preferences.drawing}
     <div class="tap-grid">
      {#each Array(64) as _,index}
       {@const i=orientation==='white'?index:63-index}
       {@const square='abcdefgh'[i%8]+(8-Math.floor(i/8))}
       <button aria-label={'Mark '+square} aria-pressed={firstSquare===square} onclick={()=>tapSquare(square)}></button>
      {/each}
     </div>
    {/if}{/snippet}</Board></div>{/key}
   </div>
   <div class="controls center move-controls" role="group" aria-label="Analysis move navigation"><button onclick={()=>select(0)} aria-label="Start"><MoveNavIcon kind="first"/></button><button onclick={back} disabled={current.parent===null} aria-label="Previous move"><MoveNavIcon kind="previous"/></button><div class="move-position"><strong aria-label="Current move">{moveLabel}</strong><span>{path.length-1} plies</span></div><button onclick={next} disabled={!current.children.length} aria-label="Next move"><MoveNavIcon kind="next"/></button><button onclick={end} aria-label="End of line"><MoveNavIcon kind="last"/></button><button aria-label="Flip" title="Flip board" onclick={()=>orientation=orientation==='white'?'black':'white'}><MoveNavIcon kind="flip"/></button></div>
   </div>
   <p class="feedback" role="status">{notice}</p>
   {#if promotion}<div class="controls">Promote to {#each ['q','r','b','n'] as piece}<button onclick={()=>{if(promotion)playUci(promotion.from+promotion.to+piece);}}>{piece.toUpperCase()}</button>{/each}<button onclick={()=>{promotion=null;boardRevision++;}}>Cancel</button></div>{/if}
   {#if distance}<DistanceControls {fen} {orientation} contextKey={tree.current+':'+fen+':'+tree.nodes.length} enabled={!promotion&&!tapping&&!position.isGameOver()} message={notice||turn+' to move'} onMove={playUci} actions={[
 {id:'start',label:'Start of line',enabled:tree.current!==0&&!promotion&&!tapping,run:()=>select(0)},
 {id:'previous',label:'Previous position',enabled:current.parent!==null&&!promotion&&!tapping,run:back},
 {id:'next',label:'Next position',enabled:current.children.length>0&&!promotion&&!tapping,run:next},
 {id:'end',label:'End of variation',enabled:current.children.length>0&&!promotion&&!tapping,run:end},
 {id:'previous-variation',label:'Previous variation',enabled:navigationTarget(tree,'ArrowUp')!==null&&!promotion&&!tapping,run:()=>{const n=navigationTarget(tree,'ArrowUp');if(n!==null)select(n);}},
 {id:'next-variation',label:'Next variation',enabled:navigationTarget(tree,'ArrowDown')!==null&&!promotion&&!tapping,run:()=>{const n=navigationTarget(tree,'ArrowDown');if(n!==null)select(n);}},
 {id:'flip',label:'Flip display',enabled:true,run:()=>{orientation=orientation==='white'?'black':'white';}},
 {id:'engine-on',label:'Enable Stockfish',enabled:!enabled,run:()=>{enabled=true;}},
 {id:'engine-off',label:'Disable Stockfish',enabled:enabled,run:()=>{enabled=false;}}
 ]}/>{/if}

  </section>
  <section class="side adaptive-context">
   <header class="context-heading"><h1>Analysis board</h1><details class="context-menu"><summary>Options</summary><div class="panel"><QuickBoardSettings/><a href={base+'/editor#'+new URLSearchParams({fen,side:orientation})} target="_blank" rel="noopener">Edit current position ↗</a>{#if !position.isGameOver()}<a href={base+'/play#'+new URLSearchParams({fen,side:orientation})} target="_blank" rel="noopener">Play from position ↗</a>{/if}<button aria-pressed={distance} onclick={e=>{distance=!distance;e.currentTarget.closest('details')?.removeAttribute('open');}}>{distance?'Exit distance mode':'Distance analysis mode'}</button><div class="controls"><button onclick={reset}>Reset board</button><button onclick={train} disabled={position.isGameOver()}>Practice from here</button></div><details class="board-help"><summary>Board controls &amp; keyboard shortcuts</summary><p class="muted">Right-click or right-drag to annotate. Green by default, Ctrl or Shift for red, Alt for blue, Ctrl+Alt for amber. Left/Right browse moves; Up/Down choose sibling variations; Home/End jump to line ends.</p></details></div></details><details class="context-menu"><summary>Share / Export</summary><div class="panel"><button onclick={()=>{cardSource={fen,orientation,root:path[0].fen,moves:path.slice(1).map(n=>n.uci)};}}>Create position card</button><button onclick={()=>copy(fen)}>Copy FEN</button><button onclick={()=>annotated(false)}>Copy annotated PGN</button><button onclick={()=>annotated(true)}>Download annotated PGN</button><button onclick={()=>copy(pgn())} disabled={path.length<2}>Copy line PGN</button><button onclick={()=>download(pgn(),'analysis-line.pgn')} disabled={path.length<2}>Download line</button></div></details></header>
    {#if returnGame}<a href={returnGame}>Return to original game</a>{/if}
   {#if sourceGame}
    <OrganizationActions ids={[sourceGame]} position={sourcePly>=0?{kind:'chess',ply:sourcePly,fen,side:orientation}:undefined}/>
   {/if}
   <div class="workspace-switch" role="group" aria-label="Analysis workspace panels">{#each panels as p}<button aria-pressed={panel===p} onclick={()=>switchPanel(p)}>{p}</button>{/each}</div>
   <div class="workspace-content">
   <div class="workspace-section" hidden={!showPanel('Moves')}><div class="panel"><h2>Move notation</h2><LineBrowser {tree} onselect={select}/>
    {#if current.parent!==null}
     <div class="controls">
      <button disabled={!!promotion||tree.nodes[current.parent].children[0]===current.id} onclick={()=>branch(false)}>Promote variation</button>
      <button disabled={!!promotion} onclick={()=>branch(true)}>Delete branch</button>
      {#if current.nags?.length}<span>Glyphs {current.nags.map(n=>'$'+n).join(' ')}</span>{/if}
     </div>
    {/if}

    <details><summary>Full move tree</summary><p class="muted">Explore a different move from any earlier position without losing your original line.</p><div class="tree"><VariationNode nodes={tree.nodes} id={0} current={tree.current} onselect={select}/></div></details><div class="controls"><button onclick={save} disabled={path.length<2}>Save line</button><button onclick={review} disabled={path.length<2}>Review line</button></div></div></div>
   <div class="workspace-section" hidden={!showPanel('Notes')}><div class="panel notes-panel"><h2>Position notes</h2>   <label>Position note<textarea rows="2" maxlength="2000" value={comments[tree.current]??''} oninput={e=>comment(e.currentTarget.value)}></textarea></label>
   {#if $preferences.drawing}<div class="controls">
    <button aria-pressed={tapping} onclick={()=>{loadGeneration++;firstSquare='';tapping=!tapping;}}>{tapping?'Cancel marking':'Tap to mark'}</button>
    {#if tapping}<label>Brush <select bind:value={markColor}>{#each ['green','blue','red','yellow'] as c}<option value={c}>{c}</option>{/each}</select></label>
     <span role="status">{firstSquare?'Tap '+firstSquare+' again for a circle or another square for an arrow.':'Tap the first square.'}</span>{/if}
   </div>{/if}
   <details class="panel"><summary>Position annotations ({userShapes.length})</summary><p class="muted">Draw on the board or enter squares below. Leave destination empty for a circle. Repeat a mark to remove it.</p><div class="controls"><label>From <input aria-label="Annotation from" bind:value={markFrom} maxlength="2" size="3" placeholder="e2"/></label><label>To <input aria-label="Annotation to" bind:value={markTo} maxlength="2" size="3" placeholder="e4"/></label><label>Color <select bind:value={markColor}>{#each ['green','blue','red','yellow'] as c}<option value={c}>{c}</option>{/each}</select></label><button onclick={editMark}>Toggle annotation</button><button disabled={!userShapes.length} onclick={()=>setMarks(tree.current,[])}>Clear position annotations</button></div></details></div></div>
   <div class="workspace-section" hidden={!showPanel('Engine')}><div class="panel">
    <div class="heading"><h2>Stockfish</h2><label class="toggle"><input type="checkbox" bind:checked={enabled}/> Live evaluation</label></div>
    <div class="controls"><label>Lines <select bind:value={multiPv}><option value={1}>1</option><option value={2}>2</option><option value={3}>3</option><option value={5}>5</option></select></label><label>Search time <select bind:value={moveTime}><option value={300}>Quick</option><option value={600}>Normal</option><option value={1500}>Deep</option></select></label><label><input type="checkbox" bind:checked={arrows}/> Best move arrow</label></div>
    {#if score}<p class="score">{formatEval(score)} <span>White perspective</span></p>{/if}
    {#if pending}<p aria-live="polite">Analyzing position…</p>{/if}
    {#if evalError}<p role="alert">{evalError}</p>{/if}
    {#each lines as line}<div class="pv"><strong>{formatEval(line.score)}</strong><span>{line.san.join(' ')}</span><button disabled={!line.pv.length||!!promotion} onclick={()=>playUci(line.pv[0])}>Play</button></div>{/each}
    {#if !enabled}<p class="muted">Enable evaluation to compare candidate moves.</p>{/if}
    <label><input type="checkbox" bind:checked={showEvalRail}/> Show evaluation bar</label>
   </div></div>
   <div class="workspace-section" hidden={!showPanel('Explorer')}><div class="panel"><div class="heading"><h2>Opening theory</h2><a href={base+'/openings'}>Browse catalogue</a></div>
    {#if catalogueError}<p>{catalogueError}</p><button onclick={()=>prepareOpenings()}>Retry</button>{:else if !catalogue}<p class="muted">Preparing opening index…</p>{:else}
    {#if named.length}<strong>{named[0].eco} · {named[0].name}</strong>{#if named.length>1}<details><summary>Other names at this position ({named.length-1})</summary>{#each named.slice(1) as e}<p>{e.eco} · {e.name}</p>{/each}</details>{/if}<p class="muted">Most recent named position on this move path.</p>{:else}<p class="muted">No named opening reached yet.</p>{/if}
    {#if continuations.length}<p class="muted">Named theory continuations (number of catalogue lines, not game frequency)</p><div class="controls">{#each continuations as m}<button disabled={!!promotion} onclick={()=>playUci(m.uci)}>{m.san} · {m.openings}</button>{/each}</div>{:else}<p class="muted">No further named catalogue moves at this position.</p>{/if}
    {/if}</div>
   <PublicStats {fen} onmove={playUci}/>
   <div class="panel"><div class="heading"><h2>My repertoire</h2><a href={base+'/repertoire'}>Manage lines</a></div>
    <div class="controls"><label>My side <select bind:value={repColor}><option value="white">White</option><option value="black">Black</option></select></label></div>
    {#if prepared.length}<p class="muted">Your prepared moves at this position</p>{#each prepared as move}<div class="pv"><button disabled={!!promotion} onclick={()=>playUci(move.uci)}>{move.san}</button><span>{move.lines.join(', ')}</span></div>{/each}{:else}<p class="muted">No prepared move for this side at the current position.</p>{/if}
    <div class="controls"><input bind:value={repName} placeholder="Line name (optional)" aria-label="Repertoire line name"/></div><textarea bind:value={repNotes} placeholder="Notes or plans (optional)" rows="2" aria-label="Repertoire notes"></textarea><button onclick={saveRepertoire} disabled={path.length<2}>Save current line to repertoire</button>
   </div></div>
   <div class="workspace-section" hidden={!showPanel('Library')}><div class="panel"><h2>Analysis recovery</h2><label><input type="checkbox" bind:checked={draftEnabled}/> Automatically save recovery drafts</label><p class="muted">Drafts are separate from named workspaces. Recover a copy after reload, or delete old drafts. Up to {MAX_DRAFTS} drafts on this device.</p><div class="controls"><button onclick={checkpoint} disabled={!draftEnabled||!meaningful()}>Save recovery now</button></div><p class="feedback" role="status">{draftMessage}</p><div class="workspace-list">{#each drafts as d (d.id)}<div class="controls"><button class="workspace-pick" disabled={draftBusy||d.id===draftId} onclick={()=>recoverDraft(d)}>{d.name} · {d.tree.nodes.length-1} moves · {new Date(d.updatedAt).toLocaleString()}{d.id===draftId?' (current)':''}</button><button disabled={draftBusy||d.id===draftId} aria-label={'Delete recovery draft '+d.name} onclick={()=>removeDraft(d)}>Delete draft</button></div>{:else}<p>No recovery drafts yet.</p>{/each}</div></div><div class="panel"><h2>Saved analysis workspaces</h2><details><summary>Review on a shared TV</summary><p>Export the current tree, selected position, orientation and position annotations. Invited participants can view position notes and drawings; private workspace notes and PGN headers are excluded.</p><button onclick={exportSharedReview}>Export shared analysis review</button><a href={base+'/rooms'} target="_blank" rel="noopener">Open shared rooms</a></details><p class="muted">Save all branches, current position, board orientation and notes. PGN line export remains separate. Position arrows and square circles are saved with the workspace. Live engine evaluations are not saved.</p>
    <label>Workspace name <input aria-label="Workspace name" bind:value={workspaceName} maxlength="160" placeholder="e.g. Scotch preparation"/></label><label>Workspace notes <textarea aria-label="Workspace notes" bind:value={workspaceNotes} maxlength="20000" rows="3"></textarea></label>
    <div class="controls"><button disabled={workspaceBusy||!workspaceName.trim()} onclick={()=>storeWorkspace(false)}>Save new workspace</button>{#if activeWorkspace}<button disabled={workspaceBusy||!workspaceName.trim()} onclick={()=>storeWorkspace(true)}>Update workspace</button>{/if}</div>
    <div class="workspace-list">{#each workspaces as w (w.id)}<div class="controls"><button class="workspace-pick" disabled={workspaceBusy} onclick={()=>openWorkspace(w)}>{w.name} · {w.tree.nodes.length-1} moves</button><button disabled={workspaceBusy} aria-label={'Delete workspace '+w.name} onclick={()=>deleteWorkspace(w)}>Delete</button></div>{:else}<p>No saved workspaces yet.</p>{/each}</div><p class="feedback" role="status">{workspaceMessage}</p>
   </div>
   <div class="panel"><h2>Load PGN or FEN</h2><textarea bind:value={input} placeholder="Paste a game or position…" rows="4" aria-label="PGN or FEN"></textarea><div class="controls"><button onclick={paste}>Paste from clipboard</button><button onclick={load}>Load position / game</button><a href={base+'/my-games'}>My games</a></div></div></div></div>
  </section>
 </div>
</section>
{#if cardSource}<PositionCard source={cardSource} onclose={()=>cardSource=null}/>{/if}
<style>
.wrap{width:100%;min-width:0;max-width:1260px;margin:auto}.layout{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:20px}.board-panel,.side,.panel{min-width:0;max-width:100%}.board-row{display:flex;justify-content:center;gap:8px;min-width:0;max-width:100%}.board{width:100%;min-width:0;max-width:min(680px,calc(100dvh - 170px));position:relative;flex:1 1 0}.panel{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:14px;margin-bottom:12px}.controls,.heading{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.heading{justify-content:space-between}.center{justify-content:center;margin:12px 0}.muted{color:var(--text-dim);font-size:13px;line-height:1.5}h1{margin:8px 0}h2{font-size:18px;margin:6px 0 12px;font-weight:700}.feedback{font-size:13px;color:var(--text-dim);border-left:2px solid var(--accent);padding-left:8px}.feedback:empty{display:none}button,select,textarea{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:7px 10px}button{cursor:pointer}button:disabled{opacity:.45;cursor:not-allowed}textarea{width:100%;box-sizing:border-box;resize:vertical;margin-bottom:10px}.workspace-list{max-height:260px;overflow:auto;margin-top:8px}.workspace-pick{max-width:100%;overflow-wrap:anywhere;text-align:left}.workspace-list .controls{margin:6px 0}.tree{max-width:100%;max-height:320px;overflow:auto;margin:12px 0}.pv{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--border)}.pv span{flex:1;min-width:0;overflow-wrap:anywhere}.score{font-size:24px;font-weight:700}.score span{font-size:12px;font-weight:400;color:var(--text-dim)}a{color:var(--accent)}label{font-size:13px}@media(max-width:800px){.layout{grid-template-columns:minmax(0,1fr)}.board{max-width:100%}.panel .controls label{max-width:100%;min-width:0}.panel .controls select{max-width:100%}.panel input:not([type=checkbox]){width:100%;min-width:0}.heading>*{min-width:0;max-width:100%}}
.tap-grid{position:absolute;inset:0;display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(8,1fr);z-index:5}
.tap-grid button{background:transparent;border:0;padding:0;border-radius:0}
.tap-grid button[aria-pressed=true]{box-shadow:inset 0 0 0 4px var(--accent)}
.distance .board{max-width:min(80dvh,840px)}.distance .controls button{min-height:44px}
 .position-heading{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;margin-bottom:8px;font-size:13px;color:var(--text-dim)}.position-heading strong{font-size:17px;color:var(--text)}.position-turn{margin-left:auto;font-weight:600;color:var(--text)}.board-help{margin:8px 0;color:var(--text-dim);font-size:13px}.board-help summary{cursor:pointer}.workspace-switch{display:flex;flex-wrap:wrap;gap:5px;padding:8px;background:var(--panel);border:1px solid var(--border);border-radius:8px;margin-bottom:10px}.workspace-switch button{flex:1 1 auto;min-height:40px;font-size:13px}.workspace-switch button[aria-pressed=true]{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 20%,var(--panel));font-weight:700}.workspace-section[hidden]{display:none}
 @media(min-width:801px){.side{position:sticky;top:0;align-self:start}.workspace-content{max-height:calc(100dvh - 155px);overflow:auto;overscroll-behavior:contain;padding-right:4px;scrollbar-gutter:stable}}
 @media(max-width:800px){.workspace-switch button{min-height:44px}.workspace-content{max-height:48dvh;overflow:auto;overscroll-behavior:contain}.position-heading strong{font-size:15px}}

/* Rail space is budgeted inside the board group, never over the squares. */
.wrap.adaptive-board-workspace{max-width:none;--workspace-reserve:236px}
.wrap.with-rail{--workspace-rail:24px}
.wrap .layout.adaptive-columns{grid-template-columns:minmax(0,1fr) var(--workspace-panel);gap:var(--workspace-gap)}
.wrap .board-row{gap:8px;align-items:stretch}
.wrap .board{max-width:var(--workspace-edge);width:auto;flex:1 1 0}
.eval-rail{width:16px;min-width:16px;flex:0 0 16px;display:flex;justify-content:center}
.eval-rail :global(.eval-bar){width:100%;min-width:0}
.eval-rail :global(.eval-num){max-width:100%;overflow:hidden;text-overflow:clip;padding:0;font-size:9px}
.wrap .position-heading{min-height:28px;height:28px;flex-wrap:nowrap;overflow:hidden}
.wrap .position-heading strong{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wrap .position-turn{white-space:nowrap;flex-shrink:0;font-size:12px}
.wrap .move-controls{margin:6px 0;min-height:38px;gap:4px}
.wrap .move-controls button{min-height:36px;padding:5px 8px}
.wrap .side{position:sticky;top:8px}
.wrap .workspace-content{max-height:max(160px,calc(100dvh - 170px))}
.wrap.distance .board{max-width:min(80dvh,840px)}
@media(max-width:780px){
 .wrap.adaptive-board-workspace{--workspace-reserve:264px}
 .wrap .layout.adaptive-columns{grid-template-columns:minmax(0,1fr)}
 .wrap .side{position:static}
 .wrap .position-heading strong{font-size:13px}
 .wrap .move-controls button{min-height:44px}
 .wrap .workspace-content{max-height:48dvh}
}
@media(max-height:480px){
 .wrap.adaptive-board-workspace{--workspace-reserve:190px}
}

/* Keep the board's primary controls together; secondary tools live in context. */
.wrap.adaptive-board-workspace{--workspace-reserve:180px}
.wrap .layout.adaptive-columns{grid-template-columns:minmax(0,1fr) minmax(230px,min(var(--workspace-panel),35%))}
.wrap .context-heading{position:relative;display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.context-heading h1{font-size:18px;flex:1 1 110px;margin:0}
.context-menu{position:static;flex:0 0 auto}
.context-menu summary{cursor:pointer;font-size:12px;padding:7px 9px;border:1px solid var(--border);border-radius:6px;background:var(--panel-raised)}
.context-menu>.panel{position:absolute;right:0;top:calc(100% + 5px);z-index:12;width:min(280px,100%);display:grid;gap:7px;box-shadow:0 6px 20px #0007}
.context-menu:not([open])>.panel{display:none}
.context-menu .controls{display:grid}
.notes-panel>.panel{margin-top:10px}
.wrap .move-controls{gap:6px}
.wrap .move-controls button{min-width:38px;min-height:40px}
.wrap .workspace-switch button{flex:1 1 27%;min-height:36px}
.wrap .feedback:not(:empty){margin:6px 0}
.wrap .move-controls span{font-variant-numeric:tabular-nums}
.wrap .workspace-content{max-height:max(160px,calc(100dvh - 205px))}
@media(max-width:780px){
 .wrap.adaptive-board-workspace{--workspace-reserve:210px}
 .wrap .layout.adaptive-columns{grid-template-columns:minmax(0,1fr)}
 .wrap .context-heading{margin-top:4px}
 .wrap .workspace-content{max-height:none;overflow:visible;padding-right:0}
 .wrap .move-controls button{min-height:44px}
}
@media(max-height:480px){.wrap.adaptive-board-workspace{--workspace-reserve:180px}}

.move-position{display:grid;justify-items:center;min-width:50px;max-width:100px;gap:1px;line-height:1.1}
.move-position strong{font-size:14px;white-space:nowrap}.move-position span{font-size:10px;color:var(--text-dim)}
.wrap .move-controls button{display:inline-flex;justify-content:center;align-items:center;padding:6px;flex:0 0 auto}
@media(max-width:780px) and (orientation:portrait){
 .wrap .move-controls{display:grid;grid-template-columns:repeat(2,minmax(38px,1fr)) minmax(42px,1.25fr) repeat(3,minmax(38px,1fr));gap:4px}
 .wrap .move-controls button{width:100%;min-width:0;min-height:44px}
 .wrap .workspace-switch{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));padding:4px;gap:4px;margin-bottom:6px}
 .wrap .workspace-switch button{min-width:0;padding:5px 3px;min-height:44px}
 .wrap .context-heading h1{font-size:15px}.wrap .context-heading{margin:0 0 5px}
 .wrap .panel{padding:9px;margin-bottom:7px}
 .wrap .board{touch-action:none;overscroll-behavior:contain}
}
@media(max-width:780px) and (min-height:660px) and (orientation:portrait){
 .wrap:not(.distance).adaptive-board-workspace{--workspace-reserve:315px}
 .wrap:not(.distance) .side{max-height:max(165px,calc(100dvh - min(var(--workspace-edge),100vw - 24px) - 162px));overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable;min-height:0}
 .wrap:not(.distance) .workspace-content{max-height:none;overflow:visible}
}
</style>