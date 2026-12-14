<script lang="ts">
 import Explore from '$lib/board/Explore.svelte';
 import DistanceControls from '$lib/board/DistanceControls.svelte';
 let distance=$state(false),autoNext=$state(false);
 import {onMount,onDestroy} from 'svelte';
 import {base} from '$lib/base';
 import {sharePersonalExercise,sharePersonalQueue,sharePersonalContinuation} from '$lib/rooms/shared-exercise';
 import {Chess} from 'chess.js';
 import type {Key} from 'chessground/types';
 import type {DrawShape} from 'chessground/draw';
 import {legalDestinations} from '$lib/board/interaction';
 import Board from '$lib/board/Board.svelte';
 import QuickBoardSettings from '$lib/board/QuickBoardSettings.svelte';
 import PositionCard from '$lib/board/PositionCard.svelte';
 import type {CardSource} from '$lib/board/position-card';
 import '$lib/board/workspace-fit.css';
 let cardSource=$state<CardSource|null>(null);
 import {scopedGames,readOpponents} from '$lib/personal-history/population';
 import {readGames} from '$lib/personal-history/storage';
 import {reports} from '$lib/bulk-analysis/storage';
 import {verifiedReports,bestReports} from '$lib/bulk-analysis/verified';
 import {parseAccounts,readAccounts,saveAccounts} from '$lib/personal-history/accounts';
 import {owner,selectPersonalGames} from '$lib/personal-explorer/index';
 import {generatePuzzles,themeCounts,THEMES,type Puzzle} from '$lib/personal-puzzles/model';
 import {dueOrder,type Progress,type Grade} from '$lib/personal-puzzles/schedule';
 import {readProgress,readReviewEvents,recordReview} from '$lib/personal-puzzles/storage';
 import {focusQueue,focusCounts,type Focus} from '$lib/personal-puzzles/focus';
 import {solution,advance,type PracticeMode,type Step} from '$lib/personal-puzzles/sequence';
 import {engine} from '$lib/engine/engine';
 import {judgeAlternative} from '$lib/personal-puzzles/alternatives';
 import PuzzleLesson from '$lib/personal-puzzles/PuzzleLesson.svelte';
 import {puzzleDraftKey,decodePuzzleDraft,restorePuzzle,puzzleFingerprint,sameReview,type PuzzleDraft} from '$lib/personal-puzzles/draft';
 import type {ReviewEvent} from '$lib/personal-puzzles/events';
 let paused=$state.raw<PuzzleDraft|null>(null),draftError=$state(''),attemptId=$state(''),pendingReview=$state.raw<ReviewEvent|null>(null);
 let accounts=$state(''),puzzles=$state.raw<Puzzle[]>([]),progress=$state.raw(new Map<string,Progress>()),theme=$state('all'),focus=$state<Focus>('all'),side=$state('both'),dueOnly=$state(true),loading=$state(false),saving=$state(false),message=$state(''),selected=$state<Puzzle|null>(null),wrong=$state(0),hints=$state(0),hint=$state(0),solved=$state(false),revealed=$state(false),graded=$state(false),revision=$state(0),promotion=$state<{from:Key;to:Key}|null>(null),clock=$state(0);
 let histories=$state.raw(new Map<string,{root:string;moves:string[]}>());
 let origin=$derived(selected?histories.get(selected.gameId):undefined);
 let mode=$state<PracticeMode>('single'),steps=$state.raw<Step[]>([]),cursor=$state(0);
 let checkAlternatives=$state(false),checking=$state(false),acceptedAlternatives=$state(0),controller:AbortController|undefined;
 let generation=0,alive=true,requestedPuzzle:string|null=null;
 function cancelCheck(){controller?.abort();controller=undefined;checking=false;}
 let filtered=$derived(puzzles.filter(p=>(theme==='all'||p.theme===theme)&&(side==='both'||p.color===side)));
 let due=$derived(dueOrder(filtered,progress,clock));
 let counts=$derived(focusCounts(filtered,progress,clock));
 let queue=$derived(focusQueue(filtered,progress,focus,dueOnly,clock));
 let motifs=$derived(themeCounts(puzzles));
 let historical=$derived(cursor>0?steps[cursor-1]?.fen||selected?.fen:selected?.fen);
 let position=$derived(new Chess(historical));
 let target=$derived(steps[cursor]);
 let decisions=$derived(Math.ceil(steps.length/2));
 let turn=$derived(position.turn()==='w'?'white' as const:'black' as const);
 let dests=$derived(legalDestinations(position));
 let shapes=$derived<DrawShape[]>(target&&hint&&!solved&&!revealed?[{orig:target.uci.slice(0,2) as Key,...(hint>1?{dest:target.uci.slice(2,4) as Key}:{}),brush:'green'}]:[]);
 onMount(()=>{clock=Date.now();const params=new URLSearchParams(location.search);requestedPuzzle=params.get('puzzle');const requested=params.get('theme');if(requested&&Object.prototype.hasOwnProperty.call(THEMES,requested))theme=requested;accounts=readAccounts();try{paused=decodePuzzleDraft(sessionStorage.getItem(puzzleDraftKey));}catch(e){draftError=String(e);}if(accounts.trim())void load();const timer=setInterval(()=>clock=Date.now(),30000);return ()=>clearInterval(timer);});
 onDestroy(()=>{alive=false;generation++;cancelCheck();});
 async function load(){if(loading||saving)return;cancelCheck();const token=++generation;let openPuzzle:Puzzle|undefined;loading=true;message='Loading analyzed games…';try{const ids=parseAccounts(accounts);if(!ids.length)throw Error('Enter at least one account.');const [games,stored,history]=await Promise.all([readGames(),reports(),readProgress()]);const eligible=scopedGames(selectPersonalGames(games,ids).eligible,ids,readOpponents());const map=new Map(eligible.map(g=>[g.id,g]));const best=bestReports(await verifiedReports(eligible,stored,()=>token!==generation));
  if(token!==generation)return;
  const items=[...best.values()].flatMap(saved=>{const c=owner(map.get(saved.gameId)!,ids);return c==='white'||c==='black'?[{saved,color:c}]:[];});
  histories=new Map(items.map(({saved})=>[saved.gameId,{root:saved.moves[0]?.fenBefore,moves:saved.moves.map(m=>m.uci)}]));
  puzzles=generatePuzzles(items);progress=new Map(history.map(p=>[p.id,p]));clock=Date.now();selected=null;steps=[];cursor=0;accounts=saveAccounts(accounts);message=puzzles.length+' unique exercises from '+items.length+' analyzed games. Select a position to begin.';
  if(requestedPuzzle!==null){openPuzzle=puzzles.find(p=>p.id===requestedPuzzle);requestedPuzzle=null;if(openPuzzle){theme='all';side='both';focus='all';dueOnly=false;}else message='The requested exercise is no longer available in the selected accounts or verified reports.';}
 }catch(e){if(token===generation)message=String(e);}finally{if(token===generation)loading=false;}
 if(token===generation&&openPuzzle){if(paused)message='This tab has a paused attempt. Resume it or select a fresh exercise.';else choose(openPuzzle);}
 }
 function choose(p:Puzzle){if(saving||loading)return;
  if(paused&&!confirm('Replace this tab’s paused puzzle with a new attempt? Cancel to keep the existing progress.'))return;
  cancelCheck();try{steps=solution(p,mode);}catch(e){message=String(e);return;}selected=p;attemptId=crypto.randomUUID();pendingReview=null;cursor=0;acceptedAlternatives=0;wrong=0;hints=0;hint=0;solved=false;revealed=false;graded=false;promotion=null;revision++;message=steps.length>1?'Find each of your moves in the stored engine line.':'Find the stored engine recommendation.';checkpoint();}
 function checkpoint(){if(!selected||graded||!attemptId)return;try{const d:PuzzleDraft={version:1,id:attemptId,puzzleId:selected.id,fingerprint:puzzleFingerprint(selected,mode),mode,checkAlternatives,moves:steps.map(s=>s.uci),cursor,wrong,hints,hint,alternatives:acceptedAlternatives,solved,revealed,pending:pendingReview};sessionStorage.setItem(puzzleDraftKey,JSON.stringify(d));paused=d;draftError='';}catch(e){draftError='Could not checkpoint exercise: '+String(e);}}
 function clearDraft(){try{sessionStorage.removeItem(puzzleDraftKey);paused=null;draftError='';}catch(e){draftError=String(e);}}
 async function resumePuzzle(){if(!paused||loading||saving)return;cancelCheck();const d=paused,p=puzzles.find(p=>p.id===d.puzzleId);if(!p){draftError='Paused exercise is no longer available in the selected verified reports.';return;}try{const restored=restorePuzzle(d,p);steps=restored;selected=p;mode=d.mode;checkAlternatives=d.checkAlternatives;attemptId=d.id;pendingReview=d.pending;cursor=d.cursor;wrong=d.wrong;hints=d.hints;hint=d.hint;acceptedAlternatives=d.alternatives;solved=d.solved;revealed=d.revealed;graded=false;promotion=null;revision++;message='Resumed paused exercise.';draftError='';if(pendingReview)await grade(pendingReview.grade);}catch(e){draftError=String(e);}}
 function next(){cancelCheck();clock=Date.now();const p=queue.find(p=>p.id!==selected?.id);if(p)choose(p);else{selected=null;steps=[];cursor=0;message='No more exercises in this selection.';}}
 function applyCorrect(uci:string,prefix=''){const a=advance(steps,cursor,uci);if(a.correct){const reply=steps[cursor+1]?.san;cursor=a.cursor;solved=a.solved;hint=0;message=prefix+(solved?'Correct — you completed the solution.':'Correct. Opponent replied '+reply+'. Find your next move.');}else{wrong++;message='Not the recorded engine move. Other moves may also be reasonable; retry or reveal the solution.';}revision++;checkpoint();}
 async function submit(uci:string){if(!selected||solved||revealed||graded||checking)return;promotion=null;
  if(uci===target?.uci||!checkAlternatives){applyCorrect(uci);return;}
  const fen=position.fen(),color=selected.color,start=cursor,remaining=decisions-Math.ceil(cursor/2);
  // A legal immediate mate already supplies decisive evidence.
  const immediate=judgeAlternative(fen,color,uci,remaining,{bestUci:null,pv:[],lines:[]});
  if(immediate.kind==='accepted'){
   steps=[...steps.slice(0,start),...immediate.steps];
   acceptedAlternatives++;
   applyCorrect(uci,immediate.message+' ');
   return;
  }
  const c=new AbortController();controller=c;checking=true;revision++;message='Checking this alternative with local Stockfish…';
  try{const result=await engine.evaluate(fen,{movetimeMs:1200,multiPv:5,signal:c.signal});if(!alive||controller!==c||c.signal.aborted)return;const verdict=judgeAlternative(fen,color,uci,remaining,result);
   if(verdict.kind==='accepted'){steps=[...steps.slice(0,start),...verdict.steps];acceptedAlternatives++;applyCorrect(uci,verdict.message+' ');}else{if(verdict.kind==='inferior')wrong++;message=verdict.message;revision++;checkpoint();}
  }catch(e){if(alive&&controller===c&&!c.signal.aborted)message='Alternative check unavailable; no mistake counted. '+String(e);}
  finally{if(controller===c){controller=undefined;checking=false;revision++;}}
 }
 function onMove(from:Key,to:Key){if(!selected||solved||revealed||checking)return;const moves=position.moves({verbose:true}).filter(m=>m.from===from&&m.to===to);if(moves.some(m=>m.promotion)){promotion={from,to};revision++;return;}submit(from+to);}
 function exportSharedQueue(){if(!queue.length||saving||checking)return;try{const pack=sharePersonalQueue(queue),url=URL.createObjectURL(new Blob([JSON.stringify(pack)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='oct-shared-exercise-queue.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message='Exported '+pack.exercises.length+' distinct host-only exercises from the current review queue. Personal scores and scheduling are unchanged.';}catch(e){message=String(e);}}
 function exportSharedContinuation(){if(!selected||saving||checking)return;try{const pack=sharePersonalContinuation(selected),url=URL.createObjectURL(new Blob([JSON.stringify(pack)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='oct-group-continuation.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message='Exported '+pack.exercises.length+' successive group decisions. The next round follows the recorded move and opponent reply.';}catch(e){message=String(e);}}
 function exportSharedExercise(){if(!selected||saving||checking)return;try{const exercise=sharePersonalExercise(selected),url=URL.createObjectURL(new Blob([JSON.stringify(exercise)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='oct-shared-exercise.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message='Host-only exercise exported. It contains the starting position and answer, not your game identity or review history.';}catch(e){message=String(e);}}
 function showHint(){if(solved||revealed||checking||hint>=2)return;hint++;hints++;checkpoint();}
 function reveal(){cancelCheck();revealed=true;cursor=steps.length;hint=0;promotion=null;revision++;message='Solution revealed. This attempt will be scheduled for retry.';checkpoint();}
 async function grade(value:Grade){if(!selected||graded||saving||(!solved&&!revealed))return;saving=true;const id=selected.id;try{const event=pendingReview??{id:attemptId,puzzleId:id,at:Date.now(),grade:value,solved,wrong,hints,mode,decisions,alternatives:acceptedAlternatives};pendingReview=event;checkpoint();const old=(await readReviewEvents()).find(e=>e.id===event.id);let p:Progress|undefined;if(old){if(!sameReview(old,event))throw Error('Conflicting saved review. Existing history preserved.');p=(await readProgress()).find(x=>x.id===id);if(!p)throw Error('Review exists but progress is unavailable. Restore or inspect training history.');}else p=await recordReview(event);if(!alive)return;progress=new Map(progress).set(id,p);clock=Date.now();graded=true;pendingReview=null;clearDraft();message='Review saved. Next due: '+new Date(p.due).toLocaleString();if(distance&&autoNext){saving=false;next();}}catch(e){if(alive)message=String(e);}finally{if(alive)saving=false;}}
</script>
<svelte:head><title>Personal puzzles | Chess Opening Trainer</title></svelte:head>
<section class="wrap adaptive-board-workspace" class:distance class:active-exercise={!!selected}><div class="controls"><h1>Personal puzzles</h1><button onclick={()=>distance=!distance} aria-pressed={distance}>{distance?'Exit distance mode':'Distance practice mode'}</button>{#if distance}<label><input type="checkbox" bind:checked={autoNext}/> Next puzzle after saving review</label>{/if}</div><p class="puzzle-intro">Retry positions from your own analyzed games. Exercises follow the saved Stockfish recommendation, not necessarily a unique forced tactical solution. Choose a single move or a stored continuation.</p>
 {#if draftError}<p role="alert">{draftError}</p>{/if}
 {#if paused&&(!selected||paused.id!==attemptId)}<section class="panel"><p>Paused puzzle · {Math.ceil(paused.cursor/2)} decisions reached. Starting another exercise replaces this tab checkpoint.</p><div class="controls"><button onclick={resumePuzzle} disabled={loading||saving}>Resume paused puzzle</button><button onclick={clearDraft} disabled={saving}>Discard paused puzzle</button></div></section>{/if}
 {#snippet filtersPanel()}<section class="panel filters"><label>Accounts<textarea rows="2" bind:value={accounts} disabled={loading||saving} placeholder="chess.com:username"></textarea></label><div class="controls"><button onclick={load} disabled={loading||saving}>Generate from saved analysis</button><a href={base+'/bulk-analysis'}>Analyze more games</a><a href={base+'/accounts'}>Manage accounts</a></div>
 <p>{puzzles.length} exercises · {due.length} due in current filters · {puzzles.filter(p=>progress.has(p.id)).length} reviewed</p>
 <div class="controls"><label>Exercise length <select bind:value={mode} disabled={!!selected||saving||loading}><option value="single">Single move</option><option value="continuation">Follow continuation (up to 3 decisions)</option></select></label>{#if selected}<button onclick={()=>{cancelCheck();selected=null;steps=[];cursor=0;promotion=null;message='Choose a practice mode and exercise.';}} disabled={saving}>Change practice mode</button>{/if}<label><input type="checkbox" bind:checked={checkAlternatives} disabled={!!selected||checking||saving||loading}/> Check alternative moves with Stockfish</label><label>Theme <select bind:value={theme}><option value="all">All themes</option>{#each motifs as t}<option value={t.theme}>{THEMES[t.theme]||t.theme} ({t.positions})</option>{/each}</select></label><label>Side <select bind:value={side}><option value="both">Both</option><option value="white">White</option><option value="black">Black</option></select></label><label>Practice focus <select aria-label="Practice focus" bind:value={focus}><option value="all">All positions ({counts.all})</option><option value="due">Previously reviewed, due ({counts.due})</option><option value="new">New mistakes ({counts.new})</option><option value="struggling">Struggling positions ({counts.struggling})</option><option value="recurring">Recurring mistakes ({counts.recurring})</option></select></label><label><input type="checkbox" bind:checked={dueOnly}/> Due only</label><button onclick={next} disabled={!queue.length||saving}>Next exercise</button></div></section>{/snippet}
 <div class="layout adaptive-columns"><section class="puzzle-main adaptive-board-column"><div class="adaptive-board-group"><h2>{selected?selected.color+' to move':'Choose an exercise'}</h2>
 {#if selected}<div class="board">{#key revision}<Board allowDrawing fen={position.fen()} orientation={selected.color} turnColor={turn} {dests} movableColor={solved||revealed||promotion||checking?undefined:selected.color} {shapes} check={position.isCheck()} onUserMove={onMove}/>{/key}</div>
 <p>{#if revealed}Solution revealed — not a completed solve.{:else}Decisions completed: {Math.ceil(cursor/2)} / {decisions}{/if}</p>{#if cursor>0}<p class="muted">Played line: {steps.slice(0,cursor).map(s=>s.san).join(" ")}</p>{/if}
 <div class="controls"><button onclick={showHint} disabled={hint>=2||solved||revealed||checking}>Hint {hint}/2</button><button onclick={reveal} disabled={solved||revealed}>Reveal</button><span>Incorrect attempts: {wrong}</span>{#if acceptedAlternatives}<span>Accepted alternatives: {acceptedAlternatives}</span>{/if}{#if checking}<button onclick={()=>{cancelCheck();revision++;message='Alternative check cancelled. No mistake counted.';}}>Cancel check</button>{/if}</div>
 {#if promotion}<div class="controls">Promote to {#each ['q','r','b','n'] as p}<button onclick={()=>{if(promotion)submit(promotion.from+promotion.to+p);}}>{p.toUpperCase()}</button>{/each}<button onclick={()=>{promotion=null;revision++;}}>Cancel</button></div>{/if}
 <p class="puzzle-feedback" aria-live="polite">{message}</p>{#if solved||revealed}<p>Theme: {THEMES[selected.theme]||selected.theme}</p>{#key selected.id}<PuzzleLesson puzzle={selected}/>{/key}<a href={base+'/analysis?game='+encodeURIComponent(selected.gameId)+'&ply='+selected.ply}>Study original game at this position</a>
 {#if !graded}{#if pendingReview}<p>Review save pending. Retry the same recorded grade ({pendingReview.grade}).</p><button onclick={()=>{if(pendingReview)void grade(pendingReview.grade);}} disabled={saving}>Retry review save</button>{:else}<p>How difficult was this review?</p><div class="controls">{#each ['again','hard','good','easy'] as g}<button disabled={saving||(!solved&&g!=='again')||((wrong>0||hints>0)&&(g==='good'||g==='easy'))} onclick={()=>grade(g as Grade)}>{g}</button>{/each}</div>{/if}{:else}<button onclick={next}>Next exercise</button>{/if}{/if}
 {:else}<p class="puzzle-feedback" aria-live="polite">{message}</p><p>Generate exercises from completed engine reports, then select one from the queue.</p>{/if}
 {#if distance}<DistanceControls fen={position.fen()} orientation={selected?.color??'white'} contextKey={attemptId+':'+cursor+':'+solved+':'+revealed+':'+graded} enabled={!!selected&&!solved&&!revealed&&!graded&&!checking&&!saving&&!loading&&!promotion} {message} onMove={submit} actions={[
 {id:'hint',label:'Request hint',enabled:!!selected&&!solved&&!revealed&&!checking&&!saving&&hint<2,run:showHint},
 {id:'next',label:'Next puzzle',enabled:!loading&&!saving&&!checking&&(!selected||graded)&&queue.length>0,run:next},
 {id:'resume',label:'Resume puzzle',enabled:!!paused&&!selected&&!loading&&!saving,run:resumePuzzle},
 ...(['again','hard','good','easy'] as const).map(g=>({id:('grade-'+g) as 'grade-again'|'grade-hard'|'grade-good'|'grade-easy',label:'Grade '+g,enabled:!!selected&&!graded&&!saving&&!pendingReview&&(solved||revealed)&& (solved||g==='again')&&(!(wrong>0||hints>0)||g==='again'||g==='hard'),run:()=>grade(g)}))
 ]}/>{/if}
 {#if selected}<details class="puzzle-secondary"><summary>Explore and share</summary><Explore root={origin?.root??selected.fen} moves={[...(origin?.moves.slice(0,selected.ply)??[]),...steps.slice(0,cursor).map(m=>m.uci)]} fen={position.fen()} side={selected.color}/><button onclick={()=>{if(selected)cardSource={fen:selected.fen,orientation:selected.color,...(origin?.root?{root:origin.root,moves:origin.moves.slice(0,selected.ply)}:{})};}} disabled={checking||saving}>Create starting-position card</button><details><summary>Share this position as a group exercise</summary><p>Export a single-move exercise for the host of a shared TV room. The file includes the answer; do not give it to participants. Your personal review history is unchanged.</p><button disabled={saving||checking} onclick={exportSharedExercise}>Export host-only exercise</button><button disabled={saving||checking} onclick={exportSharedContinuation}>Export group continuation</button><a href={base+'/rooms'} target="_blank" rel="noopener">Open shared rooms</a></details></details>{/if}</div></section>
 <section class="panel queue-panel adaptive-context"><details class="puzzle-secondary" open={!selected}><summary>Practice setup and filters</summary>{@render filtersPanel()}</details><QuickBoardSettings/><h2>Review queue</h2><details><summary>Group training export</summary><p>Export up to 30 distinct positions from the current filtered queue in its existing order. Keep this answer-containing file private to the host.</p><button disabled={!queue.length||loading||saving||checking} onclick={exportSharedQueue}>Export group exercise queue</button></details><p class="muted">Both practice modes share the same position schedule; review history records the selected mode for new attempts. Previously reviewed due positions first, then recurring and severe new mistakes. Struggling means prior failures, no current streak, or frequent errors/hints. Turn off Due only to revisit scheduled positions.</p><div class="queue">{#each queue.slice(0,100) as p (p.id)}<button class="item" disabled={saving} onclick={()=>choose(p)}><strong>{p.color} · {p.occurrences} occurrence(s)</strong><span>{progress.has(p.id)?'Reviewed '+progress.get(p.id)!.reviews+' time(s)':'New exercise'} · {p.quality} ms search budget</span></button>{:else}<p>No exercises match these filters.</p>{/each}</div>
 <h2>Tactical themes</h2><table><thead><tr><th>Pattern</th><th>Positions</th><th>Occurrences</th></tr></thead><tbody>{#each motifs as t}<tr><td>{THEMES[t.theme]||t.theme}</td><td>{t.positions}</td><td>{t.occurrences}</td></tr>{/each}</tbody></table><p class="muted">Patterns are inferred from stored engine lines; unclassified positions remain useful exercises. A missed move is not necessarily a forced puzzle.</p></section></div>
</section>
{#if cardSource}<PositionCard source={cardSource} onclose={()=>cardSource=null}/>{/if}
<style>.wrap{max-width:1200px;margin:auto}.panel{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:16px;margin:12px 0;min-width:0}.layout{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:16px}.board{max-width:560px;margin:12px auto}.controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap}label{display:grid;gap:4px;margin:8px 0}button,textarea,select{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%}button{cursor:pointer}button:disabled{opacity:.45}textarea{max-width:480px;resize:vertical}.queue{display:grid;gap:5px;max-height:420px;overflow:auto}.item{display:grid;text-align:left;gap:4px}.item span,.muted{color:var(--text-dim);font-size:13px}table{width:100%;border-collapse:collapse;text-align:left}td,th{padding:8px;border-bottom:1px solid var(--border)}a{color:var(--accent)}@media(max-width:800px){.layout{grid-template-columns:1fr}}.distance .layout{grid-template-columns:minmax(0,1fr)}.distance .board{max-width:min(85dvh,840px);width:100%}.distance .queue-panel{display:none}.distance .filters{font-size:14px}.distance .panel{font-size:clamp(16px,1.7vw,24px)}.distance .controls button{min-height:48px}.distance .controls label{font-size:16px}.distance h1{margin:4px 0}@media(min-width:1000px){.distance .layout>.panel:first-child{max-width:1000px;width:100%;margin-inline:auto}}
/* Board-first puzzle workspace. Do not alter attempt scoring or queue order. */
.wrap.adaptive-board-workspace{max-width:none;--workspace-reserve:270px}
.wrap .layout.adaptive-columns{grid-template-columns:minmax(0,1fr) minmax(230px,min(var(--workspace-panel),35%));align-items:start}
.wrap .board{max-width:none;margin:8px auto}
.puzzle-main{min-width:0}
.puzzle-main h2{font-size:18px;margin:8px 0;text-transform:none}
.wrap>p{font-size:13px;color:var(--text-dim)}
.wrap h1{font-size:20px;margin:0}
.wrap .queue-panel{margin:0;padding:12px}
.queue-panel .filters{padding:0;border:0;margin:8px 0}
.queue-panel textarea{width:100%;box-sizing:border-box}
.puzzle-secondary{font-size:13px;margin:8px 0}
.puzzle-secondary summary{cursor:pointer;font-weight:600;padding:8px 0}
.puzzle-feedback{min-height:2.8em;font-weight:600;line-height:1.4;margin:8px 0}
.active-exercise>.puzzle-intro{display:none}
.wrap .puzzle-main .controls button{min-height:40px}
.wrap.distance .layout.adaptive-columns{grid-template-columns:minmax(0,1fr)}
.wrap.distance .queue-panel{display:block;max-width:1000px;width:100%;margin-inline:auto;box-sizing:border-box}
.wrap.distance .adaptive-board-group{width:min(100%,var(--workspace-group))}
@media(max-width:780px){.wrap .layout.adaptive-columns{grid-template-columns:minmax(0,1fr)}.wrap.adaptive-board-workspace{--workspace-reserve:285px}.wrap .puzzle-main .controls button{min-height:44px}}
</style>