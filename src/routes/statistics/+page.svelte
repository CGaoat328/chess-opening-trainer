<script lang="ts">
 import {onMount} from 'svelte';
 import {base} from '$lib/base';
 import {readLibraryIndex} from '$lib/personal-history/storage';
 import {safeAccounts,readAccounts} from '$lib/personal-history/accounts';
 import {type Game} from '$lib/personal-history/history';
 import {indexLibrary,filterLibrary,libraryYears,defaults,type Filters} from '$lib/personal-history/library';
 import {personalStats} from '$lib/training-dashboard/model';
 import {score,counts,type Counts} from '$lib/personal-explorer/index';
 let games=$state.raw<Game[]>([]),accounts=$state.raw(safeAccounts('')),busy=$state(true),error=$state(''),identity=$state(''),filters=$state<Filters>({...defaults,kind:'chess'}),dimension=$state('opening'),seriesKey=$state('');
 let full=$derived(personalStats(games,accounts));
 let rows=$derived(indexLibrary(full.eligible,accounts));
 let years=$derived(libraryYears(rows));
 let scoped=$derived(identity?rows.filter(r=>{const a=accounts.find(a=>JSON.stringify([a.source,a.username])===identity);return !!a&&(a.source==='any'||a.source===r.game.source)&&(r.side==='white'?r.game.white:r.game.black).toLowerCase()===a.username.toLowerCase();}):rows);
 let matching=$derived(filterLibrary(scoped,filters));
 let stats=$derived(personalStats(matching.map(r=>r.game),accounts));
 let series=$derived(stats.ratings.find(r=>r.key===seriesKey)??stats.ratings[0]);
 let groups=$derived.by(()=>{const map=new Map<string,Counts>();for(const r of matching){const key=dimension==='month'?r.date.slice(0,7)||'Undated':dimension==='opponent'?(r.side==='white'?r.game.black:r.game.white):dimension==='side'?r.side??'Unknown':dimension==='speed'?r.speed:dimension==='source'?r.game.source:(r.game.opening||r.game.eco||'Unclassified');const c=map.get(key)??counts();c.games++;if(r.result==='win')c.wins++;else if(r.result==='loss')c.losses++;else if(r.result==='draw')c.draws++;else c.unknown++;map.set(key,c);}return [...map].sort((a,b)=>dimension==='month'?b[0].localeCompare(a[0]):b[1].games-a[1].games||a[0].localeCompare(b[0]));});
 function pct(c:Counts){const n=score(c);return n===null?'—':(n*100).toFixed(1)+'%';}
 function csvCell(v:unknown){let s=String(v??'');if(/^[\s]*[=+@\-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
 function exportCsv(){const lines=[['Group', 'Games','Wins','Draws','Losses','Unknown','Score %'],...groups.map(([name,c])=>[name,c.games,c.wins,c.draws,c.losses,c.unknown,pct(c)])];const url=URL.createObjectURL(new Blob(['\uFEFF'+lines.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='chess-statistics-'+dimension+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 async function refresh(){busy=true;error='';try{accounts=safeAccounts(readAccounts());games=await readLibraryIndex();}catch(e){error=String(e);}finally{busy=false;}}
 onMount(()=>{void refresh();});
</script>
<svelte:head><title>Statistics | OpenChessTrainer</title></svelte:head>
<section class="stats-page">
 <header><div><h1>Statistics</h1><p>Your recorded chess results and rating history.</p></div><button disabled={busy} onclick={refresh}>Refresh</button></header>
 {#if error}<p role="alert">{error}</p>{/if}
 {#if busy}<p role="status">Reading game library…</p>{:else}
 <p class="muted">{full.audit.libraryRecords} library records · {full.eligible.length} unique matching standard chess games. Excludes {full.audit.duplicates} duplicates, {full.audit.checkers} checkers, {full.audit.unsupported} unsupported, {full.audit.unmatched} unmatched and {full.audit.ambiguous} ambiguous records.</p>
 {#if !accounts.length}<p>Add your <a href={base+'/accounts'}>account identities</a> and <a href={base+'/my-games'}>import games</a> to see personal results.</p>{/if}
 <section class="panel filters"><label>Account<select bind:value={identity}><option value="">All identified accounts</option>{#each accounts as a}<option value={JSON.stringify([a.source,a.username])}>{a.source} · {a.username}</option>{/each}</select></label>
 <label>Source<select bind:value={filters.source}>{#each ['all','chess.com','lichess','pgn','local'] as v}<option value={v}>{v}</option>{/each}</select></label>
 <label>Time control<select bind:value={filters.speed}>{#each ['all','bullet','blitz','rapid','classical','daily','unknown'] as v}<option value={v}>{v}</option>{/each}</select></label>
 <label>Colour<select bind:value={filters.side}>{#each ['all','white','black'] as v}<option value={v}>{v}</option>{/each}</select></label>
 <label>Year<select bind:value={filters.year}><option value="all">All years</option>{#each years as y}<option value={y}>{y}</option>{/each}<option value="undated">Undated</option></select></label>
 <button onclick={()=>{identity='';filters={...defaults,kind:'chess'};}}>Reset filters</button></section>
 <div class="metrics">{#each [['Games',stats.totals.games],['Wins',stats.totals.wins],['Draws',stats.totals.draws],['Losses',stats.totals.losses],['Score',pct(stats.totals)]] as metric}<div class="panel metric"><span>{metric[0]}</span><strong>{metric[1]}</strong></div>{/each}</div>
 <p class="muted">Score = (wins + half draws) ÷ completed results. {stats.totals.unknown} unknown or incomplete results excluded from score.</p>
 <section class="panel"><h2>Rating history</h2><p class="muted">Platform, account and time control remain separate. Ratings are recorded game-header values, not live account ratings.</p>{#if series}<label>Rating series<select bind:value={seriesKey}><option value="">Automatic</option>{#each stats.ratings as r}<option value={r.key}>{r.source} · {r.username} · {r.speed}</option>{/each}</select></label><p>{series.games} games with rating data · Peak recorded {series.days.reduce((peak,d)=>Math.max(peak,d.max),0)} · Most recent recorded day {series.days.at(-1)?.date}, average {series.days.at(-1)?.average}</p><div class="table-wrap"><table><thead><tr><th>Date</th><th>Average</th><th>Low</th><th>High</th><th>Games</th></tr></thead><tbody>{#each [...series.days].reverse().slice(0,90) as d}<tr><td>{d.date}</td><td>{d.average}</td><td>{d.min}</td><td>{d.max}</td><td>{d.games}</td></tr>{/each}</tbody></table></div>{:else}<p>No rating data in this selection.</p>{/if}</section>
 <section class="panel"><div class="row"><h2>Results breakdown</h2><label>Group by<select bind:value={dimension}>{#each ['opening','opponent','month','side','speed','source'] as v}<option value={v}>{v}</option>{/each}</select></label><button disabled={!groups.length} onclick={exportCsv}>Export CSV</button></div><div class="table-wrap"><table><thead><tr><th>{dimension}</th><th>Games</th><th>W</th><th>D</th><th>L</th><th>Unknown</th><th>Score</th></tr></thead><tbody>{#each groups as [name,c]}<tr><td>{name}</td><td>{c.games}</td><td>{c.wins}</td><td>{c.draws}</td><td>{c.losses}</td><td>{c.unknown}</td><td>{pct(c)}</td></tr>{:else}<tr><td colspan="7">No matching games.</td></tr>{/each}</tbody></table></div></section>
 <section class="panel"><h2>Investigate your results</h2><div class="row"><a href={base+'/my-games'}>Game library</a><a href={base+'/personal-explorer'}>Opening explorer</a><a href={base+'/bulk-analysis'}>Engine insights</a><a href={base+'/dashboard'}>Training dashboard</a></div></section>
 {/if}
</section>
<style>
 .stats-page{max-width:1200px;margin:auto;min-width:0}
 header,.row{display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:space-between}
 h1{font-size:26px;margin:4px 0}h2{font-size:18px;margin:4px 0 10px}p{line-height:1.45;margin:6px 0 12px}.muted{font-size:13px;color:var(--text-dim)}
 .panel{background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:14px;min-width:0;margin:12px 0}
 .filters{display:flex;align-items:end;gap:8px;flex-wrap:wrap}label{display:grid;gap:4px;font-size:13px;min-width:0;max-width:100%}
 select,button{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%;min-width:0}
 .metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px}.metric{display:grid;gap:6px;margin:0}.metric span{color:var(--text-dim);font-size:13px}.metric strong{font-size:24px;font-variant-numeric:tabular-nums}
 .table-wrap{max-width:100%;overflow:auto;max-height:420px}table{width:100%;border-collapse:collapse;font-size:14px;text-align:left;font-variant-numeric:tabular-nums}th,td{padding:8px;border-bottom:1px solid var(--border)}th{position:sticky;top:0;background:var(--panel-raised)}a{color:var(--accent)}
 @media(max-width:500px){.panel{padding:10px}.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
