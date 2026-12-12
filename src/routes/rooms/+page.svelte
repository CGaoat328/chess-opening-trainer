<script lang="ts">
 import {onMount,onDestroy} from 'svelte';
 import {randomId} from '$lib/rooms/id';
 import {Chess} from 'chess.js';
 import {untrack} from 'svelte';
 import {engine} from '$lib/engine/engine';
 import {pathTo,pvSan} from '$lib/analysis/tree';
 import {saveWorkspace} from '$lib/analysis/workspace-storage';
 import {saveLine} from '$lib/repertoire/storage';
 import type {Key} from 'chessground/types';
 import Board from '$lib/board/Board.svelte';
 import DistanceControls from '$lib/board/DistanceControls.svelte';
 import {legalDestinations} from '$lib/board/interaction';
 import {base} from '$lib/base';
 import {canMove,canStudy,roomPosition,type RoomView,type RoomMode,type RoomAction,type Role,type Access,type EngineLine} from '$lib/rooms/protocol';
 import {createTabRoom,connectTabRoom,createLanRoom,connectLanRoom,readInvite,inviteUrl,type RoomClient,type TransportKind} from '$lib/rooms/transport';
 import {saveGames} from '$lib/personal-history/storage';
 import type {ControlAction} from '$lib/board/control-actions';
 let view=$state.raw<RoomView|null>(null),mode=$state<RoomMode>('study'),transport=$state<TransportKind>('tabs'),access:Access|null=null,client=$state.raw<RoomClient|null>(null),timer:ReturnType<typeof setInterval>|undefined,generation=0,reading=false;
 let seed=$state(''),humanColor=$state<'white'|'black'>('white'),difficulty=$state<'easy'|'medium'|'hard'>('medium'),workspaceName=$state('Shared study'),repColor=$state<'white'|'black'>('white'),engineBusy=$state(false),engineError=$state(''),showEngine=$state(true),engineJob='',engineController:AbortController|undefined;
 let busy=$state(false),connected=$state(false),error=$state(''),notice=$state(''),boardOnly=$state(false),showBoard=$state(true),distance=$state(false),promotion=$state<{from:Key;to:Key}|null>(null),boardRevision=$state(0);
 let snap=$derived(view?.snapshot),role=$derived(view?.role),node=$derived(snap?.tree.nodes[snap.tree.current]),fen=$derived(node?.fen||new Chess().fen()),position=$derived(new Chess(fen)),turn=$derived(position.turn()==='w'?'white' as const:'black' as const);
 let movable=$derived(!!snap&&!!role&&connected&&!busy&&!promotion&&canMove(snap,role)&&!(snap.mode==='bot'&&role==='host')),study=$derived(!!snap&&!!role&&connected&&!busy&&canStudy(snap,role)),host=$derived(role==='host'),dests=$derived(legalDestinations(position));
 let last=$derived(node?.uci?[node.uci.slice(0,2) as Key,node.uci.slice(2,4) as Key] as [Key,Key]:undefined);
 let actions=$derived<ControlAction[]>([
 {id:'start',label:'Start position',enabled:study&&node?.parent!==null,run:()=>send({kind:'navigate',direction:'start'})},
 {id:'previous',label:'Previous position',enabled:study&&node?.parent!==null,run:()=>send({kind:'navigate',direction:'previous'})},
 {id:'next',label:'Next position',enabled:study&&!!node?.children.length,run:()=>send({kind:'navigate',direction:'next'})},
 {id:'end',label:'End of variation',enabled:study&&!!node?.children.length,run:()=>send({kind:'navigate',direction:'end'})},
 {id:'previous-variation',label:'Previous variation',enabled:study&&node?.parent!==null,run:()=>send({kind:'navigate',direction:'previous-variation'})},
 {id:'next-variation',label:'Next variation',enabled:study&&node?.parent!==null,run:()=>send({kind:'navigate',direction:'next-variation'})},
 {id:'engine-on',label:'Enable study engine',enabled:study&&!snap?.engineEnabled,run:()=>send({kind:'engine',enabled:true})},
 {id:'engine-off',label:'Disable study engine',enabled:study&&!!snap?.engineEnabled,run:()=>send({kind:'engine',enabled:false})},
 {id:'flip',label:'Flip shared display',enabled:!!host&&connected&&!busy&&!snap?.closed,run:()=>send({kind:'flip'})}
 ]);
 function accept(v:RoomView){if(!view||v.snapshot.revision>=view.snapshot.revision){if(view?.snapshot.revision!==v.snapshot.revision){promotion=null;boardRevision++;}view=v;}connected=true;}
 async function refresh(){const c=client,token=generation;if(!c||reading)return;reading=true;try{const v=await c.read();if(token===generation){accept(v);error='';}}catch(e){if(token===generation){connected=false;error=String(e);}}finally{if(token===generation)reading=false;}}
 function disconnect(){generation++;engineController?.abort();engineController=undefined;engineJob='';engineBusy=false;engineError='';if(timer)clearInterval(timer);timer=undefined;client?.close();client=null;access=null;view=null;connected=false;reading=false;busy=false;promotion=null;}
 function attach(c:RoomClient,a:Access,kind:TransportKind){disconnect();client=c;access=a;transport=kind;void refresh();timer=setInterval(refresh,1200);}
 async function create(kind:TransportKind){if(busy)return;busy=true;try{const settings={seed:mode==='play'?'':seed,humanColor,difficulty};const r=kind==='tabs'?createTabRoom(mode,settings):await createLanRoom(mode,settings);attach(r.client,r.access,kind);if(kind==='lan')history.replaceState(history.state,'',inviteUrl(kind,r.access,location.origin,base+'/rooms'));}catch(e){error=String(e);}finally{busy=false;}}
 onMount(()=>{try{const params=new URLSearchParams(location.hash.slice(1));if(params.has('seed')){seed=params.get('seed')||'';mode='bot';history.replaceState(history.state,'',base+'/rooms');return;}const invite=readInvite(location.hash);if(invite)attach(invite.kind==='tabs'?connectTabRoom(invite.access):connectLanRoom(invite.access),invite.access,invite.kind);}catch(e){error=String(e);}});
 onDestroy(disconnect);
 async function send(action:RoomAction){if(!client||!snap||busy||!connected)return;busy=true;const c=client,token=generation,cmd={id:randomId(),revision:snap.revision,action};try{const v=await c.send(cmd);if(token===generation){accept(v);notice='Command accepted.';error='';}}catch(e){if(token===generation){notice='Command not confirmed: '+String(e);await refresh();}}finally{if(token===generation){busy=false;boardRevision++;}}}
 async function submit(uci:string){if(!snap||!role||!connected||busy||!canMove(snap,role)||snap.mode==='bot'&&role==='host')return;promotion=null;await send({kind:'move',uci});}
 function onMove(from:Key,to:Key){if(!movable)return;if(position.moves({verbose:true}).some(m=>m.from===from&&m.to===to&&m.promotion)){promotion={from,to};boardRevision++;return;}void submit(from+to);}
 function linkFor(token:string){return access?inviteUrl(transport,{roomId:access.roomId,token},location.origin,base+'/rooms'):'';}
 async function copyLink(token:string){try{await navigator.clipboard.writeText(linkFor(token));notice='Invitation copied.';}catch{notice='Copy the invitation link manually.';}}
 async function saveGame(){if(!snap||!host||snap.mode==='study'||snap.result==='*'||busy)return;busy=true;try{const c=roomPosition(snap.tree),date=new Date().toISOString().slice(0,10);c.setHeader('White','Room White');c.setHeader('Black','Room Black');c.setHeader('Result',snap.result);c.setHeader('Date',date.replaceAll('-','.'));const n=await saveGames([{id:'local:'+snap.roomId,source:'local',pgn:c.pgn(),white:'Room White',black:'Room Black',result:snap.result,date,opening:'',eco:'',url:'',importedAt:Date.now(),mode:'local'}]);notice=n?'Completed game saved to My Games.':'This room game was already saved.';}catch(e){notice=String(e);}finally{busy=false;}}
 function currentLine(){if(!snap)return '';return roomPosition(snap.tree).pgn();}
 function botLink(){return base+'/rooms#'+new URLSearchParams({seed:currentLine()});}
 async function storeStudy(asLine=false){if(!snap||!host||snap.mode!=='study'||busy)return;const s=snap;busy=true;try{const now=Date.now(),name=workspaceName.trim()||'Shared study';if(asLine)await saveLine({id:randomId(),name,color:repColor,pgn:currentLine(),notes:'From shared study',createdAt:now,updatedAt:now});else await saveWorkspace({id:randomId(),name,notes:'Shared study snapshot, revision '+s.revision,createdAt:now,updatedAt:now,orientation:s.orientation,tree:structuredClone(s.tree)});notice=asLine?'Selected line saved to repertoire.':'Study tree saved as a new analysis workspace.';}catch(e){notice=String(e);}finally{busy=false;}}
 async function runHostEngine(){const s=snap;if(!s||!host||!connected||busy||s.closed||!s.hostActive)return;const bot=s.mode==='bot'&&s.result==='*'&&canMove(s,'host'),analysis=s.mode==='study'&&s.engineEnabled&&!s.evaluation&&!roomPosition(s.tree).isGameOver();if(!bot&&!analysis)return;const key=s.roomId+':'+s.revision;if(engineJob===key||engineBusy)return;engineJob=key;engineBusy=true;engineError='';const token=generation,c=new AbortController();engineController=c;try{const p=roomPosition(s.tree);if(bot){engine.setStrength({elo:{easy:600,medium:1200,hard:1800}[s.difficulty??'medium']});const r=await engine.bestMove(p.fen(),{movetimeMs:350});if(!r.uci)throw Error('No bot move returned.');if(token===generation&&snap?.revision===s.revision&&!busy&&connected)await send({kind:'move',uci:r.uci});}else{const r=await engine.evaluate(p.fen(),{movetimeMs:500,multiPv:3,signal:c.signal,history:{start:s.tree.nodes[0].fen,moves:pathTo(s.tree).slice(1).map(n=>n.uci)}});const lines:EngineLine[]=r.lines.filter(l=>l.pv.length&&(l.score.cp!==undefined||l.score.mate!==undefined)).map(l=>({...((l.score.mate!==undefined)?{mate:l.score.mate}:{cp:l.score.cp}),pv:l.pv.slice(0,20)}));if(!lines.length)throw Error('No engine continuation returned.');if(token===generation&&snap?.revision===s.revision&&!busy&&connected&&!c.signal.aborted)await send({kind:'evaluation',lines});}}catch(e){if(token===generation&&!c.signal.aborted)engineError=String(e);}finally{if(token===generation){engineBusy=false;engineController=undefined;}}}
 $effect(()=>{snap?.revision;host;connected;busy;engineBusy;untrack(()=>{if(!engineBusy)void runHostEngine();});});
 function leave(){if(host&&!snap?.closed&&!confirm('Leave the host display? Tab rooms end; LAN rooms pause without a host.'))return;disconnect();history.replaceState(history.state,'',base+'/rooms');}
</script>
<svelte:head><title>Shared chess rooms | OpenChessTrainer</title></svelte:head>
<section class="wrap" class:boardOnly>
 <header class="controls"><h1>Shared chess rooms</h1>{#if view}<button onclick={()=>boardOnly=!boardOnly}>{boardOnly?'Exit board-only display':'Board-only display'}</button><button onclick={leave}>Leave room</button>{/if}</header>
 {#if error}<p role="alert">{error}</p>{/if}
 {#if !view&&!client}
 <p>Use a shared screen and separate controller views. Create a study to explore variations or a two-seat game to play chess. No personal library is shared.</p>
 <label>Room activity <select bind:value={mode}><option value="study">Shared analysis</option><option value="play">Two-player chess</option><option value="bot">Bot test from opening</option></select></label>
 {#if mode!=='play'}<label>Optional opening PGN or FEN<textarea bind:value={seed} maxlength="10000" rows="3" placeholder="1. e4 e5 2. Nf3 Nc6 3. d4 *"></textarea></label>{/if}
 {#if mode==='bot'}<div class="controls"><label>Your side <select bind:value={humanColor}><option value="white">White</option><option value="black">Black</option></select></label><label>Bot difficulty <select bind:value={difficulty}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label></div>{/if}
 <div class="controls"><button disabled={busy} onclick={()=>create('tabs')}>Create same-device room</button><button disabled={busy} onclick={()=>create('lan')}>Create LAN room</button></div>
 <p class="muted">Same-device rooms only connect tabs in the same browser profile. LAN rooms require the optional local host companion, served on its own address. No hosted rooms yet.</p>
 {:else if !view}<p role="status">Connecting to room…</p><button onclick={leave}>Cancel connection</button>
 {:else if snap}
 <p class="room-status" role="status">{snap.closed?'Room closed':!connected?'Disconnected':!snap.hostActive?'Host paused':snap.result!=='*'?'Game ended: '+snap.result:turn+' to move'} · Revision {snap.revision} · {role} · {snap.mode==='study'?'Shared analysis':snap.mode==='bot'?'Bot test':'Two-player chess'}</p>
 {#if engineBusy}<p aria-live="polite">Host Stockfish thinking…</p>{/if}{#if engineError}<p role="alert">{engineError}</p><button onclick={()=>{engineJob='';void runHostEngine();}}>Retry host engine</button>{/if}
 {#if snap.mode==='study'&&snap.engineEnabled&&showEngine&&snap.evaluation}<section class="panel" aria-label="Shared engine analysis"><h2>Stockfish variations (White perspective)</h2>{#each snap.evaluation as line}<p>{line.mate!==undefined?'Mate '+line.mate:((line.cp??0)/100).toFixed(2)} · {pvSan(fen,line.pv).join(' ')}</p>{/each}</section>{/if}
 <div class="layout">
 <div class="display">
 {#if showBoard||boardOnly}<div class="board">{#key boardRevision}<Board {fen} orientation={snap.orientation} turnColor={turn} {dests} movableColor={movable&&!boardOnly?turn:undefined} lastMove={last} check={position.isCheck()} onUserMove={onMove}/>{/key}</div>{/if}
 {#if promotion&&!boardOnly}<div class="controls">Promote to {#each ['q','r','b','n'] as p}<button onclick={()=>{if(promotion)void submit(promotion.from+promotion.to+p);}}>{p.toUpperCase()}</button>{/each}<button onclick={()=>{promotion=null;boardRevision++;}}>Cancel</button></div>{/if}
 </div>
 {#if !boardOnly}<div class="panel">
 <div class="controls">{#if snap.mode==='study'}<button onclick={()=>showEngine=!showEngine}>{showEngine?'Hide engine lines':'Show engine lines'}</button>{/if}<button onclick={()=>showBoard=!showBoard}>{showBoard?'Hide phone board':'Show phone board'}</button><button onclick={()=>distance=!distance}>{distance?'Hide voice and remote controls':'Voice and remote controls'}</button></div>
 {#if distance||!showBoard}<DistanceControls {fen} contextKey={snap.roomId+':'+snap.revision} enabled={movable} message={notice||turn+' to move'} onMove={submit} {actions}/>{/if}
 {#if study}<div class="controls">{#each actions.filter(a=>a.id!=='flip') as a}<button disabled={!a.enabled} onclick={a.run}>{a.label}</button>{/each}</div>{/if}
 <h2>Move tree</h2>
 <div class="moves">{#each snap.tree.nodes.slice(1) as n (n.id)}<button aria-current={n.id===snap.tree.current?'true':undefined} disabled={!study} onclick={()=>send({kind:'select',node:n.id})}>{n.id}. {n.san} (from {n.parent})</button>{:else}<p>No moves yet.</p>{/each}</div>
 {#if host&&snap.mode==='study'}<h2>Opening laboratory</h2><p>Keep the study open and start a separate bot test from its current move path. Original branches are not changed.</p><a href={botLink()} target="_blank" rel="noopener">Open bot test from here</a><label>Study or repertoire name <input bind:value={workspaceName} maxlength="160"/></label><div class="controls"><button disabled={busy} onclick={()=>storeStudy()}>Save study workspace</button><label>Repertoire side <select bind:value={repColor}><option value="white">White</option><option value="black">Black</option></select></label><button disabled={busy||!node?.id} onclick={()=>storeStudy(true)}>Save selected repertoire line</button></div>{/if}
 {#if host}<h2>Controller invitations</h2><p class="muted">One secret link per role. Share only with the intended participant. Revoke replaces that link. Same-device mode is a trusted browser-profile prototype, not an authenticated network.</p>{#each Object.entries(view.invites||{}) as [seat,token] (seat)}
 <div class="invite"><strong>{seat}</strong><input aria-label={seat+' invitation'} readonly value={linkFor(token)}/><div class="controls"><a href={linkFor(token)} target="_blank" rel="noopener">Open {seat} controller</a><button onclick={()=>copyLink(token)}>Copy {seat} link</button><button disabled={busy||snap.closed} onclick={()=>{if(confirm('Revoke this invitation and replace its link?'))void send({kind:'revoke',role:seat as Exclude<Role,'host'>});}}>Revoke {seat}</button></div></div>
 {/each}
 <div class="controls"><button disabled={busy||!connected||snap.closed} onclick={()=>send({kind:'flip'})}>Flip TV board</button><button disabled={busy||!connected||snap.closed} onclick={()=>{if(confirm('Close this room for all participants?'))void send({kind:'close'});}}>Close room</button>{#if snap.mode!=='study'&&snap.result!=='*'}<button disabled={busy} onclick={saveGame}>Save completed game</button>{/if}</div>{/if}
 <p aria-live="polite">{notice}</p>
 </div>{/if}
 </div>
 {/if}
</section>
<style>
 .wrap{max-width:1500px;margin:auto}.controls{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.controls h1{margin-right:auto}.layout{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:16px}.board{width:100%;max-width:min(76dvh,850px);margin:auto}.display,.panel{min-width:0}.panel{padding:14px;border:1px solid var(--border);background:var(--panel);border-radius:10px}.room-status{font-size:clamp(16px,2vw,25px);font-weight:600}.moves{display:flex;flex-wrap:wrap;gap:5px;max-height:260px;overflow:auto}.moves [aria-current=true]{outline:2px solid var(--accent)}.invite{display:grid;gap:5px;margin:10px 0}.invite input{width:100%;min-width:0}.muted{color:var(--text-dim);font-size:14px}button,input,select,textarea{font:inherit;min-height:44px;padding:8px;border:1px solid var(--border);border-radius:6px;background:var(--panel-raised);color:var(--text);max-width:100%}button:disabled{opacity:.55}a{color:var(--accent)}label{display:grid;gap:4px;max-width:400px;margin:12px 0}.boardOnly .layout{display:block}.boardOnly .board{max-width:min(82dvh,100%)}@media(max-width:800px){.layout{grid-template-columns:minmax(0,1fr)}.board{max-width:100%}}
</style>
