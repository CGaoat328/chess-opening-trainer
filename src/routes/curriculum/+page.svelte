<script lang="ts">
 import {onMount} from 'svelte';
 import {base} from '$lib/base';
 import {listLines,saveLine} from '$lib/repertoire/storage';
 import {readEvents,type DrillEvent} from '$lib/repertoire/mastery';
 import type {Line} from '$lib/repertoire/model';
 import {readLibraryIndex} from '$lib/personal-history/storage';
 import {readAccounts,safeAccounts,type Account} from '$lib/personal-history/accounts';
 import type {Game} from '$lib/personal-history/history';
 import {curriculum,starters,starterLine,existingStarter} from '$lib/lessons/curriculum';
 import {score} from '$lib/personal-explorer/index';
 let lines=$state.raw<Line[]>([]),events=$state.raw<DrillEvent[]>([]),games=$state.raw<Game[]>([]),accounts=$state.raw<Account[]>([]),now=$state(Date.now()),busy=$state(false),message=$state('');
 let plan=$derived(curriculum(lines,events,games,accounts,now));
 async function refresh(){busy=true;try{lines=listLines();events=readEvents(localStorage);accounts=safeAccounts(readAccounts());games=await readLibraryIndex();now=Date.now();}catch(e){message=String(e);}finally{busy=false;}}
 onMount(()=>{void refresh();});
 async function add(id:string){if(busy)return;busy=true;try{const current=listLines();if(existingStarter(current,id)){message='This starter or an equivalent prepared line already exists.';lines=current;return;}await saveLine(starterLine(id));lines=listLines();message='Starter line added to your repertoire. Open it to study or practise.';}catch(e){message=String(e);}finally{busy=false;}}
 function link(id:string){return base+'/repertoire?line='+encodeURIComponent(id);}
</script>
<svelte:head><title>Opening curriculum | OpenChessTrainer</title></svelte:head>
<section class="wrap">
 <header><div><h1>Opening curriculum</h1><p>Study your own prepared lines first, then use actual game frequency to decide what else to learn.</p></div><button disabled={busy} onclick={refresh}>Refresh</button></header>
 <section class="panel"><h2>Today's prepared lines · {plan.due} due</h2><p>Previously reviewed due lines appear first, then new lines, then future reviews. Recall history is reused from My repertoire.</p>
 {#each plan.prepared.slice(0,30) as r (r.line.id)}<div class="item"><div><strong>{r.line.name}</strong><span>{r.line.color} · {r.stats.status} · {r.stats.clean}/{r.stats.attempts} clean completions · {r.stats.due<=now?'Due':new Date(r.stats.due).toLocaleDateString()}</span></div><a href={link(r.line.id)}>Study / practise</a></div>{:else}<p>No prepared lines yet. Add a starter below, or build your own in Analysis.</p>{/each}
 <p><a href={base+'/repertoire'}>Open full repertoire</a></p></section>
 <section class="panel"><h2>Openings you actually encounter</h2><p>{plan.games} identified standard chess games. Counts use saved opening tags and exclude duplicates and ambiguous account matches. Frequency is not evidence that a particular prepared line covers the opening.</p>
 <div class="table"><table><thead><tr><th>Opening</th><th>Side</th><th>Games</th><th>Score</th></tr></thead><tbody>{#each plan.observed.slice(0,20) as row}<tr><td>{row.name}</td><td>{row.side}</td><td>{row.counts.games}</td><td>{score(row.counts)===null?'—':((score(row.counts)??0)*100).toFixed(1)+'%'}</td></tr>{:else}<tr><td colspan="4">No identified game history yet.</td></tr>{/each}</tbody></table></div>
 <p><a href={base+'/accounts'}>Manage accounts</a> · <a href={base+'/my-games'}>Import games</a> · <a href={base+'/personal-explorer'}>Explore actual opening moves</a></p></section>
 <section class="panel"><h2>Optional starter repertoire</h2><p>Choose lines individually. These are short teaching examples, not exhaustive opening coverage or mandatory choices. Nothing is added until you select it.</p>
 {#each starters as s}{@const existing=existingStarter(lines,s.id)}<div class="item"><div><strong>{s.name}</strong><span>{s.color} · {s.pgn}</span><span>{s.notes}</span></div>{#if existing}<a href={link(existing.id)}>Open saved line</a>{:else}<button disabled={busy} onclick={()=>add(s.id)}>Add to repertoire</button>{/if}</div>{/each}
 </section><p role="status">{message}</p>
</section>
<style>
 .wrap{max-width:1050px;margin:auto;min-width:0}header,.item{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}h1{font-size:24px;margin:4px 0}h2{font-size:19px;margin:4px 0 10px}p{line-height:1.45;margin:8px 0;font-size:14px}.panel{padding:14px;margin:12px 0;border:1px solid var(--border);border-radius:8px;background:var(--panel)}.item{padding:10px 0;border-bottom:1px solid var(--border)}.item div{display:grid;gap:4px;flex:1;min-width:180px;overflow-wrap:anywhere}.item span{font-size:13px;color:var(--text-dim)}button{font:inherit;color:inherit;background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px}button:disabled{opacity:.5}a{color:var(--accent)}.table{overflow:auto}table{width:100%;border-collapse:collapse;font-size:13px}th,td{padding:8px;border-bottom:1px solid var(--border);text-align:left}
</style>
