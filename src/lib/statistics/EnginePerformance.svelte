<script lang="ts">
 import {downloadStatistics} from './csv';
 import {onDestroy} from 'svelte';
 import {base} from '$lib/base';
 import {readGame} from '$lib/personal-history/storage';
 import {readReportsForGames} from '$lib/bulk-analysis/storage';
 import {verifiedReports} from '$lib/bulk-analysis/verified';
 import type {SavedReport,Quality} from '$lib/bulk-analysis/model';
 import type {LibraryRow} from '$lib/personal-history/library';
 import {prepareReview,applyReview,type ReviewPack} from './targeted-review';
 import {editOrganization} from '$lib/game-organization/storage';
 import {tacticalEvidence} from './tactical-evidence';
 import {engineMetrics,MOVE_GRADES,type MoveMetrics,type ErrorExample,type Group} from './engine-metrics';
 const gradeLabels={great:'Great',best:'Best',excellent:'Excellent',good:'Good',inaccuracy:'Inaccuracies',miss:'Misses',mistake:'Mistakes',blunder:'Blunders'};
 let outcomeView=$state<'comebacks'|'lost'|'draws'|null>(null),outcomePage=$state(0);
 let outcomeGames=$derived.by(()=>outcomeView==='comebacks'?summary.comebackGames:outcomeView==='lost'?summary.lostAdvantageGames:outcomeView==='draws'?summary.savedDrawGames:[]);
 function exportOutcomes(){
  if(!outcomeView||!outcomeGames.length)return;
  downloadStatistics([
   ['Outcome group','Search ms','Game ID','Date','Opponent','Player side','Result','Ply before move','FEN','Local analysis URL'],
   ...outcomeGames.map(g=>[outcomeView,quality,g.gameId,g.date,g.opponent,g.side,g.result,g.ply,g.fen,
    new URL(base+'/analysis?'+new URLSearchParams({game:g.gameId,ply:String(g.ply),fen:g.fen,side:g.side}),location.origin).href])
  ],'chess-'+outcomeView+'.csv');
 }
 function selectOutcome(view:'comebacks'|'lost'|'draws'){outcomeView=outcomeView===view?null:view;outcomePage=0;}
 let {rows,libraryRows,revision}:{rows:LibraryRow[];libraryRows:LibraryRow[];revision:number}=$props();
 let reported=$state.raw(new Set<string>());
 let saved=$state.raw<SavedReport[]>([]),loadedRevision=$state(-1),loadedQuality=$state<Quality|null>(null),loading=$state(false),message=$state(''),quality=$state<Quality>(100),dimension=$state<'phases'|'openings'|'numbers'|'months'>('phases');
 let selected=$state(''),alive=true,token=0;
 let summary=$derived(engineMetrics(rows,loadedRevision===revision&&loadedQuality===quality?saved:[],quality));
 $effect(()=>{const max=Math.max(0,Math.ceil(outcomeGames.length/20)-1);if(outcomePage>max)outcomePage=max;});
 let ownedRows=$derived([...new Map(rows.filter(row=>row.game.variant!=='checkers'&&(row.side==='white'||row.side==='black')).map(row=>[row.game.id,row])).values()]);
 let invalid=$derived(Math.max(0,ownedRows.filter(row=>reported.has(row.game.id)).length-summary.covered));
 let tacticalOpen=$state(false);
 let tactics=$derived.by(()=>{
  if(!tacticalOpen||loadedRevision!==revision||loadedQuality!==quality)return null;
  const byId=new Map(saved.map(r=>[r.gameId,r]));
  return tacticalEvidence(ownedRows.flatMap(row=>{const report=byId.get(row.game.id);return report&&(row.side==='white'||row.side==='black')?[{saved:report,color:row.side}]:[];}));
 });
 function evidence(e:ErrorExample,after=false){
  return base+'/analysis?'+new URLSearchParams({
   game:e.gameId,ply:String(e.ply+(after?1:0)),fen:after?e.after:e.before,side:e.side
  });
 }
 let groups=$derived(summary[dimension]);
 let chosen=$derived(groups.find(g=>g.key===selected));
 let prepared=$state.raw<ReviewPack|null>(null),reviewBusy=$state(false),reviewMessage=$state(''),preparedGroup=$state.raw<Group|null>(null);
 const reviewCurrent=$derived(!!prepared&&preparedGroup===chosen&&loadedRevision===revision&&loadedQuality===quality);
 async function prepareExamples(){
  if(!chosen?.examples.length||reviewBusy)return;
  const group=chosen,budget=quality,version=revision;reviewBusy=true;prepared=null;preparedGroup=null;reviewMessage='';
  try{const pack=await prepareReview(group.key,budget,group.examples,readGame);if(!alive||group!==chosen||version!==revision||budget!==quality)return;prepared=pack;preparedGroup=group;reviewMessage='Review collection prepared. No games changed.';}
  catch(e){if(alive)reviewMessage=String(e);}finally{if(alive)reviewBusy=false;}
 }
 async function saveReview(){
  if(!reviewCurrent||!prepared||reviewBusy)return;
  const pack=prepared;reviewBusy=true;
  try{await editOrganization(async data=>{if(!reviewCurrent||prepared!==pack)throw Error('Selection changed. Prepare again.');await applyReview(data,pack,readGame);if(!reviewCurrent||prepared!==pack)throw Error('Selection changed. Prepare again.');});if(alive)reviewMessage='Review collection saved in My Games.';}
  catch(e){if(alive)reviewMessage=String(e);}finally{if(alive)reviewBusy=false;}
 }
 function exportReview(){
  if(!reviewCurrent||!prepared)return;
  const url=URL.createObjectURL(new Blob([prepared.pgn],{type:'application/x-chess-pgn'}));const a=document.createElement('a');a.href=url;a.download='targeted-review.pgn';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function pct(n:number,d:number){return d?(100*n/d).toFixed(1)+'%':'—';}
 function avg(n:number,d:number){return d?(n/d).toFixed(1):'—';}
 function cp(g:MoveMetrics){return avg(g.cpLoss,g.cpPairs);}
 async function load(){
  outcomeView=null;outcomePage=0;
  const job=++token,version=revision,budget=quality;loading=true;message='';saved=[];loadedRevision=-1;loadedQuality=null;
  try{
   const ids=[...new Set(libraryRows.map(r=>r.game.id))],valid:SavedReport[]=[],candidates=new Set<string>();
   for(let i=0;i<ids.length;i+=64){
    if(!alive||job!==token||version!==revision||budget!==quality)return;
    const batch=ids.slice(i,i+64),stored=await readReportsForGames(batch,budget);
    const present=[...new Set(stored.map(r=>r.gameId))];
    for(const id of present)candidates.add(id);
    for(let j=0;j<present.length;j+=16){
     if(!alive||job!==token||version!==revision||budget!==quality)return;
     const subset=present.slice(j,j+16),keys=new Set(subset),games=(await Promise.all(subset.map(readGame))).filter(g=>g!==undefined);
     valid.push(...await verifiedReports(games,stored.filter(r=>keys.has(r.gameId)),()=>!alive||job!==token||version!==revision||budget!==quality));
    }
    if(alive&&job===token)message='Checking saved reports · '+Math.min(i+64,ids.length)+' / '+ids.length+' games';
   }
   if(alive&&job===token){if(version!==revision||budget!==quality){message='Library or search budget changed. Load analysis again.';return;}saved=valid;reported=candidates;loadedRevision=version;loadedQuality=budget;message='Saved analysis verified against original game records.';}
  }catch(e){if(alive&&job===token)message='Could not load analysis: '+String(e);}
  finally{if(alive&&job===token){loading=false;if(version!==revision||budget!==quality)message='Library or search budget changed. Load analysis again.';}}
 }
 function cancel(){token++;loading=false;message='Report check cancelled. No data changed.';}
 function changeQuality(){outcomeView=null;outcomePage=0;cancel();saved=[];loadedRevision=-1;loadedQuality=null;selected='';message='Load saved analysis for this search budget.';}
 onDestroy(()=>{alive=false;token++;});
</script>
<section class="panel">
 <div class="row"><h2>Engine performance</h2><button onclick={load} disabled={loading}>{loading?'Checking reports…':'Load saved analysis'}</button>{#if loading}<button onclick={cancel}>Cancel report check</button>{/if}</div>
 <p class="muted">Uses existing Stockfish reports only. No new engine searches. Results follow the Statistics filters. <a href={base+'/bulk-analysis'}>Analyze more games</a> or <a href={base+'/personal-puzzles'}>practise recorded mistakes</a>.</p>
 <p role="status">{message}</p>
 <label>Search budget per position <select aria-label="Search budget per position" bind:value={quality} onchange={changeQuality}><option value={100}>Quick (100 ms)</option><option value={300}>Standard (300 ms)</option><option value={800}>Deep (800 ms)</option></select></label>
 {#if loadedRevision===revision&&loadedQuality===quality}
  <div class="metrics"><div><span>Verified coverage</span><strong>{summary.covered}/{summary.eligible}</strong></div><div><span>Graded own moves</span><strong>{summary.total.moves}</strong></div><div><span>Serious error rate</span><strong>{pct(summary.total.errors,summary.total.moves)}</strong></div><div><span>Mean centipawn loss</span><strong>{cp(summary.total)}</strong></div><div><span>Mean move accuracy</span><strong>{avg(summary.total.accuracySum,summary.total.moves)}</strong></div><div><span>Misses</span><strong>{summary.total.misses}</strong></div></div>
  <p class="muted">{summary.eligible-summary.covered-invalid} games have no saved report at this budget. {invalid} saved reports could not be verified.</p>
  <p class="muted">{summary.book} book moves and {summary.ungraded} unavailable/invalid own move evaluations excluded. Centipawn loss uses {summary.total.cpPairs} finite non-mate evaluation pairs only; improvements count as zero loss. Mean move accuracy is not the app's weighted game accuracy. Search budget and position classification affect results.</p>
  {#if summary.total.moves}
   <details class="analytics-detail"><summary>Move quality · {summary.total.errors} serious errors</summary>
    <div class="grade-list">{#each MOVE_GRADES as grade}<div><span>{gradeLabels[grade]}</span><progress max={summary.total.moves} value={summary.qualityCounts[grade]} aria-label={gradeLabels[grade]}></progress><strong>{summary.qualityCounts[grade]}</strong></div>{/each}<div><span>Book moves</span><span></span><strong>{summary.book}</strong></div></div>
    <p class="muted">App-defined classifications from verified engine reports. Great moves identify a critical best move. Possible sacrifices are separately identified as review candidates, not counted as confirmed brilliant moves.</p>
   </details>
   <details class="analytics-detail" bind:open={tacticalOpen}><summary>Tactics and notable moves</summary>
    {#if tactics}<p class="muted">{tactics.occurrences} observed serious-error occurrences across {tactics.positions} distinct practice positions. One primary theme per position; occurrences are not tactical opportunity rates.</p>
    {#each tactics.themes as theme (theme.theme)}<div class="tactic-group"><strong>{theme.label}</strong> · {theme.occurrences} occurrences · {theme.positions} positions
     {#each theme.examples as p (p.id)}<p><a href={base+'/analysis?'+new URLSearchParams({game:p.gameId,ply:String(p.ply),fen:p.fen,side:p.color})}>{p.played} → review original</a> · <a href={base+'/personal-puzzles?'+new URLSearchParams({theme:p.theme})}>Practise theme</a></p>{/each}
    </div>{:else}<p>No classified mistake positions at this search budget.</p>{/each}
    <h4>Possible brilliant-move candidates ({tactics.sacrifices.length})</h4><p class="muted">Conservative best-move material-sacrifice heuristic, using the saved opponent reply and runner-up evaluation. A candidate may be temporary or forced material loss; not an official Chess.com grade or proof of a sound sacrifice. Review deeper before celebrating it.</p>
    {#each tactics.sacrifices.slice(0,20) as c (c.gameId+'|'+c.ply)}<p><a href={base+'/analysis?'+new URLSearchParams({game:c.gameId,ply:String(c.ply),fen:c.fen,side:c.side})}>{c.san} · {c.reply}</a> · {c.concession} net material points conceded after reply</p>{:else}<p>No candidates meet this rule in the selected analysis.</p>{/each}
    {#if tactics.sacrifices.length>20}<p class="muted">Showing first 20 of {tactics.sacrifices.length} candidates.</p>{/if}{/if}
   </details>
   <h3>Comebacks and conversion</h3>
   <div class="metrics outcome-metrics"><button aria-pressed={outcomeView==='comebacks'} onclick={()=>selectOutcome('comebacks')}><span>Wins from disadvantage</span><strong>{summary.disadvantage.wins}</strong><small>View games</small></button><button aria-pressed={outcomeView==='lost'} onclick={()=>selectOutcome('lost')}><span>Losses from advantage</span><strong>{summary.advantage.losses}</strong><small>View games</small></button><button aria-pressed={outcomeView==='draws'} onclick={()=>selectOutcome('draws')}><span>Draws from disadvantage</span><strong>{summary.savedDrawGames.length}</strong><small>View games</small></button></div>
   {#if outcomeView}<section aria-label="Outcome game evidence"><h4>{outcomeView==='comebacks'?'Wins from disadvantage':outcomeView==='lost'?'Losses from advantage':'Draws from disadvantage'}</h4>
   <p class="muted">First qualifying position on your turn in each game. Threshold: ±2 pawns or a mate evaluation. Open the actual saved game at that position.</p>
   {#if outcomeGames.length}<button onclick={exportOutcomes}>Export matching positions (CSV)</button>
    <p class="muted">Includes all {outcomeGames.length} matching games and opponent names. Analysis links require this local library.</p>{/if}
   {#each outcomeGames.slice(outcomePage*20,outcomePage*20+20) as game (game.gameId)}<p><a href={base+'/analysis?'+new URLSearchParams({game:game.gameId,ply:String(game.ply),fen:game.fen,side:game.side})}>{game.date||'Undated'} · vs {game.opponent} · Review position</a></p>{:else}<p>No matching games in the current results.</p>{/each}
   {#if outcomeGames.length>20}<div class="row"><button disabled={outcomePage===0} onclick={()=>outcomePage--}>Previous</button><span>{outcomePage*20+1}–{Math.min((outcomePage+1)*20,outcomeGames.length)} of {outcomeGames.length}</span><button disabled={(outcomePage+1)*20>=outcomeGames.length} onclick={()=>outcomePage++}>Next</button></div>{/if}
   </section>{/if}
   <h3>Performance breakdown</h3><label>Group engine performance by <select bind:value={dimension} onchange={()=>selected=''}><option value="phases">Game phase</option><option value="openings">Opening</option><option value="numbers">Move number</option><option value="months">Month</option></select></label>
   <div class="table"><table><thead><tr><th>Group</th><th>Moves</th><th>Errors</th><th>Error rate</th><th>Mean CPL</th><th>CP pairs</th><th>Mean accuracy</th></tr></thead><tbody>{#each groups as g (g.key)}<tr><td><button aria-pressed={selected===g.key} onclick={()=>selected=g.key}>{g.key}</button></td><td>{g.moves}</td><td>{g.errors}</td><td>{pct(g.errors,g.moves)}</td><td>{cp(g)}</td><td>{g.cpPairs}</td><td>{avg(g.accuracySum,g.moves)}</td></tr>{/each}</tbody></table></div>
   <p class="muted">Phase is a heuristic based on non-pawn material and elapsed plies; serious errors are saved miss, mistake and blunder classifications.</p>
   {#if chosen}<h3>Study examples · {chosen.key}</h3>{#each chosen.examples as e}<p>{e.san} · {e.quality} · model loss {e.loss.toFixed(1)} points · <a href={evidence(e)}>Study before move</a> · <a href={evidence(e,true)}>Study after move</a></p>{:else}<p>No serious errors in this group.</p>{/each}{#if chosen.examples.length}<div class="review-pack"><button disabled={reviewBusy} onclick={prepareExamples}>Prepare targeted review</button><p class="muted">Up to five highest-loss examples in this group. Uses the selected population and verified local report only.</p>{#if reviewCurrent&&prepared}<p>{prepared.name} · {prepared.items.length} positions. Save a game collection with exact bookmarks, or download a PGN starting at each mistake for a private study. The recorded move is not a puzzle solution.</p><div class="row"><button disabled={reviewBusy} onclick={saveReview}>Save review collection</button><button onclick={exportReview}>Download review PGN</button><a href={base+'/my-games'}>Open My Games</a></div>{/if}<p role="status">{reviewMessage}</p></div>{/if}{/if}
   <h3>Advantage conversion and recovery</h3><div class="metrics"><div><span>Won after observed advantage</span><strong>{summary.conversion===null?'—':(summary.conversion*100).toFixed(1)+'%'}</strong><small>{summary.advantage.wins} wins / {summary.advantage.wins+summary.advantage.draws+summary.advantage.losses} completed</small></div><div><span>Drew or won after disadvantage</span><strong>{summary.recovery===null?'—':(summary.recovery*100).toFixed(1)+'%'}</strong><small>{summary.disadvantage.wins+summary.disadvantage.draws} non-losses / {summary.disadvantage.wins+summary.disadvantage.draws+summary.disadvantage.losses} completed</small></div></div>
   <p class="muted">One observation per game in each category: at least one graded own turn at +200 or −200 centipawns, or a corresponding mate evaluation. Categories can overlap. Excludes unknown final results ({summary.advantage.unknown} advantage, {summary.disadvantage.unknown} disadvantage). These are descriptive outcomes, not proof of a forced win or loss.</p>
   <h3>Training suggestion</h3>{#if summary.recommendation}<p>Start by reviewing {summary.recommendation.key.toLowerCase()} mistakes: {summary.recommendation.errors} serious errors across {summary.recommendation.moves} graded moves. <a href={base+'/personal-puzzles'}>Practise mistakes</a>.</p>{:else}<p>No phase meets the minimum suggestion threshold of 20 graded moves and 3 serious errors. Build a larger analysis sample before prioritizing a phase.</p>{/if}
  {:else}<p>No graded own moves at this search budget. Select another budget or run bulk analysis.</p>{/if}
 {:else if !loading}<p>Load analysis to check report signatures against the original games.</p>{/if}
</section>
<style>
 .panel{background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:14px;margin:12px 0;min-width:0}.row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}h2{font-size:18px;margin:4px 0}h3{font-size:16px;margin:16px 0 8px}p{line-height:1.45;margin:8px 0}.muted,small{font-size:13px;color:var(--text-dim)}label{display:grid;gap:4px;font-size:13px;margin:8px 0;max-width:320px}button,select{font:inherit;color:inherit;background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%}button[aria-pressed=true]{border-color:var(--accent)}button:disabled{opacity:.5}.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}.metrics div{display:grid;gap:5px;background:var(--panel-raised);padding:10px;border-radius:6px}.metrics span{font-size:13px;color:var(--text-dim)}.metrics strong{font-size:22px;font-variant-numeric:tabular-nums}.table{overflow:auto;max-height:420px}table{border-collapse:collapse;width:100%;font-size:13px}th,td{padding:8px;border-bottom:1px solid var(--border);text-align:left}td button{text-align:left;overflow-wrap:anywhere}a{color:var(--accent)}
 .analytics-detail{margin:12px 0;border:1px solid var(--border);padding:10px;border-radius:8px}.analytics-detail summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:650}.grade-list{display:grid;gap:6px}.grade-list>div{display:grid;grid-template-columns:minmax(90px,1fr) minmax(40px,2fr) auto;gap:8px;align-items:center;font-size:13px}.grade-list progress{width:100%;height:10px;accent-color:var(--accent)}.outcome-metrics button{display:grid;gap:5px;text-align:left;min-height:88px}.outcome-metrics button strong{font-size:22px}.outcome-metrics button span{font-size:13px;color:var(--text-dim)}
</style>
