<script lang="ts">
 import {onMount} from 'svelte';
 import {base} from '$lib/base';
 import {randomId} from '$lib/rooms/id';
 import {readLibraryIndex} from '$lib/personal-history/storage';
 import type {Game} from '$lib/personal-history/history';
 import PlayerAvatarIcon from '$lib/players/PlayerAvatar.svelte';
 import {avatarPieces,decodeProfiles,encodeProfiles,headToHead,parseContactAccounts,type PlayerAvatar,type PlayerProfile} from '$lib/players/model';
 import {listSeries} from '$lib/players/series';
 import {listProfiles,saveProfile,mergeProfiles} from '$lib/players/storage';
 let profiles=$state.raw<PlayerProfile[]>([]),games=$state.raw<Game[]>([]),name=$state(''),aliases=$state(''),onlineAccounts=$state(''),edit=$state.raw<PlayerProfile|null>(null),first=$state(''),second=$state(''),kind=$state<'chess'|'checkers'>('chess'),busy=$state(false),message=$state(''),incoming=$state.raw<PlayerProfile[]|null>(null);
 let avatarPiece=$state<PlayerAvatar['piece']>('pawn'),avatarColor=$state<PlayerAvatar['color']>('white');
 function clearEditor(){edit=null;name='';aliases='';onlineAccounts='';avatarPiece='pawn';avatarColor='white';}
 let active=$derived(profiles.filter(p=>!p.archived));
 let a=$derived(profiles.find(p=>p.id===first)),b=$derived(profiles.find(p=>p.id===second));
 let results=$derived(headToHead(games,first,second,kind,profiles));
 let seriesHistory=$derived(listSeries(games).filter(s=>s.kind===kind&&((s.series.first===first&&s.series.second===second)||(s.series.first===second&&s.series.second===first))));
 let unlinked=$derived(games.filter(g=>g.source==='local'&&g.mode!=='computer'&&(!g.whitePlayerId||!g.blackPlayerId)).length);
 function label(p:PlayerProfile){return p.name+' · '+p.id.slice(0,4)+(p.archived?' (archived)':'');}
 async function refresh(){
  busy=true;try{[profiles,games]=await Promise.all([listProfiles(),readLibraryIndex()]);if(!profiles.some(p=>p.id===first))first=active[0]?.id??'';if(!profiles.some(p=>p.id===second)||first===second)second=active.find(p=>p.id!==first)?.id??'';}catch(e){message=String(e);}finally{busy=false;}
 }
 onMount(()=>{void refresh();});
 async function save(){
  if(busy)return;busy=true;
  try{const now=Date.now(),row={id:edit?.id??randomId(),name:name.trim(),createdAt:edit?.createdAt??now,updatedAt:Math.max(now,(edit?.updatedAt??0)+1),archived:edit?.archived??false,aliases:aliases.split(/\r?\n/).filter(s=>s.trim()),accounts:parseContactAccounts(onlineAccounts),avatar:{piece:avatarPiece,color:avatarColor}};await saveProfile(row,edit?.updatedAt??null);clearEditor();message='Player profile saved.';await refresh();}catch(e){message=String(e);}finally{busy=false;}
 }
 async function archive(p:PlayerProfile){if(busy)return;busy=true;try{await saveProfile({...p,archived:!p.archived,updatedAt:Math.max(Date.now(),p.updatedAt+1)},p.updatedAt);message=p.archived?'Player restored.':'Player archived; game history retained.';await refresh();}catch(e){message=String(e);}finally{busy=false;}}
 async function download(){try{const raw=encodeProfiles(await listProfiles()),url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='chess-player-profiles.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message='Player profiles exported separately.';}catch(e){message=String(e);}}
 async function inspect(e:Event){const input=e.currentTarget as HTMLInputElement,f=input.files?.[0];incoming=null;if(!f)return;try{if(f.size>512*1024)throw Error('Player file too large.');incoming=decodeProfiles(await f.text());message='Validated '+incoming.length+' profiles. Nothing written yet.';}catch(err){message=String(err);}finally{input.value='';}}
 async function merge(){if(!incoming||busy)return;busy=true;try{const count=await mergeProfiles(incoming);message='Added '+count+' profiles; kept '+(incoming.length-count)+' existing IDs.';incoming=null;await refresh();}catch(e){message=String(e);}finally{busy=false;}}
</script>
<svelte:head><title>Players &amp; matches | OpenChessTrainer</title></svelte:head>
<section class="wrap">
 <header><div><h1>Players &amp; matches</h1><p>Keep regular opponents and review your games together. No online account required.</p></div><button disabled={busy} onclick={refresh}>Refresh</button></header>
 <div class="layout">
 <section class="panel">
  <h2>{edit?'Edit contact':'Add a contact'}</h2>
  <form onsubmit={e=>{e.preventDefault();void save();}}><label>Player name<input bind:value={name} maxlength="80" required placeholder="Name or nickname"/></label><div class="avatar-editor"><PlayerAvatarIcon avatar={{piece:avatarPiece,color:avatarColor}} size={64}/><div><label>Avatar piece<select bind:value={avatarPiece}>{#each avatarPieces as piece}<option value={piece}>{piece}</option>{/each}</select></label><label>Avatar colour<select bind:value={avatarColor}><option value="white">White</option><option value="black">Black</option></select></label></div></div><label>Aliases (one per line)<textarea rows="3" bind:value={aliases} placeholder="Nicknames or names used in person"></textarea></label><label>Online accounts (one per line)<textarea rows="3" bind:value={onlineAccounts} placeholder={'chess.com:username\nlichess:username'}></textarea></label><div class="actions"><button disabled={busy||!name.trim()} type="submit">{edit?'Save changes':'Add player'}</button>{#if edit}<button type="button" onclick={clearEditor}>Cancel edit</button>{/if}</div></form>
  <p class="muted">Each profile has a permanent ID. Renaming or archiving it will not rewrite old games. The short ID distinguishes duplicate names. Add several online accounts and in-person aliases to the same contact. Online accounts may belong to only one contact. Similar names are never merged automatically.</p>
  <div class="players">{#each profiles as p (p.id)}<div class="player"><div class="player-identity"><PlayerAvatarIcon avatar={p.avatar} size={44}/><div><strong>{p.name}</strong>{#if p.archived}<span class="muted"> (archived)</span>{/if}<p class="muted">{p.accounts?.[0]?.username ? '@'+p.accounts[0].username : 'Local player'} · {p.id.slice(0,4)}</p>{#if p.aliases?.length}<p class="muted">Aliases: {p.aliases.join(', ')}</p>{/if}{#if p.accounts?.length}<p class="muted">{p.accounts.map(a=>a.source+':'+a.username).join(' · ')}</p>{/if}</div></div><div class="actions"><button disabled={busy} onclick={()=>{edit=p;name=p.name;aliases=(p.aliases??[]).join('\n');onlineAccounts=(p.accounts??[]).map(a=>a.source+':'+a.username).join('\n');avatarPiece=p.avatar?.piece??'pawn';avatarColor=p.avatar?.color??'white';}}>Edit</button><button disabled={busy} onclick={()=>archive(p)}>{p.archived?'Restore':'Archive'}</button></div></div>{:else}<p>No players yet. Add yourself and a regular opponent.</p>{/each}</div>
  <details><summary>Player profile backup</summary><p>Game links and player profiles are included in consolidated Version 2 backups. Use this separate export to transfer only profiles. Includes aliases and linked public usernames. Existing profile IDs remain unchanged; older app versions may omit new fields when exporting.</p><button onclick={download}>Export player profiles JSON</button><label>Import player profiles<input type="file" accept=".json,application/json" onchange={inspect} disabled={busy}/></label>{#if incoming}<p>{incoming.length} profiles validated. Matching IDs remain unchanged.</p><div class="actions"><button disabled={busy} onclick={merge}>Merge profiles</button><button onclick={()=>incoming=null}>Cancel</button></div>{/if}</details>
 </section>
 <section class="panel">
  <h2>Head-to-head</h2>
  <div class="actions filters"><label>First player<select aria-label="First player" bind:value={first}><option value="">Select player</option>{#each profiles as p}<option value={p.id}>{label(p)}</option>{/each}</select></label><label>Second player<select aria-label="Second player" bind:value={second}><option value="">Select opponent</option>{#each profiles as p}<option value={p.id}>{label(p)}</option>{/each}</select></label><label>Game<select bind:value={kind}><option value="chess">Chess</option><option value="checkers">English checkers</option></select></label></div>
  {#if a&&b&&first!==second}
   <h3>{a.name} vs {b.name}</h3>
   <div class="metrics">{#each [['Games',results.totals.games],['Wins',results.totals.wins],['Draws',results.totals.draws],['Losses',results.totals.losses],['Unfinished / unknown',results.totals.unknown]] as row}<div><span>{row[0]}</span><strong>{row[1]}</strong></div>{/each}</div>
   <p class="muted">Results from {a.name}'s perspective, including linked local games and saved online chess games between their explicitly attached accounts. Chess and checkers are counted separately; unfinished games do not count as losses.</p>
   {#if !a.archived&&!b.archived}<a class="primary" href={base+'/play?whitePlayer='+encodeURIComponent(first)+'&blackPlayer='+encodeURIComponent(second)+'&kind='+kind}>Set up a new match</a>{/if}
   <div class="history"><h3>Match series</h3>{#each seriesHistory as s (s.series.id)}<div class="match"><div><strong>{s.series.format==='fixed'?'Fixed':'Best-of'} {s.series.limit} · {s.series.first===first?s.first:s.second} – {s.series.first===first?s.second:s.first}</strong><span>{s.completed} completed · {s.invalid?'Conflicting records':s.complete?(s.first===s.second?'Drawn series':'Complete'):'In progress'}</span></div>{#if !s.invalid}<a href={base+'/play?series='+encodeURIComponent(s.series.id)}>{s.complete?'Open final round':'Resume series'}</a>{/if}</div>{:else}<p>No series yet. Choose a match length in Local Play setup.</p>{/each}</div><div class="history"><h3>Match history</h3>{#each results.rows as row (row.game.id)}<div class="match"><div><strong>{row.game.white} vs {row.game.black}</strong><span>{row.game.date||'Undated'} · {row.result} · {row.side}</span></div><a href={row.game.variant==='checkers'?base+'/checkers-review?game='+encodeURIComponent(row.game.id):base+'/analysis?game='+encodeURIComponent(row.game.id)+'&side='+row.side}>Review</a></div>{:else}<p>No linked matches yet.</p>{/each}</div>
  {:else}<p>Choose two different players to see their history.</p>{/if}
  <p class="muted">{unlinked} local non-computer games lack one or both player IDs. Older records are preserved and are not attributed by name. Aliases help suggest a contact; use explicit linking to confirm. Completed non-series recreational games can be linked individually in <a href={base+'/my-games'}>My games</a>. Unfinished and series games are excluded from historical linking.</p>
 </section>
 </div>
 <p role="status">{message}</p>
</section>
<style>
 .wrap{max-width:1200px;margin:auto;min-width:0}header,.actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}header{justify-content:space-between}h1{font-size:25px;margin:4px 0}h2{font-size:19px;margin:4px 0 12px}h3{font-size:16px}p{line-height:1.45;margin:8px 0}.muted{color:var(--text-dim);font-size:13px}
 .layout{display:grid;grid-template-columns:minmax(230px,.8fr) minmax(0,1.2fr);gap:14px}.panel{padding:14px;border:1px solid var(--border);border-radius:8px;background:var(--panel);min-width:0}button,input,select,textarea{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%;min-width:0;box-sizing:border-box}button:disabled{opacity:.5}label{display:grid;gap:4px;font-size:13px;margin:8px 0;min-width:0}.filters{align-items:end}
 .players,.history{display:grid;gap:6px;max-height:400px;overflow:auto;margin:12px 0}.player,.match{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-bottom:1px solid var(--border);padding:8px 0;overflow-wrap:anywhere}.match div{display:grid;gap:4px}.match span{font-size:13px;color:var(--text-dim)}.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(86px,1fr));gap:8px}.metrics div{background:var(--panel-raised);padding:8px;border-radius:6px;display:grid;gap:4px}.metrics span{font-size:12px;color:var(--text-dim)}.metrics strong{font-size:24px}a{color:var(--accent)}.primary{display:inline-block;padding:9px 12px;background:var(--accent);color:#17200e;text-decoration:none;border-radius:6px;font-weight:600}summary{cursor:pointer;font-weight:600}details{margin:12px 0}
 .avatar-editor,.player-identity{display:flex;gap:10px;align-items:center;min-width:0}.player-identity>div{min-width:0}.player-identity p{margin:3px 0}.avatar-editor select{text-transform:capitalize}
 @media(max-width:780px){.layout{grid-template-columns:minmax(0,1fr)}button{min-height:40px}}
</style>
