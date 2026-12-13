<script lang="ts">
 import {onMount} from 'svelte';
 import {base} from '$lib/base';
 import Board from '$lib/board/Board.svelte';
 import PositionCard from '$lib/board/PositionCard.svelte';
 import {listCards,removeCard,mergeCards} from '$lib/board/card-storage';
 import {decodeCardCollection,encodeCardCollection,resolveCardAnswer,type SavedCard} from '$lib/board/card-collection';
 import {cardPosition} from '$lib/board/position-card';
 import {legalDestinations} from '$lib/board/interaction';
 import type {Key} from 'chessground/types';
 import '$lib/board/workspace-fit.css';
 let cards=$state.raw<SavedCard[]>([]),selectedId=$state(''),search=$state(''),collection=$state(''),busy=$state(false),message=$state(''),editing=$state.raw<SavedCard|null>(null);
 let incoming=$state.raw<SavedCard[]|null>(null),revealed=$state(false),feedback=$state(''),revision=$state(0),promotion=$state<{from:Key;to:Key}|null>(null);
 let selected=$derived(cards.find(c=>c.id===selectedId));
 let collections=$derived([...new Set(cards.map(c=>c.collection))].sort());
 let filtered=$derived(cards.filter(c=>(!collection||c.collection===collection)&&(!search.trim()||(c.title+' '+c.options.question+' '+c.collection).toLowerCase().includes(search.trim().toLowerCase()))));
 let info=$derived(selected?cardPosition(selected.source):null);
 let answer=$derived(selected&&revealed&&selected.answer?resolveCardAnswer(selected.source,selected.answer.uci):null);
 let fen=$derived(answer?.fen??selected?.source.fen??'');
 function reset(){revealed=false;feedback='';promotion=null;revision++;}
 function choose(id:string){selectedId=id;reset();}
 async function refresh(){busy=true;try{cards=await listCards();if(!cards.some(c=>c.id===selectedId))choose(cards[0]?.id??'');}catch(e){message=String(e);}finally{busy=false;}}
 onMount(()=>{void refresh();});
 function submit(uci:string){if(!selected?.answer||revealed)return;promotion=null;revision++;
  try{const m=resolveCardAnswer(selected.source,uci);if(m.uci===selected.answer.uci){revealed=true;feedback='Correct — matches your saved answer.';}else feedback='Legal move, but different from the saved answer. Try again or reveal.';}
  catch{feedback='That move is not legal. Try again.';}
 }
 function move(from:Key,to:Key){if(!info||!selected?.answer||revealed)return;if(info.replay.moves({verbose:true}).some(m=>m.from===from&&m.to===to&&m.promotion)){promotion={from,to};revision++;return;}submit(from+to);}
 async function erase(){if(!selected||busy||!confirm('Delete this card from this device?'))return;busy=true;try{await removeCard(selected.id,selected.updatedAt);message='Card deleted.';await refresh();}catch(e){message=String(e);}finally{busy=false;}}
 async function download(){try{const raw=encodeCardCollection(await listCards());const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='chess-cards-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message='Card collection exported. Keep it private; it contains answers.';}catch(e){message=String(e);}}
 async function inspect(e:Event){const input=e.currentTarget as HTMLInputElement,file=input.files?.[0];incoming=null;if(!file)return;try{if(file.size>8*1024*1024)throw Error('Card file exceeds 8 MiB.');incoming=decodeCardCollection(await file.text());message='Validated '+incoming.length+' cards. Nothing written yet.';}catch(err){message=String(err);}finally{input.value='';}}
 async function merge(){if(!incoming||busy)return;busy=true;try{const result=await mergeCards(incoming);incoming=null;message='Added '+result.added+' cards; kept '+result.kept+' matching IDs.';await refresh();}catch(e){message=String(e);}finally{busy=false;}}
</script>
<svelte:head><title>My cards | OpenChessTrainer</title></svelte:head>
<section class="wrap adaptive-board-workspace">
 <header><h1>My cards</h1><a href={base+'/editor'}>Create from Board Editor</a></header>
 <p class="muted">Save positions from your games, teach a concept, or practise your own chosen answers. Answers are not engine rankings.</p>
 <div class="adaptive-columns">
  <section class="adaptive-board-column">
   {#if selected&&info}
    <div class="adaptive-board-group">
     <h2>{selected.title}</h2><p class="question">{selected.options.question||(selected.options.mode==='challenge'?'What would you play?':'Position diagram')}</p>
     {#if answer}<p class="answer">Answer: {answer.san}</p>{:else}<p class="muted">{info.status} · Move {info.parsed.fullmove}</p>{/if}
     {#key selected.id+':'+revision}<Board {fen} orientation={selected.options.orientation} turnColor={info.parsed.turn==='w'?'white':'black'} dests={legalDestinations(info.replay)} movableColor={!revealed&&!promotion&&selected.answer?(info.parsed.turn==='w'?'white':'black'):undefined} onUserMove={move}/>{/key}
     {#if promotion}<div class="actions">Promote to {#each ['q','r','b','n'] as p}<button onclick={()=>{if(promotion)submit(promotion.from+promotion.to+p);}}>{p.toUpperCase()}</button>{/each}<button onclick={()=>{promotion=null;revision++;}}>Cancel</button></div>{/if}
     {#if selected.answer}<div class="actions"><button onclick={()=>{revealed=!revealed;promotion=null;feedback='';revision++;}}>{revealed?'Hide answer':'Reveal answer'}</button><button onclick={reset}>Try again</button></div><p aria-live="polite">{feedback}</p>{#if revealed}<p class="answer">{selected.answer.explanation}</p>{/if}{:else}<p class="muted">No answer saved. Edit this card to add one.</p>{/if}
     <div class="actions"><button onclick={()=>{const i=filtered.findIndex(c=>c.id===selectedId);if(i>=0&&i<filtered.length-1)choose(filtered[i+1].id);}} disabled={filtered.findIndex(c=>c.id===selectedId)<0||filtered.at(-1)?.id===selectedId}>Next card</button><button onclick={()=>editing=selected??null}>Edit / export card</button><button disabled={busy} onclick={erase}>Delete card</button></div>
    </div>
   {:else}<p>{busy?'Loading cards…':'No saved cards yet. Create one from Analysis, My Games, Review, Personal Puzzles or Board Editor.'}</p>{/if}
  </section>
  <aside class="adaptive-context panel">
   <h2>Collection · {cards.length} cards</h2>
   <label>Find a card <input bind:value={search} placeholder="Title, question or collection"/></label>
   <label>Collection <select bind:value={collection}><option value="">All collections</option>{#each collections as name}<option value={name}>{name}</option>{/each}</select></label>
   <div class="card-list">{#each filtered as card (card.id)}<button aria-pressed={selectedId===card.id} onclick={()=>choose(card.id)}><strong>{card.title}</strong><span>{card.collection} · {card.answer?'Question and answer':'Position'}</span></button>{:else}<p>No matching cards.</p>{/each}</div>
   <button disabled={busy} onclick={refresh}>Refresh collection</button>
   <details><summary>Card collection backup</summary><p>Cards are stored on this device and are not yet included in the main game backup. Export them separately. The JSON includes answers; share PNG fronts instead of this file.</p><button onclick={download} disabled={busy}>Export all cards JSON</button><label>Import cards JSON<input type="file" accept=".json,application/json" onchange={inspect} disabled={busy}/></label>{#if incoming}<p>{incoming.length} validated cards. Matching IDs stay local.</p><div class="actions"><button onclick={merge} disabled={busy}>Merge cards</button><button onclick={()=>incoming=null}>Cancel</button></div>{/if}</details>
   <p role="status">{message}</p>
  </aside>
 </div>
</section>
{#if editing}<PositionCard source={editing.source} saved={editing} onsaved={()=>{void refresh();reset();}} onclose={()=>{editing=null;}}/>{/if}
<style>
 .wrap{--workspace-reserve:280px;max-width:none}.wrap .adaptive-columns{grid-template-columns:minmax(0,1fr) minmax(230px,min(var(--workspace-panel),35%))}
 header,.actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}header{justify-content:space-between}h1,h2{font-size:20px;margin:6px 0}p{line-height:1.4;margin:8px 0}.muted{font-size:13px;color:var(--text-dim)}.question,.answer{font-weight:600;overflow-wrap:anywhere}
 .panel{background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:12px;min-width:0}.card-list{display:grid;gap:6px;max-height:340px;overflow:auto;margin:8px 0}.card-list button{display:grid;gap:3px;text-align:left;overflow-wrap:anywhere}.card-list span{font-size:12px;color:var(--text-dim)}.card-list button[aria-pressed=true]{border-color:var(--accent)}
 button,input,select{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%;min-width:0;box-sizing:border-box}button:disabled{opacity:.5}label{display:grid;gap:4px;margin:8px 0;font-size:13px}details{margin-top:12px;font-size:13px}summary{cursor:pointer;font-weight:600}a{color:var(--accent)}
 @media(max-width:780px){.wrap .adaptive-columns{grid-template-columns:minmax(0,1fr)}.wrap{--workspace-reserve:310px}button{min-height:40px}}
</style>
