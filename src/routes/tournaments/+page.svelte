<script lang="ts">
 import {onMount} from 'svelte';
 import {base} from '$lib/base';
 import {downloadStatistics} from '$lib/statistics/csv';
 import {randomId} from '$lib/rooms/id';
 import {listProfiles} from '$lib/players/storage';
 import type {PlayerProfile} from '$lib/players/model';
 import {readLibraryIndex} from '$lib/personal-history/storage';
 import type {Game} from '$lib/personal-history/history';
 import {validTournament,listTournaments,tournamentStatus,type Tournament} from '$lib/players/tournament';
 let profiles=$state.raw<PlayerProfile[]>([]),games=$state.raw<Game[]>([]),title=$state(''),kind=$state<'chess'|'checkers'>('chess'),legs=$state<1|2>(1),roster=$state<string[]>([]),draft=$state.raw<Tournament|null>(null),selected=$state(''),busy=$state(false),message=$state('');
 let saved=$derived(listTournaments(games)),plan=$derived(draft?.id===selected?draft:saved.find(s=>s.plan.id===selected)?.plan),info=$derived(plan?tournamentStatus(plan,games):null);
 let roundFilter=$state('all'),pendingOnly=$state(false);
 let visibleRows=$derived(info?.rows.filter(f=>(roundFilter==='all'||String(f.round)===roundFilter)&&(!pendingOnly||!f.game||f.game.result==='*'))??[]);
 $effect(()=>{selected;roundFilter='all';pendingOnly=false;});
 function exportStandings(){
  if(!info||info.conflict)return;
  downloadStatistics([['Tournament',info.plan.title],['Status',info.complete?'Complete':'Provisional'],['Rank','Player','Player ID','Played','Wins','Draws','Losses','Points','Informational SB'],...info.standings.map(s=>[s.rank,name(s.id),s.id,s.played,s.wins,s.draws,s.losses,s.points,s.sonnebornBerger])],'tournament-standings.csv');
 }
 function name(id:string){const p=profiles.find(p=>p.id===id);return p?p.name+' · '+id.slice(0,4):'Missing profile · '+id.slice(0,8);}
 function toggle(id:string){roster=roster.includes(id)?roster.filter(x=>x!==id):[...roster,id];}
 async function refresh(){busy=true;try{[profiles,games]=await Promise.all([listProfiles(),readLibraryIndex()]);if(draft&&games.some(g=>g.tournament?.plan.id===draft?.id))draft=null;if(!selected)selected=saved[0]?.plan.id??'';}catch(e){message=String(e);}finally{busy=false;}}
 onMount(()=>{selected=new URLSearchParams(location.search).get('id')??'';void refresh();});
 function create(){
  const t:Tournament={id:randomId(),title:title.trim(),players:[...roster],kind,legs};
  if(!validTournament(t)){message='Enter a title and choose 3–12 different players.';return;}
  draft=t;selected=t.id;message='Schedule preview created. It is saved with the first game.';
 }
 function pairing(index:number){return plan?base+'/play?pairing='+encodeURIComponent(JSON.stringify({plan,fixture:index})):base+'/play';}
 function review(g:Game){return g.variant==='checkers'?base+'/checkers-review?game='+encodeURIComponent(g.id):base+'/analysis?game='+encodeURIComponent(g.id);}
</script>
<svelte:head><title>Tournaments | OpenChessTrainer</title></svelte:head>
<section class="wrap">
 <header><div><h1>Tournaments</h1><p>Local round-robin chess or English checkers with your regular players.</p></div><button disabled={busy} onclick={refresh}>Refresh results</button></header>
 <div class="layout">
  <aside class="panel">
   <h2>New tournament</h2>
   <label>Title <input maxlength="100" bind:value={title} placeholder="Weekend chess"/></label>
   <label>Game <select bind:value={kind}><option value="chess">Chess</option><option value="checkers">English checkers</option></select></label>
   <label>Format <select bind:value={legs}><option value={1}>Single round-robin</option><option value={2}>Double round-robin (reverse colours)</option></select></label>
   <h3>Players · {roster.length} selected</h3>
   <div class="roster">{#each profiles.filter(p=>!p.archived) as p}<label><input type="checkbox" checked={roster.includes(p.id)} disabled={!roster.includes(p.id)&&roster.length>=12} onchange={()=>toggle(p.id)}/> {name(p.id)}</label>{:else}<p>Add profiles in <a href={base+'/players'}>Players &amp; matches</a>.</p>{/each}</div>
   <button disabled={busy||roster.length<3||!title.trim()} onclick={create}>Preview schedule</button>
   <p class="muted">Select players in the desired initial pairing order. Odd rosters get one bye per round. A bye does not earn points. A schedule is permanently saved when its first game is saved.</p>
   <h2>Saved tournaments</h2>
   {#if draft}<button class="saved" aria-pressed={selected===draft.id} onclick={()=>selected=draft!.id}>{draft.title} · Unsaved preview</button>{/if}
   {#each saved as s (s.plan.id)}<button class="saved" aria-pressed={selected===s.plan.id} onclick={()=>selected=s.plan.id}>{s.plan.title} · {s.completed}/{s.rows.length} · {s.plan.kind}</button>{:else}<p>No saved tournaments.</p>{/each}
  </aside>
  <section class="panel">
   {#if info&&plan}
    <h2>{plan.title}</h2><p>{plan.kind==='chess'?'Chess':'English checkers'} · {plan.legs===1?'Single':'Double'} round-robin · {info.completed}/{info.rows.length} games complete</p>
    {#if info.conflict}<p role="alert">Conflicting tournament records. Review the game library. New pairings are blocked.</p>{:else if info.complete}<p class="complete">Tournament complete. {info.standings.filter(s=>s.points===info.standings[0].points).map(s=>name(s.id)).join(' / ')} {info.standings.filter(s=>s.points===info.standings[0].points).length>1?'share first place.':'wins.'}</p>{/if}
    <div class="section-heading"><h3>Standings</h3><button onclick={exportStandings} disabled={info.conflict||busy}>Export standings CSV</button></div><div class="table"><table aria-label="Tournament standings"><thead><tr><th>Rank</th><th>Player</th><th>P</th><th>W</th><th>D</th><th>L</th><th>Points</th><th>SB</th></tr></thead><tbody>{#each info.standings as s}<tr><td>{info.conflict?'—':s.rank}</td><td>{name(s.id)}</td><td>{s.played}</td><td>{s.wins}</td><td>{s.draws}</td><td>{s.losses}</td><td data-stat="points"><strong>{s.points}</strong></td><td>{s.sonnebornBerger??'—'}</td></tr>{/each}</tbody></table></div>
    <p class="muted">Win = 1, draw = ½, loss = 0. Equal scores share rank. SB is an informational opponent-weighted score (wins × opponent points, draws × half opponent points), provisional until completion; not an automatic tiebreak. Conflicting records must be resolved before exporting.</p>
    <h3>Schedule</h3>
    <div class="section-heading"><label>Round <select aria-label="Filter tournament rounds" bind:value={roundFilter}><option value="all">All rounds</option>{#each info.rounds as r}<option value={String(r.round)}>Round {r.round} · {r.completed}/{r.total}</option>{/each}</select></label><label class="inline-check"><input type="checkbox" bind:checked={pendingOnly}/> Pending games only</label></div>
    <div class="schedule">{#each visibleRows as f,i (f.index)}{#if !i||visibleRows[i-1].round!==f.round}<h4>Round {f.round}</h4>{@const round=info.rounds.find(r=>r.round===f.round)}{#if round?.byes.length}<p class="muted">Bye: {round.byes.map(name).join(', ')} (no points)</p>{/if}{/if}<div class="fixture"><div><strong>{name(f.white)} – {name(f.black)}</strong><span>White / Black · {f.game?.result==='*'?'In progress':f.game?.result??'Not started'}{plan.kind==='checkers'?' (Black moves first)':''}</span></div>{#if f.game&&f.game.result!=='*'}<a href={review(f.game)}>Review</a>{:else if !info.conflict}<a href={pairing(f.index)}>{f.game?'Resume':'Set up game'}</a>{/if}</div>{:else}<p>No games match this round filter.</p>{/each}</div>
   {:else if selected&&!busy}<p role="alert">Requested tournament unavailable. Choose another saved tournament or create a schedule.</p>
   {:else}<p>Create a schedule or select a saved tournament.</p>{/if}
  </section>
 </div><p role="status">{message}</p>
</section>
<style>
 .section-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.inline-check{display:flex;align-items:center;gap:6px}.wrap{max-width:1200px;margin:auto;min-width:0}header{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}h1{font-size:24px;margin:4px 0}h2{font-size:19px;margin:4px 0 12px}h3{font-size:16px}h4{margin:12px 0 4px;color:var(--accent)}p{line-height:1.4;margin:8px 0}.muted{font-size:13px;color:var(--text-dim)}.complete{font-weight:700}
 .layout{display:grid;grid-template-columns:minmax(220px,.7fr) minmax(0,1.3fr);gap:12px}.panel{padding:14px;min-width:0;background:var(--panel);border:1px solid var(--border);border-radius:8px}label{display:grid;gap:4px;margin:8px 0;font-size:13px}button,input,select{font:inherit;color:inherit;background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;min-width:0;max-width:100%;box-sizing:border-box}button:disabled{opacity:.5}.roster{max-height:240px;overflow:auto}.roster label{display:flex;gap:8px;align-items:center;overflow-wrap:anywhere}.saved{display:block;text-align:left;width:100%;margin:6px 0;overflow-wrap:anywhere}.saved[aria-pressed=true]{border-color:var(--accent)}.table{overflow:auto}table{border-collapse:collapse;width:100%;font-size:13px}th,td{border-bottom:1px solid var(--border);padding:8px;text-align:left}.schedule{max-height:540px;overflow:auto}.fixture{display:flex;justify-content:space-between;align-items:center;gap:8px;border-bottom:1px solid var(--border);padding:8px 0;flex-wrap:wrap}.fixture div{display:grid;gap:4px;overflow-wrap:anywhere}.fixture span{font-size:12px;color:var(--text-dim)}a{color:var(--accent)}@media(max-width:780px){.layout{grid-template-columns:minmax(0,1fr)}button{min-height:40px}}
</style>
