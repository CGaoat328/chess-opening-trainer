<script lang="ts">
 import {onMount} from 'svelte';
 import {base} from '$lib/base';
 import {coachingFocus} from './coaching-focus';
 import type {PhaseRow} from './performance';
 import {coordinated} from '$lib/backup/journal';
 import {DURATIONS,FOCUSES,dailySession,type Duration,type SessionFocus,type SessionTask} from './daily-session';
 import {sessionKey,decodeActive,startSession,sessionStates,markTask,taskPath,changeActive,type ActiveSession,type Evidence,type TaskState} from './active-session';
 let {candidates,evidence,refresh,refreshing,phases=[]}: {candidates:SessionTask[];evidence:Evidence;refresh:()=>Promise<void>;refreshing:boolean;phases?:PhaseRow[]}=$props();
 let duration=$state<Duration>(15),focus=$state<SessionFocus>('balanced'),saved=$state.raw<ActiveSession|null>(null),raw:string|null=null,ready=$state(false),busy=$state(false),error=$state('');
 let plan=$derived(dailySession(candidates,duration,focus));
 let coach=$derived(coachingFocus(phases,candidates));
 let states=$derived(saved?sessionStates(saved,evidence):[]);
 const labels:Record<TaskState,string>={pending:'Not attempted',unavailable:'No longer available',clean:'Clean completion',assisted:'Completed with assistance',unsolved:'Reviewed, not solved',manual:'Self-reported completion',skipped:'Skipped'};
 let completed=$derived(states.filter(r=>!['pending','unavailable','skipped'].includes(r.state)).length);
 let skipped=$derived(states.filter(r=>r.state==='skipped').length);
 let closed=$derived(states.length>0&&completed+skipped===states.length);
 function reloadSaved(){try{const next=localStorage.getItem(sessionKey);saved=decodeActive(next);raw=next;ready=true;error='';}catch(e){ready=false;error=String(e);}}
 onMount(()=>{reloadSaved();const changed=(e:StorageEvent)=>{if(e.key===sessionKey||e.key===null)reloadSaved();};window.addEventListener('storage',changed);return ()=>window.removeEventListener('storage',changed);});
 async function persist(next:ActiveSession|null){if(busy||!ready)return;busy=true;error='';try{const expected=raw;const newRaw=await coordinated(async()=>changeActive(localStorage,expected,next))();raw=newRaw;saved=next;}catch(e){error=String(e);}finally{busy=false;}}
 async function start(){if(!plan.tasks.length||saved)return;try{await persist(startSession(crypto.randomUUID(),Date.now(),duration,focus,plan.tasks));}catch(e){error=String(e);}}
 async function mark(id:string,action:'skip'|'manual'){if(!saved||!states.some(r=>r.task.id===id&&(r.state==='pending'||r.state==='unavailable')))return;try{await persist(markTask(saved,id,action));}catch(e){error=String(e);}}
 async function clear(){if(saved&&confirm(closed?'Clear this completed plan and choose a new one?':'Discard this plan? Saved puzzle and drill history will be kept.'))await persist(null);}
</script>
<section class="panel">
 <h2>Daily practice session</h2>
 {#if error}<p role="alert">{error} <button onclick={reloadSaved} disabled={busy}>Reload saved plan</button></p>{/if}
 {#if saved}
  <p>Saved {new Date(saved.startedAt).toLocaleString()} · {saved.duration} minute target · {saved.focus}</p>
  <p><strong>{completed} completed · {skipped} skipped · {states.length-completed-skipped} remaining</strong></p>
  <progress max={states.length} value={completed}>{completed} completed</progress>
  <p class="muted">Completion reflects the first matching saved attempt after starting this plan, including attempts made elsewhere in the app. It does not duplicate training history or log estimated minutes. Refresh to read new attempts.</p>
  <button onclick={refresh} disabled={refreshing||busy}>Refresh session progress</button>
  {#each states as row (row.task.id)}
   <div class="task"><strong>{row.task.title}</strong><span>{labels[row.state]} · {row.task.minutes} min estimate · {row.task.reason}</span>
   {#if row.state==='pending'}<a href={base+taskPath(row.task)}>Open exercise</a>{#if row.task.id==='basic:endgames'}<button onclick={()=>mark(row.task.id,'manual')} disabled={busy||!ready}>Mark curated practice done</button>{/if}{/if}
   {#if row.state==='pending'||row.state==='unavailable'}<button onclick={()=>mark(row.task.id,'skip')} disabled={busy||!ready}>Skip activity</button>{/if}</div>
  {/each}
  {#if closed}<p>All planned activities have been attempted or skipped. Review outcomes remain in your existing training history.</p>{/if}
  <button onclick={clear} disabled={busy||!ready}>{closed?'Clear finished plan':'Discard plan'}</button>
 {:else}
  <p class="muted">A suggested queue from verified positions and due repertoire drills. Minutes are planning estimates, not a timer.</p>
  <p><strong>Suggested focus: {coach.focus==='tactics'?'Tactics / decisions':coach.focus==='endgames'?'Endgames':coach.focus==='openings'?'Openings':'Balanced'}</strong> · {coach.reason}</p>{#if focus!==coach.focus}<button onclick={()=>focus=coach.focus}>Use suggested focus</button>{/if}
  <div class="fields"><label>Available time <select aria-label="Available time" bind:value={duration}>{#each DURATIONS as d}<option value={d}>{d} minutes</option>{/each}</select></label><label>Training focus <select aria-label="Training focus" bind:value={focus}>{#each FOCUSES as f}<option value={f}>{f==='balanced'?'Balanced':f==='openings'?'Openings':f==='tactics'?'Tactics / decisions':'Endgames'}</option>{/each}</select></label></div>
  <p>{plan.tasks.length} suggested activities · approximately {plan.used} of {duration} minutes · {plan.personal} from your own training data</p>
  {#each plan.tasks as task (task.id)}<div class="task"><strong>{task.title}</strong><span>{task.category} · about {task.minutes} min · {task.reason}</span>{#if task.evidence}<a href={base+task.evidence}>Inspect source game (may reveal solution)</a>{/if}</div>{:else}<p>No due exercises in this focus. Try another focus or add more games and analysis.</p>{/each}
  {#if plan.remaining>0}<p class="muted">{plan.remaining} minutes unallocated. The plan does not invent additional personal exercises.</p>{/if}
  <button onclick={start} disabled={!ready||busy||refreshing||!plan.tasks.length}>Start practice session</button>
 {/if}
 <p class="muted">The active plan is saved on this browser only; it is not part of portable backups or cloud synchronization. Actual puzzle reviews and drill history use existing storage.</p>
</section>
<style>
 .panel{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:14px;min-width:0;margin:12px 0}.panel h2{font-size:18px;margin:0 0 12px}.muted{color:var(--text-dim);font-size:13px}.fields{display:flex;gap:12px;flex-wrap:wrap}.task{display:grid;gap:6px;padding:12px 0;border-bottom:1px solid var(--border);overflow-wrap:anywhere}.task span{color:var(--text-dim);font-size:14px}.task button{justify-self:start}button,select{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%}button:disabled{opacity:.5}a{color:var(--accent)}progress{width:100%;accent-color:var(--accent)}
</style>
