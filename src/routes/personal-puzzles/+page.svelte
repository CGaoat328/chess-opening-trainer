<script lang="ts">
 import {onMount,onDestroy} from 'svelte';
 import {base} from '$app/paths';
 import {Chess} from 'chess.js';
 import type {Key} from 'chessground/types';
 import type {DrawShape} from 'chessground/draw';
 import Board from '$lib/board/Board.svelte';
 import {readGames} from '$lib/personal-history/storage';
 import {reports} from '$lib/bulk-analysis/storage';
 import {signature,validReport,type SavedReport} from '$lib/bulk-analysis/model';
 import {parseAccounts,readAccounts,saveAccounts} from '$lib/personal-history/accounts';
 import {owner} from '$lib/personal-explorer/index';
 import {generatePuzzles,themeCounts,THEMES,type Puzzle} from '$lib/personal-puzzles/model';
 import {review,dueOrder,type Progress,type Grade} from '$lib/personal-puzzles/schedule';
 import {readProgress,saveProgress} from '$lib/personal-puzzles/storage';
 import {focusQueue,focusCounts,type Focus} from '$lib/personal-puzzles/focus';
 import {numberedLine} from '$lib/trainer/explain';
 let accounts=$state(''),puzzles=$state.raw<Puzzle[]>([]),progress=$state.raw(new Map<string,Progress>()),theme=$state('all'),focus=$state<Focus>('all'),side=$state('both'),dueOnly=$state(true),loading=$state(false),saving=$state(false),message=$state(''),selected=$state<Puzzle|null>(null),wrong=$state(0),hints=$state(0),hint=$state(0),solved=$state(false),revealed=$state(false),graded=$state(false),revision=$state(0),promotion=$state<{from:Key;to:Key}|null>(null),clock=$state(0);
 let generation=0,alive=true;
 let filtered=$derived(puzzles.filter(p=>(theme==='all'||p.theme===theme)&&(side==='both'||p.color===side)));
 let due=$derived(dueOrder(filtered,progress,clock));
 let counts=$derived(focusCounts(filtered,progress,clock));
 let queue=$derived(focusQueue(filtered,progress,focus,dueOnly,clock));
 let motifs=$derived(themeCounts(puzzles));
 let position=$derived(new Chess(selected?.fen));
 let dests=$derived.by(()=>{const map=new Map<Key,Key[]>();for(const m of position.moves({verbose:true})){const from=m.from as Key,to=m.to as Key,a=map.get(from)||[];if(!a.includes(to))a.push(to);map.set(from,a);}return map;});
 let shapes=$derived<DrawShape[]>(selected&&hint?[{orig:selected.best.slice(0,2) as Key,...(hint>1||revealed||solved?{dest:selected.best.slice(2,4) as Key}:{}),brush:'green'}]:[]);
 let historical=$derived.by(()=>{const c=new Chess(selected?.fen);if(selected&&(revealed||solved)){try{c.move({from:selected.best.slice(0,2),to:selected.best.slice(2,4),promotion:selected.best[4]});}catch{}}return c.fen();});
 onMount(()=>{clock=Date.now();const requested=new URLSearchParams(location.search).get('theme');if(requested&&Object.prototype.hasOwnProperty.call(THEMES,requested))theme=requested;accounts=readAccounts();if(accounts.trim())void load();const timer=setInterval(()=>clock=Date.now(),30000);return ()=>clearInterval(timer);});
 onDestroy(()=>{alive=false;generation++;});
 async function load(){if(loading||saving)return;const token=++generation;loading=true;message='Loading analyzed games…';try{const ids=parseAccounts(accounts);if(!ids.length)throw Error('Enter at least one account.');const [games,stored,history]=await Promise.all([readGames(),reports(),readProgress()]);const map=new Map(games.map(g=>[g.id,g])),hashes=new Map<string,string>(),best=new Map<string,SavedReport>();
  for(const r of stored){if(token!==generation)return;const g=map.get(r.gameId);if(!g||g.variant==='checkers')continue;let sig=hashes.get(g.id);if(!sig){sig=await signature(g);hashes.set(g.id,sig);}if(!validReport(r,sig,r.quality))continue;const prior=best.get(g.id);if(!prior||r.quality>prior.quality)best.set(g.id,r);}
  if(token!==generation)return;
  const items=[...best.values()].flatMap(saved=>{const c=owner(map.get(saved.gameId)!,ids);return c==='white'||c==='black'?[{saved,color:c}]:[];});
  puzzles=generatePuzzles(items);progress=new Map(history.map(p=>[p.id,p]));clock=Date.now();selected=null;accounts=saveAccounts(accounts);message=puzzles.length+' unique exercises from '+items.length+' analyzed games. Select a position to begin.';
 }catch(e){if(token===generation)message=String(e);}finally{if(token===generation)loading=false;}}
 function choose(p:Puzzle){if(saving||loading)return;selected=p;wrong=0;hints=0;hint=0;solved=false;revealed=false;graded=false;promotion=null;revision++;message='Find the stored engine recommendation.';}
 function next(){clock=Date.now();const p=queue.find(p=>p.id!==selected?.id);if(p)choose(p);else{selected=null;message='No more exercises in this selection.';}}
 function submit(uci:string){if(!selected||solved||revealed||graded)return;promotion=null;if(uci===selected.best){solved=true;hint=2;message='Correct — you found the recorded best move.';}else{wrong++;message='Not the recorded engine move. Other moves may also be reasonable; retry or reveal the solution.';}revision++;}
 function onMove(from:Key,to:Key){if(!selected||solved||revealed)return;const moves=position.moves({verbose:true}).filter(m=>m.from===from&&m.to===to);if(moves.some(m=>m.promotion)){promotion={from,to};revision++;return;}submit(from+to);}
 function showHint(){if(solved||revealed||hint>=2)return;hint++;hints++;}
 function reveal(){revealed=true;hint=2;promotion=null;revision++;message='Solution revealed. This attempt will be scheduled for retry.';}
 async function grade(value:Grade){if(!selected||graded||saving||(!solved&&!revealed))return;saving=true;const id=selected.id;try{const p=review(id,progress.get(id),value,{solved,wrong,hints});await saveProgress(p);if(!alive)return;progress=new Map(progress).set(id,p);clock=Date.now();graded=true;message='Review saved. Next due: '+new Date(p.due).toLocaleString();}catch(e){if(alive)message=String(e);}finally{if(alive)saving=false;}}
</script>
<svelte:head><title>Personal puzzles | Chess Opening Trainer</title></svelte:head>
<section class="wrap"><h1>Personal puzzles</h1><p>Retry positions from your own analyzed games. Exercises target the saved Stockfish recommendation, not necessarily a unique forced tactical solution.</p>
 <section class="panel"><label>Accounts<textarea rows="2" bind:value={accounts} disabled={loading||saving} placeholder="chess.com:username"></textarea></label><div class="controls"><button onclick={load} disabled={loading||saving}>Generate from saved analysis</button><a href={base+'/bulk-analysis'}>Analyze more games</a><a href={base+'/accounts'}>Manage accounts</a></div>
 <p>{puzzles.length} exercises · {due.length} due in current filters · {puzzles.filter(p=>progress.has(p.id)).length} reviewed</p>
 <div class="controls"><label>Theme <select bind:value={theme}><option value="all">All themes</option>{#each motifs as t}<option value={t.theme}>{THEMES[t.theme]||t.theme} ({t.positions})</option>{/each}</select></label><label>Side <select bind:value={side}><option value="both">Both</option><option value="white">White</option><option value="black">Black</option></select></label><label>Practice focus <select aria-label="Practice focus" bind:value={focus}><option value="all">All positions ({counts.all})</option><option value="due">Previously reviewed, due ({counts.due})</option><option value="new">New mistakes ({counts.new})</option><option value="struggling">Struggling positions ({counts.struggling})</option><option value="recurring">Recurring mistakes ({counts.recurring})</option></select></label><label><input type="checkbox" bind:checked={dueOnly}/> Due only</label><button onclick={next} disabled={!queue.length||saving}>Next exercise</button></div></section>
 <div class="layout"><section class="panel"><h2>{selected?selected.color+' to move':'Choose an exercise'}</h2>
 {#if selected}<div class="board">{#key revision}<Board fen={historical} orientation={selected.color} turnColor={(solved||revealed)?(selected.color==='white'?'black':'white'):selected.color} {dests} movableColor={solved||revealed||promotion?undefined:selected.color} {shapes} check={new Chess(historical).isCheck()} onUserMove={onMove}/>{/key}</div>
 <div class="controls"><button onclick={showHint} disabled={hint>=2||solved||revealed}>Hint {hint}/2</button><button onclick={reveal} disabled={solved||revealed}>Reveal</button><span>Incorrect attempts: {wrong}</span></div>
 {#if promotion}<div class="controls">Promote to {#each ['q','r','b','n'] as p}<button onclick={()=>{if(promotion)submit(promotion.from+promotion.to+p);}}>{p.toUpperCase()}</button>{/each}<button onclick={()=>{promotion=null;revision++;}}>Cancel</button></div>{/if}
 {#if solved||revealed}<h3>{selected.bestSan}</h3><p>Your original move: {selected.played} · {THEMES[selected.theme]||selected.theme}</p>{#if selected.reason}<p>{selected.reason}</p>{/if}<p>Engine line: {numberedLine(selected.fen,selected.pv)||selected.bestSan}</p><a href={base+'/analysis?game='+encodeURIComponent(selected.gameId)+'&ply='+selected.ply}>Study original game at this position</a>
 {#if !graded}<p>How difficult was this review?</p><div class="controls">{#each ['again','hard','good','easy'] as g}<button disabled={saving||(!solved&&g!=='again')||((wrong>0||hints>0)&&(g==='good'||g==='easy'))} onclick={()=>grade(g as Grade)}>{g}</button>{/each}</div>{:else}<button onclick={next}>Next exercise</button>{/if}{/if}
 {:else}<p>Generate exercises from completed engine reports, then select one from the queue.</p>{/if}
 <p aria-live="polite">{message}</p></section>
 <section class="panel"><h2>Review queue</h2><p class="muted">Previously reviewed due positions first, then recurring and severe new mistakes. Struggling means prior failures, no current streak, or frequent errors/hints. Turn off Due only to revisit scheduled positions.</p><div class="queue">{#each queue.slice(0,100) as p (p.id)}<button class="item" disabled={saving} onclick={()=>choose(p)}><strong>{p.color} · {p.occurrences} occurrence(s)</strong><span>{progress.has(p.id)?'Reviewed '+progress.get(p.id)!.reviews+' time(s)':'New exercise'} · {p.quality} ms search budget</span></button>{:else}<p>No exercises match these filters.</p>{/each}</div>
 <h2>Tactical themes</h2><table><thead><tr><th>Pattern</th><th>Positions</th><th>Occurrences</th></tr></thead><tbody>{#each motifs as t}<tr><td>{THEMES[t.theme]||t.theme}</td><td>{t.positions}</td><td>{t.occurrences}</td></tr>{/each}</tbody></table><p class="muted">Patterns are inferred from stored engine lines; unclassified positions remain useful exercises. A missed move is not necessarily a forced puzzle.</p></section></div>
</section>
<style>.wrap{max-width:1200px;margin:auto}.panel{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:16px;margin:12px 0;min-width:0}.layout{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:16px}.board{max-width:560px;margin:12px auto}.controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap}label{display:grid;gap:4px;margin:8px 0}button,textarea,select{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%}button{cursor:pointer}button:disabled{opacity:.45}textarea{max-width:480px;resize:vertical}.queue{display:grid;gap:5px;max-height:420px;overflow:auto}.item{display:grid;text-align:left;gap:4px}.item span,.muted{color:var(--text-dim);font-size:13px}table{width:100%;border-collapse:collapse;text-align:left}td,th{padding:8px;border-bottom:1px solid var(--border)}a{color:var(--accent)}@media(max-width:800px){.layout{grid-template-columns:1fr}}</style>