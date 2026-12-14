<script lang="ts">
 import {classifyGame,readOpponents,populationIncludes,populations,type Population,type Opponent} from '$lib/personal-history/population';
 import {snapshot} from '$app/navigation';
 import {onMount} from 'svelte';
 import {base} from '$lib/base';
 import {readLibraryIndex} from '$lib/personal-history/storage';
 import {safeAccounts,readAccounts} from '$lib/personal-history/accounts';
 import {type Game} from '$lib/personal-history/history';
 import {dimensions,statisticsView,rememberView} from '$lib/personal-history/view';
 import {playModes,indexLibrary,filterLibrary,libraryYears,defaults,type Filters} from '$lib/personal-history/library';
 import {personalStats} from '$lib/training-dashboard/model';
 import {completed,winRate,score,type Counts} from '$lib/personal-explorer/index';
 import RatingChart from '$lib/statistics/RatingChart.svelte';
 import AnalysisCoverage from '$lib/statistics/AnalysisCoverage.svelte';
 import EnginePerformance from '$lib/statistics/EnginePerformance.svelte';
 let libraryRevision=$state(0);
 import {breakdown,dateRange,comparePeriods,ratingSummary,openingTrend,opponentRating} from '$lib/statistics/model';
 let from=$state(''),to=$state(''),priorFrom=$state(''),priorTo=$state(''),opening=$state(''),groupSelection=$state(''),drillPage=$state(0);
 let games=$state.raw<Game[]>([]),accounts=$state.raw(safeAccounts('')),busy=$state(true),error=$state(''),identity=$state(''),filters=$state<Filters>({...defaults,kind:'chess'}),dimension=$state('opening'),seriesKey=$state('');
 let population=$state<Population>('personal'),opponents=$state.raw<Opponent[]>([]);
 let full=$derived(personalStats(games,accounts));
 let rows=$derived(indexLibrary(full.eligible,accounts));
 let years=$derived(libraryYears(rows));
 let selectedAccount=$derived(accounts.find(account=>JSON.stringify([account.source,account.username])===identity));
 let scoped=$derived(identity?rows.filter(row=>selectedAccount&&
  (selectedAccount.source==='any'||selectedAccount.source===row.game.source)&&
  (row.side==='white'?row.game.white:row.game.black).toLowerCase()===selectedAccount.username.toLowerCase()):rows);
 let restoredHistory=false;
 snapshot({
  id:'statistics-history-v2',
  capture:()=>({population,groupSelection,drillPage,groupPage,opening,seriesKey,identity,filters:{...filters},from,to,priorFrom,priorTo,dimension,groupQuery}),
  restore(view:{population?:Population;groupSelection:string;drillPage:number;groupPage:number;opening:string;seriesKey:string;identity:string;filters:Filters;from:string;to:string;priorFrom:string;priorTo:string;dimension:string;groupQuery:string}){
   restoredHistory=true;population=view.population&&Object.hasOwn(populations,view.population)?view.population:'personal';
   ({groupSelection,drillPage,groupPage,opening,seriesKey,identity,filters,from,to,priorFrom,priorTo,dimension,groupQuery}=view);
  }
 });
 let categoryRows=$derived(scoped.map(row=>({row,category:classifyGame(row.game,accounts,opponents)})));
 let populationRows=$derived(categoryRows.filter(r=>populationIncludes(r.category,population)).map(r=>r.row));
 let excluded=$derived(categoryRows.length-populationRows.length);
 let uncertain=$derived(categoryRows.filter(r=>r.category==='unknown').length);
 let baseMatching=$derived(filterLibrary(populationRows,filters));
 let matching=$derived(dateRange(baseMatching,from,to));
 let comparison=$derived(comparePeriods(baseMatching,from,to,priorFrom,priorTo));
 let stats=$derived(personalStats(matching.map(r=>r.game),accounts));
 let series=$derived(stats.ratings.find(r=>r.key===seriesKey)??stats.ratings[0]);
 let groups=$derived(breakdown(matching,dimension));
 let groupQuery=$state(''),groupPage=$state(0);
 let visibleGroups=$derived(groups.filter(g=>g.key.toLowerCase().includes(groupQuery.trim().toLowerCase())));
 let groupPageCount=$derived(Math.max(1,Math.ceil(visibleGroups.length/50)));
 let groupPageIndex=$derived(Math.min(groupPage,groupPageCount-1));
 let groupRows=$derived(visibleGroups.slice(groupPageIndex*50,(groupPageIndex+1)*50));
 let chosen=$derived(groups.find(g=>g.key===groupSelection));
 let detailPage=$derived(Math.min(drillPage,Math.max(0,Math.ceil((chosen?.rows.length??0)/25)-1)));
 let detailRows=$derived(chosen?.rows.slice(detailPage*25,(detailPage+1)*25)??[]);
 let openingGroups=$derived(breakdown(matching,'opening'));
 let activeOpening=$derived(openingGroups.some(g=>g.key===opening)?opening:openingGroups[0]?.key??'');
 let trend=$derived(openingTrend(matching,activeOpening));
 let milestones=$derived(series?ratingSummary(series.days):null);
 function inspectGroup(key:string){groupSelection=key;drillPage=0;}

 function pct(c:Counts,metric=score){const n=metric(c);return n===null?'—':(n*100).toFixed(1)+'%';}
 function csvCell(v:unknown){let s=String(v??'');if(/^[\s]*[=+@\-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
 function exportCsv(search=false){
  const accountScope=identity||JSON.stringify(accounts.map(a=>[a.source,a.username]));
  const scope=[dimension,accountScope,filters.kind,filters.source,filters.speed,filters.side,filters.year,from,to,filters.mode,search?groupQuery.trim():'',population];
  const lines=[
   ['Group','Games','Wins','Draws','Losses','Unknown','Score %','Completed','Win rate %','Group by','Accounts','Type','Source','Speed','Colour','Year','From','Through','Play mode','Group search','Population'],
   ...(search?visibleGroups:groups).map(({key,counts:c})=>[key,c.games,c.wins,c.draws,c.losses,c.unknown,pct(c),completed(c),pct(c,winRate),...scope])
  ];
  const url=URL.createObjectURL(new Blob(['\uFEFF'+lines.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='chess-statistics-'+dimension+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 async function refresh(){busy=true;error='';try{accounts=safeAccounts(readAccounts());opponents=readOpponents();if(identity&&!accounts.some(a=>JSON.stringify([a.source,a.username])===identity))identity='';games=await readLibraryIndex();libraryRevision++;}catch(e){games=[];error=String(e);}finally{busy=false;}}
 onMount(()=>{
  // refresh reads account identities synchronously before loading the library.
  void refresh();
  const saved=statisticsView(accounts.map(a=>JSON.stringify([a.source,a.username])));
  if(saved&&!restoredHistory)({filters,from,to,priorFrom,priorTo,dimension,groupQuery}=saved);
  function remember(){rememberView('statistics',{filters,identity,from,to,priorFrom,priorTo,dimension,groupQuery});}
  window.addEventListener('pagehide',remember);
  return ()=>{window.removeEventListener('pagehide',remember);remember();};
 });
</script>
<svelte:head><title>Statistics | OpenChessTrainer</title></svelte:head>
<section class="stats-page">
 <header><div><h1>Statistics</h1><p>Your recorded chess results and rating history.</p></div><button disabled={busy} onclick={refresh}>Refresh</button></header>
 {#if error}<p role="alert">{error}</p>{/if}
 {#if busy}<p role="status">Reading game library…</p>{:else}
 <p class="muted">{full.audit.libraryRecords} library records · {full.eligible.length} unique matching standard chess games. Excludes {full.audit.duplicates} duplicates, {full.audit.checkers} checkers, {full.audit.unsupported} unsupported, {full.audit.unmatched} unmatched and {full.audit.ambiguous} ambiguous records.</p>
 {#if !accounts.length}<p>Add your <a href={base+'/accounts'}>account identities</a> and <a href={base+'/my-games'}>import games</a> to see personal results.</p>{/if}
 <section class="panel"><label>Game population<select aria-label="Game population" bind:value={population}>{#each Object.entries(populations) as [value,label]}<option {value}>{label}</option>{/each}</select></label>
 <p class="muted">{excluded} games excluded by population · {uncertain} with unknown rated/opponent classification in this account scope. Personal excludes identified friends, bots, local games and explicit casual games; unknown historical games remain included unless you choose Explicitly rated only. <a href={base+'/community'}>Manage friends and bots</a>.</p></section>
 <section class="panel filters"><label>Account<select bind:value={identity}><option value="">All identified accounts</option>{#each accounts as a}<option value={JSON.stringify([a.source,a.username])}>{a.source} · {a.username}</option>{/each}</select></label>
 <label>Play mode<select aria-label="Play mode" bind:value={filters.mode}>{#each Object.entries(playModes) as [value,label]}<option {value}>{label}</option>{/each}</select></label>
 <label>Source<select bind:value={filters.source}>{#each ['all','chess.com','lichess','pgn','local'] as v}<option value={v}>{v}</option>{/each}</select></label>
 <label>Time control<select bind:value={filters.speed}>{#each ['all','bullet','blitz','rapid','classical','daily','unknown'] as v}<option value={v}>{v}</option>{/each}</select></label>
 <label>Colour<select bind:value={filters.side}>{#each ['all','white','black'] as v}<option value={v}>{v}</option>{/each}</select></label>
 <label>Year<select aria-label="Year" bind:value={filters.year}><option value="all">All years</option>{#each years as y}<option value={y}>{y}</option>{/each}<option value="undated">Undated</option></select></label>
 <label>From date<input type="date" bind:value={from}/></label><label>Through date<input type="date" bind:value={to}/></label><button onclick={()=>{population='personal';identity='';filters={...defaults,kind:'chess'};from='';to='';priorFrom='';priorTo='';groupSelection='';drillPage=0;groupQuery='';groupPage=0;}}>Reset filters</button></section>
 {#if from&&to&&from>to}<p role="alert">Start date must not be later than end date.</p>{/if}<div class="metrics">{#each [['Personal games',stats.totals.games],['Completed',completed(stats.totals)],['Unfinished / unknown',stats.totals.unknown],['Wins',stats.totals.wins],['Draws',stats.totals.draws],['Losses',stats.totals.losses],['Win rate',pct(stats.totals,winRate)],['Score rate',pct(stats.totals)]] as metric}<div class="panel metric"><span>{metric[0]}</span><strong>{metric[1]}</strong></div>{/each}</div>
 <p class="muted">{matching.filter(row=>!row.date).length} matching games have unknown dates. {matching.filter(row=>row.speed==='unknown').length} have unknown time controls. Games between saved identities stay excluded in individual account views.</p>
 <p class="muted">Play mode comes from local game settings. Imports and older games without a recorded mode are unknown.</p>
 <p class="muted">Win rate = wins ÷ completed results. Score = (wins + half draws) ÷ completed results. {stats.totals.unknown} unknown or incomplete results excluded from both rates.</p>
 <details class="panel compare-panel" open={!!(priorFrom||priorTo)}><summary><h2>Compare date ranges</h2></summary><p class="muted">Uses the same population, account, source, play mode, time control, colour and year filters. Set both dates in the main filters above, then a comparison period below. Undated games are excluded.</p><div class="filters"><label>Comparison from<input type="date" bind:value={priorFrom}/></label><label>Comparison through<input type="date" bind:value={priorTo}/></label></div>{#if comparison}<div class="table-wrap"><table><thead><tr><th>Period</th><th>Games</th><th>W</th><th>D</th><th>L</th><th>Score</th></tr></thead><tbody>{#each [['Selected period',comparison.current],['Comparison period',comparison.previous]] as [label,c]}<tr><td>{label as string}</td><td>{(c as Counts).games}</td><td>{(c as Counts).wins}</td><td>{(c as Counts).draws}</td><td>{(c as Counts).losses}</td><td>{pct(c as Counts)}</td></tr>{/each}</tbody></table></div><p>Score difference: {comparison.delta===null?'Not enough completed results':(comparison.delta>=0?'+':'')+comparison.delta.toFixed(1)+' percentage points'}</p>{:else}<p class="muted">Enter two valid date ranges to compare.</p>{/if}</details>
 <section class="panel"><h2>Rating history</h2><p class="muted">Platform, account and time control remain separate. Ratings are recorded game-header values, not live account ratings.</p>{#if series}<label>Rating series<select bind:value={seriesKey}><option value="">Automatic</option>{#each stats.ratings as r}<option value={r.key}>{r.source} · {r.username} · {r.speed}</option>{/each}</select></label>{#if milestones}<div class="metrics"><div class="panel metric"><span>Peak observed · {milestones.peak.date}</span><strong>{milestones.peak.max}</strong></div><div class="panel metric"><span>Latest daily average · {milestones.last.date}</span><strong>{milestones.last.average}</strong></div><div class="panel metric"><span>Change in daily average</span><strong>{milestones.change>0?'+':''}{milestones.change}</strong></div><div class="panel metric"><span>Recorded games</span><strong>{milestones.observations}</strong></div></div>{/if}{#key series.key}<RatingChart days={series.days}/>{/key}<p class="muted">Line = daily average; vertical marks = daily recorded range. Change compares first and last observed daily averages, not a live or post-game rating.</p><div class="table-wrap"><table><thead><tr><th>Date</th><th>Average</th><th>Low</th><th>High</th><th>Games</th></tr></thead><tbody>{#each [...series.days].reverse().slice(0,90) as d}<tr><td>{d.date}</td><td>{d.average}</td><td>{d.min}</td><td>{d.max}</td><td>{d.games}</td></tr>{/each}</tbody></table></div>{:else}<p>No rating data in this selection.</p>{/if}</section>
 <section class="panel"><div class="row"><h2>Results breakdown</h2><label>Group by<select aria-label="Group by" bind:value={dimension} onchange={()=>{groupSelection='';drillPage=0;groupQuery='';groupPage=0;}}>{#each dimensions as v}<option value={v}>{v}</option>{/each}</select></label><button disabled={!groups.length} onclick={()=>exportCsv()}>Export CSV</button>{#if groupQuery.trim()}<button disabled={!visibleGroups.length} onclick={()=>exportCsv(true)}>Export matching groups</button>{/if}</div><div class="row"><label>Find a group<input aria-label="Find a group" type="search" bind:value={groupQuery} oninput={()=>groupPage=0} placeholder="Search group names"/></label><p class="muted">{visibleGroups.length} / {groups.length} groups · CSV exports all groups</p></div><div class="table-wrap"><table><thead><tr><th>{dimension}</th><th>Games</th><th>W</th><th>D</th><th>L</th><th>Unknown</th><th>Score</th></tr></thead><tbody>{#each groupRows as g (g.key)}{@const c=g.counts}<tr><td><button class="group-link" aria-pressed={groupSelection===g.key} onclick={()=>inspectGroup(g.key)}>{g.key}</button></td><td>{c.games}</td><td>{c.wins}</td><td>{c.draws}</td><td>{c.losses}</td><td>{c.unknown}</td><td>{pct(c)}</td></tr>{:else}<tr><td colspan="7">No matching groups.</td></tr>{/each}</tbody></table></div><div class="row group-pagination"><button disabled={groupPageIndex===0} onclick={()=>groupPage=groupPageIndex-1}>Previous groups</button><span>Page {groupPageIndex+1} / {groupPageCount}</span><button disabled={groupPageIndex+1>=groupPageCount} onclick={()=>groupPage=groupPageIndex+1}>Next groups</button></div></section>
 {#if chosen}<section class="panel"><div class="row"><h2>Games · {chosen.key}</h2><button onclick={()=>{groupSelection='';drillPage=0;}}>Close game list</button></div><p>{chosen.rows.length} matching games</p><div class="table-wrap"><table><thead><tr><th>Date</th><th>Opponent</th><th>Rating</th><th>Side</th><th>Result</th><th>Review</th></tr></thead><tbody>{#each detailRows as r (r.game.id)}<tr><td>{r.date||'Undated'}</td><td>{r.side==='white'?r.game.black:r.game.white}</td><td>{opponentRating(r)??'—'}</td><td>{r.side}</td><td>{r.result}</td><td><a href={base+'/analysis?game='+encodeURIComponent(r.game.id)+'&side='+r.side}>Analyze</a></td></tr>{/each}</tbody></table></div><div class="row"><button disabled={detailPage===0} onclick={()=>drillPage=detailPage-1}>Previous games</button><span>Page {detailPage+1} / {Math.ceil(chosen.rows.length/25)}</span><button disabled={(detailPage+1)*25>=chosen.rows.length} onclick={()=>drillPage=detailPage+1}>Next games</button></div></section>{/if}
 <section class="panel"><h2>Opening performance over time</h2>{#if openingGroups.length}<label>Opening<select value={activeOpening} onchange={e=>opening=e.currentTarget.value}>{#each openingGroups as g}<option value={g.key}>{g.key}</option>{/each}</select></label><div class="table-wrap"><table><thead><tr><th>Month</th><th>Games</th><th>Score</th><th>Score distribution</th></tr></thead><tbody>{#each trend as g}<tr><td>{g.key}</td><td>{g.counts.games}</td><td>{pct(g.counts)}</td><td><div class="score-track"><div class="score-fill" style:width={((score(g.counts)??0)*100)+'%'}></div></div></td></tr>{:else}<tr><td colspan="4">No dated games in this opening.</td></tr>{/each}</tbody></table></div><p class="muted">Based on saved opening tags and completed results; sample size matters. No engine-quality inference.</p>{:else}<p>No openings in this selection.</p>{/if}</section>
 <AnalysisCoverage rows={matching} revision={libraryRevision}/>
 <EnginePerformance rows={matching} libraryRows={rows} revision={libraryRevision}/>
 <section class="panel"><h2>Investigate your results</h2><div class="row"><a href={base+'/my-games'}>Game library</a><a href={base+'/personal-explorer'}>Opening explorer</a><a href={base+'/bulk-analysis'}>Engine insights</a><a href={base+'/dashboard'}>Training dashboard</a></div></section>
 {/if}
</section>
<style>
 .stats-page{max-width:1200px;margin:auto;min-width:0}
 header,.row{display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:space-between}
 h1{font-size:26px;margin:4px 0}h2{font-size:18px;margin:4px 0 10px}p{line-height:1.45;margin:6px 0 12px}.muted{font-size:13px;color:var(--text-dim)}
 .panel{background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:14px;min-width:0;margin:12px 0}
 .filters{display:flex;align-items:end;gap:8px;flex-wrap:wrap}label{display:grid;gap:4px;font-size:13px;min-width:0;max-width:100%}
 select,button,input{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%;min-width:0}
 .compare-panel summary{cursor:pointer;min-height:36px;align-content:center}
 .compare-panel summary h2{display:inline;margin:0}
 .compare-panel[open] summary{margin-bottom:10px}
 .metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px}.metric{display:grid;gap:6px;margin:0}.metric span{color:var(--text-dim);font-size:13px}.metric strong{font-size:24px;font-variant-numeric:tabular-nums}
 .table-wrap{max-width:100%;overflow:auto;max-height:420px}table{width:100%;border-collapse:collapse;font-size:14px;text-align:left;font-variant-numeric:tabular-nums}th,td{padding:8px;border-bottom:1px solid var(--border)}th{position:sticky;top:0;background:var(--panel-raised)}a{color:var(--accent)}
 @media(max-width:500px){.panel{padding:10px}.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
.group-link{text-align:left;padding:4px 8px;overflow-wrap:anywhere}.group-link[aria-pressed=true]{border-color:var(--accent)}.score-track{height:10px;min-width:64px;background:var(--panel-raised);border-radius:4px;overflow:hidden}.score-fill{height:100%;background:var(--accent)}
.group-pagination{margin-top:8px;font-size:13px}
</style>
