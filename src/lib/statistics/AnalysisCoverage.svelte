<script lang="ts">
 import {onDestroy} from 'svelte';
 import {base} from '$lib/base';
 import {readGame} from '$lib/personal-history/storage';
 import {readProviderAnalyses} from '$lib/personal-history/provider-analysis-storage';
 import {readReportsForGames} from '$lib/bulk-analysis/storage';
 import type {LibraryRow} from '$lib/personal-history/library';
 import {scanCoverage,summarizeCoverage,statuses,type CoverageRow,type CoverageStatus} from './analysis-coverage';
 let {rows,revision}:{rows:LibraryRow[];revision:number}=$props();
 let result=$state.raw<CoverageRow[]>([]),loadedScope=$state.raw<LibraryRow[]|null>(null),loadedRevision=$state(-1),busy=$state(false),message=$state(''),done=$state(0),total=$state(0),choice=$state<CoverageStatus>('pending'),page=$state(0);
 let generation=0,alive=true;
 const current=$derived(loadedScope===rows&&loadedRevision===revision);
 const summary=$derived(summarizeCoverage(current?result:[]));
 const matching=$derived(current?result.filter(r=>r.status===choice):[]);
 const labels=$derived(new Map(rows.map(r=>[r.game.id,r.game])));
 const visible=$derived(matching.slice(page*25,(page+1)*25));
 async function scan(){
  const scope=rows,version=revision,token=++generation;
  const cancelled=()=>!alive||token!==generation||scope!==rows||version!==revision;
  busy=true;loadedScope=null;result=[];done=0;total=scope.length;page=0;message='Checking saved analysis…';
  try{
   const coverage=await scanCoverage(scope.map(r=>r.game.id),{readGames:ids=>Promise.all(ids.map(readGame)),readReports:readReportsForGames,readProvider:readProviderAnalyses},cancelled,(n,t)=>{if(!cancelled()){done=n;total=t;}});
   if(!cancelled()){result=coverage;loadedScope=scope;loadedRevision=version;choice='pending';message='Coverage checked for '+coverage.length+' selected games. No data changed.';}
  }catch(e){if(!cancelled())message='Unable to check coverage: '+String(e);}
  finally{if(alive&&token===generation){busy=false;if(cancelled())message='Selection changed. Check coverage again.';}}
 }
 function cancel(){generation++;busy=false;loadedScope=null;message='Coverage check cancelled. No data changed.';}
 onDestroy(()=>{alive=false;generation++;});
</script>
<section class="panel" aria-labelledby="coverage-heading">
 <div class="row"><h2 id="coverage-heading">Analysis coverage</h2><button onclick={scan} disabled={busy||!rows.length}>Check analysis coverage</button>{#if busy}<button onclick={cancel}>Cancel coverage check</button>{/if}</div>
 <p class="muted">Follows the current Statistics filters. Checks saved local reports at any search budget and existing PGN evaluations. No engine searches, uploads or network requests.</p>
 {#if busy}<progress max={Math.max(1,total)} value={done}></progress><p>{done} / {total} checked</p>{/if}
 <p role="status">{message}</p>
 {#if current}
 <div class="metrics">{#each Object.entries(statuses) as [key,label]}<div><span>{label}</span><strong data-coverage={key}>{summary.counts[key as CoverageStatus]}</strong></div>{/each}</div>
 <p>{summary.total} selected games · {summary.annotations} contain saved PGN evaluations (may overlap local reports).</p>
 <p class="muted">Each game is counted once above. Local reports take priority. Complete PGN coverage includes the starting position and every main-line move; missing positions are partial. PGN scores are not certified local engine reports or accuracy statistics. {summary.invalidSidecars} invalid annotation sidecars · {summary.invalidReports} games with no verified report despite stored reports.</p>
 <label>Show games <select aria-label="Coverage category" bind:value={choice} onchange={()=>page=0}>{#each Object.entries(statuses) as [key,label]}<option value={key}>{label}</option>{/each}</select></label>
 <div class="table-wrap"><table><thead><tr><th>Game</th><th>Saved analysis</th><th>Review</th></tr></thead><tbody>{#each visible as row (row.id)}{@const g=labels.get(row.id)}<tr><td>{g?.white??'Unknown'} – {g?.black??'Unknown'}<br/><small>{g?.date||'Undated'} · {g?.source??''}</small></td><td>{row.quality?row.quality+' ms local report':statuses[row.status]}{#if row.positions}<br/><small>{row.positions}/{row.total} PGN positions</small>{/if}</td><td><a href={base+'/my-games#'+new URLSearchParams({game:row.id})}>Open game</a></td></tr>{:else}<tr><td colspan="3">No games in this category.</td></tr>{/each}</tbody></table></div>
 {#if matching.length>25}<div class="row"><button disabled={page===0} onclick={()=>page--}>Previous coverage games</button><span>Page {page+1} / {Math.ceil(matching.length/25)}</span><button disabled={(page+1)*25>=matching.length} onclick={()=>page++}>Next coverage games</button></div>{/if}
 <p><a href={base+'/bulk-analysis'}>Run local analysis</a> · <a href={base+'/my-games'}>Retrieve available Lichess annotations from individual games</a></p>
 {:else if !busy&&loadedScope}<p>Selection changed. Check coverage again for the current filters.</p>{/if}
</section>
<style>
 .panel{background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:14px;margin:12px 0;min-width:0}
 .row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}h2{font-size:18px;margin:4px 0}.muted,small{font-size:13px;color:var(--text-dim)}
 .metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:12px}.metrics div{display:grid;gap:6px}.metrics strong{font-size:24px}label{display:grid;gap:4px;margin:8px 0;max-width:320px}
 button,select{font:inherit;color:inherit;background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%}progress{width:100%}
 .table-wrap{overflow:auto;max-width:100%}table{border-collapse:collapse;width:100%;text-align:left}td,th{border-bottom:1px solid var(--border);padding:8px}td{overflow-wrap:anywhere}a{color:var(--accent)}
</style>
