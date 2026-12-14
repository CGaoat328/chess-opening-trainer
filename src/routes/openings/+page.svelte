<script lang="ts">
 import MoveNavIcon from '$lib/board/MoveNavIcon.svelte';
 import PositionCardAction from '$lib/board/PositionCardAction.svelte';
 import {onMount,tick} from 'svelte';
 import '$lib/board/workspace-fit.css';
 let exploreHeading:HTMLHeadingElement;let catalogueHeading:HTMLHeadingElement;
 function focusHeading(heading:HTMLHeadingElement){heading?.focus({preventScroll:true});heading?.scrollIntoView({block:'start'});}
 import {base} from '$lib/base';
 import {Chess} from 'chess.js';
 import type {Key} from 'chessground/types';
 import {legalDestinations} from '$lib/board/interaction';
 import {createTree,addMove,selectNode,fromPgn,pathTo,type Tree} from '$lib/analysis/tree';
 import Board from '$lib/board/Board.svelte';
 import {loadCatalogue} from '$lib/opening-catalogue/load';
 import {searchCatalogue,identify,positionKey,type Catalogue,type Opening} from '$lib/opening-catalogue/catalogue';
 let catalogue=$state.raw<Catalogue|null>(null),query=$state(''),eco=$state('all'),page=$state(0),selected=$state<Opening|null>(null),error=$state(''),loading=$state(true);
 let filtered=$derived(searchCatalogue(catalogue?.entries||[],query).filter(e=>eco==='all'||e.eco.startsWith(eco)));
 let tree=$state.raw<Tree>(createTree()),boardRevision=$state(0),promotion=$state<{from:Key;to:Key}|null>(null),notice=$state('');
 let node=$derived(tree.nodes[tree.current]),fen=$derived(node.fen),position=$derived(new Chess(fen)),turn=$derived(position.turn()==='w'?'white' as const:'black' as const),dests=$derived(legalDestinations(position)),path=$derived(pathTo(tree));
 let named=$derived(catalogue?identify(catalogue,path.map(n=>n.fen)):[]),exact=$derived(catalogue?.positions.get(positionKey(fen))??[]),continuations=$derived((catalogue?.continuations.get(positionKey(fen))??[]).filter(m=>position.moves({verbose:true}).some(v=>v.from+v.to+(v.promotion??'')===m.uci)));
 let lastMove=$derived(node.uci?[node.uci.slice(0,2) as Key,node.uci.slice(2,4) as Key] as [Key,Key]:undefined);
 function go(id:number){tree=selectNode(tree,id);promotion=null;notice='';boardRevision++;}
 function reset(){tree=createTree();selected=null;promotion=null;notice='';boardRevision++;}
 function play(uci:string){try{tree=addMove(tree,uci);promotion=null;notice='';}catch(e){notice=String(e);promotion=null;}boardRevision++;}
 function move(from:Key,to:Key){const options=position.moves({verbose:true}).filter(m=>m.from===from&&m.to===to);if(options.some(m=>m.promotion)){promotion={from,to};boardRevision++;return;}play(from+to);}
 let orientation=$state<'white'|'black'>('white');
 let analysisHref=$derived(base+'/analysis?prep='+encodeURIComponent(path.slice(1).map(n=>n.uci).join(' '))+'&side='+orientation);
 function load(){loading=true;error='';loadCatalogue().then(c=>catalogue=c).catch(e=>error=String(e)).finally(()=>loading=false);}
 onMount(load);
 function choose(e:Opening){try{const t=fromPgn(e.pgn);selected=e;tree=selectNode(t,t.nodes.length-1);promotion=null;notice='';boardRevision++;if(matchMedia('(max-width: 780px)').matches)void tick().then(()=>focusHeading(exploreHeading));}catch(err){notice=String(err);}}
</script>
<svelte:head><title>Opening Explorer | Chess Opening Trainer</title></svelte:head>
<section class="wrap adaptive-board-workspace">
 <h1>Opening explorer</h1>
 <p>Play any legal moves for either side and discover the opening as you go, or choose a named line from the catalogue.</p>
 {#if loading}<p aria-live="polite">Preparing the local opening index…</p>{/if}
 {#if error}<p role="alert">{error}</p><button onclick={load}>Retry</button>{/if}
 {#if catalogue}
 <div class="layout">
  <div class="panel catalogue-panel"><h2 bind:this={catalogueHeading} tabindex="-1">Opening catalogue</h2>
   <div class="controls"><input bind:value={query} oninput={()=>page=0} placeholder="Scotch, Alapin, C45…" aria-label="Search openings"/><select bind:value={eco} onchange={()=>page=0} aria-label="ECO volume"><option value="all">All ECO codes</option>{#each ['A','B','C','D','E'] as v}<option value={v}>{v}</option>{/each}</select></div>
   <div class="controls quick">{#each ['Scotch Game','Alapin','Caro-Kann','French Defense','Scandinavian',"Queen's Gambit Declined"] as name}<button onclick={()=>{query=name;eco='all';page=0;}}>{name}</button>{/each}</div>
   <p>{filtered.length.toLocaleString()} of {catalogue.entries.length.toLocaleString()} opening records</p>
   <div class="list">{#each filtered.slice(page*40,(page+1)*40) as e (e.id)}
    <button class="entry" class:active={selected?.id===e.id} onclick={()=>choose(e)}><strong>{e.eco} · {e.name}</strong><span>{e.pgn}</span></button>
   {:else}<p>No matching openings.</p>{/each}</div>
   <div class="controls"><button disabled={page===0} onclick={()=>page--}>Previous</button><span>{page+1} / {Math.max(1,Math.ceil(filtered.length/40))}</span><button disabled={(page+1)*40>=filtered.length} onclick={()=>page++}>Next</button></div>
  </div>
  <div class="panel detail">
   <div class="explorer-heading"><h2 bind:this={exploreHeading} tabindex="-1">Explore the position</h2><button class="catalogue-jump" onclick={()=>focusHeading(catalogueHeading)}>Find opening</button></div>
   <div aria-label="Current opening">{#if named.length}<strong>{named[0].eco} · {named[0].name}</strong><p class="muted">{exact.length?'Named current position':'Last named opening on this line'}</p>{#if named.length>1}<details><summary>Other opening names ({named.length-1})</summary>{#each named.slice(1) as e}<p>{e.eco} · {e.name}</p>{/each}</details>{/if}{:else}<p>Starting position or no named opening reached yet.</p>{/if}</div>
   <p>{turn==='white'?'White':'Black'} to move{position.isCheck()?' · Check':''}</p>
   <div class="board adaptive-board-group">{#key boardRevision}<Board {fen} {orientation} turnColor={turn} {dests} movableColor={promotion?undefined:turn} {lastMove} check={position.isCheck()} allowDrawing onUserMove={move}/>{/key}</div>
   {#if promotion}<div class="controls">Promote to: {#each ['q','r','b','n'] as p}<button onclick={()=>{if(promotion)play(promotion.from+promotion.to+p);}}>{p.toUpperCase()}</button>{/each}<button onclick={()=>{promotion=null;boardRevision++;}}>Cancel</button></div>{/if}
   <div class="controls catalogue-nav" role="group" aria-label="Opening move navigation"><button aria-label="Starting position" title="Starting position" onclick={reset}><MoveNavIcon kind="first"/></button><button aria-label="Back" title="Previous move" disabled={node.parent===null} onclick={()=>{if(node.parent!==null)go(node.parent);}}><MoveNavIcon kind="previous"/></button><button aria-label="Forward" title="Next move" disabled={!node.children.length} onclick={()=>go(node.children[0])}><MoveNavIcon kind="next"/></button><button aria-label="Flip" title="Flip board" onclick={()=>orientation=orientation==='white'?'black':'white'}><MoveNavIcon kind="flip"/></button></div>
   <div class="controls opening-moves" aria-label="Played opening moves">{#each path.slice(1) as n,i}<button class:active={n.id===tree.current} onclick={()=>go(n.id)}>{Math.floor(i/2)+1}{i%2?'…':'.'} {n.san}</button>{/each}</div>
   {#if node.children.length>1}<div class="controls"><span>Explored branches:</span>{#each node.children as id}<button onclick={()=>go(id)}>{tree.nodes[id].san}</button>{/each}</div>{/if}
   <h3>Named continuations</h3>
   {#if continuations.length}<p class="muted">Choose a move or play directly on the board. Counts are catalogue lines, not popularity or evaluation.</p><div class="continuations">{#each continuations as m}<button disabled={!!promotion} onclick={()=>play(m.uci)}><strong>{m.san}</strong><span>{m.openings} {m.openings===1?'line':'lines'}</span></button>{/each}</div>{:else}<p class="muted">No further named catalogue moves here. You can still play any legal move.</p>{/if}
   {#if notice}<p role="alert">{notice}</p>{/if}
   <div class="controls">{#if path.length<=41}<a class="action" href={analysisHref}>Analyze current line</a>{:else}<p class="muted">Analysis handoff supports up to 40 half-moves. Go back to an earlier position to transfer the line.</p>{/if}<PositionCardAction disabled={!!promotion} source={()=>({fen,orientation,root:path[0].fen,moves:path.slice(1).map(move=>move.uci!)})}/></div>
   <p class="muted">Source: <a href="https://github.com/lichess-org/chess-openings" target="_blank" rel="noreferrer">Lichess opening names (CC0)</a>. Example lines describe named openings, not necessarily the strongest moves or most popular replies.</p>
  </div>
 </div>
 {/if}
</section>
<style>
.wrap{max-width:1260px;margin:auto}.layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px}.panel{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:16px;min-width:0}.controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.quick{margin-top:10px}.list{display:grid;gap:6px;max-height:580px;overflow:auto;margin:12px 0}.entry{display:grid;text-align:left;gap:4px;min-width:0}.entry span,.muted{font-size:13px;color:var(--text-dim)}.entry.active{border-color:var(--accent)}button,input,select,.action{font:inherit;padding:8px 10px;border:1px solid var(--border);border-radius:6px;background:var(--panel-raised);color:var(--text);max-width:100%}button,.action{cursor:pointer}button:disabled{opacity:.45;cursor:default}.action{color:var(--accent);text-decoration:none}.board{width:100%;max-width:560px;margin:auto}.continuations{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}.continuations button{display:grid;gap:2px;min-width:76px;text-align:left}.continuations span{font-size:12px;color:var(--text-dim)}.controls button.active{border-color:var(--accent)}a{color:var(--accent)}@media(max-width:760px){.layout{grid-template-columns:1fr}.detail{grid-row:1}.list{max-height:300px}}
 .catalogue-nav{justify-content:center}.catalogue-nav button{display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px}
 .wrap.adaptive-board-workspace{--workspace-reserve:220px}
 .explorer-heading{display:flex;align-items:center;justify-content:space-between;gap:8px}
 .explorer-heading h2,.catalogue-panel h2{font-size:18px;margin:4px 0 10px}
 .catalogue-jump{display:none}
 .opening-moves{max-height:96px;overflow:auto;overscroll-behavior:contain}
 .opening-moves button{min-height:36px}
 .entry{min-height:44px}.entry span{overflow-wrap:anywhere}
 @media(min-width:781px){.layout{grid-template-columns:minmax(0,1.2fr) minmax(260px,1fr)}.detail{grid-column:1;grid-row:1}.catalogue-panel{grid-column:2;grid-row:1}.catalogue-panel .list{max-height:52dvh}}
 @media(max-width:780px){.wrap h1{font-size:21px;margin:6px 0}.wrap>p{font-size:13px;margin:4px 0 9px}.panel{padding:9px}.layout{grid-template-columns:minmax(0,1fr);gap:9px}.detail{grid-row:1}.catalogue-jump{display:inline-block;min-height:44px;font-size:13px}.board{width:min(100%,var(--workspace-group));max-width:none}.detail p{font-size:13px;margin:5px 0}.opening-moves button,.continuations button{min-height:44px}.catalogue-panel h2,.explorer-heading h2{scroll-margin-top:12px}.quick button{min-height:44px}}
</style>