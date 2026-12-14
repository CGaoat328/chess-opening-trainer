<script lang="ts">
 import {onDestroy,onMount} from 'svelte';
 import {readTransfers,overlappingTransfers,uploadTrackedStudy,transferKey,type TransferEntry} from './lichess-study-ledger';
 import {prepareStudy,studyGameLimit,type StudyPack,type StudyReceipt} from './lichess-study';
 import {readGame} from './storage';
 let {visibleIds,selectedIds,gameId,accounts,download}:{visibleIds:string[];selectedIds:string[];gameId:string;accounts:string[];download:(name:string,text:string)=>void}=$props();
 let scope=$state<'visible'|'selected'|'single'>('visible'),pack=$state.raw<StudyPack|null>(null),receipt=$state.raw<StudyReceipt|null>(null);
 let name=$state('My game review'),account=$state(''),token=$state(''),confirmed=$state(false),busy=$state(false),attempted=$state(false),message=$state('');
 const ids=$derived(scope==='selected'?selectedIds:scope==='single'?(gameId?[gameId]:[]):visibleIds);
 let controller:AbortController|undefined;
 let history=$state.raw<TransferEntry[]>([]),ledgerError=$state('');
 const conflicts=$derived(pack?overlappingTransfers(history,account,pack.ids):[]);
 function refreshHistory(){try{history=readTransfers(localStorage);ledgerError='';}catch{ledgerError='Transfer history is unavailable. Direct upload disabled; use PGN export.';}}
 onMount(()=>{
  refreshHistory();
  function changed(e:StorageEvent){if(e.key===transferKey||e.key===null)refreshHistory();}
  window.addEventListener('storage',changed);
  return ()=>window.removeEventListener('storage',changed);
 });
 onDestroy(()=>controller?.abort());
 async function prepare(){
  if(busy)return;
  busy=true;pack=null;confirmed=false;message='';
  try{pack=await prepareStudy([...ids],readGame);message='Prepared '+pack.ids.length+' chess games. No data has been sent.';}
  catch(e){message=String(e);}finally{busy=false;}
 }
 async function upload(){
  if(!pack||busy||attempted||!confirmed||ledgerError||conflicts.length)return;
  attempted=true;busy=true;message='Checking Lichess account and creating private study…';
  const secret=token;token='';controller=new AbortController();
  try{
   const result=await uploadTrackedStudy(pack,name,account,secret,r=>receipt=r,controller.signal);
   message=result.state==='complete'?'Private study created with '+result.chapterIds.length+' imported chapters.':'Partial import. Inspect the study before starting another transfer.';
  }catch(e){message=String(e);}finally{busy=false;controller=undefined;confirmed=false;refreshHistory();}
 }
 function reset(){
  if(busy)return;
  pack=null;receipt=null;attempted=false;confirmed=false;token='';message='';
 }
</script>
<details class="study-transfer">
 <summary>Lichess study transfer</summary>
 <p>Prepare a small review study from your chess library. Original PGN comments, variations and existing evaluations are retained. Checkers are not supported. Nothing is uploaded until you explicitly confirm.</p>
 {#if !pack&&!attempted}
 <label>Games to prepare<select aria-label="Study game selection" bind:value={scope} disabled={busy}>
  <option value="visible">Chess games on this filtered page ({visibleIds.length})</option>
  <option value="selected">Checked games ({selectedIds.length})</option>
  <option value="single">Current replay ({gameId?1:0})</option>
 </select></label>
 <button onclick={prepare} disabled={busy||!ids.length||ids.length>studyGameLimit}>Prepare study PGN</button>
 <p>Maximum 50 games and 1 MB per study. Use library filters or checked games to narrow a larger collection.</p>
 {:else if pack}
 <strong>{pack.ids.length} games prepared · {Math.ceil(pack.bytes/1024)} KiB</strong>
 <details><summary>Review selected games</summary><ol>{#each pack.titles as title}<li>{title}</li>{/each}</ol></details>
 <div class="actions"><button onclick={()=>download('lichess-study.pgn',pack!.pgn)}>Download study PGN</button><a href="https://lichess.org/study" target="_blank" rel="noreferrer">Open Lichess Studies ↗</a></div>
 <p>Import the file into your own private study manually, or authorize one private study creation here. Imported chapters are not rated Lichess games and do not change your local statistics.</p>
 {#if !attempted}
 <label>Study name<input bind:value={name} maxlength="100" disabled={busy}/></label>
 <label>Expected Lichess username<input bind:value={account} list="study-accounts" maxlength="50" autocomplete="off" disabled={busy}/></label>
 <datalist id="study-accounts">{#each accounts as username}<option value={username}></option>{/each}</datalist>
 <label>Lichess study:write token<input type="password" bind:value={token} autocomplete="off" spellcheck="false" maxlength="512" disabled={busy}/></label>
 <p><a href="https://lichess.org/account/oauth/token" target="_blank" rel="noreferrer">Create a limited token on Lichess ↗</a>. Enter it only here on your device; it is not saved, backed up or sent to our app server. Revoke it on Lichess when finished.</p>
 <label class="check"><input type="checkbox" bind:checked={confirmed}/> Send these original PGNs, including player names and comments, to a new private study on the named Lichess account.</label>
 {#if conflicts.length}<p role="alert">Some prepared games already have a transfer or unresolved attempt for this account. Review transfer history; choose different games to avoid duplicates.</p>{/if}
 <button onclick={upload} disabled={busy||!confirmed||!token.trim()||!account.trim()||name.trim().length<2||!!ledgerError||!!conflicts.length}>Create private study</button>
 {/if}
 {#if receipt}
 <p><a href={'https://lichess.org/study/'+receipt.studyId} target="_blank" rel="noreferrer">Open created private study ↗</a> · {receipt.chapterIds.length} / {receipt.expected} chapters confirmed</p>
 <button onclick={()=>download('lichess-study-receipt.json',JSON.stringify(receipt,null,2))}>Download transfer receipt</button>
 {/if}
 {#if attempted}<p>Inspect the remote study before starting again. The app will not automatically retry a possibly committed write.</p>{/if}
 <button onclick={reset} disabled={busy}>Clear prepared study</button>
 {/if}
 {#if message}<p role="status">{message}</p>{/if}
 {#if ledgerError}<p role="alert">{ledgerError}</p>{/if}
 <details><summary>Transfer history ({history.length})</summary>
 <p>Includes confirmed and unresolved attempts; no token or PGN. Included in consolidated backups. Separate history export remains available. Manual imports and other devices are not tracked automatically.</p>
 {#each history.slice().reverse().slice(0,50) as row (row.id)}
 <p><strong>{row.name}</strong> · {row.account} · {row.state} · {row.chapterIds.length}/{row.gameIds.length} confirmed
 {#if row.studyId} <a href={'https://lichess.org/study/'+row.studyId} target="_blank" rel="noreferrer">Open study ↗</a>{:else} · Inspect your Lichess studies for this attempt.{/if}</p>
 {/each}
 {#if history.length>50}<p>Showing newest 50; export for all records.</p>{/if}
 <button disabled={!history.length} onclick={()=>download('lichess-transfer-history.json',JSON.stringify(history,null,2))}>Download transfer history</button>
 </details>
</details>
<style>
 .study-transfer{border:1px solid var(--border);border-radius:8px;padding:10px;margin:10px 0;min-width:0}
 summary{cursor:pointer;font-weight:650}label{display:grid;gap:4px;margin:8px 0;min-width:0}
 input,select,button{font:inherit;max-width:100%;min-width:0;color:var(--text);background:var(--panel-raised);border:1px solid var(--border);border-radius:6px;padding:8px}
 .check{display:flex;align-items:flex-start;gap:8px}.check input{flex:none}
 .actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}p,li{overflow-wrap:anywhere}a{color:var(--accent)}
</style>
