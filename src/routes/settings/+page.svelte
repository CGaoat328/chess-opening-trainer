<script lang="ts">
 import {onMount} from 'svelte';
 import {base} from '$lib/base';
 let health=$state({online:false,standalone:false,secure:false,worker:false,waiting:false,usage:null as number|null,quota:null as number|null,persisted:null as boolean|null,localStorage:null as boolean|null,indexedDB:false,backup:'',checked:''});
 let healthBusy=$state(false),healthMessage=$state('');
 function bytes(n:number|null){return n===null?'Unavailable':n<1048576?(n/1024).toFixed(1)+' KiB':(n/1048576).toFixed(1)+' MiB';}
 async function inspectDevice(){
  if(healthBusy)return;
  healthBusy=true;healthMessage='';
  const next={online:navigator.onLine,standalone:window.matchMedia('(display-mode: standalone)').matches||(navigator as Navigator & {standalone?:boolean}).standalone===true,secure:window.isSecureContext,worker:!!navigator.serviceWorker?.controller,waiting:false,usage:null as number|null,quota:null as number|null,persisted:null as boolean|null,localStorage:null as boolean|null,indexedDB:typeof indexedDB!=='undefined',backup:'',checked:''};
  try{next.localStorage=typeof localStorage.length==='number';next.backup=localStorage.getItem('oct:last-backup-prepared')||'';}catch{next.localStorage=false;}
  try{next.waiting=!!(await navigator.serviceWorker?.getRegistration())?.waiting;}catch{/* unavailable */}
  try{const e=await navigator.storage?.estimate?.();next.usage=e?.usage??null;next.quota=e?.quota??null;}catch{/* unavailable */}
  try{next.persisted=(await navigator.storage?.persisted?.())??null;}catch{/* unavailable */}
  next.checked=new Date().toLocaleString();health=next;healthBusy=false;
 }
 async function requestPersistence(){
  if(healthBusy)return;
  if(!navigator.storage?.persist){healthMessage='This browser does not offer persistent storage requests.';return;}
  healthBusy=true;let granted=false,failed=false;
  try{granted=await navigator.storage.persist();}catch{failed=true;}
  finally{healthBusy=false;}
  await inspectDevice();
  healthMessage=failed?'Storage request unavailable.':granted?'Persistent storage granted. Still keep a separate backup.':'Browser did not grant persistence. Keep a separate backup.';
 }
 onMount(()=>{void inspectDevice();const refresh=()=>void inspectDevice();window.addEventListener('online',refresh);window.addEventListener('offline',refresh);navigator.serviceWorker?.addEventListener('controllerchange',refresh);return()=>{window.removeEventListener('online',refresh);window.removeEventListener('offline',refresh);navigator.serviceWorker?.removeEventListener('controllerchange',refresh);};});
 import {Chess} from 'chess.js';
 import type {Key} from 'chessground/types';
 import FeatureSettings from '$lib/features/FeatureSettings.svelte';
 import ToolVisibilitySettings from '$lib/features/ToolVisibilitySettings.svelte';
 import DeviceSettings from '$lib/sync/DeviceSettings.svelte';
 import {legalDestinations} from '$lib/board/interaction';
 import Board from '$lib/board/Board.svelte';
 import ScoreSheet from '$lib/board/ScoreSheet.svelte';
 import {preferences,defaults,loadPreferences,savePreferences,type Preferences} from '$lib/board/preferences';
 const sample=new Chess();sample.loadPgn('1. e4 e5 2. Nf3 Nc6 *');const exampleMoves=sample.history({verbose:true}).map(({san,before})=>({san,before}));
 let draft=$state<Preferences>({...defaults}),fen=$state(new Chess().fen()),message=$state(''),orientation=$state<'white'|'black'>('white');
 let position=$derived(new Chess(fen)),turn=$derived<'white'|'black'>(position.turn()==='w'?'white':'black');
 let dests=$derived(legalDestinations(position));
 onMount(()=>{loadPreferences();draft={...$preferences};return ()=>loadPreferences();});
 function apply(){try{savePreferences({...draft});message='Saved board settings on this device.';}catch(e){message=String(e);}}
 function change(){preferences.set({...draft});message='Previewing settings. Save to keep them.';}
 function reset(){draft={...defaults};change();}
 function move(from:Key,to:Key){try{const c=new Chess(fen);c.move({from,to,promotion:'q'});fen=c.fen();}catch{fen=new Chess(fen).fen();}}
</script>
<svelte:head><title>Board settings</title></svelte:head>
<section class="wrap"><h1>Board settings</h1><p>Choose consistent chessboard appearance and controls across the app.</p>
<div class="layout"><section class="panel"><h2>Appearance</h2><label>Board palette<select bind:value={draft.theme} onchange={change}><option value="green">Green / cream</option><option value="brown">Classic wood tones</option><option value="blue">Blue / gray</option><option value="gray">Neutral gray</option></select></label><label><input type="checkbox" bind:checked={draft.coordinates} onchange={change}/> Show coordinates</label><label>Coordinate labels <select aria-label="Coordinate labels" value={draft.coordinateStyle??'standard'} disabled={!draft.coordinates} onchange={e=>{const value=e.currentTarget.value;draft.coordinateStyle=value==='large'||value==='outside'?value:undefined;change();}}><option value="standard">Standard — inside squares</option><option value="large">Large — inside squares</option><option value="outside">Teaching — outside all four edges</option></select></label><p class="muted">Teaching labels are centered outside the board and follow its orientation. The pieces and board palette stay the same.</p><label><input type="checkbox" bind:checked={draft.legalMoves} onchange={change}/> Show legal destinations</label><h2>Checkers</h2><label>Playable square numbers <select aria-label="Checkers square numbers" value={draft.checkersNumbers===undefined?'auto':draft.checkersNumbers?'on':'off'} onchange={e=>{draft.checkersNumbers=e.currentTarget.value==='auto'?undefined:e.currentTarget.value==='on';change();}}><option value="auto">Automatic — show in review and editor</option><option value="on">Always show</option><option value="off">Hide by default</option></select></label><h2>Move notation</h2><label>Notation text size <select aria-label="Notation text size" value={draft.notationSize??'standard'} onchange={e=>{const value=e.currentTarget.value;draft.notationSize=value==='large'||value==='extra-large'?value:undefined;change();}}><option value="standard">Standard</option><option value="large">Large</option><option value="extra-large">Extra large</option></select></label><h2>Interaction</h2><label>Move input<select bind:value={draft.input} onchange={change}><option value="both">Click or drag</option><option value="click">Click only</option><option value="drag">Drag only</option></select></label><label><input type="checkbox" bind:checked={draft.drawing} onchange={change}/> Allow arrows and highlights where supported</label><label><input type="checkbox" bind:checked={draft.animation} onchange={change}/> Animate moves</label><label>Animation duration: {draft.duration} ms<input type="range" min="0" max="500" step="25" bind:value={draft.duration} oninput={change} disabled={!draft.animation}/></label><div class="controls"><button onclick={apply}>Save settings</button><button onclick={reset}>Reset defaults</button></div><p class="feedback" role="status">{message}</p><p class="muted">Preferences are device-local and included in new portable backups. Existing device settings are preserved by default when restoring. Piece set remains the existing open-source Cburnett set. Checkers uses the same square colors, but its movement controls are separate.</p></section><section class="panel"><h2>Board preview</h2><div class="preview"><Board {fen} {orientation} turnColor={turn} movableColor={turn} {dests} allowDrawing onUserMove={move}/></div><div class="controls"><button onclick={()=>fen=new Chess().fen()}>Reset position</button><button onclick={()=>orientation=orientation==='white'?'black':'white'}>Flip preview</button></div><p>Try moving a piece or drawing an arrow.</p><h2>Notation preview</h2><p class="muted">Example opening, for text-size preview only.</p><ScoreSheet moves={exampleMoves}/></section></div>
<ToolVisibilitySettings/>
<FeatureSettings/>
<DeviceSettings/>
<section class="panel install" aria-label="Device diagnostics"><h2>Device &amp; offline diagnostics</h2><p>Read-only checks for this installation. No game data is sent or deleted.</p>
<dl class="diagnostics">
<dt>Connection</dt><dd>{health.online?'Online':'Offline / unknown'}</dd>
<dt>Installation</dt><dd>{health.standalone?'Standalone app':'Browser tab'}</dd>
<dt>Secure context</dt><dd>{health.secure?'Yes':'No / unknown'}</dd>
<dt>Offline worker</dt><dd>{health.worker?'Controlling this page':'Not ready'}</dd>
<dt>Update waiting</dt><dd>{health.waiting?'Yes':'None detected'}</dd>
<dt>Storage used (site estimate)</dt><dd>{bytes(health.usage)}</dd>
<dt>Storage quota (site estimate)</dt><dd>{bytes(health.quota)}</dd>
<dt>Persistent storage</dt><dd>{health.persisted===null?'Unavailable':health.persisted?'Granted':'Not granted'}</dd>
<dt>Local storage access</dt><dd>{health.localStorage===null?'Unknown':health.localStorage?'Readable':'Unavailable'}</dd>
<dt>IndexedDB API</dt><dd>{health.indexedDB?'Available':'Unavailable'}</dd>
<dt>Last backup prepared</dt><dd>{health.backup?new Date(health.backup).toLocaleString():'Not recorded'}</dd>
<dt>Last checked</dt><dd>{health.checked||'Not checked'}</dd>
</dl><div class="controls"><button disabled={healthBusy} onclick={()=>void inspectDevice()}>Refresh diagnostics</button><button disabled={healthBusy||health.persisted===true} onclick={()=>void requestPersistence()}>Request persistent storage</button><a href="{base}/backup">Backup &amp; restore</a></div>
<p role="status">{healthMessage}</p><p class="muted">Storage estimates include app files and local data. A service worker controlling the page does not prove every offline feature works. A prepared backup does not prove the file was saved: check Files on iPhone. Do not clear browser or website data to fix an update.</p></section>
<section class="panel install"><h2>Install and use offline</h2><p>On iPhone or iPad, open this app in Safari, tap Share, then Add to Home Screen. If that option is hidden, look under More or Edit Actions. Open the installed app while connected before your first offline session.</p><p>On desktop, use your browser's install option if available, or bookmark the app. Wait for the footer to say “Offline files ready” before disconnecting. Verify that local play and analysis open without a connection before relying on them.</p><p class="muted">Online account imports and public opening statistics require a connection. Browser storage may be cleared by the operating system or browser; keep a portable backup of your game library. Training goals and session logs are included in new backups. Actual iPhone home-screen and offline relaunch testing is still pending.</p></section></section>
<style>.diagnostics{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px 12px;font-size:14px}.diagnostics dt{color:var(--text-dim)}.diagnostics dd{margin:0;overflow-wrap:anywhere}.controls a{align-self:center;padding:8px}.wrap{max-width:1050px;margin:auto}.layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px}.panel{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:16px;min-width:0}label{display:block;margin:12px 0}label select,label input[type=range]{display:block;width:100%;margin-top:6px}button,select{font:inherit;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px}.controls{display:flex;gap:8px;flex-wrap:wrap}.feedback{font-size:13px;color:var(--text-dim);min-height:1.5em}.install{margin-top:16px}.preview{max-width:500px;margin:12px auto}.muted{color:var(--text-dim);font-size:13px}@media(max-width:760px){.layout{grid-template-columns:1fr}}</style>