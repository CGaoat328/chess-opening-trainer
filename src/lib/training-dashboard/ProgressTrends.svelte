<script lang="ts">
 import {changePoints,type progressTrends} from './trends';
 let {data,recallError}:{data:ReturnType<typeof progressTrends>;recallError:string}=$props();
 let showAll=$state(false),showAllErrors=$state(false);
 const pct=(n:number,d:number)=>d?(100*n/d).toFixed(1)+'%':'—';
 const delta=(a:number,an:number,b:number,bn:number,min=5)=>{const v=changePoints(a,an,b,bn,min);return v===null?'Limited sample':(v>0?'+':'')+v.toFixed(1)+' pp';};
 const finished=(p:{wins:number;draws:number;losses:number})=>p.wins+p.draws+p.losses;
 const points=(p:{wins:number;draws:number})=>p.wins+p.draws/2;
</script>
<section class="panel" aria-labelledby="progress-heading">
 <h2 id="progress-heading">Training progress comparisons</h2>
 <p class="muted">Previous {data.priorStart}–{data.priorEnd} vs latest {data.recentStart}–{data.today} (UTC dates; today is partial). These are descriptive comparisons, not proof of training effectiveness.</p>
 <h3>Practice consistency</h3>
 <p>{data.activeDays} of the latest 30 UTC dates have recorded puzzle reviews or exact-line drills.</p>
 <div class="calendar" aria-label="Daily recorded attempts">{#each data.days as d (d.day)}<div class:active={d.reviews+d.drills>0} title={d.day+': '+d.reviews+' puzzle reviews, '+d.drills+' drills'}><small>{d.day.slice(8)}</small><strong>{d.reviews+d.drills}</strong></div>{/each}</div>
 <p class="muted">Counts are attempts, not minutes. Manual study, unscored branch practice and older aggregate-only history are not included.</p>
 <h3>Same-exercise recall</h3>
 <p class="muted">Compare the first recorded attempt in each period for the same puzzle, mode and decision count, or the same exact line version. Repeated attempts do not weight the comparison. Five matched tasks are required to show a change.</p>
 <div class="scroll"><table><thead><tr><th>Exercise</th><th>Matched</th><th>Prior clean</th><th>Recent clean</th><th>Change</th><th>Improved / regressed</th></tr></thead><tbody>
 {#each [{name:'Puzzles',r:data.puzzlePair},{name:'Opening recall',r:data.drillPair}] as row}<tr><td>{row.name}</td>{#if row.name==='Opening recall'&&recallError}<td colspan="5">Recall history unavailable</td>{:else}<td>{row.r.matched}</td><td>{row.r.priorClean} ({pct(row.r.priorClean,row.r.matched)})</td><td>{row.r.recentClean} ({pct(row.r.recentClean,row.r.matched)})</td><td>{delta(row.r.priorClean,row.r.matched,row.r.recentClean,row.r.matched)}</td><td>{row.r.improved} / {row.r.regressed}</td>{/if}</tr>{/each}
 </tbody></table></div>
 <h3>Opening results by period</h3>
 <p class="muted">Grouped by platform, account, speed, side and imported opening label. Score uses finished games only; five finished games per period are required for change. Verified coverage counts all games in the group.</p>
 <div class="scroll"><table><thead><tr><th>Opening / group</th><th>Prior score</th><th>Recent score</th><th>Change</th><th>Prior / recent verified</th></tr></thead><tbody>
 {#each (showAll?data.openings:data.openings.slice(0,20)) as row (row.key)}<tr><td>{row.opening}<small>{row.source} · {row.username} · {row.speed} · {row.color}</small></td><td>{pct(points(row.prior),finished(row.prior))}<small>{finished(row.prior)} finished / {row.prior.games}</small></td><td>{pct(points(row.recent),finished(row.recent))}<small>{finished(row.recent)} finished / {row.recent.games}</small></td><td>{delta(points(row.prior),finished(row.prior),points(row.recent),finished(row.recent))}</td><td>{row.prior.verified}/{row.prior.games} · {row.recent.verified}/{row.recent.games}</td></tr>{:else}<tr><td colspan="5">No dated games in either comparison period.</td></tr>{/each}
 </tbody></table></div>
 {#if data.openings.length>20}<button onclick={()=>showAll=!showAll}>{showAll?'Show first 20 openings':'Show all opening groups'}</button>{/if}
 <h3>Serious game errors by phase</h3>
 <p class="muted">Compare only equal report search budgets within the same account, time control, color and phase. Counts exclude book moves. At least five analyzed games and 20 graded moves in each period are required for a change. Different opponents and positions still limit comparability.</p>
 <div class="scroll"><table><thead><tr><th>Phase / group</th><th>Prior errors / moves</th><th>Recent errors / moves</th><th>Change</th></tr></thead><tbody>
 {#each (showAllErrors?data.errors:data.errors.slice(0,20)) as row (row.key)}<tr><td>{row.phase}<small>{row.source} · {row.username} · {row.speed} · {row.color} · {row.quality} ms</small></td><td>{row.prior.errors}/{row.prior.graded} ({pct(row.prior.errors,row.prior.graded)})<small>{row.prior.games} games</small></td><td>{row.recent.errors}/{row.recent.graded} ({pct(row.recent.errors,row.recent.graded)})<small>{row.recent.games} games</small></td><td>{row.prior.games>=5&&row.recent.games>=5?delta(row.prior.errors,row.prior.graded,row.recent.errors,row.recent.graded,20):'Limited sample'}</td></tr>{:else}<tr><td colspan="4">No comparable graded moves yet.</td></tr>{/each}
 </tbody></table></div>
 {#if data.errors.length>20}<button onclick={()=>showAllErrors=!showAllErrors}>{showAllErrors?'Show first 20 error groups':'Show all error groups'}</button>{/if}
 <p class="muted">{data.excludedDates} matched games have invalid, missing or future dates and are excluded from period comparisons.</p>
</section>
<style>
 .panel{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:14px;min-width:0;margin:12px 0}.panel h2{font-size:18px;margin:0 0 12px}.muted,small{color:var(--text-dim);font-size:13px}td small{display:block}.calendar{display:grid;grid-template-columns:repeat(15,minmax(0,1fr));gap:4px}.calendar div{padding:4px 0;border:1px solid var(--border);border-radius:4px;text-align:center;display:grid;gap:2px}.calendar .active{border-color:var(--accent)}.calendar strong{font-size:13px;overflow-wrap:anywhere}.scroll{overflow:auto;max-width:100%}table{border-collapse:collapse;text-align:left;width:100%}td,th{padding:8px;border-bottom:1px solid var(--border);overflow-wrap:anywhere}td{min-width:75px}button{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;margin-top:8px}@media(max-width:600px){.calendar{grid-template-columns:repeat(10,minmax(0,1fr))}}
</style>
