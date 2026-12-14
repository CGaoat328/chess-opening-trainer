<script lang="ts">
 import {onMount,onDestroy} from 'svelte';
 import {base} from '$lib/base';
 import {scopedGames,readOpponents,type Opponent} from '$lib/personal-history/population';
 import {readGames} from '$lib/personal-history/storage';
 import {safeAccounts,readAccounts,saveAccounts} from '$lib/personal-history/accounts';
 import type {Game} from '$lib/personal-history/history';
 import {owner,speedOf,selectPersonalGames} from '$lib/personal-explorer/index';
 import {reports} from '$lib/bulk-analysis/storage';
 import {type Quality,type SavedReport} from '$lib/bulk-analysis/model';
 import {verifiedReports} from '$lib/bulk-analysis/verified';
 import {runBatch,type Progress} from '$lib/bulk-analysis/run';
 import {summarizeWeaknesses,type Example} from '$lib/bulk-analysis/weaknesses';
 import {Chess} from 'chess.js';
 let games=$state.raw<Game[]>([]),saved=$state.raw<SavedReport[]>([]),accounts=$state(''),side=$state('both'),speed=$state('all'),quality=$state<Quality>(100),busy=$state(false),loading=$state(true),status=$state(''),errors=$state<string[]>([]),progress=$state<Progress|null>(null);
 let signal:{cancelled:boolean}|null=null,alive=true;
 let identities=$derived(safeAccounts(accounts));
 let opponents=$state.raw<Opponent[]>([]);
 let selection=$derived(selectPersonalGames(games,identities));
 let eligible=$derived(scopedGames(selection.eligible,identities,opponents).filter(g=>{const c=owner(g,identities);return (side==='both'||side===c)&&(speed==='all'||speedOf(g)===speed);}));
 let eligibleIds=$derived(new Set(eligible.map(g=>g.id)));
 let selectedReports=$derived(saved.filter(r=>r.quality===quality&&eligibleIds.has(r.gameId)));
 let summary=$derived.by(()=>{const map=new Map(eligible.map(g=>[g.id,g]));return summarizeWeaknesses(selectedReports.flatMap(r=>{const g=map.get(r.gameId);const c=g?owner(g,identities):null;return c==='white'||c==='black'?[{saved:r,color:c}]:[];}));});
 async function refresh(){loading=true;try{const library=await readGames(),stored=await reports();opponents=readOpponents();const valid=await verifiedReports(library,stored,()=>!alive);if(alive){games=library;saved=valid;}}catch(e){if(alive)status=String(e);}finally{if(alive)loading=false;}}
 onMount(()=>{accounts=readAccounts();void refresh();});
 onDestroy(()=>{alive=false;if(signal)signal.cancelled=true;});
 async function start(){if(busy||loading)return;if(!identities.length){status='Enter valid account names, one per line (platform:username).';return;}if(!eligible.length){status='No matching games. Import games or change filters.';return;}
  busy=true;status='Analyzing locally. Keep this tab open.';errors=[];const token={cancelled:false};signal=token;
  try{accounts=saveAccounts(accounts);const p=await runBatch([...eligible],quality,saved,token,v=>{if(alive)progress=v;},(g,e)=>{if(alive)errors=[...errors,g.white+' vs '+g.black+': '+e].slice(-100);},r=>{if(alive)saved=[...saved.filter(x=>x.id!==r.id),r];});if(alive)status=(token.cancelled?'Paused. ':'Finished. ')+p.completed+' newly saved, '+p.cached+' already analyzed, '+p.failed+' failed. Resume by starting again.';}catch(e){if(alive)status=String(e);}finally{if(alive)busy=false;signal=null;}
 }
 function pause(){if(signal){signal.cancelled=true;status='Pausing after the current engine evaluation…';}}
 function best(e:Example){if(!e.best)return '—';try{return new Chess(e.fen).move({from:e.best.slice(0,2),to:e.best.slice(2,4),promotion:e.best[4]}).san;}catch{return e.best;}}
 function link(e:Example){return base+'/analysis?game='+encodeURIComponent(e.gameId)+'&ply='+e.ply;}
 function pct(n:number,d:number){return d?(100*n/d).toFixed(1)+'%':'—';}
</script>
<svelte:head><title>Bulk analysis and weaknesses | Chess Opening Trainer</title></svelte:head>
<section class="wrap">
 <h1>Bulk analysis &amp; weaknesses</h1><p>Analyze saved chess games with local Stockfish, retain completed reports and find repeated mistakes in your own moves.</p>
 <section class="panel"><label>Accounts (one per line)<textarea bind:value={accounts} disabled={busy} rows="3" placeholder={'chess.com:yourname\nlichess:yourname'}></textarea></label><div class="controls"><label>Side <select bind:value={side} disabled={busy}><option value="both">Both</option><option value="white">White</option><option value="black">Black</option></select></label><label>Time control <select bind:value={speed} disabled={busy}>{#each ['all','bullet','blitz','rapid','classical','daily','unknown'] as s}<option value={s}>{s}</option>{/each}</select></label><label>Search budget per position <select bind:value={quality} disabled={busy}><option value={100}>Quick (100 ms)</option><option value={300}>Standard (300 ms)</option><option value={800}>Deep (800 ms)</option></select></label><button onclick={start} disabled={busy||loading}>Analyze / resume</button>{#if busy}<button onclick={pause}>Pause</button>{/if}<a href={base+'/my-games'}>Import games</a><a href={base+'/accounts'}>Manage accounts</a></div>
 <p>Personal population excludes identified bots, friends, local and explicit casual games; unknown historical records remain included. <a href={base+'/community'}>Manage classifications</a>.</p><p>{eligible.length} eligible games · {selectedReports.length} saved at this quality</p><p class="muted">{selection.audit.ambiguous} both-owned games, {selection.audit.duplicates} duplicate records and {selection.audit.unsupported} nonstandard chess variants excluded from personal analysis.</p><p class="muted">Runs only while this page is open. Resuming skips completed reports with matching game data and quality; a partially analyzed game restarts. Short search budgets may misclassify moves. Existing opening-book labels are excluded from weakness totals.</p>
 {#if progress}<progress max={Math.max(1,progress.total)} value={progress.done}></progress><p>{progress.done} / {progress.total} checked · {progress.completed} saved · {progress.cached} cached · {progress.failed} failed</p>{#if busy}<p>{progress.game} · position {progress.position} / {progress.positions}</p>{/if}{/if}<p aria-live="polite">{loading?'Loading saved reports…':status}</p>{#if errors.length}<details><summary>Recent analysis errors ({errors.length})</summary>{#each errors as e}<p>{e}</p>{/each}</details>{/if}</section>
 <section class="panel"><h2>Recurring weaknesses</h2><p><a href={base+'/personal-puzzles'}>Practise mistakes from saved analysis →</a></p><div class="summary"><div><strong>{summary.games}</strong><span>Analyzed games</span></div><div><strong>{summary.moves}</strong><span>Your graded moves</span></div><div><strong>{summary.errors}</strong><span>Misses / mistakes / blunders</span></div><div><strong>{pct(summary.errors,summary.moves)}</strong><span>Serious error rate</span></div></div><p class="muted">Groups overlap. Phase and advantage categories are heuristics, not proof of a tactical weakness. Small samples are less reliable.</p>
 <div class="scroll"><table><thead><tr><th>Group</th><th>Moves</th><th>Serious errors</th><th>Error rate</th><th>Mean model win-% loss per error</th></tr></thead><tbody>{#each summary.groups as g}<tr><td>{g.label}</td><td>{g.opportunities}</td><td>{g.errors}</td><td>{pct(g.errors,g.opportunities)}</td><td>{g.errors?(g.loss/g.errors).toFixed(1):'—'}</td></tr>{/each}</tbody></table></div>
 {#if !summary.moves}<p>Complete some analyses to see your weaknesses.</p>{/if}</section>
 <section class="panel"><h2>Repeated problem positions</h2><p>Ranked by number of serious errors, then model win-probability loss. Open a game at the position before the mistake.</p>{#each summary.positions.slice(0,50) as g (g.key)}<details><summary>{g.errors} error(s) / {g.opportunities} opportunities · {g.label}</summary>{#each g.examples as e}<p>{e.quality} · played {e.played}, suggested {best(e)} · loss {e.loss.toFixed(1)} points · <a href={link(e)}>Study position</a></p>{/each}</details>{:else}<p>No serious errors indexed yet.</p>{/each}</section>
</section>
<style>.wrap{max-width:1200px;margin:auto}.panel{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:16px;margin:12px 0}.controls{display:flex;align-items:center;gap:10px;flex-wrap:wrap}label{display:grid;gap:5px;margin:6px 0}button,select,textarea{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%}button{cursor:pointer}button:disabled{opacity:.45}textarea{max-width:480px;resize:vertical}progress{width:100%}.summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.summary div{display:grid;gap:4px}.summary strong{font-size:24px}.summary span,.muted{color:var(--text-dim);font-size:13px}.scroll{overflow:auto}table{width:100%;border-collapse:collapse;text-align:left}th,td{padding:8px;border-bottom:1px solid var(--border);white-space:nowrap}details{padding:10px 0;border-bottom:1px solid var(--border)}a{color:var(--accent)}@media(max-width:760px){.summary{grid-template-columns:repeat(2,minmax(0,1fr))}}</style>