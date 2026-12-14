<script lang="ts">
 import {onMount} from 'svelte';
 import {phaseAssessment,MIN_GAMES,MIN_MOVES} from '$lib/training-dashboard/assessment';
 import TrainingLog from '$lib/training-dashboard/TrainingLog.svelte';
 import {base} from '$lib/base';
 import {loadDashboard} from '$lib/training-dashboard/load';
 import {score} from '$lib/personal-explorer/index';
 import type {Counts} from '$lib/personal-explorer/index';
 import type {RatingDay} from '$lib/training-dashboard/model';
 import {DIMENSIONS,type Dimension} from '$lib/training-dashboard/performance';
 import DailyPractice from '$lib/training-dashboard/DailyPractice.svelte';
 import ProgressTrends from '$lib/training-dashboard/ProgressTrends.svelte';
 let dimension=$state<Dimension>('account');
 let showAllGroups=$state(false);
 let data=$state.raw<Awaited<ReturnType<typeof loadDashboard>>|null>(null),busy=$state(false),error=$state(''),seriesKey=$state(''),alive=true;
 let assessment=$derived(phaseAssessment(data?.performance.phases??[]));
 let series=$derived(data?.ratings.find(s=>s.key===seriesKey)||data?.ratings[0]);
 let days=$derived(series?.days.slice(-90)||[]);
 let graph=$derived.by(()=>{if(!days.length)return null;const low=Math.floor(Math.min(...days.map(d=>d.min))/50)*50,high=Math.max(low+50,Math.ceil(Math.max(...days.map(d=>d.max))/50)*50);const start=Date.parse(days[0].date),end=Date.parse(days[days.length-1].date);const x=(d:RatingDay)=>days.length===1?190:42+((Date.parse(d.date)-start)/(end-start||1))*298;const y=(n:number)=>120-(n-low)/(high-low)*102;return {low,high,points:days.map(d=>x(d)+','+y(d.average)).join(' '),markers:days.map(d=>({x:x(d),y:y(d.average),d}))};});
 onMount(()=>{void refresh();return ()=>{alive=false;};});
 async function refresh(){if(busy)return;busy=true;error='';try{const result=await loadDashboard();if(alive){data=result;if(!result.ratings.some(s=>s.key===seriesKey))seriesKey=result.ratings[0]?.key||'';}}catch(e){if(alive)error=String(e);}finally{if(alive)busy=false;}}
 function scoreText(c:Counts){const v=score(c);return v===null?'—':(v*100).toFixed(1)+'%';}
 function pct(n:number,d:number){return d?(n/d*100).toFixed(1)+'%':'—';}
</script>
<svelte:head><title>Training dashboard | Chess Opening Trainer</title></svelte:head>
<section class="wrap">
 <div class="heading"><div><h1>Training dashboard</h1><p>Your saved games, review queue and improvement indicators in one place.</p></div><button onclick={refresh} disabled={busy}>{busy?'Refreshing…':'Refresh'}</button></div>
 {#if error}<p role="alert">{error} <a href={base+'/accounts'}>Check saved accounts</a></p>{/if}
 {#if data}
 <p class="muted">Local data · {data.accounts} saved account identities · Snapshot {new Date(data.asOf).toLocaleString()}</p>
 <div class="metrics">
  <div class="metric"><span>Matching chess games</span><strong>{data.totals.games}</strong><small>{data.recent.games} in last 30 UTC dates</small></div>
  <div class="metric"><span>Analyzed games</span><strong>{data.analyzed}</strong><small>{pct(data.analyzed,data.totals.games)} coverage</small></div>
  <div class="metric"><span>Previously studied, due</span><strong>{data.plan.due}</strong><small>{data.plan.newCount} new exercises available</small></div>
  <div class="metric"><span>Repertoire lines</span><strong>{data.lines}</strong><small>White and Black</small></div>
 </div>
 <p class="muted">Library: {data.audit.libraryRecords} records · {data.audit.duplicates} duplicates · {data.audit.checkers} checkers · {data.audit.unsupported} nonstandard chess · {data.audit.unmatched} unmatched · {data.audit.ambiguous} between selected accounts (excluded from personal scores). {data.populationExcluded} additional games excluded by personal population (bots, friends, local or explicit casual). <a href={base+'/community'}>Manage opponent classifications</a>.</p>
 <p class="muted">Analysis coverage: {data.analyzed} verified · {data.coverage.pending} without a saved report · {data.coverage.unverified} with only stale or invalid reports. Failed attempts without a report are not distinguishable from pending games.</p>
 <section class="panel"><h2>Prepare your next training session</h2>
 {#if !data.accounts}<p>Add your public playing accounts so the dashboard can identify your own games.</p><a class="task" href={base+'/accounts'}><strong>Add accounts</strong></a>
 {:else if !data.totals.games}<p>Import games matching your saved identities to start personalized training.</p><a class="task" href={base+'/my-games'}><strong>Import games</strong></a>
 {:else if data.coverage.pending||data.coverage.unverified}<p>{data.coverage.pending+data.coverage.unverified} matching games need verified analysis. Start with a small session on your phone to build your personal exercise library.</p><a class="task" href={base+'/bulk-analysis'}><strong>Analyze pending games</strong></a>
 {:else}<p>Matching games have verified reports. Continue your practice or import newer games.</p><a class="task" href={base+'/my-games'}><strong>Update game history</strong></a>{/if}
 </section>
 <TrainingLog due={data.plan.due} fresh={data.plan.newCount}/>
 <DailyPractice candidates={data.candidates} evidence={data.sessionEvidence} {refresh} refreshing={busy}/>
 <div class="layout">
  <section class="panel"><h2>Suggested training today</h2><p class="muted">Recommendations reflect your local data, not a claim about your skill level.</p>{#each data.plan.tasks as task}<a class="task" href={base+task.path}><strong>{task.label}</strong><span>{task.description}</span></a>{/each}</section>
  <section class="panel"><h2>Game results</h2><table><thead><tr><th>Period</th><th>W / D / L</th><th>Score</th></tr></thead><tbody>{#each [{label:'All saved',c:data.totals},{label:'Last 30 UTC dates',c:data.recent}] as row}<tr><td>{row.label}</td><td>{row.c.wins} / {row.c.draws} / {row.c.losses}</td><td>{scoreText(row.c)}</td></tr>{/each}</tbody></table><p class="muted">Score = wins plus half of draws divided by finished games. Unfinished / unknown results excluded from score: {data.totals.unknown} all-time.</p><h2>Puzzle review progress</h2><p>{data.plan.reviewed} of {data.puzzles} current exercises reviewed · {data.reviewTotals.reviews} recorded reviews</p><p>{data.reviewTotals.solved} solved attempts ({pct(data.reviewTotals.solved,data.reviewTotals.reviews)}) · {data.reviewTotals.wrong} incorrect moves · {data.reviewTotals.hints} hints</p><p class="muted">Solved includes assisted attempts; this is not a rating estimate.</p></section>
 </div>
 <section class="panel"><h2>History breakdown</h2>
 <p class="muted">Each view counts the same reconciled games once. Rating bands are separated by platform and estimated time control. Only the highest-quality verified report per game contributes graded moves; book moves and opponent decisions are excluded.</p>
 <label>Group by <select bind:value={dimension} onchange={()=>showAllGroups=false}>{#each DIMENSIONS as d}<option value={d}>{d==='rating'?'Rating band':d==='speed'?'Time control':d==='color'?'Playing side':d==='month'?'Game month':'Account'}</option>{/each}</select></label>
 <div class="scroll"><table><thead><tr><th>Group</th><th>Games</th><th>W / D / L</th><th>Score</th><th>Verified</th><th>Missing / unverified</th><th>Serious errors / graded moves</th></tr></thead><tbody>
 {#each (showAllGroups?data.performance.groups[dimension]:data.performance.groups[dimension].slice(0,20)) as row (row.key)}
 <tr><td>{row.label}</td><td>{row.games}</td><td>{row.wins} / {row.draws} / {row.losses}</td><td>{scoreText(row)}</td><td>{row.verified} ({pct(row.verified,row.games)})</td><td>{row.pending} / {row.unverified}</td><td>{row.errors} / {row.graded} ({pct(row.errors,row.graded)})</td></tr>
 {:else}<tr><td colspan="7">No matched games.</td></tr>{/each}
 </tbody></table></div>
 {#if data.performance.groups[dimension].length>20}<button onclick={()=>showAllGroups=!showAllGroups}>{showAllGroups?'Show first 20':'Show all '+data.performance.groups[dimension].length+' groups'}</button>{/if}
 <p class="muted">{data.performance.unknownDate} games have missing, invalid or future dates. Verified reports by search budget: {data.performance.qualityCounts[100]} quick · {data.performance.qualityCounts[300]} standard · {data.performance.qualityCounts[800]} deep. Small samples and mixed search budgets limit comparisons.</p>
 <h3>Errors by game phase</h3><p class="muted">Misses, mistakes and blunders divided by your graded moves. Phase uses the existing move-count and material heuristic. These are observed rates, not diagnoses or predictions.</p>
 <div class="scroll"><table><thead><tr><th>Phase</th><th>Games</th><th>Errors / moves</th><th>Error rate</th><th>Example positions</th></tr></thead><tbody>
 {#each data.performance.phases as row (row.label)}<tr><td>{row.label}</td><td>{row.games}</td><td>{row.errors} / {row.graded}</td><td>{pct(row.errors,row.graded)}</td><td>{#each row.examples as e (e.gameId+'|'+e.ply)}<div><a href={base+'/analysis?game='+encodeURIComponent(e.gameId)+'&ply='+e.ply}>{e.played} · {e.quality}</a></div>{:else}—{/each}</td></tr>{:else}<tr><td colspan="5">No verified graded moves yet.</td></tr>{/each}
 </tbody></table></div></section>
 <section class="panel" aria-label="Coaching assessment"><h2>Coaching assessment</h2>
 <p>Compare your own observed serious errors across game phases. A phase needs at least {MIN_GAMES} games and {MIN_MOVES} graded decisions before comparison. These are practical sample thresholds, not a statistical diagnosis.</p>
 {#if assessment.focus}<p><strong>Suggested area to investigate: {assessment.focus.label}</strong> · {pct(assessment.focus.errors,assessment.focus.graded)} serious errors across {assessment.focus.graded} decisions in {assessment.focus.games} games.</p>
 <p>Review the example positions below before deciding what to practise. Different opponents, playing speeds and analysis budgets may affect these rates.</p>
 {#each assessment.focus.examples as e}<a class="task" href={base+'/analysis?game='+encodeURIComponent(e.gameId)+'&ply='+e.ply}><strong>Review {e.played}</strong><span>{e.quality} · original game position</span></a>{/each}
 {:else}<p>{assessment.comparable<2?'Not enough comparable phase evidence yet. Analyze more games before drawing conclusions.':'No unique highest observed error rate. Continue balanced practice.'}</p>{/if}
 <div class="scroll"><table><thead><tr><th>Phase</th><th>Games</th><th>Decisions</th><th>Error rate</th><th>Evidence</th></tr></thead><tbody>{#each assessment.rows as r}<tr><td>{r.label}</td><td>{r.games}</td><td>{r.graded}</td><td>{pct(r.errors,r.graded)}</td><td>{r.sufficient?'Comparison ready':'Limited sample'}</td></tr>{:else}<tr><td colspan="5">No verified analysis available.</td></tr>{/each}</tbody></table></div>
 <a class="task" href={base+'/personal-puzzles'}><strong>Practice your own mistakes</strong></a><a class="task" href={base+'/bulk-analysis'}><strong>Analyze more games</strong></a>
 </section>
 <section class="panel" aria-labelledby="curriculum-heading"><h2 id="curriculum-heading">Personalized curriculum</h2><p class="muted">Based on your currently matched games with valid analysis, and saved opening drills. Frequency is observed mistakes, not an error rate or proof of weakness.</p>
 <h3>Recurring mistake themes</h3>{#each data.recommendations.themes as t}<a class="task" href={base+'/personal-puzzles?theme='+encodeURIComponent(t.theme)}><strong>{t.label}</strong><span>{t.occurrences} occurrences · {t.positions} unique positions · {t.due} due · {t.newCount} new · {t.struggling} struggling</span></a>{:else}<p>No analyzed mistake themes available yet.</p>{/each}
 <h3>Opening recall</h3>{#if data.recallError}<p role="alert">{data.recallError}</p>{:else}<p>{data.recommendations.dueLineCount} of {data.recommendations.lineCount} lines due or unpractised</p>{#each data.recommendations.dueLines as l}<a class="task" href={base+'/repertoire?line='+encodeURIComponent(l.id)}><strong>{l.name} · {l.color}</strong><span>{l.status} · {l.clean}/{l.attempts} clean completions</span></a>{:else}<p>No saved lines currently due.</p>{/each}{/if}
 </section>
 <section class="panel"><h2>Training performance over time</h2><p class="muted">Exact puzzle review events are recorded from this version forward. Older aggregate counts cannot tell which attempts were assisted. Opening figures include completed drills from all saved historical line versions.</p><div class="scroll"><table><thead><tr><th>Period</th><th>Puzzle reviews</th><th>Clean solves</th><th>Assisted solves</th><th>Unsolved</th><th>Clean opening drills</th></tr></thead><tbody>{#each data.analytics.periods as p}<tr><td>{p.label}</td><td>{p.reviews}</td><td>{p.clean} ({pct(p.clean,p.reviews)})</td><td>{p.assisted}</td><td>{p.unsolved}</td><td>{data.recallError?'Unavailable':p.cleanDrills+' / '+p.drills}</td></tr>{/each}</tbody></table></div><p class="muted">These are observed practice results, not proof that training caused a rating change.</p>
 <h3>Results by opening</h3><p class="muted">Opening names or ECO codes from imported game tags, grouped by account, platform, estimated speed and side. Up to 100 most-played groups; small samples are not reliable estimates.</p><div class="scroll"><table><thead><tr><th>Opening</th><th>Account / speed</th><th>Side</th><th>Games</th><th>W / D / L</th><th>Score</th></tr></thead><tbody>{#each data.analytics.openings as o}<tr><td>{o.opening}</td><td>{o.source} · {o.username} · {o.speed}</td><td>{o.color}</td><td>{o.games}</td><td>{o.wins} / {o.draws} / {o.losses}</td><td>{scoreText(o)}</td></tr>{:else}<tr><td colspan="6">No matched games yet.</td></tr>{/each}</tbody></table></div></section>
 <ProgressTrends data={data.trends} recallError={data.recallError}/>
 <section class="panel"><h2>Rating history</h2><p class="muted">Observed PGN rating tags, grouped by platform, username and estimated time control. Ratings are not necessarily post-game ratings; daily averages avoid inventing an order for games without timestamps. Separate platforms and time controls are never combined.</p>
 {#if series&&graph}<label>Rating series <select bind:value={seriesKey}>{#each data.ratings as s}<option value={s.key}>{s.source} · {s.username} · {s.speed} ({s.games} games)</option>{/each}</select></label><p><strong>{series.days[series.days.length-1].average}</strong> latest observed daily average · {series.days[series.days.length-1].date} · {series.days.length} observed dates</p>
 <svg class="chart" viewBox="0 0 360 145" role="img" aria-label="Observed daily average rating over the last 90 recorded dates">
 <line x1="42" x2="340" y1="18" y2="18" stroke="var(--border)"/><line x1="42" x2="340" y1="120" y2="120" stroke="var(--border)"/><text x="4" y="22">{graph.high}</text><text x="4" y="124">{graph.low}</text><polyline points={graph.points} fill="none" stroke="var(--accent)" stroke-width="2"/>{#each graph.markers as p}<circle cx={p.x} cy={p.y} r="2.2" fill="var(--accent)"><title>{p.d.date}: {p.d.average}</title></circle>{/each}<text x="42" y="140">{days[0].date}</text>{#if days.length>1}<text x="340" y="140" text-anchor="end">{days[days.length-1].date}</text>{/if}</svg>
 <details><summary>Latest 15 observed dates</summary><div class="scroll"><table><thead><tr><th>Date</th><th>Average</th><th>Range</th><th>Games</th></tr></thead><tbody>{#each series.days.slice(-15).reverse() as d}<tr><td>{d.date}</td><td>{d.average}</td><td>{d.min}–{d.max}</td><td>{d.games}</td></tr>{/each}</tbody></table></div></details>
 {:else}<p>No dated online games with usable rating tags for your saved identities. <a href={base+'/my-games'}>Import games</a>.</p>{/if}
 </section>
 {:else if busy}<p>Loading your local training data…</p>{/if}
</section>
<style>.wrap{max-width:1150px;margin:auto;min-width:0}.heading{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.heading h1{margin:0}.metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.metric,.panel{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:14px;min-width:0}.metric{display:grid;gap:4px}.metric strong{font-size:28px}.metric span,.metric small,.muted{color:var(--text-dim);font-size:13px}.layout{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:12px 0}.panel h2{font-size:18px;margin:0 0 12px}.task{display:grid;gap:4px;padding:12px 0;border-bottom:1px solid var(--border);text-decoration:none}.task span{color:var(--text-dim);font-size:14px}.task:hover strong{text-decoration:underline}button,select{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%}button:disabled{opacity:.5}table{border-collapse:collapse;text-align:left;width:100%}td,th{padding:8px;border-bottom:1px solid var(--border)}.chart{width:100%;max-width:680px;display:block;margin:12px auto}.chart text{font-size:9px;fill:var(--text-dim)}.scroll{overflow:auto;max-width:100%}.scroll td{overflow-wrap:anywhere;min-width:72px}a{color:var(--accent)}@media(max-width:760px){.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.layout{grid-template-columns:minmax(0,1fr)}td,th{padding:5px}}</style>