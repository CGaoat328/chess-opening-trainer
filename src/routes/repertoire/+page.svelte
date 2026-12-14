<script lang="ts">
 import PositionCardAction from '$lib/board/PositionCardAction.svelte';
 import '$lib/board/workspace-fit.css';
 import Explore from '$lib/board/Explore.svelte';
 import BranchPractice from '$lib/repertoire/BranchPractice.svelte';
 import {afterNavigate,snapshot as navigationSnapshot} from '$app/navigation';
 import {onMount} from 'svelte';
 import {base} from '$lib/base';
 import {shareOpeningDrill} from '$lib/rooms/shared-opening';
 import {Chess} from 'chess.js';
 import type {Key} from 'chessground/types';
 import type {DrawShape} from 'chessground/draw';
 import {legalDestinations} from '$lib/board/interaction';
 import Board from '$lib/board/Board.svelte';
 import DistanceControls from '$lib/board/DistanceControls.svelte';
 let distance=$state(false);
 import {listLines,saveLine,deleteLine} from '$lib/repertoire/storage';
 import {fingerprint,mastery,readEvents,type DrillEvent} from '$lib/repertoire/mastery';
 import {parseLine,advanceOpponent,previousDecision,attempt,type Line,type Color,type ParsedLine} from '$lib/repertoire/model';
 import {coordinated} from '$lib/backup/journal';
 import {draftKey,decodeDraft,validateDraft,commitCompletion,notation,alternativeLines,type DrillDraft} from '$lib/repertoire/drill-draft';
 let branch=$state.raw<{side:Color;root:string;prefix:string[]}|null>(null);
 let paused=$state.raw<DrillDraft|null>(null),draftError=$state(''),attemptId=$state(''),finishedAt=$state<number|null>(null),recording=$state(false),showAlternatives=$state(false);
 let lines=$state<Line[]>([]),filter=$state<'all'|Color>('all'),query=$state(''),selected=$state<Line|null>(null),parsed=$state<ParsedLine|null>(null),ply=$state(0);
 let name=$state(''),color=$state<Color>('white'),pgn=$state(''),notes=$state(''),editId=$state<string|null>(null),message=$state(''),drill=$state(false),hint=$state(false),revision=$state(0),wrong=$state(0),promotion=$state<{from:Key;to:Key}|null>(null);
 let events=$state.raw<DrillEvent[]>([]),hintsUsed=$state(0),backtracks=$state(0),recorded=$state(false),masteryError=$state(''),clock=$state(0),dueOnly=$state(false);
 let stats=$derived.by(()=>{const map=new Map<string,ReturnType<typeof mastery>>();for(const line of lines){try{map.set(line.id,mastery(line,events,clock));}catch{}}return map;});
 let currentStats=$derived(selected?stats.get(selected.id):undefined);
 let visible=$derived(lines.filter(l=>(!dueOnly||(stats.get(l.id)?.due??0)<=clock)&&(filter==='all'||l.color===filter)&&[l.name,l.notes,l.pgn].join(' ').toLowerCase().includes(query.toLowerCase())));
 let fen=$derived(parsed?(ply===0?parsed.start:parsed.steps[ply-1].after):new Chess().fen());
 let position=$derived(new Chess(fen)),step=$derived(parsed?.steps[ply]),turn=$derived<Color>(position.turn()==='w'?'white':'black');
 let dests=$derived(legalDestinations(position));
 let alternatives=$derived(showAlternatives&&selected&&step?alternativeLines(lines,selected,fen,step.uci):[]);
 let shapes=$derived<DrawShape[]>(hint&&step?[{orig:step.uci.slice(0,2) as Key,dest:step.uci.slice(2,4) as Key,brush:'green'}]:[]);
 function refresh(){try{lines=listLines().sort((a,b)=>b.updatedAt-a.updatedAt);}catch(e){message=String(e);}}
 onMount(()=>{refresh();const params=new URLSearchParams(location.search);const requested=params.get('line');const match=lines.find(l=>l.id===requested);if(match)choose(match);const target=params.get('branch');if(target!==null){const prefix=target.trim()?target.trim().split(/\s+/):[];if(prefix.length<=40&&prefix.every(m=>/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)))branch={side:params.get('side')==='black'?'black':'white',root:new Chess().fen(),prefix};}clock=Date.now();try{events=readEvents(localStorage);}catch(e){masteryError=String(e);}try{paused=decodeDraft(sessionStorage.getItem(draftKey));}catch(e){draftError=String(e);}const timer=setInterval(()=>clock=Date.now(),30000);return ()=>clearInterval(timer);});
 let traversingHistory=false;
 afterNavigate(navigation=>{traversingHistory=navigation.type==='popstate';});
 navigationSnapshot({
  id:'repertoire-view-history-v1',
  capture:()=>({branch,selectedId:selected?.id,drill,ply}),
  restore(view:{branch:typeof branch;selectedId?:string;drill:boolean;ply:number}){
   if(!traversingHistory)return;
   if(view.drill&&paused&&paused.lineId===view.selectedId)resume();
   else{
    const line=lines.find(l=>l.id===view.selectedId);
    if(line){choose(line);ply=Math.min(view.ply,parsed?.steps.length??0);}
   }
   branch=view.branch;
  }
 });
 function clearEditor(){editId=null;name='';color='white';pgn='';notes='';}
 async function save(){if(recording)return;try{const existing=lines.find(l=>l.id===editId);const l:Line={id:existing?.id||crypto.randomUUID(),name:name.trim(),color,pgn:pgn.trim(),notes:notes.trim(),createdAt:existing?.createdAt||Date.now(),updatedAt:Date.now()};await saveLine(l,existing?.updatedAt);refresh();choose(l);clearEditor();message='Repertoire line saved.';}catch(e){message=String(e);}}
 function edit(l:Line){editId=l.id;name=l.name;color=l.color;pgn=l.pgn;notes=l.notes;}
 async function remove(l:Line){if(recording)return;if(!confirm('Delete this repertoire line?'))return;try{await deleteLine(l.id,l.updatedAt);if(selected?.id===l.id){selected=null;parsed=null;drill=false;ply=0;}if(editId===l.id)clearEditor();refresh();message='Line deleted.';}catch(e){message=String(e);}}
 function choose(l:Line){if(recording)return;branch=null;try{const next=parseLine(l.pgn);selected=l;parsed=next;ply=0;drill=false;hint=false;promotion=null;wrong=0;attemptId='';finishedAt=null;showAlternatives=false;revision++;message='';}catch(e){message=String(e);}}
 function start(){if(!parsed||!selected||recording)return;
  if(paused&&!confirm('Replace this tab’s paused drill with a new attempt? Cancel to keep the existing progress.'))return;
  drill=true;wrong=0;hintsUsed=0;backtracks=0;recorded=false;hint=false;promotion=null;attemptId=crypto.randomUUID();finishedAt=null;showAlternatives=false;ply=advanceOpponent(parsed,0,selected.color);revision++;message='Play your prepared move.';checkpoint();}
 function stop(){if(recording)return;checkpoint();drill=false;hint=false;promotion=null;revision++;}
 function snapshot():DrillDraft|null{if(!drill||!selected||!parsed||!attemptId||recorded)return null;return {version:1,id:attemptId,lineId:selected.id,fingerprint:fingerprint(selected,parsed),ply,wrong,hints:hintsUsed,backtracks,hint,finishedAt};}
 function checkpoint(){const d=snapshot();if(!d)return;try{sessionStorage.setItem(draftKey,JSON.stringify(d));paused=d;draftError='';}catch(e){draftError='Could not save paused drill: '+String(e);}}
 function discardDraft(){if(recording)return;try{sessionStorage.removeItem(draftKey);paused=null;draftError='';}catch(e){draftError=String(e);}}
 function resume(){if(!paused||recording)return;branch=null;try{const d=paused,l=listLines().find(l=>l.id===d.lineId);if(!l)throw Error('The saved line was removed.');const p=validateDraft(d,l);choose(l);parsed=p;drill=true;attemptId=d.id;ply=d.ply;wrong=d.wrong;hintsUsed=d.hints;backtracks=d.backtracks;hint=d.hint;finishedAt=d.finishedAt;recorded=false;revision++;message=finishedAt===null?'Resumed saved drill.':'Recovering completed drill.';if(finishedAt!==null)void saveCompletion();}catch(e){draftError=String(e);}}
 async function saveCompletion(){const d=snapshot();if(!d||d.finishedAt===null||recording)return;recording=true;try{events=await coordinated(async()=>commitCompletion(localStorage,d))();recorded=true;clock=Date.now();masteryError='';try{if(decodeDraft(sessionStorage.getItem(draftKey))?.id===d.id)discardCompleted();}catch(e){draftError=String(e);}}catch(e){masteryError='Drill completed, but recall history was not saved: '+String(e);}finally{recording=false;}}
 function discardCompleted(){sessionStorage.removeItem(draftKey);if(paused?.id===attemptId)paused=null;}
 function requestHint(){if(!hint&&step&&!recording&&finishedAt===null){hintsUsed++;hint=true;checkpoint();}}
 function studyAlternative(id:string,at:number){if(recording)return;checkpoint();const l=lines.find(x=>x.id===id);if(!l)return;choose(l);ply=at;revision++;message='Alternative loaded in study mode. Start a full drill to record recall.';}
 function submit(uci:string){if(!drill||!selected||!parsed||recording||finishedAt!==null)return;promotion=null;hint=false;const next=attempt(parsed,ply,selected.color,uci);if(next===null){wrong++;message='Not the prepared move. Try again or request a hint.';revision++;checkpoint();return;}ply=next;message=ply===parsed.steps.length?'Line completed. Incorrect attempts: '+wrong:'Correct. Opponent reply played; your turn.';revision++;if(ply===parsed.steps.length)finishedAt=Date.now();checkpoint();if(finishedAt!==null)void saveCompletion();}
 function onMove(from:Key,to:Key){if(!drill||!step)return;const moves=position.moves({verbose:true}).filter(m=>m.from===from&&m.to===to);if(moves.some(m=>m.promotion)){promotion={from,to};revision++;return;}submit(from+to);}
 function back(){if(!parsed||!selected||recording||drill&&finishedAt!==null)return;if(drill)backtracks++;promotion=null;hint=false;ply=drill?previousDecision(parsed,ply,selected.color):Math.max(0,ply-1);revision++;message=drill?'Try this position again.':'';checkpoint();}
 function next(){if(!parsed||drill)return;ply=Math.min(parsed.steps.length,ply+1);hint=false;revision++;}
 function exportGroupOpening(){if(!selected||recording)return;try{const pack=shareOpeningDrill(selected),url=URL.createObjectURL(new Blob([JSON.stringify(pack)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='oct-group-opening.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message='Exported '+pack.exercises.length+' distinct prepared positions. Keep this answer-containing file with the group host.';}catch(e){message=String(e);}}
 function download(){const text=visible.map(l=>l.pgn).join('\n\n');const url=URL.createObjectURL(new Blob([text],{type:'application/x-chess-pgn'}));const a=document.createElement('a');a.href=url;a.download='repertoire.pgn';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
</script>
<svelte:head><title>My Repertoire | Chess Opening Trainer</title></svelte:head>
<section class="wrap" class:adaptive-board-workspace={!!selected||!!branch}>
 <header><h1>My repertoire</h1><button aria-pressed={distance} onclick={()=>distance=!distance}>{distance?'Exit distance mode':'Distance repertoire mode'}</button></header><p class="intro">Save your preferred opening lines, notes and responses. Practise your chosen side while the app plays the recorded opponent replies.</p>
 {#if draftError}<p role="alert">{draftError}</p>{/if}
 {#if paused&&(!drill||paused.id!==attemptId)}<div class="recall"><p>Paused drill in this tab: {lines.find(l=>l.id===paused?.lineId)?.name||'Unavailable line'} · {paused.ply} plies reached.</p><div class="controls"><button onclick={resume} disabled={recording}>Resume paused drill</button><button onclick={discardDraft} disabled={recording}>Discard paused drill</button></div></div>{/if}
 <div class="layout" class:adaptive-columns={!!selected||!!branch}>
  <section class="panel adaptive-board-column">
   {#if branch}<button onclick={()=>branch=null}>Return to exact-line practice</button><BranchPractice {lines} side={branch.side} root={branch.root} prefix={branch.prefix}/>
   {:else}<h2>{selected?.name||'Study and practice'}</h2>
   {#if selected&&parsed}
   {@const lineForCard=parsed}
   {@const sideForCard=selected.color}
   <p>Play as {selected.color} · {parsed.steps.length} half-moves</p>
   <div class="board">{#key revision}<Board {fen} orientation={selected.color} turnColor={turn} {dests} movableColor={drill&&step&&!promotion&&!recording&&finishedAt===null?selected.color:undefined} {shapes} check={position.isCheck()} allowDrawing onUserMove={onMove}/>{/key}</div><Explore root={parsed.start} moves={parsed.steps.slice(0,ply).map(m=>m.uci)} {fen} side={selected.color}/>
   <PositionCardAction disabled={!!promotion} source={()=>({fen,orientation:sideForCard,root:lineForCard.start,moves:lineForCard.steps.slice(0,ply).map(m=>m.uci)})}/>{#if distance}<DistanceControls {fen} orientation={selected.color} contextKey={selected.id+':'+attemptId+':'+revision} enabled={!!drill&&!!step&&!promotion&&!recording&&finishedAt===null} {message} onMove={submit} actions={[{id:'hint',label:'Request prepared hint',enabled:!!drill&&!!step&&!hint&&!recording&&finishedAt===null,run:requestHint},{id:'previous',label:'Previous position',enabled:!!parsed&&ply>0&&!recording&&(!drill||finishedAt===null),run:back},{id:'next',label:'Next study position',enabled:!!parsed&&!drill&&ply<parsed.steps.length,run:next},{id:'start',label:'Start prepared drill',enabled:!!parsed&&!drill&&!recording,run:start}]}/>{/if}
   <div class="controls"><button onclick={back} disabled={!ply||recording||drill&&finishedAt!==null}>Back</button>{#if drill}<button onclick={requestHint} disabled={!step||recording}>Hint</button><button onclick={start} disabled={recording}>Restart drill</button><button onclick={stop} disabled={recording}>Study mode</button>{#if finishedAt!==null&&!recorded&&!recording}<button onclick={saveCompletion}>Retry saving completion</button>{/if}{:else}<button onclick={next} disabled={ply===parsed.steps.length}>Next</button><button onclick={start}>Practise this line</button>{/if}<span>{ply} / {parsed.steps.length}</span></div>
   <details><summary>Group opening recall</summary><p>Export this exact prepared line as ordered decisions for a shared TV room. The next exercise includes the recorded opponent reply; other repertoire moves may be equally valid. Private notes and recall history are excluded.</p><button disabled={recording} onclick={exportGroupOpening}>Export group opening drill</button><a href={base+'/rooms'} target="_blank" rel="noopener">Open shared rooms</a></details>
   {#if currentStats}<div class="recall"><strong>{currentStats.status}</strong><p>{currentStats.clean} clean / {currentStats.attempts} completed drills · {currentStats.streak} consecutive clean</p><p>{!currentStats.last?'Not yet practised':currentStats.due<=clock?'Due for practice':'Next suggested review: '+new Date(currentStats.due).toLocaleString()}</p></div>{/if}
   <p class="muted">Position reached: {notation(parsed,ply)||'Starting position'}</p>
   <button onclick={()=>{if(!selected||!parsed||recording)return;checkpoint();branch={side:selected.color,root:parsed.start,prefix:parsed.steps.slice(0,ply).map(m=>m.uci)};}} disabled={recording}>Practise all prepared branches from here</button>
   {#if step}<button onclick={()=>{if(!showAlternatives&&drill&&finishedAt===null){hintsUsed++;checkpoint();}showAlternatives=!showAlternatives;}} disabled={recording}>{showAlternatives?'Hide alternative lines':'Show alternative lines'}</button>{#if showAlternatives}<p class="muted">Other saved replies at this position. Viewing them during a drill counts as assistance. Opening another line enters study mode; the paused drill is retained until replaced or discarded.</p>{#each alternatives as alt (alt.id)}<div class="controls"><span>{alt.san} · {alt.name}</span><button onclick={()=>studyAlternative(alt.id,alt.ply)}>Study alternative {alt.name}</button></div>{:else}<p>No other prepared continuation at this position.</p>{/each}{/if}{/if}
   {#if promotion}<div class="controls">Promote to {#each ['q','r','b','n'] as piece}<button onclick={()=>{if(promotion)submit(promotion.from+promotion.to+piece);}}>{piece.toUpperCase()}</button>{/each}<button onclick={()=>{promotion=null;revision++;}}>Cancel</button></div>{/if}
   {#if drill}<p>{step?'Your prepared move':'Line complete'} · Incorrect attempts: {wrong} · Hints: {hintsUsed} · Backtracks: {backtracks}</p>{#if hint&&step}<p>Hint: {step.san}</p>{/if}<p class="muted">This drill tests the selected line, not every acceptable move in your repertoire.</p>{:else}<p>{parsed.steps.map((m,i)=>{const fields=m.before.split(' ');return (m.color==='white'?fields[5]+'. ':i===0?fields[5]+'… ':'')+m.san;}).join(' ')}</p>{#if selected.notes}<p class="notes">{selected.notes}</p>{/if}{/if}
   {:else}<p>Select a saved line to study it or start a drill.</p>{/if}
   <p aria-live="polite">{message}</p>
   {/if}
  </section>
  <div class="adaptive-context" class:workspace-scroll-panel={!!selected||!!branch}>
   <section class="panel"><h2>Saved lines</h2><div class="controls"><select bind:value={filter} aria-label="Repertoire side"><option value="all">Both sides</option><option value="white">White</option><option value="black">Black</option></select><input bind:value={query} placeholder="Search repertoire" aria-label="Search repertoire"/><label><input type="checkbox" bind:checked={dueOnly}/> Due for practice</label><button onclick={download} disabled={!visible.length}>Export filtered PGNs</button></div>
   <div class="list">{#each visible as line (line.id)}<div class="entry"><button class:active={selected?.id===line.id} class="pick" onclick={()=>choose(line)}><strong>{line.name}</strong><span>{line.color} · {line.pgn}</span><span>{stats.get(line.id)?.status||'Unpractised'} · {stats.get(line.id)?.clean??0}/{stats.get(line.id)?.attempts??0} clean completions</span></button><button onclick={()=>edit(line)}>Edit</button><button onclick={()=>remove(line)} aria-label={'Delete '+line.name}>Delete</button></div>{:else}<p>No lines yet. Save one from the Analysis board or paste a PGN below.</p>{/each}</div></section>
   <section class="panel"><h2>{editId?'Edit line':'Add a line'}</h2><label>Name<input bind:value={name} placeholder="e.g. Scotch — main line"/></label><label>My side<select bind:value={color}><option value="white">White</option><option value="black">Black</option></select></label><label>PGN<textarea bind:value={pgn} rows="4" placeholder="1. e4 e5 2. Nf3 Nc6 3. d4 *"></textarea></label><label>Notes<textarea bind:value={notes} rows="3" placeholder="Plans, reminders, alternatives…"></textarea></label><div class="controls"><button onclick={save}>Save line</button>{#if editId}<button onclick={clearEditor}>Cancel edit</button>{/if}<a href={base+'/analysis'}>Build on analysis board</a></div></section>
  </div>
 </div>
 {#if masteryError}<p role="alert">{masteryError}</p>{/if}<p class="muted">Recall is measured only for the exact saved move sequence. Clean means no wrong moves, hints or backtracks; consistent recall requires at least three consecutive clean completions across two UTC dates. Incomplete drills are not counted. One paused drill can be resumed after reload in the same tab; starting a new drill replaces that checkpoint. Recall history is saved locally and included in portable backups.</p><p class="muted">Saved locally in this browser. PGN export includes selected lines, but not private notes or drill progress.</p>
</section>
<style>
.wrap{max-width:1260px;margin:auto}.layout:not(.adaptive-columns){display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:16px}.panel{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:16px;margin:12px 0;min-width:0}.controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap}button,input,select,textarea{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%}button{cursor:pointer}button:disabled{opacity:.45;cursor:default}label{display:grid;gap:4px;margin:10px 0}textarea{resize:vertical}.board{width:100%;max-width:min(560px,calc(100dvh - 170px));margin:12px auto}.list{max-height:400px;overflow:auto;display:grid;gap:6px;margin:12px 0}.entry{display:flex;flex-wrap:wrap;gap:4px}.pick{display:grid;text-align:left;gap:4px;flex:1;min-width:160px}.pick span,.muted{font-size:13px;color:var(--text-dim)}.pick.active{border-color:var(--accent)}a{color:var(--accent)}.notes{white-space:pre-wrap}.recall{border:1px solid var(--border);border-radius:6px;padding:10px;margin:8px 0}.recall p{font-size:13px;margin:4px 0}@media(max-width:760px){.layout:not(.adaptive-columns){grid-template-columns:minmax(0,1fr)}.board{max-width:100%}}
.wrap.adaptive-board-workspace{max-width:none;--workspace-reserve:300px}
 header{display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:space-between}
 .adaptive-board-workspace .intro{display:none}
 .adaptive-board-workspace h1{font-size:20px;margin:0 0 6px}
 .layout:not(.adaptive-columns) .adaptive-context{order:-1}
 .adaptive-board-column h2{font-size:18px;overflow-wrap:anywhere;margin:0}
 .adaptive-board-column .board{max-width:var(--workspace-edge)}
 .adaptive-board-column button{min-height:44px}
 .adaptive-board-workspace>.layout .adaptive-context{min-width:0}
 @media(max-width:1199px){.wrap.adaptive-board-workspace{--workspace-reserve:360px}}
 @media(max-width:780px){.wrap.adaptive-board-workspace{--workspace-reserve:320px}}
</style>