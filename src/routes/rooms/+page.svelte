<script lang="ts">
 import {onMount,onDestroy} from 'svelte';
 import {randomId} from '$lib/rooms/id';
 import {Chess} from 'chess.js';
 import type {Key} from 'chessground/types';
 import Board from '$lib/board/Board.svelte';
 import DistanceControls from '$lib/board/DistanceControls.svelte';
 import {legalDestinations} from '$lib/board/interaction';
 import {base} from '$lib/base';
 import {canMove,canStudy,roomPosition,type RoomView,type RoomMode,type RoomAction,type Role,type Access} from '$lib/rooms/protocol';
 import {createTabRoom,connectTabRoom,createLanRoom,connectLanRoom,readInvite,inviteUrl,type RoomClient,type TransportKind} from '$lib/rooms/transport';
 import {saveGames} from '$lib/personal-history/storage';
 import type {ControlAction} from '$lib/board/control-actions';
 let view=$state.raw<RoomView|null>(null),mode=$state<RoomMode>('study'),transport=$state<TransportKind>('tabs'),access:Access|null=null,client=$state.raw<RoomClient|null>(null),timer:ReturnType<typeof setInterval>|undefined,generation=0,reading=false;
 let busy=$state(false),connected=$state(false),error=$state(''),notice=$state(''),boardOnly=$state(false),showBoard=$state(true),distance=$state(false),promotion=$state<{from:Key;to:Key}|null>(null),boardRevision=$state(0);
 let snap=$derived(view?.snapshot),role=$derived(view?.role),node=$derived(snap?.tree.nodes[snap.tree.current]),fen=$derived(node?.fen||new Chess().fen()),position=$derived(new Chess(fen)),turn=$derived(position.turn()==='w'?'white' as const:'black' as const);
 let movable=$derived(!!snap&&!!role&&connected&&!busy&&!promotion&&canMove(snap,role)),study=$derived(!!snap&&!!role&&connected&&!busy&&canStudy(snap,role)),host=$derived(role==='host'),dests=$derived(legalDestinations(position));
 let last=$derived(node?.uci?[node.uci.slice(0,2) as Key,node.uci.slice(2,4) as Key] as [Key,Key]:undefined);
 let actions=$derived<ControlAction[]>([
 {id:'start',label:'Start position',enabled:study&&node?.parent!==null,run:()=>send({kind:'navigate',direction:'start'})},
 {id:'previous',label:'Previous position',enabled:study&&node?.parent!==null,run:()=>send({kind:'navigate',direction:'previous'})},
 {id:'next',label:'Next position',enabled:study&&!!node?.children.length,run:()=>send({kind:'navigate',direction:'next'})},
 {id:'end',label:'End of variation',enabled:study&&!!node?.children.length,run:()=>send({kind:'navigate',direction:'end'})},
 {id:'previous-variation',label:'Previous variation',enabled:study&&node?.parent!==null,run:()=>send({kind:'navigate',direction:'previous-variation'})},
 {id:'next-variation',label:'Next variation',enabled:study&&node?.parent!==null,run:()=>send({kind:'navigate',direction:'next-variation'})},
 {id:'flip',label:'Flip shared display',enabled:!!host&&connected&&!busy&&!snap?.closed,run:()=>send({kind:'flip'})}
 ]);
 function accept(v:RoomView){if(!view||v.snapshot.revision>=view.snapshot.revision){if(view?.snapshot.revision!==v.snapshot.revision){promotion=null;boardRevision++;}view=v;}connected=true;}
 async function refresh(){const c=client,token=generation;if(!c||reading)return;reading=true;try{const v=await c.read();if(token===generation){accept(v);error='';}}catch(e){if(token===generation){connected=false;error=String(e);}}finally{if(token===generation)reading=false;}}
 function disconnect(){generation++;if(timer)clearInterval(timer);timer=undefined;client?.close();client=null;access=null;view=null;connected=false;reading=false;busy=false;promotion=null;}
 function attach(c:RoomClient,a:Access,kind:TransportKind){disconnect();client=c;access=a;transport=kind;void refresh();timer=setInterval(refresh,1200);}
 async function create(kind:TransportKind){if(busy)return;busy=true;try{const r=kind==='tabs'?createTabRoom(mode):await createLanRoom(mode);attach(r.client,r.access,kind);if(kind==='lan')history.replaceState(history.state,'',inviteUrl(kind,r.access,location.origin,base+'/rooms'));}catch(e){error=String(e);}finally{busy=false;}}
 onMount(()=>{try{const invite=readInvite(location.hash);if(invite)attach(invite.kind==='tabs'?connectTabRoom(invite.access):connectLanRoom(invite.access),invite.access,invite.kind);}catch(e){error=String(e);}});
 onDestroy(disconnect);
 async function send(action:RoomAction){if(!client||!snap||busy||!connected)return;busy=true;const c=client,token=generation,cmd={id:randomId(),revision:snap.revision,action};try{const v=await c.send(cmd);if(token===generation){accept(v);notice='Command accepted.';error='';}}catch(e){if(token===generation){notice='Command not confirmed: '+String(e);await refresh();}}finally{if(token===generation){busy=false;boardRevision++;}}}
 async function submit(uci:string){if(!snap||!role||!connected||busy||!canMove(snap,role))return;promotion=null;await send({kind:'move',uci});}
 function onMove(from:Key,to:Key){if(!movable)return;if(position.moves({verbose:true}).some(m=>m.from===from&&m.to===to&&m.promotion)){promotion={from,to};boardRevision++;return;}void submit(from+to);}
 function linkFor(token:string){return access?inviteUrl(transport,{roomId:access.roomId,token},location.origin,base+'/rooms'):'';}
 async function copyLink(token:string){try{await navigator.clipboard.writeText(linkFor(token));notice='Invitation copied.';}catch{notice='Copy the invitation link manually.';}}
 async function saveGame(){if(!snap||!host||snap.mode!=='play'||snap.result==='*'||busy)return;busy=true;try{const c=roomPosition(snap.tree),date=new Date().toISOString().slice(0,10);c.setHeader('White','Room White');c.setHeader('Black','Room Black');c.setHeader('Result',snap.result);c.setHeader('Date',date.replaceAll('-','.'));const n=await saveGames([{id:'local:'+snap.roomId,source:'local',pgn:c.pgn(),white:'Room White',black:'Room Black',result:snap.result,date,opening:'',eco:'',url:'',importedAt:Date.now(),mode:'local'}]);notice=n?'Completed game saved to My Games.':'This room game was already saved.';}catch(e){notice=String(e);}finally{busy=false;}}
 function leave(){if(host&&!snap?.closed&&!confirm('Leave the host display? Tab rooms end; LAN rooms pause without a host.'))return;disconnect();history.replaceState(history.state,'',base+'/rooms');}
</script>
<svelte:head><title>Shared chess rooms | OpenChessTrainer</title></svelte:head>
<section class="wrap" class:boardOnly>
 <header class="controls"><h1>Shared chess rooms</h1>{#if view}<button onclick={()=>boardOnly=!boardOnly}>{boardOnly?'Exit board-only display':'Board-only display'}</button><button onclick={leave}>Leave room</button>{/if}</header>
 {#if error}<p role="alert">{error}</p>{/if}
 {#if !view&&!client}
 <p>Use a shared screen and separate controller views. Create a study to explore variations or a two-seat game to play chess. No personal library is shared.</p>
 <label>Room activity <select bind:value={mode}><option value="study">Shared analysis</option><option value="play">Two-player chess</option></select></label>
 <div class="controls"><button disabled={busy} onclick={()=>create('tabs')}>Create same-device room</button><button disabled={busy} onclick={()=>create('lan')}>Create LAN room</button></div>
 <p class="muted">Same-device rooms only connect tabs in the same browser profile. LAN rooms require the optional local host companion, served on its own address. No hosted rooms yet.</p>
 {:else if !view}<p role="status">Connecting to room…</p><button onclick={leave}>Cancel connection</button>
 {:else if snap}
 <p class="room-status" role="status">{snap.closed?'Room closed':!connected?'Disconnected':!snap.hostActive?'Host paused':snap.result!=='*'?'Game ended: '+snap.result:turn+' to move'} · Revision {snap.revision} · {role} · {snap.mode==='study'?'Shared analysis':'Two-player chess'}</p>
 <div class="layout">
 <div class="display">
 {#if showBoard||boardOnly}<div class="board">{#key boardRevision}<Board {fen} orientation={snap.orientation} turnColor={turn} {dests} movableColor={movable&&!boardOnly?turn:undefined} lastMove={last} check={position.isCheck()} onUserMove={onMove}/>{/key}</div>{/if}
 {#if promotion&&!boardOnly}<div class="controls">Promote to {#each ['q','r','b','n'] as p}<button onclick={()=>{if(promotion)void submit(promotion.from+promotion.to+p);}}>{p.toUpperCase()}</button>{/each}<button onclick={()=>{promotion=null;boardRevision++;}}>Cancel</button></div>{/if}
 </div>
 {#if !boardOnly}<div class="panel">
 <div class="controls"><button onclick={()=>showBoard=!showBoard}>{showBoard?'Hide phone board':'Show phone board'}</button><button onclick={()=>distance=!distance}>{distance?'Hide voice and remote controls':'Voice and remote controls'}</button></div>
 {#if distance||!showBoard}<DistanceControls {fen} contextKey={snap.roomId+':'+snap.revision} enabled={movable} message={notice||turn+' to move'} onMove={submit} {actions}/>{/if}
 {#if study}<div class="controls">{#each actions.filter(a=>a.id!=='flip') as a}<button disabled={!a.enabled} onclick={a.run}>{a.label}</button>{/each}</div>{/if}
 <h2>Move tree</h2>
 <div class="moves">{#each snap.tree.nodes.slice(1) as n (n.id)}<button aria-current={n.id===snap.tree.current?'true':undefined} disabled={!study} onclick={()=>send({kind:'select',node:n.id})}>{n.id}. {n.san} (from {n.parent})</button>{:else}<p>No moves yet.</p>{/each}</div>
 {#if host}<h2>Controller invitations</h2><p class="muted">One secret link per role. Share only with the intended participant. Revoke replaces that link. Same-device mode is a trusted browser-profile prototype, not an authenticated network.</p>{#each Object.entries(view.invites||{}) as [seat,token] (seat)}
 <div class="invite"><strong>{seat}</strong><input aria-label={seat+' invitation'} readonly value={linkFor(token)}/><div class="controls"><a href={linkFor(token)} target="_blank" rel="noopener">Open {seat} controller</a><button onclick={()=>copyLink(token)}>Copy {seat} link</button><button disabled={busy||snap.closed} onclick={()=>{if(confirm('Revoke this invitation and replace its link?'))void send({kind:'revoke',role:seat as Exclude<Role,'host'>});}}>Revoke {seat}</button></div></div>
 {/each}
 <div class="controls"><button disabled={busy||!connected||snap.closed} onclick={()=>send({kind:'flip'})}>Flip TV board</button><button disabled={busy||!connected||snap.closed} onclick={()=>{if(confirm('Close this room for all participants?'))void send({kind:'close'});}}>Close room</button>{#if snap.mode==='play'&&snap.result!=='*'}<button disabled={busy} onclick={saveGame}>Save completed game</button>{/if}</div>{/if}
 <p aria-live="polite">{notice}</p>
 </div>{/if}
 </div>
 {/if}
</section>
<style>
 .wrap{max-width:1500px;margin:auto}.controls{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.controls h1{margin-right:auto}.layout{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:16px}.board{width:100%;max-width:min(76dvh,850px);margin:auto}.display,.panel{min-width:0}.panel{padding:14px;border:1px solid var(--border);background:var(--panel);border-radius:10px}.room-status{font-size:clamp(16px,2vw,25px);font-weight:600}.moves{display:flex;flex-wrap:wrap;gap:5px;max-height:260px;overflow:auto}.moves [aria-current=true]{outline:2px solid var(--accent)}.invite{display:grid;gap:5px;margin:10px 0}.invite input{width:100%;min-width:0}.muted{color:var(--text-dim);font-size:14px}button,input,select{font:inherit;min-height:44px;padding:8px;border:1px solid var(--border);border-radius:6px;background:var(--panel-raised);color:var(--text);max-width:100%}button:disabled{opacity:.55}a{color:var(--accent)}label{display:grid;gap:4px;max-width:400px;margin:12px 0}.boardOnly .layout{display:block}.boardOnly .board{max-width:min(82dvh,100%)}@media(max-width:800px){.layout{grid-template-columns:minmax(0,1fr)}.board{max-width:100%}}
</style>
