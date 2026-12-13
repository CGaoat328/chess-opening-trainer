<script lang="ts">
 import {Chess} from 'chess.js';
 import Board from '$lib/board/Board.svelte';
 import DistanceControls from '$lib/board/DistanceControls.svelte';
 import {legalDestinations} from '$lib/board/interaction';
 import type {Key} from 'chessground/types';
 import {createTree,addMove,pathTo,selectNode,type Tree} from '$lib/analysis/tree';
 let {publicNode,publicFen,publicGeneration,enabled,onPropose}:{publicNode:number;publicFen:string;publicGeneration:number;enabled:boolean;onPropose:(base:number,fen:string,generation:number,moves:string[],note:string)=>Promise<void>}=$props();
 let tree=$state.raw<Tree|null>(null),startNode=$state(0),startGeneration=$state(0),startFen=$state(''),note=$state(''),message=$state(''),busy=$state(false),revision=$state(0),promotion=$state<{from:Key;to:Key}|null>(null);
 let fen=$derived(tree?.nodes[tree.current].fen||publicFen),position=$derived(new Chess(fen)),turn=$derived(position.turn()==='w'?'white' as const:'black' as const),moves=$derived(tree?pathTo(tree).slice(1):[]),stale=$derived(!!tree&&(publicNode!==startNode||publicFen!==startFen||publicGeneration!==startGeneration));
 function start(){tree=createTree(publicFen);startNode=publicNode;startGeneration=publicGeneration;startFen=publicFen;note='';message='Private copy created. The shared board is unchanged.';promotion=null;revision++;}
 function submit(uci:string){if(!tree||busy||moves.length>=40||tree.nodes.length>=256)return;try{tree=addMove(tree,uci);promotion=null;revision++;message='';}catch(e){message=String(e);revision++;}}
 function tap(from:Key,to:Key){if(position.moves({verbose:true}).some(m=>m.from===from&&m.to===to&&m.promotion)){promotion={from,to};revision++;return;}submit(from+to);}
 function back(){if(tree&&tree.nodes[tree.current].parent!==null){tree=selectNode(tree,tree.nodes[tree.current].parent!);promotion=null;revision++;}}
 async function propose(){if(!tree||!enabled||stale||!moves.length||busy)return;busy=true;try{await onPropose(startNode,startFen,startGeneration,moves.map(n=>n.uci),note);message='Proposal submitted for host review.';}catch(e){message=String(e);}finally{busy=false;}}
</script>
<section class="sandbox" aria-label="Private variation sandbox">
 <h2>Private variation sandbox</h2>
 {#if !tree}<p>Explore a private copy of the shared position, then propose a continuation to the presenter.</p><button disabled={!enabled} onclick={start}>Start private variation</button>
 {:else}<p>Private board — {turn} to move. No changes are sent until you propose a line.</p>{#if stale}<p role="status">Public position changed. Return to that position or start a fresh private copy before proposing.</p>{/if}
 <div class="board">{#key revision}<Board {fen} turnColor={turn} dests={legalDestinations(position)} movableColor={!promotion&&!busy&&moves.length<40&&tree.nodes.length<256?turn:undefined} onUserMove={tap}/>{/key}</div>
 {#if promotion}<div>{#each ['q','r','b','n'] as p}<button onclick={()=>{if(promotion)submit(promotion.from+promotion.to+p);}}>{p.toUpperCase()}</button>{/each}<button onclick={()=>{promotion=null;revision++;}}>Cancel</button></div>{/if}
 <DistanceControls {fen} enabled={!promotion&&!busy&&moves.length<40&&tree.nodes.length<256} contextKey={'private:'+revision} {message} onMove={submit} actions={[{id:'previous',label:'Private previous move',enabled:!!moves.length&&!busy,run:back}]}/>
 <p>{moves.map(n=>n.san).join(' ')||'Starting position'}</p>
 <label>Proposal note <textarea bind:value={note} maxlength="1000" rows="2"></textarea></label>
 <div class="controls"><button disabled={!enabled||stale||!moves.length||busy} onclick={propose}>Propose selected line</button><button disabled={busy} onclick={()=>{if(confirm('Replace private variation?'))start();}}>Restart private copy</button><button disabled={busy} onclick={()=>{tree=null;}}>Close private board</button></div>
 <p aria-live="polite">{message}</p>{/if}
</section>
<style>.sandbox{border-top:1px solid var(--border);margin-top:14px;padding-top:12px}.board{max-width:480px;margin:auto}.controls{display:flex;gap:8px;flex-wrap:wrap}button,textarea{font:inherit;padding:8px;min-height:44px;border:1px solid var(--border);border-radius:6px;background:var(--panel-raised);color:var(--text);max-width:100%}textarea{width:100%}</style>
