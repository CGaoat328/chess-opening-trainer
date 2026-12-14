<script lang="ts">
 import {onMount} from 'svelte';
 import {base} from '$lib/base';
 import Board from '$lib/board/Board.svelte';
 import DistanceControls from '$lib/board/DistanceControls.svelte';
 import type {ControlAction} from '$lib/board/control-actions';
 let distance=$state(false),autoNext=$state(false);
 import PositionCard from '$lib/board/PositionCard.svelte';
 import {listCards,removeCard,mergeCards,reviewCard} from '$lib/board/card-storage';
 import {decodeCardCollection,encodeCardCollection,resolveCardAnswer,resolveCardLine,answerLines,advanceCardAnswer,cardAt,type SavedCard} from '$lib/board/card-collection';
 import type {Grade} from '$lib/personal-puzzles/schedule';
 import {cardPosition} from '$lib/board/position-card';
 import {legalDestinations} from '$lib/board/interaction';
 import type {Key} from 'chessground/types';
 import '$lib/board/workspace-fit.css';
 let cards=$state.raw<SavedCard[]>([]),selectedId=$state(''),search=$state(''),collection=$state(''),busy=$state(false),message=$state(''),editing=$state.raw<SavedCard|null>(null);
 let incoming=$state.raw<SavedCard[]|null>(null),revealed=$state(false),feedback=$state(''),revision=$state(0),promotion=$state<{from:Key;to:Key}|null>(null);
 let step=$state(0),wrong=$state(0),hints=$state(0),solved=$state(false),graded=$state(false),dueOnly=$state(false),now=$state(Date.now());
 let selected=$derived(cards.find(c=>c.id===selectedId));
 let collections=$derived([...new Set(cards.map(c=>c.collection))].sort());
 let dueCount=$derived(cards.filter(c=>c.answer&&(c.progress?.due??0)<=now).length);
 let filtered=$derived(cards.filter(c=>(!dueOnly||!!c.answer&&(c.progress?.due??0)<=now)&&(!collection||c.collection===collection)&&(!search.trim()||(c.title+' '+c.options.question+' '+c.collection).toLowerCase().includes(search.trim().toLowerCase()))));
 let candidates=$state<number[]|null>(null),revealedLine=$state<number|null>(null);
 let lines=$derived(selected?answerLines(selected):[]);
 let possible=$derived(candidates??lines.map((_,index)=>index));
 let variation=$derived((revealed?revealedLine:null)??possible[0]??0);
 let line=$derived(selected&&lines[variation]?resolveCardLine(selected.source,lines[variation]).steps:[]);
 let currentSource=$derived(selected?cardAt(selected,revealed?line.length:step,variation):null);
 let info=$derived(currentSource?cardPosition(currentSource):null);
 let fen=$derived(currentSource?.fen??'');
 let answer=$derived(revealed&&line.length?line.map(m=>m.san).join(' '):'');
 let canPractice=$derived(!!selected?.answer&&!revealed&&!promotion&&!graded&&!busy&&step<line.length);
 let remoteActions=$derived<ControlAction[]>([
 {id:'hint',label:'Card hint',enabled:canPractice,run:hint},
 {id:'reveal',label:'Reveal saved answer',enabled:canPractice,run:reveal},
 {id:'start',label:'Restart card',enabled:!!selected?.answer&&!graded&&!busy,run:()=>reset()},
 {id:'next',label:'Next card',enabled:!busy&&!!filtered.length&&filtered.at(-1)?.id!==selectedId,run:nextCard},
 {id:'grade-again',label:'Review again',enabled:!!selected?.answer&&revealed&&!graded&&!busy,run:()=>grade('again')},
 {id:'grade-hard',label:'Grade hard',enabled:!!selected?.answer&&revealed&&solved&&!graded&&!busy,run:()=>grade('hard')},
 {id:'grade-good',label:'Grade good',enabled:!!selected?.answer&&revealed&&solved&&!graded&&!busy&&!wrong&&!hints,run:()=>grade('good')},
 {id:'grade-easy',label:'Grade easy',enabled:!!selected?.answer&&revealed&&solved&&!graded&&!busy&&!wrong&&!hints,run:()=>grade('easy')}
 ]);
 function reset(clear=false){revealed=false;step=0;candidates=null;revealedLine=null;feedback='';promotion=null;solved=false;revision++;if(clear){wrong=0;hints=0;graded=false;}}
 function choose(id:string){selectedId=id;reset(true);}
 function nextCard(){const i=filtered.findIndex(c=>c.id===selectedId);const next=filtered[i+1]??(i<0?filtered[0]:undefined);if(next)choose(next.id);}
 async function refresh(){const before=selected?.updatedAt;busy=true;try{cards=await listCards();now=Date.now();if(!cards.some(c=>c.id===selectedId))choose(cards[0]?.id??'');else if(selected?.updatedAt!==before)reset(true);}catch(e){message=String(e);}finally{busy=false;}}
 onMount(()=>{void refresh();const timer=setInterval(()=>now=Date.now(),30000);return()=>clearInterval(timer);});
 function submit(uci:string){
  if(!selected?.answer||!currentSource||revealed||graded||busy||step>=line.length)return;promotion=null;revision++;
  try{
   const m=resolveCardAnswer(currentSource,uci);
   const next=advanceCardAnswer(lines,possible,step,m.uci);
   if(!next){wrong++;feedback='Legal move, but different from the saved answer. Try again or reveal.';return;}
   candidates=next.candidates;
   step=next.step;
   if(next.solved){revealed=true;solved=true;feedback='Correct — matches your saved answer.';}
   else feedback='Correct. Opponent reply played; find your next move.';
  }catch{wrong++;feedback='That move is not legal. Try again.';}
 }
 function move(from:Key,to:Key){if(!info||!selected?.answer||revealed||graded||busy)return;if(info.replay.moves({verbose:true}).some(m=>m.from===from&&m.to===to&&m.promotion)){promotion={from,to};revision++;return;}submit(from+to);}
 function reveal(){if(!revealed){hints++;revealed=true;solved=false;feedback='Answer revealed. Review it, then record Again.';}else reset();promotion=null;revision++;}
 function hint(){if(revealed||graded||!line[step])return;hints++;feedback='Hint: move the piece on '+line[step].uci.slice(0,2)+'.';}
 async function grade(value:Grade){
  if(!selected?.answer||!revealed||graded||busy||value!=='again'&&!solved||['good','easy'].includes(value)&&(wrong>0||hints>0))return;
  const card=selected;busy=true;try{const updated=await reviewCard(card.id,card.updatedAt,value,{solved,wrong,hints});cards=cards.map(c=>c.id===updated.id?updated:c);graded=true;now=Date.now();message='Review saved. Next due: '+new Date(updated.progress!.due).toLocaleString();if(distance&&autoNext){const i=filtered.findIndex(c=>c.id===card.id),next=i<0?filtered[0]:filtered[i+1];if(next)choose(next.id);}}catch(e){message=String(e);}finally{busy=false;}
 }
 async function erase(){if(!selected||busy||!confirm('Delete this card from this device?'))return;busy=true;try{await removeCard(selected.id,selected.updatedAt);message='Card deleted.';await refresh();}catch(e){message=String(e);}finally{busy=false;}}
 async function download(){try{const raw=encodeCardCollection(await listCards());const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='chess-cards-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message='Card collection exported. Keep it private; it contains answers.';}catch(e){message=String(e);}}
 async function inspect(e:Event){const input=e.currentTarget as HTMLInputElement,file=input.files?.[0];incoming=null;if(!file)return;try{if(file.size>8*1024*1024)throw Error('Card file exceeds 8 MiB.');incoming=decodeCardCollection(await file.text());message='Validated '+incoming.length+' cards. Nothing written yet.';}catch(err){message=String(err);}finally{input.value='';}}
 async function merge(){if(!incoming||busy)return;busy=true;try{const result=await mergeCards(incoming);incoming=null;message='Added '+result.added+' cards; kept '+result.kept+' matching IDs.';await refresh();}catch(e){message=String(e);}finally{busy=false;}}
</script>
<svelte:head><title>My cards | OpenChessTrainer</title></svelte:head>
<section class="wrap adaptive-board-workspace">
 <header><h1>My cards</h1><button aria-pressed={distance} onclick={()=>distance=!distance}>{distance?'Exit distance mode':'Distance card practice'}</button>{#if distance}<label><span><input type="checkbox" bind:checked={autoNext}/> Next card after review</span></label>{/if}<a href={base+'/editor'}>Create from Board Editor</a></header>
 <p class="muted">Save positions from your games, teach a concept, or practise your own chosen answers. Answers are not engine rankings.</p>
 <div class="adaptive-columns">
  <section class="adaptive-board-column">
   {#if selected&&info}
    <div class="adaptive-board-group">
     <h2>{selected.title}</h2><p class="question">{selected.options.question||(selected.options.mode==='challenge'?'What would you play?':'Position diagram')}</p>
      {#if answer}<p class="answer">Answer: {answer}</p>
      {#if lines.length>1}<label>Answer variation <select aria-label="Answer variation" value={variation} onchange={e=>{revealedLine=Number(e.currentTarget.value);revision++;}}>
       <option value={0}>Primary answer</option>
       {#each lines.slice(1) as _,index}<option value={index+1}>Alternative {index+1}</option>{/each}
      </select></label>{/if}{:else}<p class="muted">{info.status} · Move {info.parsed.fullmove}</p>{/if}
     {#key selected.id+':'+revision}<Board {fen} orientation={selected.options.orientation} turnColor={info.parsed.turn==='w'?'white':'black'} dests={legalDestinations(info.replay)} movableColor={!revealed&&!promotion&&!graded&&!busy&&selected.answer?(info.parsed.turn==='w'?'white':'black'):undefined} onUserMove={move}/>{/key}

     {#if promotion}<div class="actions">Promote to {#each ['q','r','b','n'] as p}<button onclick={()=>{if(promotion)submit(promotion.from+promotion.to+p);}}>{p.toUpperCase()}</button>{/each}<button onclick={()=>{promotion=null;revision++;}}>Cancel</button></div>{/if}
     {#if selected.answer}<p class="muted">{line.length} half-move{line.length===1?'':'s'} · {selected.progress?'Reviewed '+selected.progress.reviews+' times · Due '+new Date(selected.progress.due).toLocaleString():'New card'}</p><div class="actions"><button onclick={hint} disabled={revealed||graded||busy}>Hint</button><button onclick={reveal} disabled={graded||busy}>{revealed?'Hide answer':'Reveal answer'}</button><button onclick={()=>reset()} disabled={graded||busy}>Try again</button></div><p aria-live="polite">{feedback}</p>{#if revealed}<p class="answer">{selected.answer.explanation}</p>{#if !graded}<p>Record this review</p><div class="actions"><button onclick={()=>grade('again')} disabled={busy}>Again</button>{#if solved}<button onclick={()=>grade('hard')} disabled={busy}>Hard</button><button onclick={()=>grade('good')} disabled={busy||wrong>0||hints>0}>Good</button><button onclick={()=>grade('easy')} disabled={busy||wrong>0||hints>0}>Easy</button>{/if}</div>{:else}<p>Review recorded. Select another card to continue.</p>{/if}{/if}{:else}<p class="muted">No answer saved. Edit this card to add one.</p>{/if}
     <div class="actions"><button onclick={nextCard} disabled={busy||!filtered.length||filtered.at(-1)?.id===selectedId}>Next card</button><details class="card-manage"><summary>Manage card</summary><div class="actions"><button disabled={busy} onclick={()=>editing=selected??null}>Edit / export card</button><button disabled={busy} onclick={erase}>Delete card</button></div></details></div>
    </div>
   {:else}<p>{busy?'Loading cards…':'No saved cards yet. Create one from Analysis, My Games, Review, Personal Puzzles or Board Editor.'}</p>{/if}
  </section>
  <aside class="adaptive-context panel workspace-scroll-panel">{#if selected&&info}{#if distance}<DistanceControls {fen} orientation={selected.options.orientation} contextKey={selected.id+':'+revision+':'+revealed+':'+graded} enabled={canPractice} message={feedback||message||selected.options.question||'Find the saved move.'} onMove={submit} actions={remoteActions}/>{/if}{/if}
   <h2>Collection · {cards.length} cards</h2><p>{dueCount} due for review</p><label><span><input type="checkbox" bind:checked={dueOnly} disabled={busy} onchange={()=>{if(dueOnly){const first=filtered[0];if(first)choose(first.id);}}}/> Due cards only</span></label><button onclick={()=>{dueOnly=true;search='';collection='';const first=filtered[0];if(first)choose(first.id);}} disabled={!dueCount||busy}>Start due reviews</button>
   <label>Find a card <input bind:value={search} placeholder="Title, question or collection"/></label>
   <label>Collection <select bind:value={collection}><option value="">All collections</option>{#each collections as name}<option value={name}>{name}</option>{/each}</select></label>
   <div class="card-list">{#each filtered as card (card.id)}<button aria-pressed={selectedId===card.id} disabled={busy} onclick={()=>choose(card.id)}><strong>{card.title}</strong><span>{card.collection} · {card.answer?(card.progress&&(card.progress.due>now)?'Scheduled':'Due'):'Position'}</span></button>{:else}<p>No matching cards.</p>{/each}</div>
   <button disabled={busy} onclick={refresh}>Refresh collection</button>
   <details><summary>Card collection backup</summary><p>Cards are included in the consolidated Version 2 backup. This separate export is useful for transferring only cards. The JSON includes answers and review progress; share PNG fronts instead of this file.</p><button onclick={download} disabled={busy}>Export all cards JSON</button><label>Import cards JSON<input type="file" accept=".json,application/json" onchange={inspect} disabled={busy}/></label>{#if incoming}<p>{incoming.length} validated cards. Matching IDs stay local.</p><div class="actions"><button onclick={merge} disabled={busy}>Merge cards</button><button onclick={()=>incoming=null}>Cancel</button></div>{/if}</details>
   <p role="status">{message}</p>
  </aside>
 </div>
</section>
{#if editing}<PositionCard source={editing.source} saved={editing} onsaved={()=>{void refresh();reset(true);}} onclose={()=>{editing=null;}}/>{/if}
<style>
 .wrap{--workspace-reserve:280px;max-width:none}.wrap .adaptive-columns{grid-template-columns:minmax(0,1fr) minmax(230px,min(var(--workspace-panel),35%))}
 header,.actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}header{justify-content:space-between}h1,h2{font-size:20px;margin:6px 0}p{line-height:1.4;margin:8px 0}.muted{font-size:13px;color:var(--text-dim)}.question,.answer{font-weight:600;overflow-wrap:anywhere}
 .panel{background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:12px;min-width:0}.card-list{display:grid;gap:6px;max-height:340px;overflow:auto;margin:8px 0}.card-list button{display:grid;gap:3px;text-align:left;overflow-wrap:anywhere}.card-list span{font-size:12px;color:var(--text-dim)}.card-list button[aria-pressed=true]{border-color:var(--accent)}
 button,input,select{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%;min-width:0;box-sizing:border-box}button:disabled{opacity:.5}label{display:grid;gap:4px;margin:8px 0;font-size:13px}details{margin-top:12px;font-size:13px}summary{cursor:pointer;font-weight:600}a{color:var(--accent)}
 @media(max-width:780px){.wrap .adaptive-columns{grid-template-columns:minmax(0,1fr)}.wrap{--workspace-reserve:310px}button{min-height:40px}}
.card-manage{margin:0}.card-manage summary{padding:8px;min-height:40px}.card-manage[open]{flex:1 1 100%}
</style>
