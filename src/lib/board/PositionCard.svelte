<script lang="ts">
 import {onMount,onDestroy,untrack} from 'svelte';
 import Board from './Board.svelte';
 import {preferences} from './preferences';
 import {cardPosition,renderPositionCard,type CardSource,type CardOptions} from './position-card';
 let {source,onclose}:{source:CardSource;onclose:()=>void}=$props();
 const snapshot:CardSource=untrack(()=>({...source,moves:source.moves?[...source.moves]:undefined}));
 let info=(()=>{try{return cardPosition(snapshot);}catch{return null;}})();
 let mode=$state<CardOptions['mode']>(info?.terminal?'diagram':'challenge');
 let orientation=$state<CardOptions['orientation']>(info?.terminal?snapshot.orientation:info?.parsed.turn==='b'?'black':'white');
 let question=$state(''),includeMoves=$state(false),url=$state(''),file=$state<File|null>(null),message=$state(''),busy=$state(false);
 let dialog:HTMLDialogElement;
 let generation=0;
 function invalidate(){generation++;busy=false;file=null;if(url)URL.revokeObjectURL(url);url='';message='';}
 function setMode(next:CardOptions['mode']){mode=next;orientation=next==='challenge'?(info?.parsed.turn==='b'?'black':'white'):snapshot.orientation;invalidate();}
 async function preview(){
  invalidate();const token=generation;busy=true;
  try{
   const blob=await renderPositionCard(snapshot,{mode,orientation,question,includeMoves,theme:$preferences.theme});
   if(token!==generation)return;
   file=new File([blob],'chess-position.png',{type:'image/png'});url=URL.createObjectURL(blob);message='Image ready. Preview is exactly what will be shared.';
  }catch(e){if(token===generation)message=String(e);}
  finally{if(token===generation)busy=false;}
 }
 async function copy(){
  if(!file)return;
  try{await navigator.clipboard.write([new ClipboardItem({'image/png':file})]);message='Image copied. Paste it into a message.';}
  catch{message='Image clipboard is unavailable here. Save the PNG or use your device share menu.';}
 }
 async function share(){
  if(!file)return;
  try{if(!navigator.share||!navigator.canShare?.({files:[file]})){message='File sharing is unavailable. Save the PNG and attach it to your message.';return;}await navigator.share({files:[file]});message='Share menu completed.';}
  catch(e){message=e instanceof DOMException&&e.name==='AbortError'?'Sharing cancelled.':'Could not share. Save the PNG instead.';}
 }
 onMount(()=>dialog.showModal());
 onDestroy(()=>{generation++;if(url)URL.revokeObjectURL(url);});
</script>
<dialog bind:this={dialog} onclose={onclose} aria-label="Create position card">
 <header><h2>Create position card</h2><button aria-label="Close position card" onclick={()=>dialog.close()}>Close</button></header>
 {#if !info}<p role="alert">This position did not pass legality or move-history validation. Return to the editor or Analysis to correct it.</p>
 {:else}
 <div class="card-layout">
  <section class="preview">
   {#if url}<img src={url} alt="Generated chess position card preview"/>{:else}<div class="board-preview"><Board fen={snapshot.fen} {orientation}/></div><p>Generate PNG to preview the exact card, including exterior coordinates and text.</p>{/if}
  </section>
  <section class="card-options">
   <p class="status">{info.status} · Move {info.parsed.fullmove}</p>
   <label>Card type <select value={mode} onchange={e=>setMode(e.currentTarget.value==='diagram'?'diagram':'challenge')}><option value="challenge" disabled={info.terminal}>Challenge / question</option><option value="diagram">Position diagram</option></select></label>
   <label>Board orientation <select value={orientation} onchange={e=>{orientation=e.currentTarget.value==='black'?'black':'white';invalidate();}}><option value="white">White at bottom</option><option value="black">Black at bottom</option></select></label>
   <label>{mode==='challenge'?'Question':'Caption'} <textarea maxlength="240" rows="3" placeholder={mode==='challenge'?'What would you play?':'Optional description'} bind:value={question} oninput={invalidate}></textarea></label>
   {#if info.history.length}<label class="check"><input type="checkbox" bind:checked={includeMoves} onchange={invalidate}/> Include up to six preceding moves</label>{/if}
   <p class="muted">{info.proven?'Replayed from the standard starting position.':'Custom starting position: basic legality checked; historical reachability not proven.'}</p>
   <p class="muted">Only the selected position and chosen text are included. No engine arrows, answer, player names or future moves. The PNG includes castling and en passant rights; it does not contain complete repetition history.</p>
   <button class="primary" onclick={preview} disabled={busy}>{busy?'Creating image…':'Generate PNG'}</button>
   {#if file&&url}<div class="actions"><a download="chess-position.png" href={url}>Save PNG</a><button onclick={copy}>Copy image</button><button onclick={share}>Share image</button></div>{/if}
   {#if message}<p role="status">{message}</p>{/if}
  </section>
 </div>
 {/if}
</dialog>
<style>
 dialog{box-sizing:border-box;width:min(960px,calc(100% - 20px));max-height:calc(100dvh - 24px);overflow:auto;background:var(--panel,#302e2b);color:var(--text,#eee);border:1px solid var(--border,#555);border-radius:12px;padding:16px}
 dialog::backdrop{background:#000a}
 header{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px}h2{font-size:20px;margin:0}
 .card-layout{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:16px;align-items:start}
 .preview,.card-options{min-width:0}
 .preview img{display:block;width:100%;height:auto;max-height:68dvh;object-fit:contain}
 .board-preview{width:100%;max-width:400px;margin:auto}
 label{display:grid;gap:5px;margin:9px 0;font-size:14px}
 label.check{display:flex;align-items:center}
 select,textarea,button,.actions a{font:inherit;border:1px solid var(--border,#555);border-radius:6px;background:var(--panel-raised,#403d38);color:inherit;padding:9px;box-sizing:border-box;min-width:0;max-width:100%}
 textarea{width:100%;resize:vertical}
 .primary{background:var(--accent,#9cbd70);color:#17200e;font-weight:700;width:100%}
 button:disabled{opacity:.5}
 .actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.actions a{text-decoration:none}
 p{font-size:13px;line-height:1.45;margin:8px 0}.muted,.preview p{color:var(--text-dim,#bbb)}.status{font-size:17px;font-weight:700}
 @media(max-width:650px){dialog{padding:10px}.card-layout{grid-template-columns:minmax(0,1fr)}.board-preview{max-width:min(100%,40dvh)}.preview img{max-height:48dvh}button,.actions a{min-height:40px}}
</style>
