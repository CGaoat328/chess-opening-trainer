<script lang="ts">
 import {coordinated} from '$lib/backup/journal';
 import {onMount} from 'svelte';
 import {base} from '$lib/base';
 import type {Game} from './history';
 import type {Account} from './accounts';
 import {classifyGame,opponentName,readOpponents,saveOpponentList,changeOpponent,opponentKey,type Opponent} from './population';
 let {game,accounts}:{game:Game;accounts:Account[]}=$props();
 let opponents=$state.raw<Opponent[]>([]),message=$state(''),ready=$state(false);
 const source=$derived(game.source==='chess.com'||game.source==='lichess'||game.source==='pgn'?game.source:null);
 const username=$derived(opponentName(game,accounts));
 const current=$derived(opponents.find(o=>o.source===source&&o.username.toLowerCase()===username.toLowerCase()));
 const category=$derived(classifyGame(game,accounts,opponents));
 function refresh(){try{opponents=readOpponents();ready=true;}catch{ready=false;message='Opponent classifications unavailable. Existing data retained.';}}
 onMount(()=>{
  refresh();
  function changed(e:StorageEvent){if(e.key===opponentKey||e.key===null)refresh();}
  window.addEventListener('storage',changed);return ()=>window.removeEventListener('storage',changed);
 });
 async function mark(kind:'friend'|'bot'|'clear'){
  if(!source||!username||!ready)return;
  try{const entry:Opponent={source,username,kind:kind==='clear'?'friend':kind};opponents=await coordinated(async()=>{const next=changeOpponent(readOpponents(),entry,kind==='clear');saveOpponentList(next);return next;})();message=kind==='clear'?'Manual classification removed.':'Opponent marked as '+kind+'. Personal statistics will update on refresh.';}
  catch(e){message=String(e);}
 }
</script>
{#if source&&username}
 <details class="classification"><summary>Opponent classification · {category}</summary>
 <p>{username} · {source}. Applies to all games against this platform username; no game is deleted.</p>
 <div class="actions"><button disabled={!ready||current?.kind==='friend'} onclick={()=>mark('friend')}>Mark as friend</button><button disabled={!ready||current?.kind==='bot'} onclick={()=>mark('bot')}>Mark as bot</button><button disabled={!ready||!current} onclick={()=>mark('clear')}>Remove manual classification</button></div>
 <p><a href={base+'/community'}>Manage Community opponents</a></p>
 {#if message}<p role="status">{message}</p>{/if}
 </details>
{/if}
<style>
 .classification{padding:8px;border:1px solid var(--border);border-radius:6px;margin:8px 0;min-width:0}summary{cursor:pointer;font-weight:600}
 .actions{display:flex;gap:8px;flex-wrap:wrap}button{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%}p{overflow-wrap:anywhere}a{color:var(--accent)}
</style>
