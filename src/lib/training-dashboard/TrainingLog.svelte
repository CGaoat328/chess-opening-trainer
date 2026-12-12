<script lang="ts">
 import {onMount} from 'svelte';
 import {activities,defaults,localDay,readLog,changeLog,validGoals,addSession,totals,type Activity,type TrainingLog} from './training-log';
 let {due,fresh}: {due:number;fresh:number}=$props();
 let log=$state.raw<TrainingLog>({version:1,goals:{...defaults},sessions:[]});
 let dailyMinutes=$state<number|undefined>(defaults.minutes),dueGoal=$state<number|undefined>(defaults.due),freshGoal=$state<number|undefined>(defaults.fresh);
 let day=$state(''),today=$state(''),activity=$state<Activity>('Opening practice'),minutes=$state<number|undefined>(15);
 let error=$state(''),notice=$state(''),ready=$state(false);
 let summary=$derived(today?totals(log.sessions,today):{today:0,week:0,days:0});
 let recent=$derived([...log.sessions].reverse().sort((a,b)=>b.day.localeCompare(a.day)).slice(0,20));
 onMount(()=>{today=localDay();day=today;try{log=readLog(localStorage);dailyMinutes=log.goals.minutes;dueGoal=log.goals.due;freshGoal=log.goals.fresh;ready=true;}catch(e){error=String(e);}});
 function saveGoals(e:SubmitEvent){e.preventDefault();error='';notice='';
  const goals={minutes:dailyMinutes,due:dueGoal,fresh:freshGoal};
  if(!validGoals(goals)){error='Choose valid daily goals within the displayed limits.';return;}
  try{log=changeLog(localStorage,l=>({...l,goals}));today=localDay();notice='Training goals saved.';}catch(e){error=String(e);}
 }
 function saveSession(e:SubmitEvent){e.preventDefault();error='';notice='';today=localDay();
  if(typeof minutes!=='number'){error='Enter the minutes studied.';return;}
  try{const session={id:crypto.randomUUID(),day,activity,minutes};log=changeLog(localStorage,l=>addSession(l,session,today));notice='Training session saved.';}catch(e){error=String(e);}
 }
 function removeSession(id:string){if(!confirm('Remove this training session?'))return;error='';notice='';
  try{log=changeLog(localStorage,l=>({...l,sessions:l.sessions.filter(s=>s.id!==id)}));today=localDay();notice='Training session removed.';}catch(e){error=String(e);}
 }
</script>
<section class="training">
 <h2>My training goals</h2>
 <p class="muted">Customize daily study targets. Puzzle targets guide your practice; completed puzzles are not counted automatically in this log.</p>
 {#if error}<p role="alert">{error}</p>{/if}
 {#if notice}<p role="status">{notice}</p>{/if}
 <form onsubmit={saveGoals}>
  <div class="fields">
   <label>Daily study minutes<input type="number" min="1" max="480" step="1" required bind:value={dailyMinutes}/></label>
   <label>Due puzzle target<input type="number" min="0" max="200" step="1" required bind:value={dueGoal}/></label>
   <label>New puzzle target<input type="number" min="0" max="200" step="1" required bind:value={freshGoal}/></label>
  </div>
  <button disabled={!ready}>Save goals</button>
 </form>
 <p>Suggested today: <strong>{Math.min(due,log.goals.due)}</strong> due puzzles and <strong>{Math.min(fresh,log.goals.fresh)}</strong> new puzzles, based on your saved targets and available exercises.</p>
 <h2>Training sessions</h2>
 <p class="muted">Log completed study time yourself. Dates use your device's local calendar. These records stay on this browser unless you transfer them using Backup & restore.</p>
 <div class="fields stats">
  <div><strong>{summary.today} / {log.goals.minutes} min</strong><span>Today</span></div>
  <div><strong>{summary.week} min</strong><span>Last 7 calendar days</span></div>
  <div><strong>{summary.days} / 7</strong><span>Days studied</span></div>
 </div>
 <label>Today's minute goal <progress max={log.goals.minutes} value={Math.min(summary.today,log.goals.minutes)}>{summary.today} minutes</progress></label>
 <form onsubmit={saveSession}>
  <div class="fields">
   <label>Session date<input type="date" required max={today} bind:value={day}/></label>
   <label>Activity<select aria-label="Activity" bind:value={activity}>{#each activities as a}<option value={a}>{a}</option>{/each}</select></label>
   <label>Minutes studied<input type="number" min="1" max="480" step="1" required bind:value={minutes}/></label>
  </div>
  <button disabled={!ready}>Log session</button>
 </form>
 {#if recent.length}
 <h3>Recent sessions ({log.sessions.length} total)</h3>
 <div class="sessions">{#each recent as s (s.id)}<div class="session"><span>{s.day} · {s.activity} · {s.minutes} min</span><button type="button" onclick={()=>removeSession(s.id)} aria-label={'Remove session '+s.day+' '+s.activity}>Remove</button></div>{/each}</div>
 {#if log.sessions.length>20}<p class="muted">Showing the latest 20 sessions. Older sessions still contribute to applicable totals.</p>{/if}
 {:else}<p class="muted">No sessions logged yet.</p>{/if}
</section>
<style>
 .training{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:14px;margin:12px 0;min-width:0}
 h2{font-size:18px;margin:0 0 10px}h3{font-size:15px}.muted{color:var(--text-dim);font-size:13px}
 .fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:10px 0}
 label,.stats>div{display:grid;gap:5px;min-width:0}.stats strong{font-size:19px}.stats span{font-size:13px;color:var(--text-dim)}
 input,select,button{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;min-width:0;max-width:100%;box-sizing:border-box}
 button:disabled{opacity:.5}progress{width:100%;accent-color:var(--accent)}
 form{margin:12px 0}.session{display:flex;justify-content:space-between;gap:8px;align-items:center;border-bottom:1px solid var(--border);padding:8px 0;flex-wrap:wrap}
 @media(max-width:560px){.fields{grid-template-columns:minmax(0,1fr)}}
</style>
