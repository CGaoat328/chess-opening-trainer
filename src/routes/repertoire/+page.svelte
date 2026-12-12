<script lang="ts">
 import Explore from '$lib/board/Explore.svelte';
 import {onMount} from 'svelte';
 import {base} from '$lib/base';
 import {Chess} from 'chess.js';
 import type {Key} from 'chessground/types';
 import type {DrawShape} from 'chessground/draw';
 import {legalDestinations} from '$lib/board/interaction';
 import Board from '$lib/board/Board.svelte';
 import {listLines,saveLine,deleteLine} from '$lib/repertoire/storage';
 import {fingerprint,mastery,readEvents,appendEvent,type DrillEvent} from '$lib/repertoire/mastery';
 import {parseLine,advanceOpponent,previousDecision,attempt,type Line,type Color,type ParsedLine} from '$lib/repertoire/model';
 let lines=$state<Line[]>([]),filter=$state<'all'|Color>('all'),query=$state(''),selected=$state<Line|null>(null),parsed=$state<ParsedLine|null>(null),ply=$state(0);
 let name=$state(''),color=$state<Color>('white'),pgn=$state(''),notes=$state(''),editId=$state<string|null>(null),message=$state(''),drill=$state(false),hint=$state(false),revision=$state(0),wrong=$state(0),promotion=$state<{from:Key;to:Key}|null>(null);
 let events=$state.raw<DrillEvent[]>([]),hintsUsed=$state(0),backtracks=$state(0),recorded=$state(false),masteryError=$state(''),clock=$state(0),dueOnly=$state(false);
 let stats=$derived.by(()=>{const map=new Map<string,ReturnType<typeof mastery>>();for(const line of lines){try{map.set(line.id,mastery(line,events,clock));}catch{}}return map;});
 let currentStats=$derived(selected?stats.get(selected.id):undefined);
 let visible=$derived(lines.filter(l=>(!dueOnly||(stats.get(l.id)?.due??0)<=clock)&&(filter==='all'||l.color===filter)&&[l.name,l.notes,l.pgn].join(' ').toLowerCase().includes(query.toLowerCase())));
 let fen=$derived(parsed?(ply===0?parsed.start:parsed.steps[ply-1].after):new Chess().fen());
 let position=$derived(new Chess(fen)),step=$derived(parsed?.steps[ply]),turn=$derived<Color>(position.turn()==='w'?'white':'black');
 let dests=$derived(legalDestinations(position));
 let shapes=$derived<DrawShape[]>(hint&&step?[{orig:step.uci.slice(0,2) as Key,dest:step.uci.slice(2,4) as Key,brush:'green'}]:[]);
 function refresh(){try{lines=listLines().sort((a,b)=>b.updatedAt-a.updatedAt);}catch(e){message=String(e);}}
 onMount(()=>{refresh();const requested=new URLSearchParams(location.search).get('line');const match=lines.find(l=>l.id===requested);if(match)choose(match);clock=Date.now();try{events=readEvents(localStorage);}catch(e){masteryError=String(e);}const timer=setInterval(()=>clock=Date.now(),30000);return ()=>clearInterval(timer);});
 function clearEditor(){editId=null;name='';color='white';pgn='';notes='';}
 async function save(){try{const existing=lines.find(l=>l.id===editId);const l:Line={id:existing?.id||crypto.randomUUID(),name:name.trim(),color,pgn:pgn.trim(),notes:notes.trim(),createdAt:existing?.createdAt||Date.now(),updatedAt:Date.now()};await saveLine(l,existing?.updatedAt);refresh();choose(l);clearEditor();message='Repertoire line saved.';}catch(e){message=String(e);}}
 function edit(l:Line){editId=l.id;name=l.name;color=l.color;pgn=l.pgn;notes=l.notes;}
 async function remove(l:Line){if(!confirm('Delete this repertoire line?'))return;try{await deleteLine(l.id,l.updatedAt);if(selected?.id===l.id){selected=null;parsed=null;drill=false;ply=0;}if(editId===l.id)clearEditor();refresh();message='Line deleted.';}catch(e){message=String(e);}}
 function choose(l:Line){try{const next=parseLine(l.pgn);selected=l;parsed=next;ply=0;drill=false;hint=false;promotion=null;wrong=0;revision++;message='';}catch(e){message=String(e);}}
 function start(){if(!parsed||!selected)return;drill=true;wrong=0;hintsUsed=0;backtracks=0;recorded=false;hint=false;promotion=null;ply=advanceOpponent(parsed,0,selected.color);revision++;message='Play your prepared move.';}
 function stop(){drill=false;hint=false;promotion=null;revision++;}
 function submit(uci:string){if(!drill||!selected||!parsed)return;promotion=null;hint=false;const next=attempt(parsed,ply,selected.color,uci);if(next===null){wrong++;message='Not the prepared move. Try again or request a hint.';revision++;return;}ply=next;message=ply===parsed.steps.length?'Line completed. Incorrect attempts: '+wrong:'Correct. Opponent reply played; your turn.';revision++;if(ply===parsed.steps.length&&!recorded){recorded=true;try{events=appendEvent(localStorage,{id:crypto.randomUUID(),lineId:selected.id,fingerprint:fingerprint(selected,parsed),completedAt:Date.now(),wrong,hints:hintsUsed,backtracks});clock=Date.now();masteryError='';}catch(e){masteryError='Drill completed, but recall history was not saved: '+String(e);}}}
 function onMove(from:Key,to:Key){if(!drill||!step)return;const moves=position.moves({verbose:true}).filter(m=>m.from===from&&m.to===to);if(moves.some(m=>m.promotion)){promotion={from,to};revision++;return;}submit(from+to);}
 function back(){if(!parsed||!selected)return;if(drill)backtracks++;promotion=null;hint=false;ply=drill?previousDecision(parsed,ply,selected.color):Math.max(0,ply-1);revision++;message=drill?'Try this position again.':'';}
 function next(){if(!parsed||drill)return;ply=Math.min(parsed.steps.length,ply+1);hint=false;revision++;}
 function download(){const text=visible.map(l=>l.pgn).join('\n\n');const url=URL.createObjectURL(new Blob([text],{type:'application/x-chess-pgn'}));const a=document.createElement('a');a.href=url;a.download='repertoire.pgn';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
</script>
<svelte:head><title>My Repertoire | Chess Opening Trainer</title></svelte:head>
<section class="wrap">
 <h1>My repertoire</h1><p>Save your preferred opening lines, notes and responses. Practise your chosen side while the app plays the recorded opponent replies.</p>
 <div class="layout">
  <div>
   <section class="panel"><h2>Saved lines</h2><div class="controls"><select bind:value={filter} aria-label="Repertoire side"><option value="all">Both sides</option><option value="white">White</option><option value="black">Black</option></select><input bind:value={query} placeholder="Search repertoire" aria-label="Search repertoire"/><label><input type="checkbox" bind:checked={dueOnly}/> Due for practice</label><button onclick={download} disabled={!visible.length}>Export filtered PGNs</button></div>
   <div class="list">{#each visible as line (line.id)}<div class="entry"><button class:active={selected?.id===line.id} class="pick" onclick={()=>choose(line)}><strong>{line.name}</strong><span>{line.color} · {line.pgn}</span><span>{stats.get(line.id)?.status||'Unpractised'} · {stats.get(line.id)?.clean??0}/{stats.get(line.id)?.attempts??0} clean completions</span></button><button onclick={()=>edit(line)}>Edit</button><button onclick={()=>remove(line)} aria-label={'Delete '+line.name}>Delete</button></div>{:else}<p>No lines yet. Save one from the Analysis board or paste a PGN below.</p>{/each}</div></section>
   <section class="panel"><h2>{editId?'Edit line':'Add a line'}</h2><label>Name<input bind:value={name} placeholder="e.g. Scotch — main line"/></label><label>My side<select bind:value={color}><option value="white">White</option><option value="black">Black</option></select></label><label>PGN<textarea bind:value={pgn} rows="4" placeholder="1. e4 e5 2. Nf3 Nc6 3. d4 *"></textarea></label><label>Notes<textarea bind:value={notes} rows="3" placeholder="Plans, reminders, alternatives…"></textarea></label><div class="controls"><button onclick={save}>Save line</button>{#if editId}<button onclick={clearEditor}>Cancel edit</button>{/if}<a href={base+'/analysis'}>Build on analysis board</a></div></section>
  </div>
  <section class="panel"><h2>{selected?.name||'Study and practice'}</h2>
   {#if selected&&parsed}<p>Play as {selected.color} · {parsed.steps.length} half-moves</p>
   {#if currentStats}<div class="recall"><strong>{currentStats.status}</strong><p>{currentStats.clean} clean / {currentStats.attempts} completed drills · {currentStats.streak} consecutive clean</p><p>{!currentStats.last?'Not yet practised':currentStats.due<=clock?'Due for practice':'Next suggested review: '+new Date(currentStats.due).toLocaleString()}</p></div>{/if}
   <div class="board">{#key revision}<Board {fen} orientation={selected.color} turnColor={turn} {dests} movableColor={drill&&step&&!promotion?selected.color:undefined} {shapes} check={position.isCheck()} allowDrawing onUserMove={onMove}/>{/key}</div><Explore root={parsed.start} moves={parsed.steps.slice(0,ply).map(m=>m.uci)} fen={fen} side={selected.color}/>
   <div class="controls"><button onclick={back} disabled={!ply}>Back</button>{#if drill}<button onclick={()=>{if(!hint){hintsUsed++;hint=true;}}} disabled={!step}>Hint</button><button onclick={start}>Restart drill</button><button onclick={stop}>Study mode</button>{:else}<button onclick={next} disabled={ply===parsed.steps.length}>Next</button><button onclick={start}>Practise this line</button>{/if}<span>{ply} / {parsed.steps.length}</span></div>
   {#if promotion}<div class="controls">Promote to {#each ['q','r','b','n'] as piece}<button onclick={()=>{if(promotion)submit(promotion.from+promotion.to+piece);}}>{piece.toUpperCase()}</button>{/each}<button onclick={()=>{promotion=null;revision++;}}>Cancel</button></div>{/if}
   {#if drill}<p>{step?'Your prepared move':'Line complete'} · Incorrect attempts: {wrong} · Hints: {hintsUsed} · Backtracks: {backtracks}</p>{#if hint&&step}<p>Hint: {step.san}</p>{/if}<p class="muted">This drill tests the selected line, not every acceptable move in your repertoire.</p>{:else}<p>{parsed.steps.map((m,i)=>{const fields=m.before.split(' ');return (m.color==='white'?fields[5]+'. ':i===0?fields[5]+'… ':'')+m.san;}).join(' ')}</p>{#if selected.notes}<p class="notes">{selected.notes}</p>{/if}{/if}
   {:else}<p>Select a saved line to study it or start a drill.</p>{/if}
   <p aria-live="polite">{message}</p>
  </section>
 </div>
 {#if masteryError}<p role="alert">{masteryError}</p>{/if}<p class="muted">Recall is measured only for the exact saved move sequence. Clean means no wrong moves, hints or backtracks; consistent recall requires at least three consecutive clean completions across two UTC dates. Incomplete drills are not counted. Recall history is saved locally and included in portable backups.</p><p class="muted">Saved locally in this browser. PGN export includes selected lines, but not private notes or drill progress.</p>
</section>
<style>
.wrap{max-width:1260px;margin:auto}.layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:16px}.panel{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:16px;margin:12px 0;min-width:0}.controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap}button,input,select,textarea{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%}button{cursor:pointer}button:disabled{opacity:.45;cursor:default}label{display:grid;gap:4px;margin:10px 0}textarea{resize:vertical}.board{width:100%;max-width:min(560px,calc(100dvh - 170px));margin:12px auto}.list{max-height:400px;overflow:auto;display:grid;gap:6px;margin:12px 0}.entry{display:flex;flex-wrap:wrap;gap:4px}.pick{display:grid;text-align:left;gap:4px;flex:1;min-width:160px}.pick span,.muted{font-size:13px;color:var(--text-dim)}.pick.active{border-color:var(--accent)}a{color:var(--accent)}.notes{white-space:pre-wrap}.recall{border:1px solid var(--border);border-radius:6px;padding:10px;margin:8px 0}.recall p{font-size:13px;margin:4px 0}@media(max-width:760px){.layout{grid-template-columns:minmax(0,1fr)}.board{max-width:100%}}
</style>