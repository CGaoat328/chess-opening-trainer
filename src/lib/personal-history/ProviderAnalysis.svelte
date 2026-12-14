<script lang="ts">
 import {onMount,onDestroy} from 'svelte';
 import type {Game} from './history';
 import {analysisCoverage,evaluationLabel,lichessGameId,fetchProviderAnalysis,validatedProviderCoverage,type AnalysisCoverage,type ProviderAnalysis} from './provider-analysis';
 import {readProviderAnalysis,saveProviderAnalysis} from './provider-analysis-storage';
 let {game,ply,download}:{game:Game;ply:number;download:(name:string,text:string)=>void}=$props();
 let original=$state.raw<AnalysisCoverage|null>(null),remote=$state.raw<AnalysisCoverage|null>(null),row=$state.raw<ProviderAnalysis|null>(null),message=$state(''),busy=$state(false),alive=true;
 let controller:AbortController|undefined;
 const shown=$derived(remote??original);
 const canRefresh=$derived(!!lichessGameId(game));
 onMount(()=>{
  try{original=analysisCoverage(game.pgn);}catch{message='This PGN could not be parsed for evaluation coverage.';}
  if(canRefresh){void readProviderAnalysis(game.id).then(async saved=>{
   if(!saved)return;
   const coverage=await validatedProviderCoverage(game,saved);
   if(alive&&!busy&&!row){remote=coverage;row=saved;}
  }).catch(()=>{if(alive&&!busy&&!row)message='Saved provider annotation unavailable; original retained.';});}
 });
 onDestroy(()=>{alive=false;controller?.abort();});
 async function refresh(){
  if(busy||!canRefresh)return;
  busy=true;message='Checking existing Lichess analysis…';
  controller=new AbortController();
  try{
   const fetched=await fetchProviderAnalysis(game,controller.signal);
   const coverage=await validatedProviderCoverage(game,fetched);
   controller.signal.throwIfAborted();
   // A less complete refresh must not displace better existing coverage.
   if(coverage.count<(shown?.count??0))throw Error('New annotations cover fewer positions. Existing analysis retained.');
   await saveProviderAnalysis(fetched);
   if(alive){row=fetched;remote=coverage;message='Lichess annotations saved separately. Original game unchanged.';}
  }catch(e){if(alive)message=String(e);}
  finally{if(alive)busy=false;controller=undefined;}
 }
</script>
{#if canRefresh||shown?.count}
 <details class="provider-analysis">
  <summary>Existing PGN evaluations{shown?' · '+shown.count+'/'+shown.evaluations.length+' positions':''}</summary>
  <p>Source: {remote?'Lichess annotation download':canRefresh?'Original Lichess PGN':'Original PGN (provider unverified)'}. Values use White's perspective. Coverage is not a verified Stockfish report and does not change local weakness statistics.</p>
  {#if shown}
   <p>Current position: <strong>{evaluationLabel(shown.evaluations[ply])}</strong> · {shown.count===0?'No evaluations':shown.count===shown.evaluations.length?'Full position coverage':'Partial position coverage'}</p>
   {#if shown.count}<details><summary>Position evaluations</summary><div class="eval-list">{#each shown.evaluations as e,i}<span>#{i}: {evaluationLabel(e)}</span>{/each}</div></details>{/if}
  {/if}
  {#if canRefresh}
   <button onclick={refresh} disabled={busy}>Retrieve existing Lichess analysis</button>
   {#if busy}<button onclick={()=>controller?.abort()}>Cancel retrieval</button>{/if}
   <p>Read-only public game request; does not ask Lichess to run new analysis. Refresh one selected game at a time.</p>
  {/if}
  {#if row}<button onclick={()=>download('lichess-annotated-game.pgn',row!.pgn)}>Download retrieved annotated PGN</button>{/if}
  {#if message}<p role="status">{message}</p>{/if}
 </details>
{/if}
<style>
 .provider-analysis{border:1px solid var(--border);padding:8px;border-radius:6px;margin:10px 0;min-width:0}
 summary{cursor:pointer;font-weight:600}.eval-list{display:flex;flex-wrap:wrap;gap:8px;max-height:180px;overflow:auto}
 button{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%}
 p{overflow-wrap:anywhere}
</style>
