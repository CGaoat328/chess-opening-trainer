<script lang="ts">
 import {onMount} from 'svelte';
 import {base} from '$app/paths';
 import {Chess} from 'chess.js';
 import Board from '$lib/board/Board.svelte';
 import {loadCatalogue} from '$lib/opening-catalogue/load';
 import {searchCatalogue,type Catalogue,type Opening} from '$lib/opening-catalogue/catalogue';
 let catalogue=$state.raw<Catalogue|null>(null),query=$state(''),eco=$state('all'),page=$state(0),selected=$state<Opening|null>(null),error=$state(''),loading=$state(true);
 let filtered=$derived(searchCatalogue(catalogue?.entries||[],query).filter(e=>eco==='all'||e.eco.startsWith(eco)));
 let fen=$derived.by(()=>{const c=new Chess();if(selected)c.loadPgn(selected.pgn);return c.fen();});
 let orientation=$state<'white'|'black'>('white');
 function load(){loading=true;error='';loadCatalogue().then(c=>catalogue=c).catch(e=>error=String(e)).finally(()=>loading=false);}
 onMount(load);
 function choose(e:Opening){selected=e;}
</script>
<svelte:head><title>Opening Explorer | Chess Opening Trainer</title></svelte:head>
<section class="wrap">
 <h1>Opening explorer</h1>
 <p>Search opening names, variations, ECO codes and example moves. Explore any entry in the analysis board.</p>
 {#if loading}<p aria-live="polite">Preparing the local opening index…</p>{/if}
 {#if error}<p role="alert">{error}</p><button onclick={load}>Retry</button>{/if}
 {#if catalogue}
 <div class="layout">
  <div class="panel">
   <div class="controls"><input bind:value={query} oninput={()=>page=0} placeholder="Scotch, Alapin, C45…" aria-label="Search openings"/><select bind:value={eco} onchange={()=>page=0} aria-label="ECO volume"><option value="all">All ECO codes</option>{#each ['A','B','C','D','E'] as v}<option value={v}>{v}</option>{/each}</select></div>
   <div class="controls quick">{#each ['Scotch Game','Alapin','Caro-Kann','French Defense','Scandinavian',"Queen's Gambit Declined"] as name}<button onclick={()=>{query=name;eco='all';page=0;}}>{name}</button>{/each}</div>
   <p>{filtered.length.toLocaleString()} of {catalogue.entries.length.toLocaleString()} opening records</p>
   <div class="list">{#each filtered.slice(page*40,(page+1)*40) as e (e.id)}
    <button class="entry" class:active={selected?.id===e.id} onclick={()=>choose(e)}><strong>{e.eco} · {e.name}</strong><span>{e.pgn}</span></button>
   {:else}<p>No matching openings.</p>{/each}</div>
   <div class="controls"><button disabled={page===0} onclick={()=>page--}>Previous</button><span>{page+1} / {Math.max(1,Math.ceil(filtered.length/40))}</span><button disabled={(page+1)*40>=filtered.length} onclick={()=>page++}>Next</button></div>
  </div>
  <div class="panel detail">
   {#if selected}<h2>{selected.name}</h2><p>{selected.eco} · {selected.plies} half-moves</p><div class="board"><Board {fen} {orientation} turnColor={new Chess(fen).turn()==='w'?'white':'black'}/></div><p class="moves">{selected.pgn}</p><div class="controls"><a class="action" href={base+'/analysis?opening='+encodeURIComponent(selected.id)}>Explore moves and practice</a><button onclick={()=>orientation=orientation==='white'?'black':'white'}>Flip</button></div>{:else}<h2>Select an opening</h2><p>Choose a variation to preview its position and move sequence.</p>{/if}
   <p class="muted">Source: <a href="https://github.com/lichess-org/chess-openings" target="_blank" rel="noreferrer">Lichess opening names (CC0)</a>. Example lines describe named openings, not necessarily the strongest moves or most popular replies.</p>
  </div>
 </div>
 {/if}
</section>
<style>
.wrap{max-width:1260px;margin:auto}.layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px}.panel{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:16px;min-width:0}.controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.quick{margin-top:10px}.list{display:grid;gap:6px;max-height:580px;overflow:auto;margin:12px 0}.entry{display:grid;text-align:left;gap:4px;min-width:0}.entry span,.muted{font-size:13px;color:var(--text-dim)}.entry.active{border-color:var(--accent)}button,input,select,.action{font:inherit;padding:8px 10px;border:1px solid var(--border);border-radius:6px;background:var(--panel-raised);color:var(--text);max-width:100%}button,.action{cursor:pointer}button:disabled{opacity:.45;cursor:default}.action{color:var(--accent);text-decoration:none}.board{width:100%;max-width:560px;margin:auto}.moves{line-height:1.6}a{color:var(--accent)}@media(max-width:760px){.layout{grid-template-columns:1fr}.list{max-height:300px}}
</style>