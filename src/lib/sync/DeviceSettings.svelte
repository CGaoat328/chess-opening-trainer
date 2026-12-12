<script lang="ts">
 import {onMount} from 'svelte';
 import RepertoirePilot from './RepertoirePilot.svelte';
 import {AuthSession} from '$lib/sync/auth';
 import {readDevice,renameDevice,type Device} from '$lib/sync/device';
 let device=$state<Device|null>(null),name=$state(''),email=$state(''),code=$state(''),message=$state(''),busy=$state(false),requested=$state(false),session=$state<{userId:string;expiresAt:number}|null>(null);
 const url=import.meta.env.VITE_CHESS_CLOUD_URL||'',publishableKey=import.meta.env.VITE_CHESS_CLOUD_PUBLISHABLE_KEY||'';
 const pilotEnabled=import.meta.env.VITE_CHESS_SYNC_PILOT==='1';
 let auth:AuthSession|undefined;
 onMount(()=>{try{device=readDevice(localStorage);name=device.name;if(url&&publishableKey)auth=new AuthSession({url,publishableKey});}catch(e){message=String(e);}const timer=setInterval(()=>session=auth?.info()??null,1000);return ()=>{clearInterval(timer);auth=undefined;};});
 function saveName(){try{device=renameDevice(localStorage,name);name=device.name;message='Device name saved locally.';}catch(e){message=String(e);}}
 async function send(){if(busy||!auth)return;busy=true;try{await auth.requestCode(email.trim());requested=true;message='If this email is registered, check your inbox for a sign-in code.';}catch(e){message=String(e);}finally{busy=false;}}
 async function verify(){if(busy||!auth)return;busy=true;try{session=await auth.verify(email.trim(),code.trim());code='';email='';requested=false;message='Signed in for this settings session. No chess data has been uploaded.';}catch(e){message=String(e);}finally{busy=false;}}
 async function logout(){if(busy||!auth)return;busy=true;try{await auth.signOut();message='Signed out of this session.';}catch{message='Signed out locally; remote revocation could not be confirmed.';}finally{session=null;busy=false;}}
</script>
<section class="panel"><h2>Device and private cloud account</h2><p>Give this browser a recognizable name. Device identity is not a remote registration and is excluded from portable backups.</p>
{#if device}<label>Device name <input maxlength="80" bind:value={name}/></label><button onclick={saveName}>Save device name</button><p class="muted">Local device ID: {device.id}</p>{/if}
{#if !url||!publishableKey}<p>Cloud sign-in is not configured. Your games and training data remain on this device.</p>
{:else if session}<p>Authenticated session expires {new Date(session.expiresAt).toLocaleTimeString()}. {pilotEnabled?'Manual repertoire pilot available below.':'No live synchronization is connected.'}</p><button disabled={busy} onclick={logout}>Sign out</button>{#if pilotEnabled}{#key session.userId}<RepertoirePilot config={{url,publishableKey}} userId={session.userId} credentials={()=>auth?.credentials()??null}/>{/key}{/if}
{:else}<p>Development sign-in for an existing approved cloud account only. Leaving this page or reloading discards the in-memory session; a new code is required. No local library data is sent.</p><label>Email <input type="email" autocomplete="email" bind:value={email} disabled={busy||requested}/></label><button onclick={send} disabled={busy||requested}>Request sign-in code</button>{#if requested}<label>Verification code <input inputmode="numeric" autocomplete="one-time-code" bind:value={code} disabled={busy}/></label><button onclick={verify} disabled={busy}>Verify code</button><button disabled={busy} onclick={()=>{requested=false;code='';}}>Change email / request another code</button>{/if}{/if}
<p aria-live="polite">{message}</p></section>
<style>.panel{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:16px;margin-top:16px;min-width:0}label{display:grid;gap:4px;margin:8px 0}input,button{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px;max-width:100%}button:disabled{opacity:.45}.muted{font-size:13px;color:var(--text-dim);overflow-wrap:anywhere}</style>
