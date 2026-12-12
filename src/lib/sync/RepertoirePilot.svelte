<script lang="ts">
 import {onMount} from 'svelte';
 import {withPilotLock} from './pilot-lock';
 import {listLines,saveLine} from '$lib/repertoire/storage';
 import type {Line} from '$lib/repertoire/model';
 import {connectTransport,origin,type CloudConfig} from './supabase';
 import type {Session} from './auth';
 import {pilotState,queueLine,queueDeletion,syncPilot,resolvePilot,decodeLine,copyToLibrary,inspectQueuedLine} from './repertoire-pilot';
 import type {Pending} from './outbox';
 import type {Snapshot,Value} from './protocol';
 let {config,userId,credentials}:{config:CloudConfig;userId:string;credentials:()=>Session|null}=$props();
 // Parent keys this component by authenticated user; capture the scope only inside actions.
 function scope(){return origin(config)+'|'+userId;}
 let lines=$state.raw<Line[]>([]),remote=$state.raw<Snapshot[]>([]),pending=$state.raw<Pending[]>([]),selected=$state(''),busy=$state(false),message=$state(''),cursor=$state<string|null>(null),alive=true;
 async function refresh(){const data=await pilotState(scope());if(alive){remote=data.remote;pending=data.pending;lines=listLines();}}
 let reconnect=$state(false);
 onMount(()=>{
  refresh().catch(e=>message=String(e));
  const online=()=>{if(reconnect&&alive&&!busy){reconnect=false;synchronize();}};
  window.addEventListener('online',online);
  return()=>{alive=false;window.removeEventListener('online',online);};
 });
 function title(id:string,value:Value){try{return decodeLine(id,value)?.name??'Deleted record';}catch{return 'Invalid record';}}
 function describe(id:string,value:Value){try{const l=decodeLine(id,value);return l?l.name+' · '+l.color+'\n'+l.pgn+'\n'+l.notes:'Deleted record';}catch{return 'Invalid record';}}
 async function action(fn:()=>Promise<string>){if(busy)return;busy=true;try{const msg=await withPilotLock(scope(),async()=>{if(!alive||credentials()?.userId!==userId)throw Error('Session ended. Sign in again.');return fn();});await refresh();if(alive)message=msg;}catch(e){if(alive){message=String(e);try{await refresh();}catch{}}}finally{if(alive)busy=false;}}
 function stageSelected(){void action(async()=>{const l=lines.find(x=>x.id===selected);if(!l)throw Error('Choose a local repertoire line');const old=remote.find(x=>x.id===l.id);if(!confirm('Queue this line, including its notes, for this cloud account? The next explicit sync will upload it.'))return 'Cancelled.';return await queueLine(scope(),l,old?.revision??0)?'Line queued.':'No change to queue.';});}
 async function transport(){
  const c=credentials();
  if(!c||c.userId!==userId)throw Error('Sign in again');
  const verify=()=>{const active=credentials();if(!alive||active?.userId!==userId||active.accessToken!==c.accessToken)throw Error('Session ended. Sign in again to retry.');};
  const guardedFetch:typeof fetch=async(input,init)=>{verify();const response=await fetch(input,{...init,signal:AbortSignal.timeout(15000)});verify();return response;};
  return connectTransport(config,c.accessToken,userId,guardedFetch);
 }
 function inspect(p:Pending){void action(async()=>inspectQueuedLine(await transport(),p));}
 function synchronize(){
  if(busy)return;
  if(!navigator.onLine){
   reconnect=true;
   message='Offline. Will sync once when this tab reconnects. Stay signed in.';
   return;
  }
  reconnect=false;
  void action(async()=>{
   const t=await transport();
   const r=await syncPilot(t,cursor);
   cursor=r.cursor;
   return r.error?'Sync interrupted: '+r.error+'. Retry to resume queued operations.':'Sync complete: '+r.applied+' uploaded, '+r.pulled+' downloaded, '+r.conflicts.length+' new conflicts.'+(r.more?' Continue download to retrieve more.':'');
  });
 }
 function remove(r:Snapshot){void action(async()=>{if(!confirm('Queue deletion of this cloud copy? Your local repertoire is unchanged.'))return 'Cancelled.';await queueDeletion(scope(),r.id,r.revision);return 'Cloud deletion queued.';});}
 function resolve(p:Pending,choice:'local'|'remote'){void action(async()=>{if(!confirm('Use the '+choice+' version in the cloud pilot?'))return 'Cancelled.';return await resolvePilot(scope(),p,choice)?'Conflict resolved in pilot.':'Conflict changed; refresh and inspect again.';});}
 function copy(r:Snapshot){void action(async()=>{await saveLine(copyToLibrary(r));return 'Independent copy saved to local repertoire.';});}
</script>
<section class="pilot"><h3>Repertoire sync pilot</h3><p>Development only. Explicitly queue selected lines, then sync. Remote records are isolated by account and never automatically modify your existing repertoire. Cloud data includes notes and is not end-to-end encrypted.</p>
<label>Local line to queue <select bind:value={selected} disabled={busy}><option value="">Choose a line</option>{#each lines as l}<option value={l.id}>{l.name}</option>{/each}</select></label><button disabled={busy||reconnect||!selected} onclick={stageSelected}>Queue selected line</button> <button disabled={busy} onclick={synchronize}>{cursor?'Continue download':'Sync queued lines and download'}</button>
{#if reconnect}<button onclick={()=>{reconnect=false;message='Reconnect cancelled. Pending changes kept.';}}>Cancel reconnect</button>{/if}
<h4>Pending changes ({pending.length})</h4><p>After an uncertain or expired operation, inspect the current cloud version before choosing. Inspection does not upload, remove or reissue your queued edit.</p>{#each pending as p (p.key)}<div class="item"><strong>{title(p.mutation.id,p.mutation.value)}</strong> · {p.conflict?'Conflict':'Queued'} <button disabled={busy||reconnect} onclick={()=>inspect(p)}>Inspect current cloud version</button>{#if p.conflict}<details><summary>Compare versions</summary><p>Local: {describe(p.mutation.id,p.mutation.value)}</p><p>Remote: {p.conflict.remote?describe(p.mutation.id,p.conflict.remote.value):'Missing record — inspect before proceeding'}</p></details>{#if p.conflict.remote}<button disabled={busy||reconnect} onclick={()=>resolve(p,'local')}>Keep queued version</button> <button disabled={busy||reconnect} onclick={()=>resolve(p,'remote')}>Keep cloud version</button>{/if}{/if}</div>{/each}
<h4>Downloaded cloud copies ({remote.filter(r=>!r.value.deleted).length})</h4>{#each remote as r (r.id)}<div class="item"><strong>{title(r.id,r.value)}</strong> · Revision {r.revision}{#if !r.value.deleted}<div><button disabled={busy} onclick={()=>copy(r)}>Copy to local repertoire</button> <button disabled={busy||pending.some(p=>p.mutation.id===r.id)} onclick={()=>remove(r)}>Queue cloud deletion</button></div>{/if}</div>{/each}
<p aria-live="polite">{message}</p></section>
<style>.pilot{border-top:1px solid var(--border);margin-top:14px;min-width:0}.item{padding:8px 0;border-bottom:1px solid var(--border);overflow-wrap:anywhere}.item p{white-space:pre-wrap}label{display:grid;gap:4px;margin:8px 0}select,button{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%;margin:2px}button:disabled{opacity:.5}</style>
