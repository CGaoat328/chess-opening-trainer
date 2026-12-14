<script lang="ts">
 import {coordinated} from '$lib/backup/journal';
 import {onMount} from 'svelte';
 import {base} from '$lib/base';
 import {readLibraryIndex} from '$lib/personal-history/storage';
 import {safeAccounts,readAccounts} from '$lib/personal-history/accounts';
 import {listProfiles} from '$lib/players/storage';
 import {selectPersonalGames,completed,score} from '$lib/personal-explorer/index';
 import type {Game} from '$lib/personal-history/history';
 import type {PlayerProfile} from '$lib/players/model';
 import {communityLeaderboard,friendResults,readOpponents,saveOpponentList,changeOpponent,decodeOpponentFile,mergeOpponentLists,type Opponent} from '$lib/personal-history/population';
 let games=$state.raw<Game[]>([]),profiles=$state.raw<PlayerProfile[]>([]),opponents=$state.raw<Opponent[]>([]),accounts=$state.raw(safeAccounts(''));
 let source=$state<Opponent['source']>('chess.com'),username=$state(''),kind=$state<Opponent['kind']>('friend'),variant=$state<'chess'|'checkers'>('chess'),busy=$state(true),message=$state(''),error=$state('');
 let incoming=$state.raw<Opponent[]|null>(null);
 const preview=$derived(incoming?mergeOpponentLists(opponents,incoming):null);
 const board=$derived(communityLeaderboard(games,profiles,variant));
 const friends=$derived(friendResults(selectPersonalGames(games,accounts).eligible,accounts,opponents));
 const links=[['/players','Contacts & matches'],['/play','Play or record a game'],['/clock','Chess clock'],['/tournaments','Tournaments'],['/rooms','Shared TV rooms'],['/my-games','Game library']];
 function rate(c:Parameters<typeof score>[0]){const n=score(c);return n===null?'—':(100*n).toFixed(1)+'%';}
 async function refresh(){busy=true;error='';try{opponents=readOpponents();accounts=safeAccounts(readAccounts());[games,profiles]=await Promise.all([readLibraryIndex(),listProfiles()]);}catch(e){error=String(e);}finally{busy=false;}}
 onMount(()=>{void refresh();});
 async function change(remove?:Opponent){
  if(busy||error)return;
  try{
   const entry=remove??{source,username:username.trim(),kind};
   opponents=await coordinated(async()=>{const validated=changeOpponent(readOpponents(),entry,!!remove);saveOpponentList(validated);return validated;})();username='';
   message=remove?'Classification removed. Original games retained.':'Opponent classification saved on this device.';
  }catch(e){message=String(e);}
 }
 async function inspectFile(event:Event){
  const input=event.currentTarget as HTMLInputElement,file=input.files?.[0];incoming=null;
  try{if(!file)return;if(file.size>500000)throw Error('Opponent file exceeds size limit.');const decoded=decodeOpponentFile(await file.text());mergeOpponentLists(opponents,decoded);incoming=decoded;message='Opponent file validated. Nothing written.';}
  catch(e){message=String(e);}finally{input.value='';}
 }
 async function mergeFile(){
  if(!incoming||busy||error)return;
  try{const items=incoming;const result=await coordinated(async()=>{const merged=mergeOpponentLists(readOpponents(),items);saveOpponentList(merged.list);return merged;})();opponents=result.list;incoming=null;message='Added '+result.added+' classifications; kept '+result.retained+' existing ('+result.conflicts+' conflicts).';}catch(e){message=String(e);}
 }
 function exportList(){const url=URL.createObjectURL(new Blob([JSON.stringify(opponents,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='oct-opponents.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
</script>
<svelte:head><title>Community | OpenChessTrainer</title></svelte:head>
<section class="wrap">
 <header><div><h1>Community</h1><p>Friends, physical games and local competitions, separate from personal performance.</p></div><button disabled={busy} onclick={refresh}>Refresh</button></header>
 <p class="muted">Private to this browser. No public leaderboard or automatic sharing.</p>
 <div class="links">{#each links as [path,label]}<a href={base+path}>{label} →</a>{/each}</div>
 {#if error}<p role="alert">{error}</p>{/if}
 {#if busy}<p role="status">Loading community games…</p>{:else}
 <section class="panel"><h2>Contacts</h2><p>Manage a person once, with several aliases and Chess.com or Lichess accounts. <a href={base+'/players'}>Manage contacts &amp; combined head-to-head</a>. Contact links do not silently change friend/bot exclusions.</p><p>{profiles.filter(p=>!p.archived).length} active contacts · {profiles.reduce((n,p)=>n+(p.accounts?.length??0),0)} linked online accounts.</p></section><section class="panel"><h2>Online friends &amp; bots</h2><p>Mark opponents by platform and username. This changes default personal statistics, not the saved games. Add a bot manually when the original PGN does not identify it.</p>
 <form onsubmit={e=>{e.preventDefault();change();}}><label>Platform<select aria-label="Platform" bind:value={source}><option value="chess.com">Chess.com</option><option value="lichess">Lichess</option><option value="pgn">Imported PGN</option></select></label><label>Opponent username<input bind:value={username} required maxlength="100" autocomplete="off"/></label><label>Classification<select aria-label="Classification" bind:value={kind}><option value="friend">Friend</option><option value="bot">Bot</option></select></label><button type="submit" disabled={!!error||!username.trim()}>Save opponent</button></form>
 {#each opponents as o (o.source+':'+o.username.toLowerCase())}<div class="row"><span><strong>{o.username}</strong> · {o.source} · {o.kind}</span><button onclick={()=>change(o)} aria-label={'Remove classification '+o.username}>Remove</button></div>{:else}<p>No marked opponents yet.</p>{/each}
 <p role="status">{message}</p><button disabled={!opponents.length} onclick={exportList}>Export opponent list</button><label>Import opponent list<input type="file" accept=".json,application/json" onchange={inspectFile} disabled={!!error}/></label>
 {#if preview}<p>Preview: {preview.added} new · {preview.retained} existing · {preview.conflicts} conflicting local choices retained.</p><button onclick={mergeFile}>Merge opponent list</button><button onclick={()=>incoming=null}>Cancel opponent import</button>{/if}
 <p class="muted">Transfer the separate JSON to another device. Matching platform usernames keep the receiving device's classification. Also included in consolidated backups.</p></section>
 <section class="panel"><h2>Friend head-to-head</h2><p>Results from your saved account identities against marked online friends. Games between your own accounts remain excluded.</p><div class="scroll"><table><thead><tr><th>Opponent</th><th>Games</th><th>W</th><th>D</th><th>L</th><th>Unknown</th><th>Score</th></tr></thead><tbody>{#each friends as r}<tr><td>{r.opponent.username} · {r.opponent.source}</td><td>{r.totals.games}</td><td>{r.totals.wins}</td><td>{r.totals.draws}</td><td>{r.totals.losses}</td><td>{r.totals.unknown}</td><td>{rate(r.totals)}</td></tr>{:else}<tr><td colspan="7">Mark an online friend to see results.</td></tr>{/each}</tbody></table></div></section>
 <section class="panel"><h2>Local leaderboard</h2><label>Game<select aria-label="Leaderboard game" bind:value={variant}><option value="chess">Chess</option><option value="checkers">English checkers</option></select></label><p>Uses saved local games linked to two distinct player profiles, including physical recordings and tournaments. Bot games are excluded. Sorted by score rate then completed games; no invented ratings. Unknown results do not affect score.</p><div class="scroll"><table><thead><tr><th>Player</th><th>Finished</th><th>W</th><th>D</th><th>L</th><th>Unknown</th><th>Score</th></tr></thead><tbody>{#each board as r (r.profile.id)}<tr><td>{r.profile.name} · {r.profile.id.slice(0,4)}{r.profile.archived?' (archived)':''}</td><td>{completed(r.totals)}</td><td>{r.totals.wins}</td><td>{r.totals.draws}</td><td>{r.totals.losses}</td><td>{r.totals.unknown}</td><td>{rate(r.totals)}</td></tr>{:else}<tr><td colspan="7">No linked local games. <a href={base+'/players'}>Set up players</a> and record a game.</td></tr>{/each}</tbody></table></div></section>
 {/if}
</section>
<style>
 .wrap{max-width:1100px;margin:auto;min-width:0}header,.row,form,.links{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between}
 h1{margin:4px 0}h2{font-size:18px}.panel{padding:14px;border:1px solid var(--border);border-radius:8px;background:var(--panel);margin:12px 0;min-width:0}
 label{display:grid;gap:4px;min-width:0;max-width:100%}button,input,select{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%;min-width:0}
 .links{justify-content:flex-start}.links a{border:1px solid var(--border);border-radius:6px;padding:8px}.row{padding:8px 0;border-bottom:1px solid var(--border)}a{color:var(--accent)}.muted{color:var(--text-dim);font-size:13px}.scroll{overflow:auto;max-width:100%}table{border-collapse:collapse;width:100%;text-align:left}td,th{padding:8px;border-bottom:1px solid var(--border)}p,span{overflow-wrap:anywhere}
</style>
